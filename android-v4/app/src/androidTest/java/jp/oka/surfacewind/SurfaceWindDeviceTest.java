package jp.oka.surfacewind;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.SystemClock;
import android.util.Log;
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
            evaluate(scenario, "document.querySelector('#areaMode').value='screen'; document.querySelector('#areaMode').dispatchEvent(new Event('change'))");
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
    public void zoomAutomaticallyConfirmsArea() throws Exception {
        try (var scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitPage(scenario);
            evaluate(scenario, "document.querySelector('#zoomIn').click()");
            awaitTrue(scenario, "document.querySelector('#areaApply').disabled && JSON.parse(localStorage.getItem('okaWindV4View')).dirty===false");
        }
    }

    @Test
    public void showsLiveWindGustAndWaveAtPublicCoastalPoint() throws Exception {
        try (var scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitPage(scenario);
            evaluate(scenario, "document.querySelector('#query').value='36,135.5'; "
                    + "document.querySelector('#searchForm').requestSubmit()");
            awaitTrue(scenario, "!document.querySelector('#areaApply').disabled");
            evaluate(scenario, "document.querySelector('#areaApply').click()");
            awaitTrue(scenario, "document.querySelector('#status').textContent.includes('✅ ECMWF IFS /')");
            String display = "['status','wind','gust','wave','period'].map(id => "
                    + "document.getElementById(id).textContent).join(' | ')";
            try {
                awaitTrue(scenario, "['wind','gust'].every(id=>/^\\d+(\\.\\d+)? m\\/s$/.test("
                        + "document.getElementById(id).textContent)) && "
                        + "/^\\d+(\\.\\d+)? m$/.test(document.getElementById('wave').textContent)");
            } finally {
                Log.i("SurfaceWindLive", "Public test point 36,135.5: " + evaluate(scenario, display)
                        + " | " + evaluate(scenario, "document.getElementById('error').textContent"));
            }
            evaluate(scenario, "document.querySelector('#compareBtn').click()");
            awaitTrue(scenario, "document.querySelector('#compareSummary').textContent.includes('3モデル比較：')");

        }
    }

    private static void awaitPage(ActivityScenario<MainActivity> scenario) throws Exception {
        awaitTrue(scenario, "Boolean(document.querySelector('#areaApply')) && "
                + "document.querySelector('#status').textContent !== '起動しています…'");
    }

    private static void awaitTrue(ActivityScenario<MainActivity> scenario, String script)
            throws Exception {
        long deadline = SystemClock.elapsedRealtime() + 120000;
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
