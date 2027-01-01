package io.github.zyu1123.trainsandbox;

import android.content.Context;
import android.webkit.JavascriptInterface;

/** The parts of the Android bridge that the live wallpaper page needs to share the app's storage. */
final class StorageBridge {
    private final Context context;

    StorageBridge(Context context) {
        this.context = context.getApplicationContext();
    }

    @JavascriptInterface
    public String storageRead() {
        return StorageFile.read(context);
    }

    @JavascriptInterface
    public void storageWrite(String text) {
        StorageFile.write(context, text);
    }
}
