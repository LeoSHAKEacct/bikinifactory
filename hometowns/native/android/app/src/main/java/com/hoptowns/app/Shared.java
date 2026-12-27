package com.hoptowns.app;

import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract.Document;
import android.provider.OpenableColumns;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;

/** Hands the finished files to other apps. For a video it also has a picture, so the phone's share menu shows the video and not a file icon. */
public class Shared extends FileProvider {

    private boolean video(Uri uri) {
        String type = getType(uri);
        return type != null && type.startsWith("video/");
    }

    @Override
    public String[] getStreamTypes(Uri uri, String filter) {
        if (video(uri) && ("image/*".equals(filter) || "image/jpeg".equals(filter))) return new String[] { "image/jpeg" };
        return super.getStreamTypes(uri, filter);
    }

    @Override
    public Cursor query(Uri uri, String[] columns, String where, String[] with, String order) {
        if (!video(uri)) return super.query(uri, columns, where, with, order);
        if (columns == null) columns = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE, Document.COLUMN_FLAGS };
        Object[] row = new Object[columns.length];
        try (Cursor c = super.query(uri, null, null, null, null)) {
            boolean one = c != null && c.moveToFirst();
            for (int i = 0; i < columns.length; i++) {
                int at = one ? c.getColumnIndex(columns[i]) : -1;
                if (Document.COLUMN_FLAGS.equals(columns[i])) row[i] = Document.FLAG_SUPPORTS_THUMBNAIL;
                else if (at >= 0) row[i] = OpenableColumns.SIZE.equals(columns[i]) ? (Object) c.getLong(at) : c.getString(at);
            }
        }
        MatrixCursor answer = new MatrixCursor(columns, 1);
        answer.addRow(row);
        return answer;
    }

    @Override
    public AssetFileDescriptor openTypedAssetFile(Uri uri, String type, Bundle options) throws FileNotFoundException {
        return openTypedAssetFile(uri, type, options, null);
    }

    @Override
    public AssetFileDescriptor openTypedAssetFile(Uri uri, String type, Bundle options, CancellationSignal signal) throws FileNotFoundException {
        if (!video(uri) || type == null || !type.startsWith("image/")) return super.openTypedAssetFile(uri, type, options, signal);
        File picture = new File(getContext().getCacheDir(), "preview.jpg");
        try (MediaMetadataRetriever film = new MediaMetadataRetriever(); ParcelFileDescriptor file = openFile(uri, "r")) {
            film.setDataSource(file.getFileDescriptor());
            long end = Long.parseLong(film.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
            // The end, where the whole route and the numbers are on the map
            Bitmap b = film.getFrameAtTime(Math.max(0, end - 500) * 1000);
            float k = 900f / Math.max(b.getWidth(), b.getHeight());
            if (k < 1) b = Bitmap.createScaledBitmap(b, Math.round(b.getWidth() * k), Math.round(b.getHeight() * k), true);
            try (FileOutputStream out = new FileOutputStream(picture)) { b.compress(Bitmap.CompressFormat.JPEG, 85, out); }
        } catch (Exception e) {
            throw new FileNotFoundException("no picture");
        }
        return new AssetFileDescriptor(ParcelFileDescriptor.open(picture, ParcelFileDescriptor.MODE_READ_ONLY), 0, AssetFileDescriptor.UNKNOWN_LENGTH);
    }
}
