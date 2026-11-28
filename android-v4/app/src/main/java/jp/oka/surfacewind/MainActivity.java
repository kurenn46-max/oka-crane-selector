package jp.oka.surfacewind;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.Manifest;
import android.content.pm.PackageManager;
import androidx.webkit.WebViewAssetLoader;
public class MainActivity extends Activity {
 private static final String ORIGIN="https://appassets.androidplatform.net";
 private GeolocationPermissions.Callback pending; private String pendingOrigin;
 @Override public void onCreate(Bundle state){super.onCreate(state);
 WebView web=new WebView(this); setContentView(web);
 WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
 WebSettings s=web.getSettings(); s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setGeolocationEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
 web.setWebViewClient(new WebViewClient(){@Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return loader.shouldInterceptRequest(r.getUrl());}@Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !ORIGIN.equals(r.getUrl().getScheme()+"://"+r.getUrl().getHost());}});
 web.setWebChromeClient(new WebChromeClient(){@Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){if(!ORIGIN.equals(origin)){cb.invoke(origin,false,false);return;} if(hasLocation()){cb.invoke(origin,true,false);return;} if(pending!=null)pending.invoke(pendingOrigin,false,false);pending=cb;pendingOrigin=origin;requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},1);}});
 web.loadUrl(ORIGIN+"/assets/index.html"); }
 private boolean hasLocation(){return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;}
 @Override public void onRequestPermissionsResult(int r,String[] p,int[] g){super.onRequestPermissionsResult(r,p,g);if(r==1&&pending!=null){pending.invoke(pendingOrigin,hasLocation(),false);pending=null;}}
}
