package io.github.zyu1123.trainsandbox;

import android.content.Context;
import android.os.Environment;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** The browser storage that used to live inside WebView, now kept under Android/data. */
final class StorageFile {
    private static final long LIMIT = 50_000_000L;
    private static final String FILE = "webstorage.json";

    private StorageFile() {}

    static File root(Context context) {
        File external = context.getExternalFilesDir(null);
        if (external == null) {
            external = new File(Environment.getExternalStorageDirectory(), "Android/data/" + context.getPackageName() + "/files");
        }
        return external;
    }

    static File file(Context context) {
        return new File(new File(root(context), "data"), FILE);
    }

    static String read(Context context) {
        File file = file(context);
        if (!file.isFile()) return "";
        try (InputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16_384];
            long total = 0;
            int n;
            while ((n = in.read(buffer)) > 0) {
                total += n;
                if (total > LIMIT) return "";
                out.write(buffer, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (Throwable error) {
            return "";
        }
    }

    static void write(Context context, String text) {
        File file = file(context);
        File dir = file.getParentFile();
        if (dir == null || !dir.isDirectory() && !dir.mkdirs()) return;
        File temp = new File(dir, "." + FILE + "." + UUID.randomUUID() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(temp)) {
            out.write((text == null ? "" : text).getBytes(StandardCharsets.UTF_8));
            out.flush();
            if (!temp.renameTo(file)) {
                //noinspection ResultOfMethodCallIgnored
                file.delete();
                if (!temp.renameTo(file)) temp.delete();
            }
        } catch (Throwable ignored) {
            //noinspection ResultOfMethodCallIgnored
            temp.delete();
        }
    }
}
