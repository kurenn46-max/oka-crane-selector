package jp.oka.surfacewind;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

import java.io.ByteArrayInputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String START_PAGE = ORIGIN + "/assets/index.html";
    private static final int LOCATION_PERMISSION = 1;
    private FrameLayout content;
    private WebView browser;
    private GeolocationPermissions.Callback pendingLocation;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        content = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 30) {
            content.setOnApplyWindowInsetsListener((view, insets) -> {
                var bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }
        setContentView(content);

        browser = new WebView(this);
        content.addView(browser);
        configure(browser);
        browser.loadUrl(START_PAGE);
    }

    private void configure(WebView webView) {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString()
                + " OKA-Surface-Wind/4.0 (https://github.com/kurenn46-max/oka-crane-selector)");
        WebView.setWebContentsDebuggingEnabled(false);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        webView.setWebViewClient(new WebViewClientCompat() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!"https".equals(url.getScheme())) {
                    return missingResource();
                }
                String host = url.getHost();
                if ("api.open-meteo.com".equalsIgnoreCase(host)
                        || "marine-api.open-meteo.com".equalsIgnoreCase(host)) {
                    // The free service does not permit this app's intended commercial use.
                    return unavailableForecast();
                }
                if (!"appassets.androidplatform.net".equals(host)) {
                    return null;
                }
                WebResourceResponse asset = loader.shouldInterceptRequest(url);
                return asset == null ? missingResource() : asset;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String target = request.getUrl().toString();
                if (START_PAGE.equals(target)) {
                    return false;
                }
                if (request.isForMainFrame() && request.hasGesture() && isAttributionLink(target)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
                    } catch (ActivityNotFoundException ignored) {
                        // The offline app can still display the provider name.
                    }
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                finishLocationRequest(false);
                content.removeView(view);
                view.destroy();
                browser = null;
                TextView recovery = new TextView(MainActivity.this);
                recovery.setPadding(24, 24, 24, 24);
                recovery.setText("表示を続けられません。タップしてアプリを再読み込みしてください。");
                recovery.setOnClickListener(v -> recreate());
                content.addView(recovery);
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(
                    String origin, GeolocationPermissions.Callback callback) {
                if (!ORIGIN.equals(origin) || pendingLocation != null) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (hasLocationPermission()) {
                    callback.invoke(origin, true, false);
                    return;
                }
                pendingLocation = callback;
                requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION},
                        LOCATION_PERMISSION);
            }

            @Override
            public void onGeolocationPermissionsHidePrompt() {
                finishLocationRequest(false);
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                request.deny();
            }
        });
    }

    private static boolean isAttributionLink(String url) {
        return "https://www.openstreetmap.org/copyright".equals(url)
                || "https://dynamical.org/api/".equals(url)
                || "https://upwell.pfeg.noaa.gov/erddap/griddap/ww3_global.html".equals(url)
                || "https://creativecommons.org/licenses/by/4.0/".equals(url)
                || "https://maps.gsi.go.jp/development/ichiran.html".equals(url)
                || "https://www.data.jma.go.jp/kaiyou/data/db/tide/suisan/".equals(url);
    }

    private static WebResourceResponse unavailableForecast() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Access-Control-Allow-Origin", ORIGIN);
        headers.put("Access-Control-Expose-Headers", "X-OKA-Weather-Provider");
        headers.put("X-OKA-Weather-Provider", "blocked");
        headers.put("Cache-Control", "no-store");
        return new WebResourceResponse("text/plain", "UTF-8", 451, "Unavailable", headers,
                new ByteArrayInputStream(new byte[0]));
    }

    private static WebResourceResponse missingResource() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), null);
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void finishLocationRequest(boolean granted) {
        var callback = pendingLocation;
        pendingLocation = null;
        if (callback != null) {
            callback.invoke(ORIGIN, granted, false);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == LOCATION_PERMISSION) {
            finishLocationRequest(hasLocationPermission());
        }
    }

    @Override
    protected void onDestroy() {
        finishLocationRequest(false);
        if (browser != null) {
            content.removeView(browser);
            browser.destroy();
            browser = null;
        }
        super.onDestroy();
    }
}
