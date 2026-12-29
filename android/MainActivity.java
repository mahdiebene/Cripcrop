package com.mahdiebene.cripcrop;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.widget.FrameLayout;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final int OPEN = 10, SAVE = 11;
    private WebView game;
    private ValueCallback<Uri[]> fileChoice;
    private String saveData;
    private volatile boolean immersive;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        immersive = getPreferences(MODE_PRIVATE).getBoolean("fullscreen", true);
        game = new WebView(this);
        FrameLayout host = new FrameLayout(this);
        host.addView(game, new FrameLayout.LayoutParams(-1, -1));
        setContentView(host);
        game.setBackgroundColor(0xff56965a);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setLongClickable(false);
        game.setOnLongClickListener(view -> true);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            host.setOnApplyWindowInsetsListener((view, wi) -> {
                Insets in = wi.getInsets(WindowInsets.Type.displayCutout() | WindowInsets.Type.systemBars());
                view.setPadding(in.left, in.top, in.right, in.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setTextZoom(100);
        game.setWebViewClient(new LocalAssets());
        game.setWebChromeClient(new Files());
        game.addJavascriptInterface(new GameActions(), "CripcropApp");
        game.loadUrl(ORIGIN + "index.html");
    }

    // Same-origin HTTPS path for module scripts and storage. Nothing is
    // fetched over the network, including on first run.
    private final class LocalAssets extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return !(ORIGIN + "index.html").equals(req.getUrl().toString());
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            String url = req.getUrl().toString();
            if (req.getMethod().equals("GET") && url.startsWith(ORIGIN)) {
                String path = url.substring(ORIGIN.length());
                if (path.matches("(?:assets/|licenses/)?[a-zA-Z0-9_.-]+") && !path.contains("..")) {
                    String type = path.endsWith(".html") ? "text/html" :
                            path.endsWith(".js") ? "text/javascript" :
                            path.endsWith(".css") ? "text/css" :
                            path.endsWith(".png") ? "image/png" :
                            path.endsWith(".woff2") ? "font/woff2" :
                            path.endsWith(".woff") ? "font/woff" :
                            path.endsWith(".webmanifest") ? "application/manifest+json" : "text/plain";
                    try {
                        return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                                200, "OK", Collections.singletonMap("Cache-Control","no-store"),
                                getAssets().open(path));
                    } catch (IOException ignored) { }
                }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, null);
        }
    }

    private final class GameActions {
        @JavascriptInterface public boolean isImmersive() { return immersive; }
        @JavascriptInterface public void immersive(boolean value) {
            immersive = value;
            runOnUiThread(() -> {
                getPreferences(MODE_PRIVATE).edit().putBoolean("fullscreen", value).apply();
                applyDisplay();
            });
        }
        @JavascriptInterface public void exportSave(String data) {
            if (data == null || !data.startsWith("{") || data.length() > 12000000) return;
            runOnUiThread(() -> {
                if (saveData != null) return;
                saveData = data;
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json").putExtra(Intent.EXTRA_TITLE, "Cripcrop.json");
                try { startActivityForResult(save, SAVE); }
                catch (ActivityNotFoundException e) { saveData = null; message("No file picker available"); }
            });
        }
    }

    private final class Files extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                   FileChooserParams params) {
            if (fileChoice != null) fileChoice.onReceiveValue(null);
            fileChoice = callback;
            String type = "application/json";
            for (String option : params.getAcceptTypes()) if (option.startsWith("audio/")) type = "audio/*";
            Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType(type)
                    .addCategory(Intent.CATEGORY_OPENABLE);
            try { startActivityForResult(open, OPEN); }
            catch (ActivityNotFoundException e) {
                callback.onReceiveValue(null);
                fileChoice = null;
                message("No file picker available");
            }
            return true;
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        Uri uri = result == RESULT_OK && intent != null ? intent.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN && fileChoice != null) {
            fileChoice.onReceiveValue(uri == null ? null : new Uri[]{uri});
            fileChoice = null;
        } else if (request == SAVE) {
            String data = saveData;
            saveData = null;
            if (uri == null || data == null) return;
            final Uri target = uri;
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(data.getBytes(StandardCharsets.UTF_8));
                } catch (IOException | SecurityException e) {
                    runOnUiThread(() -> message("Could not export save"));
                    return;
                }
                runOnUiThread(() -> message("Save exported"));
            }).start();
        }
    }
    private void message(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }
    private void applyDisplay() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (immersive) bars.hide(WindowInsets.Type.systemBars());
            else bars.show(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(immersive ?
                    View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : View.SYSTEM_UI_FLAG_VISIBLE);
        }
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) applyDisplay();
    }
    @Override public void onBackPressed() {
        game.evaluateJavascript("window.cripcropBack ? window.cripcropBack() : false",
                handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
    }
    @Override protected void onPause() {
        game.evaluateJavascript("window.dispatchEvent(new Event('blur'))", null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.onResume();
        game.evaluateJavascript("window.dispatchEvent(new Event('focus'))", null);
    }
    @Override protected void onDestroy() {
        game.removeJavascriptInterface("CripcropApp");
        game.destroy();
        super.onDestroy();
    }
}
