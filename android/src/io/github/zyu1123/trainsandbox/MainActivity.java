package io.github.zyu1123.trainsandbox;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.hardware.display.DisplayManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 火车沙盘 for Android.
 *
 * The desktop application is a page (React and three.js) in an Electron window. Here the same page
 * runs in the system WebView, served from the APK's own assets under a private https origin. The
 * Electron shell's job is taken over by the small bridge below: the folder of layouts, the system's
 * "save as" and file pickers, the clipboard, and setting the current picture as the phone's wallpaper.
 * Nothing is loaded from the net; the only permission is the normal SET_WALLPAPER one.
 */
public class MainActivity extends Activity {
    private static final String TAG = "TrainSandbox";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final int PAPER = 0xFFE2D6B8;
    private static final int REQ_SAVE = 9001;
    private static final int REQ_FILES = 9002;
    private static final int REQ_MOVE = 9003;
    private static final int REQ_WALLPAPER = 9004;
    private static final long TOO_LARGE = 20_000_000L;

    private WebView web;
    private LayoutStore store;
    private Handler main;
    private ExecutorService io;
    /** The page is waiting for a file that the system's picker will hand back. */
    private ValueCallback<Uri[]> fileCallback;
    /** Files that the system's "save as" will make, one at a time. */
    private final ArrayDeque<PendingSave> saves = new ArrayDeque<>();
    /** Layouts that another application has asked us to open, waiting for the page to be there. */
    private JSONArray pendingImports;
    private boolean pageReady;
    private boolean moving;
    private long lastBack;
    /** The page has been told to put the table away, and waits for that before its timers stop. */
    private boolean paused;
    private DisplayManager displays;
    private DisplayManager.DisplayListener displayListener;
    private final Runnable safeAreaWatch = new Runnable() {
        private int lastRotation = -1;

        @Override
        public void run() {
            int rotation = getWindowManager().getDefaultDisplay().getRotation();
            if (rotation != lastRotation) {
                lastRotation = rotation;
                sendSafeArea();
            }
            main.postDelayed(this, 400);
        }
    };

    private static final class PendingSave {
        final String name;
        final String mime;
        final String text;

        PendingSave(String name, String mime, String text) {
            this.name = name;
            this.mime = mime;
            this.text = text;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // The sandbox wants the room; the clock of the phone can stay out of it.
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN, WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().setBackgroundDrawable(new ColorDrawable(PAPER));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams cutout = getWindow().getAttributes();
            cutout.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(cutout);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getWindow().setNavigationBarColor(PAPER);
        }
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        main = new Handler(Looper.getMainLooper());
        displays = (DisplayManager) getSystemService(DISPLAY_SERVICE);
        displayListener = new DisplayManager.DisplayListener() {
            @Override
            public void onDisplayAdded(int displayId) {
            }

            @Override
            public void onDisplayRemoved(int displayId) {
            }

            @Override
            public void onDisplayChanged(int displayId) {
                // A 180-degree flip keeps the landscape size, so no resize event reaches the page.
                main.postDelayed(MainActivity.this::sendSafeArea, 80);
                main.postDelayed(MainActivity.this::sendSafeArea, 400);
            }
        };
        displays.registerDisplayListener(displayListener, main);
        io = Executors.newSingleThreadExecutor();
        store = new LayoutStore(this);
        web = createWebView();
        setContentView(web);
        goFullBleed();
        handleIntent(getIntent());
        web.loadUrl(START);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView createWebView() {
        WebView view = new WebView(this);
        view.setBackgroundColor(PAPER);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) settings.setSafeBrowsingEnabled(false);
        view.setVerticalScrollBarEnabled(false);
        view.setHorizontalScrollBarEnabled(false);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.addJavascriptInterface(new Bridge(), "AndroidBridge");
        view.setWebViewClient(new PageClient());
        view.setWebChromeClient(new PageChrome());
        WebView.setWebContentsDebuggingEnabled(false);
        return view;
    }

    // ---- serving the page from the APK ----------------------------------------------------

    private static final Map<String, String> TYPES = new HashMap<>();

