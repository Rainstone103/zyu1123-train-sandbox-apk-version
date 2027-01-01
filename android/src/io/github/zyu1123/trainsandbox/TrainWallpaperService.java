package io.github.zyu1123.trainsandbox;

import android.app.Presentation;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.net.Uri;
import android.os.Bundle;
import android.service.wallpaper.WallpaperService;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.SurfaceHolder;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * The live wallpaper holds one WebView through a private VirtualDisplay. Android's wallpaper API only
 * gives an Engine a Surface, not a window, so a Presentation is what gives the WebView a real window
 * (and a WebGL pipeline). The page itself is the single fixed title scene; it does not switch samples.
 */
public class TrainWallpaperService extends WallpaperService {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final String PREFS = "train-sandbox-wallpaper";
    private static final String VIEW = "view";
    private static final String FPS = "fps";
    private static final String QUALITY = "quality";
    private static final int PAPER = 0xFFE2D6B8;

    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html");
        TYPES.put("js", "text/javascript");
        TYPES.put("mjs", "text/javascript");
        TYPES.put("css", "text/css");
        TYPES.put("json", "application/json");
        TYPES.put("md", "text/plain");
        TYPES.put("txt", "text/plain");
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

    @Override
    public Engine onCreateEngine() {
        return new SceneEngine();
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse asset(String path) {
        if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
        while (path.startsWith("/")) path = path.substring(1);
        if (path.contains("..")) return notFound();
        int dot = path.lastIndexOf('.');
        String extension = dot >= 0 ? path.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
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

    private final class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost())) return notFound();
            return asset(uri.getPath());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            return !("https".equals(uri.getScheme()) && HOST.equals(uri.getHost()));
        }
    }

    private final class SceneEngine extends Engine {
        private WebView web;
        private DisplayManager displays;
        private VirtualDisplay virtualDisplay;
        private Presentation presentation;
        private SharedPreferences preferences;
        private SharedPreferences.OnSharedPreferenceChangeListener preferenceListener;
        private int shownWidth;
        private int shownHeight;
        private boolean visible;
        private boolean loaded;
        private boolean viewDirty;

        @Override
        public void onCreate(SurfaceHolder surfaceHolder) {
            super.onCreate(surfaceHolder);
            setTouchEventsEnabled(false);
            displays = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
            web = new WebView(TrainWallpaperService.this);
            web.setBackgroundColor(PAPER);
            web.setVerticalScrollBarEnabled(false);
            web.setHorizontalScrollBarEnabled(false);
            web.setOverScrollMode(View.OVER_SCROLL_NEVER);
            web.setFocusable(false);
            web.setLongClickable(false);
            WebSettings settings = web.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(true);
            settings.setSupportZoom(false);
            settings.setBuiltInZoomControls(false);
            settings.setDisplayZoomControls(false);
            settings.setUseWideViewPort(true);
            settings.setLoadWithOverviewMode(true);
            settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            settings.setJavaScriptCanOpenWindowsAutomatically(false);
            settings.setSupportMultipleWindows(false);
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) settings.setSafeBrowsingEnabled(false);
            web.setWebViewClient(new AssetClient());
            web.addJavascriptInterface(new StorageBridge(TrainWallpaperService.this), "AndroidBridge");
            preferences = getSharedPreferences(PREFS, MODE_PRIVATE);
            preferenceListener = (shared, key) -> {
                if (!VIEW.equals(key) && !FPS.equals(key) && !QUALITY.equals(key)) return;
                viewDirty = true;
                if (web != null && web.getParent() != null) loadScene();
            };
            preferences.registerOnSharedPreferenceChangeListener(preferenceListener);
        }

        private String chosenView() {
            String view = preferences.getString(VIEW, "beside");
            if (!"cab".equals(view) && !"beside".equals(view) && !"table".equals(view)) view = "beside";
            return view;
        }

        private String chosenFps() {
            String fps = preferences.getString(FPS, "max");
            if (!"5".equals(fps) && !"15".equals(fps) && !"20".equals(fps) && !"30".equals(fps) && !"60".equals(fps) && !"max".equals(fps)) fps = "max";
            return fps;
        }

        private String chosenQuality() {
            String quality = preferences.getString(QUALITY, "fine");
            if (!"rough".equals(quality) && !"fine".equals(quality)) quality = "fine";
            return quality;
        }

        private int maxRefreshRate() {
            try {
                WindowManager windows = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
                Display display = windows.getDefaultDisplay();
                float best = display.getMode().getRefreshRate();
                Display.Mode[] modes = display.getSupportedModes();
                if (modes != null) for (Display.Mode mode : modes) best = Math.max(best, mode.getRefreshRate());
                return Math.max(1, Math.round(best));
            } catch (Throwable error) {
                return 60;
            }
        }

        private boolean nativeOnly() {
            try {
                File root = getExternalFilesDir(null);
                return root != null && new File(new File(root, "test"), "don't load mod.lst").isFile();
            } catch (Throwable ignored) {
                return false;
            }
        }

        private void loadScene() {
            if (web == null) return;
            loaded = true;
            viewDirty = false;
            if (nativeOnly()) {
                // Native-only mode disables the live-wallpaper mod as well.
                web.loadDataWithBaseURL(null, "<html><body style=\"margin:0;background:#e2d6b8\"></body></html>", "text/html", "utf-8", null);
                return;
            }
            web.loadUrl(START + "?wallpaper=1&view=" + Uri.encode(chosenView())
                + "&fps=" + Uri.encode(chosenFps())
                + "&quality=" + Uri.encode(chosenQuality())
                + "&maxfps=" + maxRefreshRate());
        }

        private void ensureDisplay() {
            if (web == null || displays == null) return;
            SurfaceHolder holder = getSurfaceHolder();
            if (holder == null || !holder.getSurface().isValid()) return;
            WindowManager windows = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
            DisplayMetrics metrics = new DisplayMetrics();
            windows.getDefaultDisplay().getRealMetrics(metrics);
            int width = metrics.widthPixels;
            int height = metrics.heightPixels;
            if (width <= 0 || height <= 0) return;
            if (width == shownWidth && height == shownHeight && virtualDisplay != null) return;
            releaseDisplay();
            shownWidth = width;
            shownHeight = height;
            virtualDisplay = displays.createVirtualDisplay(
                "TrainWallpaperScene",
                width,
                height,
                metrics.densityDpi,
                holder.getSurface(),
                DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY | DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION
            );
            if (virtualDisplay == null || virtualDisplay.getDisplay() == null) {
                releaseDisplay();
                return;
            }
            presentation = new Presentation(TrainWallpaperService.this, virtualDisplay.getDisplay()) {
                @Override
                protected void onCreate(Bundle savedInstanceState) {
                    super.onCreate(savedInstanceState);
                    getWindow().setBackgroundDrawable(new ColorDrawable(Color.rgb(0xE2, 0xD6, 0xB8)));
                    FrameLayout container = new FrameLayout(getContext());
                    container.setBackgroundColor(PAPER);
                    if (web != null) {
                        if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
                        container.addView(web, new FrameLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                    }
                    setContentView(container);
                }
            };
            try {
                presentation.show();
                if (!loaded) {
                    loaded = true;
                    web.post(this::loadScene);
                } else if (viewDirty) {
                    viewDirty = false;
                    web.post(this::loadScene);
                }
            } catch (Throwable error) {
                releaseDisplay();
            }
        }

        private void releaseDisplay() {
            if (web != null && web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
            if (presentation != null) {
                try {
                    presentation.dismiss();
                } catch (Throwable ignored) {
                    // already gone
                }
                presentation = null;
            }
            if (virtualDisplay != null) {
                virtualDisplay.release();
                virtualDisplay = null;
            }
            shownWidth = 0;
            shownHeight = 0;
        }

        @Override
        public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            ensureDisplay();
        }

        @Override
        public void onSurfaceCreated(SurfaceHolder holder) {
            super.onSurfaceCreated(holder);
            ensureDisplay();
        }

        @Override
        public void onSurfaceDestroyed(SurfaceHolder holder) {
            super.onSurfaceDestroyed(holder);
            visible = false;
            if (web != null) web.onPause();
            releaseDisplay();
        }

        @Override
        public void onVisibilityChanged(boolean visible) {
            super.onVisibilityChanged(visible);
            this.visible = visible;
            if (web == null) return;
            if (visible) {
                web.onResume();
                web.resumeTimers();
                ensureDisplay();
            } else {
                web.onPause();
            }
        }

        @Override
        public void onDestroy() {
            visible = false;
            if (preferences != null && preferenceListener != null) {
                preferences.unregisterOnSharedPreferenceChangeListener(preferenceListener);
            }
            releaseDisplay();
            if (web != null) {
                web.stopLoading();
                web.onPause();
                web.destroy();
                web = null;
            }
            super.onDestroy();
        }
    }
}
