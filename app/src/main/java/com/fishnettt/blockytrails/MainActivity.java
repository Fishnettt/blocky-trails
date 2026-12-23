package com.fishnettt.blockytrails;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

public class MainActivity extends Activity {
    private WebView web;
    private RewardedAd rewardedAd;
    private InterstitialAd interstitialAd;
    private boolean adsInitialized;
    private boolean loadingRewarded;
    private boolean loadingInterstitial;
    private boolean rewardEarned;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN);

        if (Build.VERSION.SDK_INT >= 28) {
            Window w = getWindow();
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(255, 154, 45));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);

        web.setWebViewClient(new WebViewClient());
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        web.addJavascriptInterface(new AdBridge(), "AndroidAds");

        setContentView(web);
        hideSystemUI();
        web.loadUrl("file:///android_asset/index.html");

        MobileAds.initialize(this, status -> runOnUiThread(() -> {
            adsInitialized = true;
            loadRewarded();
            loadInterstitial();
        }));
    }

    private void loadRewarded() {
        if (!adsInitialized || rewardedAd != null || loadingRewarded) return;
        loadingRewarded = true;
        RewardedAd.load(this, getString(R.string.rewarded_ad_unit_id),
                new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
                    @Override
                    public void onAdLoaded(RewardedAd ad) {
                        loadingRewarded = false;
                        rewardedAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(LoadAdError error) {
                        loadingRewarded = false;
                        rewardedAd = null;
                    }
                });
    }

    private void loadInterstitial() {
        if (!adsInitialized || interstitialAd != null || loadingInterstitial) return;
        loadingInterstitial = true;
        InterstitialAd.load(this, getString(R.string.interstitial_ad_unit_id),
                new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
                    @Override
                    public void onAdLoaded(InterstitialAd ad) {
                        loadingInterstitial = false;
                        interstitialAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(LoadAdError error) {
                        loadingInterstitial = false;
                        interstitialAd = null;
                    }
                });
    }

    private void sendAdResult(boolean earned) {
        runOnUiThread(() -> {
            if (web != null) {
                web.evaluateJavascript("window.__blAdResult&&window.__blAdResult("
                        + (earned ? "true" : "false") + ");", null);
            }
        });
    }

    private void showRewardedAd() {
        runOnUiThread(() -> {
            RewardedAd ad = rewardedAd;
            if (ad == null) {
                sendAdResult(false);
                loadRewarded();
                return;
            }
            rewardedAd = null;
            rewardEarned = false;
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    sendAdResult(rewardEarned);
                    loadRewarded();
                }

                @Override
                public void onAdFailedToShowFullScreenContent(AdError error) {
                    sendAdResult(false);
                    loadRewarded();
                }
            });
            ad.show(this, rewardItem -> {
                rewardEarned = true;
            });
        });
    }

    private void showInterstitialAd() {
        runOnUiThread(() -> {
            InterstitialAd ad = interstitialAd;
            if (ad == null) return;
            interstitialAd = null;
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    loadInterstitial();
                }

                @Override
                public void onAdFailedToShowFullScreenContent(AdError error) {
                    loadInterstitial();
                }
            });
            ad.show(this);
        });
    }

    private class AdBridge {
        @JavascriptInterface
        public boolean rewardedAvailable() {
            return rewardedAd != null;
        }

        @JavascriptInterface
        public boolean interstitialAvailable() {
            return interstitialAd != null;
        }

        @JavascriptInterface
        public void showRewarded() {
            MainActivity.this.showRewardedAd();
        }

        @JavascriptInterface
        public void showInterstitial() {
            MainActivity.this.showInterstitialAd();
        }
    }

    private void hideSystemUI() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (adsInitialized) {
            loadRewarded();
            loadInterstitial();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUI();
    }

    @Override
    protected void onDestroy() {
        rewardedAd = null;
        interstitialAd = null;
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        finish();
    }
}
