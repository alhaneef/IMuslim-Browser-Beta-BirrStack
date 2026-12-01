package com.imuslim.browser

import android.Manifest
import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.util.Log
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * IMuslim Browser — Android shell (ENGINE-ARCHITECTURE.md §4).
 * Single activity hosting the platform WebView, which IS the evergreen
 * Chromium/Blink engine, Play-updated. No Gecko, no NDK, pure Kotlin.
 * The BirrStack web app ships as bundled assets and boots from the asset dist.
 */
class MainActivity : ComponentActivity() {

    companion object {
        const val START_URL = "file:///android_asset/dist/index.html"
        const val NATIVE_BRIDGE_NAME = "__imuslimNative"
        private const val PERMISSION_TIMEOUT_SECONDS = 10L
    }

    lateinit var webView: WebView
        private set

    /** Current page URL, kept in sync by doUpdateVisitedHistory (read by the bridge). */
    var currentUrl: String = START_URL
        private set

    var canGoBack: Boolean = false
        private set

    var canGoForward: Boolean = false
        private set

    /** One in-flight runtime permission request, resolved by the launcher callback. */
    private class PermissionCall {
        val latch = CountDownLatch(1)
        @Volatile var granted: Boolean = false
    }

    @Volatile private var pendingPermission: PermissionCall? = null

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val call = pendingPermission
            if (call != null) {
                call.granted = granted
                call.latch.countDown()
            }
        }

    private lateinit var bootstrapJs: String

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        bootstrapJs = assets.open("bridge-bootstrap.js").bufferedReader().use { it.readText() }

        configureWebView()
        webView.addJavascriptInterface(BridgeJavascriptInterface(this, webView), NATIVE_BRIDGE_NAME)
        webView.loadUrl(START_URL)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val s = webView.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.setSupportZoom(false)
        s.mediaPlaybackRequiresUserGesture = false
        // File access is scoped to the bundled app: android_asset stays reachable
        // (WebView allows it regardless of this flag) while the real filesystem stays closed.
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.setSupportMultipleWindows(false)
        s.javaScriptCanOpenWindowsAutomatically = false
        // Safe Browsing strict is enforced via the manifest meta-data
        // android.webkit.WebViewEnableSafeBrowsing.

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame) return false
                val url = request.url.toString()
                // Navigation stays internal for http/https + the bundled asset app.
                return !(url.startsWith("https://") || url.startsWith("http://") ||
                    url.startsWith("file:///android_asset/"))
            }

            override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
                super.doUpdateVisitedHistory(view, url, isReload)
                if (url != null) currentUrl = url
                canGoBack = view.canGoBack()
                canGoForward = view.canGoForward()
                pushUrlChange(view)
            }

            override fun onPageFinished(view: WebView, url: String?) {
                super.onPageFinished(view, url)
                view.evaluateJavascript(bootstrapJs, null)
                pushUrlChange(view)
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val wanted = request.resources
                    val needed = when {
                        wanted.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) -> Manifest.permission.CAMERA
                        wanted.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) -> Manifest.permission.RECORD_AUDIO
                        else -> null
                    }
                    val androidGranted = needed != null && ContextCompat.checkSelfPermission(
                        this@MainActivity, needed
                    ) == PackageManager.PERMISSION_GRANTED
                    if (androidGranted) request.grant(request.resources) else request.deny()
                }
            }

            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                val granted = ContextCompat.checkSelfPermission(
                    this@MainActivity, Manifest.permission.ACCESS_FINE_LOCATION
                ) == PackageManager.PERMISSION_GRANTED
                callback?.invoke(origin, granted, false)
            }
        }

        webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            enqueueDownload(url, userAgent, contentDisposition, mimeType)
        }
    }

    private fun pushUrlChange(view: WebView) {
        val arg = JSONObject.quote(currentUrl)
        view.evaluateJavascript("if(window.__shellUrlChanged)window.__shellUrlChanged($arg);", null)
    }

    private fun enqueueDownload(
        url: String?, userAgent: String?, contentDisposition: String?, mimeType: String?
    ) {
        if (url.isNullOrBlank()) return
        try {
            val fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
            val request = DownloadManager.Request(Uri.parse(url))
                .setTitle(fileName)
                .setDescription(getString(R.string.app_name))
                .setMimeType(mimeType)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            if (!userAgent.isNullOrBlank()) request.addRequestHeader("User-Agent", userAgent)
            try {
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
            } catch (e: SecurityException) {
                request.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, fileName)
            }
            val manager = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            manager.enqueue(request)
        } catch (e: Exception) {
            Log.w("IMuslimShell", "download failed for $url", e)
        }
    }

    /**
     * Runtime permission request used by the bridge (kind → Android permission).
     * Called on the WebView JavaBridge thread; blocks that thread for at most
     * PERMISSION_TIMEOUT_SECONDS while the OS dialog is up.
     * true=granted, false=denied.
     */
    fun requestAndroidPermission(permission: String): Boolean {
        if (ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED) {
            return true
        }
        val call = PermissionCall()
        runOnUiThread {
            try {
                pendingPermission = call
                permissionLauncher.launch(permission)
            } catch (e: Exception) {
                if (pendingPermission === call) pendingPermission = null
                call.granted = false
                call.latch.countDown()
            }
        }
        call.latch.await(PERMISSION_TIMEOUT_SECONDS, TimeUnit.SECONDS)
        if (pendingPermission === call) pendingPermission = null
        return call.granted
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onPause() {
        if (::webView.isInitialized) webView.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) webView.onResume()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }
}
