package pl.mangocoast;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import java.io.IOException;
import java.util.*;

/** Pelnoekranowa powloka: gra z assets/ podawana lokalnie, bez uprawnienia do internetu. */
public class Main extends Activity {
    private static final String HOST = "gra.mangocoast.invalid";
    private WebView web;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xFF0D2A33);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String p = r.getUrl().getPath();
                if (!HOST.equals(r.getUrl().getHost()) || p == null) return none();
                if (p.equals("/")) p = "/index.html";
                try {
                    Map<String, String> h = new HashMap<>();
                    h.put("Cache-Control", "no-store");
                    return new WebResourceResponse(mime(p), p.endsWith("js") || p.endsWith("css") || p.endsWith("html") ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + p));
                } catch (IOException e) { return none(); }
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { restart(); return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost()) && "/__restart".equals(r.getUrl().getPath())) { restart(); return true; }
                return !HOST.equals(r.getUrl().getHost());
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html" + (getIntent().getBooleanExtra("safe", false) ? "?safe=1" : ""));
    }

    /** Nowy proces: po awarii sterownika WebView blokuje WebGL az do zamkniecia aplikacji. */
    private void restart() {
        android.content.Intent i = new android.content.Intent(this, Main.class);
        i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK | android.content.Intent.FLAG_ACTIVITY_CLEAR_TASK);
        i.putExtra("safe", true);
        startActivity(i);
        Runtime.getRuntime().exit(0);
    }

    private static WebResourceResponse none() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1);
        switch (e) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webp": return "image/webp";
            case "png": return "image/png";
            case "woff2": return "font/woff2";
            case "glb": return "model/gltf-binary";
            default: return "application/octet-stream";
        }
    }

    @Override public void onWindowFocusChanged(boolean f) {
        super.onWindowFocusChanged(f);
        if (f) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