    static {
        TYPES.put("html", "text/html");
        TYPES.put("js", "text/javascript");
        TYPES.put("mjs", "text/javascript");
        TYPES.put("css", "text/css");
        TYPES.put("json", "application/json");
        TYPES.put("md", "text/plain");
        TYPES.put("txt", "text/plain");
        TYPES.put("csv", "text/csv");
        TYPES.put("woff", "font/woff");
        TYPES.put("woff2", "font/woff2");
        TYPES.put("ttf", "font/ttf");
        TYPES.put("png", "image/png");
        TYPES.put("jpg", "image/jpeg");
        TYPES.put("jpeg", "image/jpeg");
        TYPES.put("webp", "image/webp");
        TYPES.put("svg", "image/svg+xml");
        TYPES.put("ico", "image/x-icon");
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse asset(String path) {
        if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
        while (path.startsWith("/")) path = path.substring(1);
        if (path.contains("..")) return notFound();
        int dot = path.lastIndexOf('.');
        String extension = dot >= 0 ? path.substring(dot + 1).toLowerCase(java.util.Locale.ROOT) : "";
        String mime = TYPES.get(extension);
        if (mime == null) mime = "application/octet-stream";
        boolean text = mime.startsWith("text/") || mime.endsWith("javascript") || mime.endsWith("json") || mime.endsWith("xml");
        try {
            InputStream in = getAssets().open("www/" + path);
            WebResourceResponse response = new WebResourceResponse(mime, text ? "utf-8" : null, in);
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            response.setResponseHeaders(headers);
            return response;
        } catch (IOException e) {
            return notFound();
        }
    }

    private final class PageClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost())) return notFound();
            return asset(uri.getPath());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            // The page is a closed world: it leads nowhere but to its own files.
            return !("https".equals(uri.getScheme()) && HOST.equals(uri.getHost()));
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            pageReady = false;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            pageReady = true;
            flushImports();
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            Log.w(TAG, "the drawing process is gone; starting it again");
            if (web != null) {
                web.destroy();
                web = null;
            }
            recreate();
            return true;
        }
    }

    private final class PageChrome extends WebChromeClient {
        @Override
        public boolean onConsoleMessage(android.webkit.ConsoleMessage message) {
            if (message.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) {
                Log.w(TAG, message.message() + " (" + message.sourceId() + ":" + message.lineNumber() + ")");
            }
            return true;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(null);
                fileCallback = null;
            }
            fileCallback = callback;
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"});
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try {
                startActivityForResult(intent, REQ_FILES);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                callback.onReceiveValue(null);
                toast("系统没有文件选择界面");
                return false;
            }
            return true;
        }
    }

    // ---- what the page can ask the shell to do ---------------------------------------------

    private final class Bridge {
        @JavascriptInterface
        public void safeArea() {
            main.post(MainActivity.this::sendSafeArea);
        }

        @JavascriptInterface
        public String readFolder() {
            return store.readJson();
        }

        @JavascriptInterface
        public String writeLayout(String name, String text, String old) {
            String before = old == null || old.isEmpty() ? null : old;
            return store.write(name, text, before);
        }

        @JavascriptInterface
        public boolean removeLayout(String name) {
            return store.remove(name);
        }

        @JavascriptInterface
        public void moveFolder() {
            main.post(() -> {
                if (moving) return;
                moving = true;
                startMovePicker();
            });
        }

        @JavascriptInterface
        public void showFolder() {
            main.post(MainActivity.this::showFolderInfo);
        }

        @JavascriptInterface
        public boolean saveFile(String name, String mime, String text) {
            if (name == null || text == null) return false;
            main.post(() -> {
                saves.addLast(new PendingSave(name, mime, text));
                if (saves.size() == 1) startSave();
            });
            return true;
        }

        @JavascriptInterface
        public boolean createLiveWallpaper(final String view) {
            if (!"cab".equals(view) && !"beside".equals(view) && !"table".equals(view)) return false;
            getSharedPreferences("train-sandbox-wallpaper", MODE_PRIVATE).edit().putString("view", view).apply();
            main.post(() -> openLiveWallpaperInstaller());
            return true;
        }

        @JavascriptInterface
        public boolean setWallpaper(final String which, final String image) {
            if (image == null || image.isEmpty()) return false;
            if (io == null) return false;
            final boolean lock = "lock".equals(which);
            io.execute(() -> {
                final byte[] bytes;
                try {
                    String encoded = image;
                    int comma = encoded.indexOf(',');
                    if (comma >= 0) encoded = encoded.substring(comma + 1);
                    bytes = Base64.decode(encoded, Base64.DEFAULT);
                } catch (Throwable error) {
                    Log.w(TAG, "setWallpaper decode", error);
                    main.post(() -> toast("壁纸图片生成失败"));
                    return;
                }
                // ColorOS silently ignores a lock-only write; its own picker is the reliable way there.
                if (lock && isOppoFamily()) {
                    main.post(() -> openWallpaperPicker(bytes, true));
                    return;
                }
                Bitmap bitmap = null;
                try {
                    bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                    if (bitmap == null) {
                        main.post(() -> toast("壁纸图片生成失败"));
                        return;
                    }
                    WallpaperManager manager = WallpaperManager.getInstance(getApplicationContext());
                    int flag = lock ? WallpaperManager.FLAG_LOCK : WallpaperManager.FLAG_SYSTEM;
                    int before = -1;
                    try {
                        before = manager.getWallpaperId(flag);
                    } catch (Throwable ignored) {
                        // the write itself is what matters
                    }
                    manager.setBitmap(bitmap, null, true, flag);
                    int after = -1;
                    try {
                        after = manager.getWallpaperId(flag);
                    } catch (Throwable ignored) {
                        // fall through and trust the call
                    }
                    if (after > 0 && after != before) {
                        main.post(() -> toast(lock ? "锁屏壁纸已设置" : "桌面壁纸已设置"));
                    } else {
                        main.post(() -> openWallpaperPicker(bytes, lock));
                    }
                } catch (Throwable error) {
                    Log.w(TAG, "setWallpaper", error);
                    main.post(() -> openWallpaperPicker(bytes, lock));
                } finally {
                    if (bitmap != null) bitmap.recycle();
                }
            });
            return true;
        }

        @JavascriptInterface
        public void exitApp() {
            main.post(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) finishAndRemoveTask();
                else finish();
            });
        }

        @JavascriptInterface
        public boolean clipboard(String text) {
            try {
                ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (clipboard == null) return false;
                clipboard.setPrimaryClip(ClipData.newPlainText("火车沙盘", text == null ? "" : text));
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }
    }

    // ---- the folder picker, and "where are they kept" --------------------------------------

    private void startMovePicker() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try {
            startActivityForResult(intent, REQ_MOVE);
        } catch (ActivityNotFoundException e) {
            moving = false;
            resolveMove(null);
            toast("系统没有文件夹选择界面");
        }
    }

    private void resolveMove(JSONObject moved) {
        String argument = moved == null ? "null" : moved.toString();
        if (web != null) {
            web.evaluateJavascript(
                    "(function(v){var r=window.__androidMoveResolve;window.__androidMoveResolve=null;if(r)r(v);})(" + argument + ");",
                    null);
        }
    }

    private void showFolderInfo() {
        if (isFinishing() || isDestroyed()) return;
        String path = store.currentPath();
        new AlertDialog.Builder(this)
                .setTitle("布局文件夹")
                .setMessage("布局保存在：\n" + path + "\n\n按“更改位置”可以把它们搬到你在系统里选的文件夹。")
                .setPositiveButton("复制路径", (dialog, which) -> {
                    try {
                        ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                        if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText("火车沙盘", path));
                        toast("路径复制好了");
                    } catch (Throwable ignored) {
                        /* nothing more to do */
                    }
                })
                .setNegativeButton("关闭", null)
                .show();
    }

    // ---- saving a text through the system's "save as" --------------------------------------

    private void startSave() {
        PendingSave save = saves.peekFirst();
        if (save == null) return;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(save.mime == null || save.mime.isEmpty() ? "application/octet-stream" : save.mime);
        intent.putExtra(Intent.EXTRA_TITLE, save.name);
        try {
            startActivityForResult(intent, REQ_SAVE);
        } catch (ActivityNotFoundException e) {
            saves.pollFirst();
            toast("系统没有文件保存界面");
            startSave();
        }
    }

    private void finishSave(int resultCode, Intent data) {
        PendingSave save = saves.pollFirst();
        if (save == null) return;
        if (resultCode == RESULT_OK && data != null && data.getData() != null) {
            Uri uri = data.getData();
            io.execute(() -> {
                boolean ok = false;
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    if (out != null) {
                        out.write(save.text.getBytes(StandardCharsets.UTF_8));
                        out.flush();
                        ok = true;
                    }
                } catch (Throwable ignored) {
                    /* told below */
                }
                boolean done = ok;
                main.post(() -> toast(done ? "已保存：" + save.name : "没能保存，再试一次"));
            });
        }
        if (!saves.isEmpty()) main.post(this::startSave);
    }

    // ---- layouts opened from another application -------------------------------------------

    private void handleIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (action == null) return;
        List<Uri> uris = new ArrayList<>();
        String sharedText = null;
        if (Intent.ACTION_VIEW.equals(action)) {
            if (intent.getData() != null) uris.add(intent.getData());
        } else if (Intent.ACTION_SEND.equals(action)) {
            Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (stream != null) uris.add(stream);
            else if (intent.getCharSequenceExtra(Intent.EXTRA_TEXT) != null) sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> streams = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (streams != null) uris.addAll(streams);
        } else {
            return;
        }
        if (uris.isEmpty() && (sharedText == null || sharedText.isEmpty())) return;
        // It has been taken in; a fresh start must not take it in again.
        setIntent(new Intent());
        final String text = sharedText;
        io.execute(() -> {
            JSONArray files = new JSONArray();
            for (Uri uri : uris) {
                String content = readContent(uri);
                if (content == null) continue;
                try {
                    JSONObject file = new JSONObject();
                    file.put("name", nameOf(uri));
                    file.put("text", content);
                    files.put(file);
                } catch (Throwable ignored) {
                    /* not one of ours */
                }
            }
            if (text != null && !text.isEmpty() && files.length() == 0) {
                try {
                    JSONObject file = new JSONObject();
                    file.put("name", "分享的布局.json");
                    file.put("text", text.length() > TOO_LARGE ? text.substring(0, (int) TOO_LARGE) : text);
                    files.put(file);
                } catch (Throwable ignored) {
                    /* not one of ours */
                }
            }
            if (files.length() == 0) return;
            main.post(() -> queueImports(files));
        });
    }

    private String readContent(Uri uri) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16_384];
            long total = 0;
            int n;
            while ((n = in.read(buffer)) > 0) {
                total += n;
                if (total > TOO_LARGE) return null;
                out.write(buffer, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (Throwable e) {
            return null;
        }
    }

    private String nameOf(Uri uri) {
        String name = null;
        Cursor cursor = null;
        try {
            cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (cursor != null && cursor.moveToFirst()) name = cursor.getString(0);
        } catch (Throwable ignored) {
            /* fall back to the last part of the address */
        } finally {
            if (cursor != null) cursor.close();
        }
        if (name == null || name.isEmpty()) name = uri.getLastPathSegment();
        if (name == null || name.isEmpty()) name = "布局.json";
        return name;
    }

    private void queueImports(JSONArray files) {
        try {
            if (pendingImports == null) pendingImports = new JSONArray();
            for (int i = 0; i < files.length(); i++) pendingImports.put(files.get(i));
        } catch (Throwable ignored) {
            return;
        }
        flushImports();
    }

    private void flushImports() {
        if (!pageReady || pendingImports == null || pendingImports.length() == 0 || web == null) return;
        JSONArray files = pendingImports;
        pendingImports = null;
        String js = "(function(f){if(typeof window.__androidImport==='function')window.__androidImport(f);})(" + files.toString() + ");";
        web.evaluateJavascript(js, null);
    }

    // ---- the system's answers --------------------------------------------------------------

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILES) {
            if (fileCallback == null) return;
            Uri[] picked = null;
            if (resultCode == RESULT_OK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null && clip.getItemCount() > 0) {
                    List<Uri> uris = new ArrayList<>();
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        Uri uri = clip.getItemAt(i).getUri();
                        if (uri != null) uris.add(uri);
                    }
                    picked = uris.toArray(new Uri[0]);
                } else if (data.getData() != null) {
                    picked = new Uri[]{data.getData()};
                }
            }
            ValueCallback<Uri[]> callback = fileCallback;
            fileCallback = null;
            callback.onReceiveValue(picked);
        } else if (requestCode == REQ_SAVE) {
            finishSave(resultCode, data);
        } else if (requestCode == REQ_MOVE) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                moving = false;
                resolveMove(null);
                return;
            }
            Uri tree = data.getData();
            try {
                getContentResolver().takePersistableUriPermission(tree,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (Throwable e) {
                moving = false;
                try {
                    JSONObject trouble = new JSONObject();
                    trouble.put("trouble", "这个文件夹不能让程序一直使用");
                    resolveMove(trouble);
                } catch (Throwable ignored) {
                    resolveMove(null);
                }
                return;
            }
            io.execute(() -> {
                JSONObject moved = store.moveTo(tree);
                main.post(() -> {
                    moving = false;
                    resolveMove(moved);
                });
            });
        }
    }

    // ---- the life of the activity ----------------------------------------------------------

    /** Send the current display-cutout insets to the page, in CSS pixels by way of its own width. */
    private static boolean isOppoFamily() {
        String maker = (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(java.util.Locale.ROOT);
        return maker.contains("oppo") || maker.contains("realme") || maker.contains("oneplus");
    }

    private void sendSafeArea() {
        int left = 0, top = 0, right = 0, bottom = 0;
        if (isOppoFamily() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowInsets insets = getWindow().getDecorView().getRootWindowInsets();
            DisplayCutout cutout = insets == null ? null : insets.getDisplayCutout();
            if (cutout != null) {
                left = cutout.getSafeInsetLeft();
                top = cutout.getSafeInsetTop();
                right = cutout.getSafeInsetRight();
                bottom = cutout.getSafeInsetBottom();
            }
        }
        DisplayMetrics metrics = new DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(metrics);
        String js = "window.__applySafeArea && window.__applySafeArea({left:" + left + ",top:" + top
            + ",right:" + right + ",bottom:" + bottom + ",width:" + metrics.widthPixels + "})";
        if (web != null) web.evaluateJavascript(js, null);
    }

    /** The simulation runs behind the notch and the system bars; the page keeps its own UI clear. */
    private void goFullBleed() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController bars = window.getInsetsController();
            if (bars != null) {
                bars.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            );
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) goFullBleed();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        main.postDelayed(this::sendSafeArea, 80);
        main.postDelayed(this::sendSafeArea, 400);
    }

    @Override
    protected void onResume() {
        super.onResume();
        paused = false;
        if (web != null) {
            web.onResume();
            web.resumeTimers();
        }
        main.removeCallbacks(safeAreaWatch);
        safeAreaWatch.run();
    }

    @Override
    protected void onPause() {
        paused = true;
        main.removeCallbacks(safeAreaWatch);
        if (web != null) {
            // The table and where the trains had got to are written down when the page goes away.
            // Let that finish before the timers stop, or it may never be run.
            web.evaluateJavascript("window.dispatchEvent(new Event('pagehide'));", value -> {
                if (paused && web != null) {
                    web.onPause();
                    web.pauseTimers();
                }
            });
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (displays != null && displayListener != null) displays.unregisterDisplayListener(displayListener);
        if (web != null) {
            web.removeJavascriptInterface("AndroidBridge");
            web.destroy();
            web = null;
        }
        if (main != null) main.removeCallbacksAndMessages(null);
        if (io != null) io.shutdownNow();
        super.onDestroy();
    }

    @SuppressLint("GestureBackNavigation")
    @Override
    public void onBackPressed() {
        // Back first means "put it down / close the drawer", as Esc does on a computer.
        if (web != null) {
            long now = SystemClock.elapsedRealtime();
            if (now - lastBack < 1500) {
                super.onBackPressed();
                return;
            }
            lastBack = now;
            web.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));", null);
            toast("再按一次退出");
        } else {
            super.onBackPressed();
        }
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }
    /** Ask the system's live-wallpaper preview/installer to take this service. */
    private void openLiveWallpaperInstaller() {
        ComponentName component = new ComponentName(this, TrainWallpaperService.class);
        Intent intent = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
        intent.putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, component);
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException first) {
            try {
                startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
            } catch (ActivityNotFoundException second) {
                toast("系统没有实时壁纸安装器");
            }
        }
    }

    /** Let the system's own wallpaper cropper apply the generated picture. */
    private void openWallpaperPicker(byte[] image, boolean lock) {
        try {
            File file = new File(getCacheDir(), "train-wallpaper.jpg");
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(image);
            }
            WallpaperProvider.install(file);
            Uri uri = new Uri.Builder()
                .scheme("content")
                .authority(WallpaperProvider.AUTHORITY)
                .appendPath("current")
                .build();
            Intent intent = WallpaperManager.getInstance(this).getCropAndSetWallpaperIntent(uri);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newUri(getContentResolver(), "火车沙盘壁纸", uri));
            startActivityForResult(intent, REQ_WALLPAPER);
            toast(lock ? "请在系统壁纸界面选择“锁屏”" : "请在系统壁纸界面确认设置");
        } catch (Throwable error) {
            Log.w(TAG, "open wallpaper picker", error);
            toast("无法打开系统壁纸界面");
        }
    }

}
