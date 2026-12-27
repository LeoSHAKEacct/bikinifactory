package com.hoptowns.app;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.graphics.PointF;
import android.graphics.BitmapFactory;
import android.media.FaceDetector;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;
import android.view.HapticFeedbackConstants;
import android.webkit.MimeTypeMap;
import androidx.activity.result.ActivityResult;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.FileProvider;
import androidx.exifinterface.media.ExifInterface;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Currency;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;

/** What the site inside the app can ask the phone for (the other end is hometowns/native.js) */
@CapacitorPlugin(
    name = "Hoptowns",
    permissions = {
        @Permission(alias = "photos14", strings = { Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED, Manifest.permission.ACCESS_MEDIA_LOCATION }),
        @Permission(alias = "photos13", strings = { Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.ACCESS_MEDIA_LOCATION }),
        @Permission(alias = "photos10", strings = { Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.ACCESS_MEDIA_LOCATION }),
        @Permission(alias = "photos8", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(alias = "write", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class HoptownsPlugin extends Plugin {

    private final ExecutorService work = Executors.newSingleThreadExecutor();

    // ---------- photos. Only the place, the date and whether there is a face are read here; nothing leaves the phone ----------

    private static final int STEP = 400;
    private static final long GAP = 2 * 60 * 60 * 1000; // one photo every two hours says enough about where someone was
    private List<long[]> all = new ArrayList<>(); // id, time
    private long lastRead;

    private static String photosAlias() {
        if (Build.VERSION.SDK_INT >= 34) return "photos14";
        if (Build.VERSION.SDK_INT >= 33) return "photos13";
        return Build.VERSION.SDK_INT >= 29 ? "photos10" : "photos8";
    }

    private boolean has(String permission) {
        return getContext().checkSelfPermission(permission) == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    // On Android 14 people can allow only some photos, and then READ_MEDIA_IMAGES itself stays refused
    private boolean maySeePhotos() {
        if (Build.VERSION.SDK_INT >= 34 && has(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED)) return true;
        return has(Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_IMAGES : Manifest.permission.READ_EXTERNAL_STORAGE);
    }

    @PluginMethod
    public void photos(PluginCall call) {
        if (getPermissionState(photosAlias()) == PermissionState.GRANTED || call.getInt("from", 0) > 0) readPhotos(call);
        else requestPermissionForAlias(photosAlias(), call, "photosAnswer");
    }

    @PermissionCallback
    private void photosAnswer(PluginCall call) {
        if (maySeePhotos()) readPhotos(call);
        else call.reject("denied");
    }

    private void readPhotos(PluginCall call) {
        work.execute(() -> {
            try {
                int from = call.getInt("from", 0);
                if (from == 0) list();
                int end = Math.min(all.size(), from + STEP);
                JSArray points = new JSArray();
                for (int i = from; i < end; i++) {
                    long[] p = all.get(i);
                    boolean dated = p[1] > 0;
                    if (dated && p[1] - lastRead < GAP) continue;
                    ExifInterface in = inside(p[0]);
                    double[] place = in == null ? null : in.getLatLong();
                    if (place == null || (place[0] == 0 && place[1] == 0)) continue;
                    // The time on the clock where the photo was taken
                    long when = dated ? p[1] + TimeZone.getDefault().getOffset(p[1]) : written(in);
                    if (when <= 0) continue;
                    if (dated) lastRead = p[1];
                    JSArray point = new JSArray();
                    point.put(String.valueOf(p[0]));
                    point.put(when);
                    point.put(place[0]);
                    point.put(place[1]);
                    String lens = in.getAttribute(ExifInterface.TAG_LENS_MODEL);
                    point.put(lens != null && lens.toLowerCase(Locale.ROOT).contains("front") ? 1 : 0);
                    point.put(0);
                    points.put(point);
                }
                JSObject r = new JSObject();
                r.put("points", points);
                r.put("next", end < all.size() ? end : 0);
                r.put("total", all.size());
                call.resolve(r);
            } catch (Exception e) {
                call.reject("photos", e);
            }
        });
    }

    private void list() {
        all = new ArrayList<>();
        lastRead = Long.MIN_VALUE / 2;
        String[] columns = { MediaStore.Images.Media._ID, MediaStore.Images.Media.DATE_TAKEN };
        try (Cursor c = getContext().getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, columns, null, null, null)) {
            while (c != null && c.moveToNext()) {
                all.add(new long[] { c.getLong(0), c.getLong(1) }); // 0 when Android doesn't know, as with photos copied from an older phone
            }
        }
        Collections.sort(all, (a, b) -> Long.compare(a[1], b[1]));
    }

    private static Uri uri(long id) {
        return ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id);
    }

    private ExifInterface inside(long id) {
        Uri u = uri(id);
        // Android takes the place out of photos unless an app asks for the original
        if (Build.VERSION.SDK_INT >= 29 && has(Manifest.permission.ACCESS_MEDIA_LOCATION)) u = MediaStore.setRequireOriginal(u);
        try (InputStream in = getContext().getContentResolver().openInputStream(u)) {
            return in == null ? null : new ExifInterface(in);
        } catch (Exception | OutOfMemoryError e) {
            return null; // a broken or moved photo
        }
    }

    // The date the camera wrote into the photo, or 0
    private static long written(ExifInterface in) {
        String s = in.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL);
        if (s == null) s = in.getAttribute(ExifInterface.TAG_DATETIME);
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy:MM:dd HH:mm:ss", Locale.US);
            f.setTimeZone(TimeZone.getTimeZone("UTC"));
            return s == null ? 0 : f.parse(s).getTime();
        } catch (Exception e) {
            return 0;
        }
    }

    private Bitmap picture(long id, int max) throws Exception {
        Uri u = uri(id);
        if (Build.VERSION.SDK_INT >= 28) {
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContext().getContentResolver(), u), (d, info, s) -> {
                Size size = info.getSize();
                float k = Math.min(1f, (float) max / Math.max(size.getWidth(), size.getHeight()));
                d.setTargetSize(Math.max(1, Math.round(size.getWidth() * k)), Math.max(1, Math.round(size.getHeight() * k)));
                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            });
        }
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inSampleSize = max < 1000 ? 4 : 2;
        try (InputStream in = getContext().getContentResolver().openInputStream(u)) { return BitmapFactory.decodeStream(in, null, o); }
    }

    /** How good the faces in some photos are: id → [how many, height of the biggest (0 to 1), quality (0 to 1), its middle x, y].
        It only finds that there is a face. It doesn't know whose, and keeps nothing */
    @PluginMethod
    public void faces(PluginCall call) {
        work.execute(() -> {
            JSObject found = new JSObject();
            try {
                for (Object id : call.getArray("ids").toList()) {
                    try {
                        Bitmap b = picture(Long.parseLong(String.valueOf(id)), 640);
                        int w = b.getWidth() & ~1, h = b.getHeight(); // the finder wants an even width
                        Bitmap plain = Bitmap.createBitmap(w, h, Bitmap.Config.RGB_565);
                        new android.graphics.Canvas(plain).drawBitmap(b, 0, 0, null);
                        FaceDetector.Face[] faces = new FaceDetector.Face[8];
                        int n = new FaceDetector(w, h, faces.length).findFaces(plain, faces);
                        FaceDetector.Face best = null;
                        for (int i = 0; i < n; i++) if (best == null || faces[i].eyesDistance() > best.eyesDistance()) best = faces[i];
                        if (best == null) continue;
                        PointF eyes = new PointF();
                        best.getMidPoint(eyes);
                        float d = best.eyesDistance();
                        JSArray face = new JSArray();
                        face.put(n);
                        face.put((double) (d * 2.4f / h));
                        face.put((double) best.confidence());
                        face.put((double) (eyes.x / w));
                        face.put((double) ((eyes.y + d * 0.5f) / h));
                        face.put(1);
                        found.put(String.valueOf(id), face);
                    } catch (Exception | OutOfMemoryError e) { /* a photo that can't be opened has no face */ }
                }
                JSObject r = new JSObject();
                r.put("faces", found);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("faces", e);
            }
        });
    }

    // ---------- small things that make it feel like the phone ----------

    @PluginMethod
    public void touch(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getBridge().getWebView().performHapticFeedback(Build.VERSION.SDK_INT >= 30 && "done".equals(call.getString("kind")) ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY);
            call.resolve();
        });
    }

    @PluginMethod
    public void settings(PluginCall call) {
        getActivity().startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        call.resolve();
    }

    @PluginMethod
    public void photo(PluginCall call) {
        work.execute(() -> {
            try {
                Bitmap b = picture(Long.parseLong(call.getString("id", "")), call.getInt("size", 1600));
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.JPEG, 90, out);
                JSObject r = new JSObject();
                r.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
                call.resolve(r);
            } catch (Exception | OutOfMemoryError e) {
                call.reject("no photo");
            }
        });
    }

    // ---------- the finished video and pictures ----------

    private File folder() {
        return new File(getContext().getCacheDir(), "out");
    }

    private List<File> files(PluginCall call) throws Exception {
        List<File> list = new ArrayList<>();
        for (Object name : call.getArray("names").toList()) list.add(new File(folder(), new File(String.valueOf(name)).getName()));
        return list;
    }

    private static String type(File f) {
        String t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(f.getName().substring(f.getName().lastIndexOf('.') + 1));
        return t == null ? "application/octet-stream" : t;
    }

    @PluginMethod
    public void clear(PluginCall call) {
        work.execute(() -> {
            File[] old = folder().listFiles();
            if (old != null) for (File f : old) f.delete();
            if (folder().isDirectory() || folder().mkdirs()) call.resolve(); else call.reject("files");
        });
    }

    @PluginMethod
    public void write(PluginCall call) {
        work.execute(() -> {
            try (FileOutputStream out = new FileOutputStream(new File(folder(), new File(call.getString("name", "")).getName()), true)) {
                out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
                call.resolve();
            } catch (Exception e) {
                call.reject("files", e);
            }
        });
    }

    @PluginMethod
    public void share(PluginCall call) {
        try {
            List<File> files = files(call);
            ArrayList<Uri> uris = new ArrayList<>();
            for (File f : files) uris.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f));
            Intent send = new Intent(uris.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE);
            send.setType(type(files.get(0)));
            if (uris.size() == 1) send.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            else send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            android.content.ClipData clip = android.content.ClipData.newRawUri(null, uris.get(0)); // gives the menu its preview
            for (int i = 1; i < uris.size(); i++) clip.addItem(new android.content.ClipData.Item(uris.get(i)));
            send.setClipData(clip);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(call, Intent.createChooser(send, null), "shared");
        } catch (Exception e) {
            call.reject("share", e);
        }
    }

    @ActivityCallback
    private void shared(PluginCall call, ActivityResult result) {
        if (call != null) call.resolve();
    }

    @PluginMethod
    public void save(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29 && getPermissionState("write") != PermissionState.GRANTED) requestPermissionForAlias("write", call, "saveAnswer");
        else keep(call);
    }

    @PermissionCallback
    private void saveAnswer(PluginCall call) {
        if (getPermissionState("write") == PermissionState.GRANTED) keep(call);
        else call.reject("denied");
    }

    private void keep(PluginCall call) {
        work.execute(() -> {
            try {
                ContentResolver content = getContext().getContentResolver();
                for (File f : files(call)) {
                    boolean video = type(f).startsWith("video");
                    if (Build.VERSION.SDK_INT >= 29) {
                        ContentValues v = new ContentValues();
                        v.put(MediaStore.MediaColumns.DISPLAY_NAME, f.getName());
                        v.put(MediaStore.MediaColumns.MIME_TYPE, type(f));
                        v.put(MediaStore.MediaColumns.RELATIVE_PATH, (video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/Hoptowns");
                        Uri to = content.insert(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                        try (OutputStream out = content.openOutputStream(to)) { copy(f, out); }
                    } else {
                        File dir = new File(Environment.getExternalStoragePublicDirectory(video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES), "Hoptowns");
                        dir.mkdirs();
                        File to = new File(dir, System.currentTimeMillis() + " " + f.getName());
                        try (OutputStream out = new FileOutputStream(to)) { copy(f, out); }
                        MediaScannerConnection.scanFile(getContext(), new String[] { to.getPath() }, null, null);
                    }
                }
                call.resolve();
            } catch (Exception e) {
                call.reject("save", e);
            }
        });
    }

    private static void copy(File f, OutputStream out) throws Exception {
        byte[] b = new byte[65536];
        try (InputStream in = new FileInputStream(f)) { for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n); }
    }

    // ---------- signing in, in the phone's own browser ----------

    private PluginCall signing;
    private boolean left;

    @PluginMethod
    public void signIn(PluginCall call) {
        signing = call;
        left = false;
        getActivity().runOnUiThread(() -> {
            try {
                new CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(getActivity(), Uri.parse(call.getString("url", "")));
            } catch (Exception e) {
                signing = null;
                call.reject("sign-in", e);
            }
        });
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        Uri u = intent.getData();
        if (signing == null || u == null || !"hoptowns".equals(u.getScheme())) return;
        JSObject r = new JSObject();
        r.put("url", u.toString());
        signing.resolve(r);
        signing = null;
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        left = signing != null;
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (signing == null || !left) return;
        PluginCall call = signing;
        // The answer, if there is one, comes just before this; without one they closed the browser
        getBridge().getWebView().postDelayed(() -> { if (signing == call) { signing = null; call.reject("cancelled"); } }, 700);
    }

    // ---------- five more cities: pack01 to pack19, each bought once, so Google Play remembers them ----------

    private BillingClient billing;
    private PluginCall buying;

    private static List<String> packs() {
        List<String> ids = new ArrayList<>();
        for (int i = 1; i <= 19; i++) ids.add(String.format(java.util.Locale.ROOT, "pack%02d", i));
        return ids;
    }

    private void withStore(PluginCall call, Runnable then) {
        if (billing == null) billing = BillingClient.newBuilder(getContext())
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .setListener((result, purchases) -> { PluginCall b = buying; buying = null; if (b != null) answer(b, false); })
            .build();
        if (billing.isReady()) { then.run(); return; }
        billing.startConnection(new BillingClientStateListener() {
            private boolean told;
            @Override public void onBillingSetupFinished(BillingResult r) {
                if (told) return;
                told = true;
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) then.run(); else call.reject("store " + r.getResponseCode());
            }
            @Override public void onBillingServiceDisconnected() {}
        });
    }

    private void owned(PluginCall call, Consumer<Set<String>> then) {
        billing.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(), (r, list) -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject("store " + r.getResponseCode()); return; }
            Set<String> ids = new HashSet<>();
            for (Purchase p : list) {
                if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                ids.addAll(p.getProducts());
                // Google gives the money back after three days if a purchase isn't confirmed
                if (!p.isAcknowledged()) billing.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), done -> {});
            }
            ids.retainAll(new HashSet<>(packs()));
            then.accept(ids);
        });
    }

    private void next(Set<String> mine, Consumer<ProductDetails> then) {
        String id = null;
        for (String p : packs()) if (!mine.contains(p)) { id = p; break; }
        if (id == null) { then.accept(null); return; }
        QueryProductDetailsParams.Product product = QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.INAPP).build();
        billing.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(product)).build(), (r, found) -> {
            List<ProductDetails> list = found.getProductDetailsList();
            then.accept(list.isEmpty() ? null : list.get(0));
        });
    }

    private void answer(PluginCall call, boolean price) {
        owned(call, mine -> {
            JSObject r = new JSObject();
            r.put("packs", mine.size());
            if (!price) { call.resolve(r); return; }
            next(mine, p -> {
                if (p != null && p.getOneTimePurchaseOfferDetails() != null) {
                    ProductDetails.OneTimePurchaseOfferDetails one = p.getOneTimePurchaseOfferDetails();
                    NumberFormat money = NumberFormat.getCurrencyInstance();
                    money.setCurrency(Currency.getInstance(one.getPriceCurrencyCode()));
                    JSArray sums = new JSArray();
                    for (int n = 1; n <= 19; n++) sums.put(money.format(one.getPriceAmountMicros() * n / 1e6));
                    r.put("sums", sums);
                }
                call.resolve(r);
            });
        });
    }

    @PluginMethod
    public void store(PluginCall call) {
        withStore(call, () -> answer(call, true));
    }

    @PluginMethod
    public void restore(PluginCall call) {
        withStore(call, () -> answer(call, false));
    }

    @PluginMethod
    public void buy(PluginCall call) {
        withStore(call, () -> owned(call, mine -> next(mine, p -> {
            if (p == null) { call.reject("nothing to buy"); return; }
            BillingFlowParams.ProductDetailsParams item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p).build();
            buying = call;
            getActivity().runOnUiThread(() -> {
                BillingResult r = billing.launchBillingFlow(getActivity(), BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(item)).build());
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK && buying == call) { buying = null; call.reject("store " + r.getResponseCode()); }
            });
        })));
    }
}
