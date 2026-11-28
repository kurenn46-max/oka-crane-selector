package jp.oka.surfacewind;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.SystemClock;
import android.webkit.WebView;
import android.widget.FrameLayout;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public final class SurfaceWindDeviceTest {
    @Test
    public void opensPackagedPageWithoutLocationPermission() throws Exception {
        try (var scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitPage(scenario);
            assertEquals("\"https://appassets.androidplatform.net\"",
                    evaluate(scenario, "location.origin"));
            assertEquals("\"OKA Surface Wind V4.0\"", evaluate(scenario, "document.title"));
            scenario.onActivity(activity -> {
                var settings = webView(activity).getSettings();
                assertTrue(settings.getDomStorageEnabled());
                assertTrue(!settings.getAllowFileAccess());
                assertTrue(!settings.getAllowContentAccess());
                assertEquals(PackageManager.PERMISSION_DENIED,
                        activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION));
            });
        }
    }

    @Test
    public void restoresDirtyAreaAndRequiresConfirmation() throws Exception {
        try (var scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitPage(scenario);
            evaluate(scenario, "document.querySelector('#zoomIn').click()");
            awaitTrue(scenario, "!document.querySelector('#areaApply').disabled");
            assertEquals("\"-- m/s\"", evaluate(scenario, "document.querySelector('#wind').textContent"));
            evaluate(scenario, "document.querySelector('#forecastBtn').click()");
            assertEquals("false", evaluate(scenario,
                    "document.querySelector('#forecastPanel').classList.contains('open')"));

            scenario.recreate();
            awaitPage(scenario);
            awaitTrue(scenario, "document.querySelector('#status').textContent.includes('範囲決定を押してください')");
            assertEquals("false", evaluate(scenario, "document.querySelector('#areaApply').disabled"));

            evaluate(scenario, "document.querySelector('#areaApply').click()");
            awaitTrue(scenario, "document.querySelector('#areaApply').disabled");
            assertEquals("false", evaluate(scenario,
                    "JSON.parse(localStorage.getItem('okaWindV4View')).dirty"));
        }
    }

    @Test
    public void blocksCommercialUseOfBothFreeForecastHosts() throws Exception {
        try (var scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitPage(scenario);
            awaitTrue(scenario, "document.querySelector('#error').textContent.includes('業務利用')");
            evaluate(scenario, "Promise.all(['api', 'marine-api'].map(host => "
                    + "fetch('https://' + host + '.open-meteo.com/').then(response => response.status)"
                    + ")).then(status => document.body.dataset.providerStatus = status.join(','))");
            awaitTrue(scenario, "document.body.dataset.providerStatus === '451,451'");
        }
    }

    private static void awaitPage(ActivityScenario<MainActivity> scenario) throws Exception {
        awaitTrue(scenario, "Boolean(document.querySelector('#areaApply'))");
    }

    private static void awaitTrue(ActivityScenario<MainActivity> scenario, String script)
            throws Exception {
        long deadline = SystemClock.elapsedRealtime() + 60000;
        do {
            if ("true".equals(evaluate(scenario, script))) return;
            SystemClock.sleep(150);
        } while (SystemClock.elapsedRealtime() < deadline);
        throw new AssertionError("WebView condition timed out: " + script);
    }

    private static String evaluate(ActivityScenario<MainActivity> scenario, String script)
            throws Exception {
        var result = new CompletableFuture<String>();
        scenario.onActivity(activity -> webView(activity).evaluateJavascript(script, result::complete));
        return result.get(15, TimeUnit.SECONDS);
    }

    private static WebView webView(MainActivity activity) {
        FrameLayout root = activity.findViewById(android.R.id.content);
        var browser = (WebView) ((FrameLayout) root.getChildAt(0)).getChildAt(0);
        assertNotNull(browser);
        return browser;
    }
}
