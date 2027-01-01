package io.github.zyu1123.trainsandbox;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Serves one generated picture to the system wallpaper cropper, and nothing else. */
public class WallpaperProvider extends ContentProvider {
    public static final String AUTHORITY = "io.github.zyu1123.trainsandbox.wallpaper";
    private static File picture;

    public static void install(File file) {
        picture = file;
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        if (projection == null) projection = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor cursor = new MatrixCursor(projection, 1);
        Object[] row = new Object[projection.length];
        for (int i = 0; i < projection.length; i++) {
            if (OpenableColumns.DISPLAY_NAME.equals(projection[i])) row[i] = "火车沙盘壁纸.jpg";
            else if (OpenableColumns.SIZE.equals(projection[i])) row[i] = picture == null ? 0 : picture.length();
        }
        cursor.addRow(row);
        return cursor;
    }

    @Override
    public String getType(Uri uri) {
        return "image/jpeg";
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        return 0;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (picture == null || !picture.exists()) throw new FileNotFoundException("no wallpaper picture");
        return ParcelFileDescriptor.open(picture, ParcelFileDescriptor.MODE_READ_ONLY);
    }
}
