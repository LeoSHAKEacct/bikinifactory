import AuthenticationServices
import Capacitor
import Photos
import StoreKit
import UIKit

/// What the site inside the app can ask the iPhone for (the other end is hometowns/native.js)
@objc(HoptownsPlugin)
class HoptownsPlugin: CAPPlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding,
    ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    let identifier = "HoptownsPlugin"
    let jsName = "Hoptowns"
    let pluginMethods: [CAPPluginMethod] = ["photos", "photo", "clear", "write", "share", "save", "signIn", "appleSignIn", "store", "buy", "restore"]
        .map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private var web: ASWebAuthenticationSession?
    private var apple: CAPPluginCall?
    private var updates: Task<Void, Never>?

    override func load() {
        // Purchases approved later, by a parent for example
        updates = Task { for await result in StoreKit.Transaction.updates { if case .verified(let t) = result { await t.finish() } } }
    }

    // MARK: photos. Only the place and date are read here; nothing leaves the phone

    private var all: PHFetchResult<PHAsset>?

    @objc func photos(_ call: CAPPluginCall) {
        let from = call.getInt("from") ?? 0
        PHPhotoLibrary.requestAuthorization(for: .readWrite) { status in
            guard status == .authorized || status == .limited else { return call.reject("denied") }
            if from == 0 || self.all == nil {
                let options = PHFetchOptions()
                options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: true)]
                self.all = PHAsset.fetchAssets(with: .image, options: options)
            }
            let list = self.all!, end = min(list.count, from + 4000)
            var points: [[Any]] = []
            for i in from..<max(from, end) {
                let a = list.object(at: i)
                guard let place = a.location?.coordinate, let date = a.creationDate, CLLocationCoordinate2DIsValid(place),
                      place.latitude != 0 || place.longitude != 0 else { continue }
                let local = date.timeIntervalSince1970 + Double(TimeZone.current.secondsFromGMT(for: date))
                points.append([a.localIdentifier, local * 1000, place.latitude, place.longitude])
            }
            call.resolve(["points": points, "next": end < list.count ? end : 0, "total": list.count])
        }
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
            if let next = Self.packs.first(where: { !mine.contains($0) }), let product = try? await Product.products(for: [next]).first { answer["price"] = product.displayPrice }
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
