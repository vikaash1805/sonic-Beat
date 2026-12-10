package com.sonicbeat.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.text.InputType;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {

    private static final String PREFS_NAME = "sonic_beat_prefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final String LOCAL_HOST = "local.sonicbeat.app";
    private static final String LOCAL_HOME_URL = "https://" + LOCAL_HOST + "/index.html";
    private static final int FILE_CHOOSER_REQ = 1001;
    private static final int STORAGE_PERM_REQ = 1002;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private SharedPreferences prefs;

    private byte[] pendingSaveBytes;
    private String pendingSaveName;
    private String pendingSaveMime;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            window.setStatusBarColor(Color.parseColor("#090A0F"));
            window.setNavigationBarColor(Color.parseColor("#090B10"));
        }

        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        webView.setBackgroundColor(Color.parseColor("#090A0F"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);
        settings.setLayoutAlgorithm(WebSettings.LayoutAlgorithm.TEXT_AUTOSIZING);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        webView.setInitialScale(0);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);

        webView.addJavascriptInterface(new SonicBeatBridge(this), "SonicBeatAndroid");
        webView.setWebViewClient(new SonicBeatWebViewClient(this));
        webView.setWebChromeClient(new SonicBeatWebChromeClient(this));
        webView.setDownloadListener(new SonicBeatDownloadListener(this));

        loadConfiguredHome();
    }

    String getSavedServerUrl() {
        String raw = prefs.getString(KEY_SERVER_URL, "");
        return raw == null ? "" : raw.trim();
    }

    void setSavedServerUrl(String url) {
        if (url == null || url.isEmpty()) {
            prefs.edit().remove(KEY_SERVER_URL).apply();
        } else {
            prefs.edit().putString(KEY_SERVER_URL, url).apply();
        }
    }

    void loadConfiguredHome() {
        if (webView == null) return;
        String serverUrl = getSavedServerUrl();
        if (serverUrl.isEmpty()) {
            webView.loadUrl(LOCAL_HOME_URL);
        } else {
            webView.loadUrl(serverUrl);
        }
    }

    void showToastOnUi(String message, int duration) {
        runOnUiThread(new ToastRunnable(this, message, duration));
    }

    void showServerSettingsDialog() {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setHint("https://your-sonic-beat.onrender.com");
        input.setText(getSavedServerUrl());
        input.setSingleLine(true);

        int padPx = Math.round(16 * getResources().getDisplayMetrics().density);
        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setPadding(padPx, padPx / 2, padPx, 0);
        container.addView(input);

        new AlertDialog.Builder(this)
                .setTitle("Sonic Beat Server")
                .setMessage("Enter your Sonic Beat server URL to stream & sync your cloud library, or stay in Offline Device Mode.")
                .setView(container)
                .setPositiveButton("Connect", new ConnectServerClickListener(this, input))
                .setNeutralButton("Offline Mode", new OfflineModeClickListener(this))
                .setNegativeButton("Cancel", null)
                .show();
    }

    String normalizeServerUrl(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) return null;
        if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
            trimmed = "https://" + trimmed;
        }
        try {
            Uri parsed = Uri.parse(trimmed);
            if (parsed.getHost() == null || parsed.getHost().isEmpty()) {
                return null;
            }
            while (trimmed.endsWith("/")) {
                trimmed = trimmed.substring(0, trimmed.length() - 1);
            }
            return trimmed;
        } catch (Exception e) {
            return null;
        }
    }

    String sanitizeFileName(String raw, String fallback) {
        if (raw == null || raw.trim().isEmpty()) return fallback;
        String base = raw.trim().replaceAll("[\\\\/:*?\"<>|\\x00-\\x1F]", "_");
        if (base.isEmpty() || ".".equals(base) || "..".equals(base)) return fallback;
        return base;
    }

    void writeFileToDownloads(byte[] bytes, String fileName, String mimeType) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                ContentResolver resolver = getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    throw new IOException("Could not create download entry.");
                }
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) throw new IOException("Could not open output stream.");
                    out.write(bytes);
                    out.flush();
                }
                showToastOnUi("Saved to Downloads: " + fileName, Toast.LENGTH_LONG);
            } catch (Exception e) {
                showToastOnUi("Could not save file to Downloads.", Toast.LENGTH_SHORT);
            }
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            pendingSaveBytes = bytes;
            pendingSaveName = fileName;
            pendingSaveMime = mimeType;
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, STORAGE_PERM_REQ);
            return;
        }

        writeLegacyDownload(bytes, fileName);
    }

    private void writeLegacyDownload(byte[] bytes, String fileName) {
        try {
            File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!dir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
            }
            File outFile = new File(dir, fileName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }
            showToastOnUi("Saved to Downloads: " + fileName, Toast.LENGTH_LONG);
        } catch (Exception e) {
            showToastOnUi("Could not save file to Downloads.", Toast.LENGTH_SHORT);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == STORAGE_PERM_REQ) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED
                    && pendingSaveBytes != null && pendingSaveName != null) {
                writeLegacyDownload(pendingSaveBytes, pendingSaveName);
            } else if (pendingSaveBytes != null) {
                Toast.makeText(this, "Storage permission is required to save downloads.", Toast.LENGTH_SHORT).show();
            }
            pendingSaveBytes = null;
            pendingSaveName = null;
            pendingSaveMime = null;
        }
    }

    void setFilePathCallback(ValueCallback<Uri[]> callback) {
        if (this.filePathCallback != null) {
            this.filePathCallback.onReceiveValue(null);
        }
        this.filePathCallback = callback;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_CHOOSER_REQ) return;
        if (filePathCallback == null) return;

        Uri[] results = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                results = new Uri[clip.getItemCount()];
                for (int i = 0; i < clip.getItemCount(); i++) {
                    results[i] = clip.getItemAt(i).getUri();
                }
            } else if (data.getData() != null) {
                results = new Uri[]{data.getData()};
            }
        }

        filePathCallback.onReceiveValue(results);
        filePathCallback = null;
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
                "(function(){ return window.__handleAndroidBack ? window.__handleAndroidBack() : 'EXIT'; })()",
                (ValueCallback) new BackPressCallback(this)
        );
    }

    void handleDefaultBack() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private static WebResourceResponse createErrorResponse(int code, String reason) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        byte[] body = reason.getBytes(StandardCharsets.UTF_8);
        return new WebResourceResponse("text/plain", "UTF-8", code, reason, headers, new ByteArrayInputStream(body));
    }

    private static String guessMimeType(String path) {
        String lower = path.toLowerCase(Locale.US);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".js")) return "application/javascript";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    private static boolean isTextMime(String mime) {
        return mime.startsWith("text/") ||
                "application/javascript".equals(mime) ||
                "application/json".equals(mime) ||
                "image/svg+xml".equals(mime);
    }

    private static final class ToastRunnable implements Runnable {
        private final MainActivity activity;
        private final String message;
        private final int duration;

        ToastRunnable(MainActivity activity, String message, int duration) {
            this.activity = activity;
            this.message = message;
            this.duration = duration;
        }

        @Override
        public void run() {
            Toast.makeText(activity, message, duration).show();
        }
    }

    private static final class OpenServerSettingsRunnable implements Runnable {
        private final MainActivity activity;

        OpenServerSettingsRunnable(MainActivity activity) {
            this.activity = activity;
        }

        @Override
        public void run() {
            activity.showServerSettingsDialog();
        }
    }

    private static final class ConnectServerClickListener implements DialogInterface.OnClickListener {
        private final MainActivity activity;
        private final EditText input;

        ConnectServerClickListener(MainActivity activity, EditText input) {
            this.activity = activity;
            this.input = input;
        }

        @Override
        public void onClick(DialogInterface dialog, int which) {
            String normalized = activity.normalizeServerUrl(input.getText().toString());
            if (normalized == null) {
                Toast.makeText(activity, "Please enter a valid http:// or https:// URL.", Toast.LENGTH_SHORT).show();
                return;
            }
            activity.setSavedServerUrl(normalized);
            activity.loadConfiguredHome();
        }
    }

    private static final class OfflineModeClickListener implements DialogInterface.OnClickListener {
        private final MainActivity activity;

        OfflineModeClickListener(MainActivity activity) {
            this.activity = activity;
        }

        @Override
        public void onClick(DialogInterface dialog, int which) {
            activity.setSavedServerUrl("");
            activity.loadConfiguredHome();
        }
    }

    private static final class ChangeUrlClickListener implements DialogInterface.OnClickListener {
        private final MainActivity activity;

        ChangeUrlClickListener(MainActivity activity) {
            this.activity = activity;
        }

        @Override
        public void onClick(DialogInterface dialog, int which) {
            activity.showServerSettingsDialog();
        }
    }

    private static final class RetryClickListener implements DialogInterface.OnClickListener {
        private final MainActivity activity;

        RetryClickListener(MainActivity activity) {
            this.activity = activity;
        }

        @Override
        public void onClick(DialogInterface dialog, int which) {
            activity.loadConfiguredHome();
        }
    }

    private static final class ServerErrorDialogRunnable implements Runnable {
        private final MainActivity activity;
        private final String serverUrl;

        ServerErrorDialogRunnable(MainActivity activity, String serverUrl) {
            this.activity = activity;
            this.serverUrl = serverUrl;
        }

        @Override
        public void run() {
            new AlertDialog.Builder(activity)
                    .setTitle("Server Unavailable")
                    .setMessage("Could not connect to " + serverUrl + ". Switch to Offline Device Mode or update the server URL.")
                    .setPositiveButton("Offline Mode", new OfflineModeClickListener(activity))
                    .setNeutralButton("Change URL", new ChangeUrlClickListener(activity))
                    .setNegativeButton("Retry", new RetryClickListener(activity))
                    .show();
        }
    }

    private static final class SonicBeatBridge {
        private final MainActivity activity;

        SonicBeatBridge(MainActivity activity) {
            this.activity = activity;
        }

        @JavascriptInterface
        public boolean isAndroidApp() {
            return true;
        }

        @JavascriptInterface
        public boolean isBundledLocal() {
            return activity.getSavedServerUrl().isEmpty();
        }

        @JavascriptInterface
        public String getServerUrl() {
            return activity.getSavedServerUrl();
        }

        @JavascriptInterface
        public void openServerSettings() {
            activity.runOnUiThread(new OpenServerSettingsRunnable(activity));
        }

        @JavascriptInterface
        public void saveBase64File(String base64OrDataUrl, String fileName, String mimeType) {
            if (base64OrDataUrl == null || base64OrDataUrl.isEmpty()) {
                activity.showToastOnUi("Audio file data unavailable.", Toast.LENGTH_SHORT);
                return;
            }
            try {
                String cleanBase64 = base64OrDataUrl;
                int commaIdx = cleanBase64.indexOf(',');
                if (cleanBase64.startsWith("data:") && commaIdx != -1) {
                    cleanBase64 = cleanBase64.substring(commaIdx + 1);
                }
                byte[] decoded = Base64.decode(cleanBase64, Base64.DEFAULT);
                String safeName = activity.sanitizeFileName(fileName, "sonic-beat-track.mp3");
                String safeMime = (mimeType == null || mimeType.trim().isEmpty()) ? "audio/mpeg" : mimeType.trim();
                activity.writeFileToDownloads(decoded, safeName, safeMime);
            } catch (Exception e) {
                activity.showToastOnUi("Failed to save file to Downloads.", Toast.LENGTH_SHORT);
            }
        }
    }

    private static final class SonicBeatWebViewClient extends WebViewClient {
        private final MainActivity activity;

        SonicBeatWebViewClient(MainActivity activity) {
            this.activity = activity;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null) return super.shouldInterceptRequest(view, request);

            if ("https".equalsIgnoreCase(uri.getScheme()) && LOCAL_HOST.equalsIgnoreCase(uri.getHost())) {
                String path = uri.getPath();
                if (path == null || "/".equals(path)) {
                    path = "/index.html";
                }

                if (path.startsWith("/api/")) {
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    byte[] body = "{\"error\":\"Offline device mode\"}".getBytes(StandardCharsets.UTF_8);
                    return new WebResourceResponse(
                            "application/json",
                            "UTF-8",
                            503,
                            "Offline",
                            headers,
                            new ByteArrayInputStream(body)
                    );
                }

                String rel = path.startsWith("/") ? path.substring(1) : path;
                if (rel.contains("..")) {
                    return createErrorResponse(403, "Forbidden");
                }

                String assetPath = "www/" + rel;
                try {
                    InputStream is = activity.getAssets().open(assetPath);
                    String mime = guessMimeType(rel);
                    String encoding = isTextMime(mime) ? "UTF-8" : null;
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-cache");
                    return new WebResourceResponse(mime, encoding, 200, "OK", headers, is);
                } catch (IOException e) {
                    return createErrorResponse(404, "Not found");
                }
            }

            return super.shouldInterceptRequest(view, request);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null) return false;
            String scheme = uri.getScheme();
            if (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme)) {
                try {
                    activity.startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
                return true;
            }
            String path = uri.getPath();
            if (path != null && (path.equals("/api/app/download") || path.endsWith(".apk"))) {
                Toast.makeText(activity, "Sonic Beat Android app is already installed.", Toast.LENGTH_SHORT).show();
                return true;
            }
            return false;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            super.onReceivedError(view, request, error);
            String serverUrl = activity.getSavedServerUrl();
            if (request != null && request.isForMainFrame() && !serverUrl.isEmpty()) {
                activity.runOnUiThread(new ServerErrorDialogRunnable(activity, serverUrl));
            }
        }
    }

    private static final class SonicBeatWebChromeClient extends WebChromeClient {
        private final MainActivity activity;

        SonicBeatWebChromeClient(MainActivity activity) {
            this.activity = activity;
        }

        @Override
        public boolean onShowFileChooser(
                WebView webView,
                ValueCallback<Uri[]> callback,
                FileChooserParams fileChooserParams
        ) {
            activity.setFilePathCallback(callback);

            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("audio/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "audio/*", "application/ogg", "video/mp4", "application/octet-stream"
            });
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);

            try {
                activity.startActivityForResult(Intent.createChooser(intent, "Select Audio Tracks"), FILE_CHOOSER_REQ);
                return true;
            } catch (Exception e) {
                activity.setFilePathCallback(null);
                Toast.makeText(activity, "No file picker found on device.", Toast.LENGTH_SHORT).show();
                return false;
            }
        }
    }

    private static final class SonicBeatDownloadListener implements DownloadListener {
        private final MainActivity activity;

        SonicBeatDownloadListener(MainActivity activity) {
            this.activity = activity;
        }

        @Override
        public void onDownloadStart(
                String url,
                String userAgent,
                String contentDisposition,
                String mimeType,
                long contentLength
        ) {
            if (url == null || url.startsWith("blob:") || url.startsWith("data:")) {
                return;
            }

            try {
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                String fileName = activity.sanitizeFileName(
                        URLUtil.guessFileName(url, contentDisposition, mimeType),
                        "sonic-beat-track.mp3"
                );
                String cookies = CookieManager.getInstance().getCookie(url);
                if (cookies != null && !cookies.isEmpty()) {
                    req.addRequestHeader("Cookie", cookies);
                }
                if (userAgent != null && !userAgent.isEmpty()) {
                    req.addRequestHeader("User-Agent", userAgent);
                }
                req.setTitle(fileName);
                req.setDescription("Downloading from Sonic Beat");
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);

                DownloadManager dm = (DownloadManager) activity.getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm != null) {
                    dm.enqueue(req);
                    Toast.makeText(activity, "Downloading " + fileName + "...", Toast.LENGTH_SHORT).show();
                }
            } catch (Exception e) {
                Toast.makeText(activity, "Download failed.", Toast.LENGTH_SHORT).show();
            }
        }
    }

    @SuppressWarnings("rawtypes")
    private static final class BackPressCallback implements ValueCallback {
        private final MainActivity activity;

        BackPressCallback(MainActivity activity) {
            this.activity = activity;
        }

        @Override
        public void onReceiveValue(Object rawValue) {
            String value = rawValue instanceof String ? (String) rawValue : null;
            if (value != null && value.contains("HANDLED")) {
                return;
            }
            if (value != null && value.contains("BACKGROUND")) {
                activity.moveTaskToBack(true);
                return;
            }
            activity.handleDefaultBack();
        }
    }
}
