import AuthenticationServices
import Capacitor
import Photos
import StoreKit
import UIKit
import Vision

/// What the site inside the app can ask the iPhone for (the other end is hometowns/native.js)
@objc(HoptownsPlugin)
class HoptownsPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding,
    ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    let identifier = "HoptownsPlugin"
    let jsName = "Hoptowns"
    let pluginMethods: [CAPPluginMethod] = ["photos", "faces", "photo", "touch", "settings", "clear", "write", "share", "save", "signIn", "appleSignIn", "store", "buy", "restore"]
        .map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private var web: ASWebAuthenticationSession?
    private var apple: CAPPluginCall?
    private var updates: Task<Void, Never>?

    override func load() {
        // Purchases approved later, by a parent for example
        updates = Task { for await result in StoreKit.Transaction.updates { if case .verified(let t) = result { await t.finish() } } }
    }

    // MARK: photos. Only the place, the date and whether there is a face are read here; nothing leaves the phone

    private var all: PHFetchResult<PHAsset>?
    private var selfies = Set<String>()

    @objc func photos(_ call: CAPPluginCall) {
        let from = call.getInt("from") ?? 0
        PHPhotoLibrary.requestAuthorization(for: .readWrite) { status in
            guard status == .authorized || status == .limited else { return call.reject("denied") }
            if from == 0 || self.all == nil {
                let options = PHFetchOptions()
                options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: true)]
                self.all = PHAsset.fetchAssets(with: .image, options: options)
                self.selfies = []
                if let album = PHAssetCollection.fetchAssetCollections(with: .smartAlbum, subtype: .smartAlbumSelfPortraits, options: nil).firstObject {
                    PHAsset.fetchAssets(in: album, options: nil).enumerateObjects { a, _, _ in self.selfies.insert(a.localIdentifier) }
                }
            }
            let list = self.all!, end = min(list.count, from + 4000)
            var points: [[Any]] = []
            for i in from..<max(from, end) {
                let a = list.object(at: i)
                guard let place = a.location?.coordinate, let date = a.creationDate, CLLocationCoordinate2DIsValid(place),
                      place.latitude != 0 || place.longitude != 0 else { continue }
                let local = date.timeIntervalSince1970 + Double(TimeZone.current.secondsFromGMT(for: date))
                points.append([a.localIdentifier, local * 1000, place.latitude, place.longitude, self.selfies.contains(a.localIdentifier) ? 1 : 0, a.isFavorite ? 1 : 0])
            }
            call.resolve(["points": points, "next": end < list.count ? end : 0, "total": list.count])
        }
    }

    /// How good the faces in some photos are: id → [how many, height of the biggest (0 to 1), quality (0 to 1), its middle x, y from the top].
    /// It only finds that there is a face. It doesn't know whose, and keeps nothing
    @objc func faces(_ call: CAPPluginCall) {
        let ids = call.getArray("ids") as? [String] ?? [], sure = call.getBool("sure") ?? false
        DispatchQueue.global(qos: .userInitiated).async {
            var list: [PHAsset] = []
            PHAsset.fetchAssets(withLocalIdentifiers: ids, options: nil).enumerateObjects { a, _, _ in list.append(a) }
            var found: [String: [Double]] = [:]
            let lock = NSLock()
            DispatchQueue.concurrentPerform(iterations: list.count) { i in
                autoreleasepool {
                    let image = Self.small(list[i], sure), clear = image.map { min($0.size.width, $0.size.height) * $0.scale >= 300 } ?? false
                    // No face on a tiny copy (the photo itself is in iCloud) may still be one: [0] says "not sure"
                    guard let face = image.flatMap(Self.face).map({ $0 + [clear ? 1 : 0] }) ?? (clear || sure ? nil : [0]) else { return }
                    lock.lock(); found[list[i].localIdentifier] = face; lock.unlock()
                }
            }
            call.resolve(["faces": found])
        }
    }

    /// A small copy: the best one on the phone, however tiny. With `sure` it may come from iCloud
    private static func small(_ asset: PHAsset, _ sure: Bool) -> UIImage? {
        let options = PHImageRequestOptions()
        options.isSynchronous = true
        options.resizeMode = .fast
        options.isNetworkAccessAllowed = sure
        var most: UIImage?
        for mode in sure ? [PHImageRequestOptionsDeliveryMode.highQualityFormat, .fastFormat] : [.fastFormat, .highQualityFormat] {
            options.deliveryMode = mode
            var got: UIImage?
            PHImageManager.default().requestImage(for: asset, targetSize: CGSize(width: 640, height: 640), contentMode: .aspectFit, options: options) { image, _ in got = image }
            if let got {
                if min(got.size.width, got.size.height) * got.scale >= 300 { return got }
                if most == nil || got.size.width * got.scale > most!.size.width * most!.scale { most = got }
            }
        }
        return most
    }

    private static func face(_ image: UIImage) -> [Double]? {
        // Drawn again, so it is the right way up. Tiny copies are drawn bigger, which helps to find a face in them
        let own = CGSize(width: image.size.width * image.scale, height: image.size.height * image.scale), grow = max(1, 480 / max(1, max(own.width, own.height)))
        let size = CGSize(width: (own.width * grow).rounded(), height: (own.height * grow).rounded()), format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let upright = image.imageOrientation == .up && grow == 1 ? image : UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
        guard let cg = upright.cgImage else { return nil }
        var boxes: [(CGRect, Double)] = []
        #if !targetEnvironment(simulator)
        let request = VNDetectFaceCaptureQualityRequest()
        try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([request])
        boxes = (request.results ?? []).map { ($0.boundingBox, Double($0.faceCaptureQuality ?? 0.4)) }
        #else
        // The simulator has no neural engine, so the older finder is used there
        let w = CGFloat(cg.width), h = CGFloat(cg.height)
        let finder = CIDetector(ofType: CIDetectorTypeFace, context: nil, options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])
        boxes = (finder?.features(in: CIImage(cgImage: cg)) ?? []).map { (CGRect(x: $0.bounds.minX / w, y: $0.bounds.minY / h, width: $0.bounds.width / w, height: $0.bounds.height / h), 0.5) }
        #endif
        guard let best = boxes.max(by: { $0.0.height < $1.0.height }) else { return nil }
        return [Double(boxes.count), Double(best.0.height), best.1, Double(best.0.midX), Double(1 - best.0.midY)]
    }

    // MARK: small things that make it feel like the phone

    @objc func touch(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if call.getString("kind") == "done" { UINotificationFeedbackGenerator().notificationOccurred(.success) }
            else { UISelectionFeedbackGenerator().selectionChanged() }
            call.resolve()
        }
    }

    @objc func settings(_ call: CAPPluginCall) {
        DispatchQueue.main.async { UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!) { _ in call.resolve() } }
    }

    @objc func photo(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let asset = PHAsset.fetchAssets(withLocalIdentifiers: [id], options: nil).firstObject else { return call.reject("no photo") }
        let size = CGFloat(call.getInt("size") ?? 1600), options = PHImageRequestOptions()
        options.deliveryMode = .highQualityFormat
        options.isNetworkAccessAllowed = true // the full photo may be in iCloud
        options.resizeMode = .fast
        PHImageManager.default().requestImage(for: asset, targetSize: CGSize(width: size, height: size), contentMode: .aspectFit, options: options) { image, _ in
            guard let data = image?.jpegData(compressionQuality: 0.9) else { return call.reject("no photo") }
            call.resolve(["data": data.base64EncodedString()])
        }
    }

    // MARK: the finished video and pictures

    private let folder = FileManager.default.temporaryDirectory.appendingPathComponent("out", isDirectory: true)
    private func files(_ call: CAPPluginCall) -> [URL] {
        (call.getArray("names") as? [String] ?? []).map { folder.appendingPathComponent(($0 as NSString).lastPathComponent) }
    }

    @objc func clear(_ call: CAPPluginCall) {
        try? FileManager.default.removeItem(at: folder)
        do { try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true); call.resolve() } catch { call.reject("files", nil, error) }
    }

    @objc func write(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), let data = Data(base64Encoded: call.getString("data") ?? "") else { return call.reject("files") }
        let url = folder.appendingPathComponent((name as NSString).lastPathComponent)
        do {
            if !FileManager.default.fileExists(atPath: url.path) { try data.write(to: url) } else {
                let file = try FileHandle(forWritingTo: url)
                defer { try? file.close() }
                try file.seekToEnd()
                try file.write(contentsOf: data)
            }
            call.resolve()
        } catch { call.reject("files", nil, error) }
    }

    @objc func share(_ call: CAPPluginCall) {
        let urls = files(call)
        DispatchQueue.main.async {
            guard let screen = self.bridge?.viewController else { return call.reject("no screen") }
            let menu = UIActivityViewController(activityItems: urls, applicationActivities: nil)
            menu.popoverPresentationController?.sourceView = screen.view
            menu.popoverPresentationController?.sourceRect = CGRect(x: screen.view.bounds.midX, y: screen.view.bounds.maxY - 40, width: 1, height: 1)
            menu.completionWithItemsHandler = { _, done, _, _ in call.resolve(["done": done]) }
            screen.present(menu, animated: true)
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        let urls = files(call)
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else { return call.reject("denied") }
            PHPhotoLibrary.shared().performChanges({
                for url in urls { PHAssetCreationRequest.forAsset().addResource(with: url.pathExtension == "mp4" ? .video : .photo, fileURL: url, options: nil) }
            }, completionHandler: { ok, error in ok ? call.resolve() : call.reject("save", nil, error) })
        }
    }

    // MARK: signing in

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { bridge?.viewController?.view.window ?? ASPresentationAnchor() }
    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor { bridge?.viewController?.view.window ?? ASPresentationAnchor() }

    @objc func signIn(_ call: CAPPluginCall) {
        guard let url = URL(string: call.getString("url") ?? "") else { return call.reject("url") }
        DispatchQueue.main.async {
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "hoptowns") { back, error in
                if let back { call.resolve(["url": back.absoluteString]) }
                else { call.reject((error as? ASWebAuthenticationSessionError)?.code == .canceledLogin ? "cancelled" : "sign-in", nil, error) }
            }
            session.presentationContextProvider = self
            self.web = session
            session.start()
        }
    }

    @objc func appleSignIn(_ call: CAPPluginCall) {
        let request = ASAuthorizationAppleIDProvider().createRequest()
        request.requestedScopes = [.fullName, .email]
        request.nonce = call.getString("nonce")
        apple = call
        DispatchQueue.main.async {
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let id = authorization.credential as? ASAuthorizationAppleIDCredential, let token = id.identityToken.flatMap({ String(data: $0, encoding: .utf8) }) else { apple?.reject("sign-in"); return }
        apple?.resolve(["token": token, "name": id.fullName?.givenName ?? ""])
        apple = nil
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        apple?.reject((error as? ASAuthorizationError)?.code == .canceled ? "cancelled" : "sign-in", nil, error)
        apple = nil
    }

    // MARK: five more cities. pack01 to pack19, each bought once, so the App Store itself remembers them on every iPhone the person has

    private static let packs = (1...19).map { String(format: "com.hoptowns.app.pack%02d", $0) }

    private func owned() async -> Set<String> {
        var ids = Set<String>()
        for await result in StoreKit.Transaction.currentEntitlements {
            if case .verified(let t) = result, t.revocationDate == nil, Self.packs.contains(t.productID) { ids.insert(t.productID) }
        }
        return ids
    }

    @objc func store(_ call: CAPPluginCall) {
        Task {
            let mine = await owned()
            var answer: [String: Any] = ["packs": mine.count]
            if let next = Self.packs.first(where: { !mine.contains($0) }), let product = try? await Product.products(for: [next]).first { answer["sums"] = (1...19).map { (product.price * Decimal($0)).formatted(product.priceFormatStyle) } }
            call.resolve(answer)
        }
    }

    @objc func buy(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                let mine = await owned()
                guard let next = Self.packs.first(where: { !mine.contains($0) }), let product = try await Product.products(for: [next]).first else { return call.reject("nothing to buy") }
                if case .success(let result) = try await product.purchase(), case .verified(let t) = result { await t.finish() }
                call.resolve(["packs": await owned().count])
            } catch { call.reject("store", nil, error) }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do { try await AppStore.sync() } catch StoreKitError.userCancelled {} catch { return call.reject("store", nil, error) }
            call.resolve(["packs": await owned().count])
        }
    }
}

class HoptownsViewController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(HoptownsPlugin()) }
}
