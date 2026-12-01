package com.imuslim.browser

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.ContextCompat
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * The native half of window.imuslimShell — implements the InjectedShell contract
 * from src/lib/bridge/shell-bridge.ts (ENGINE-ARCHITECTURE.md §2: both shells expose
 * the same shape). addJavascriptInterface invokes these methods on a private WebView
 * background thread (the JavaBridge thread); UI-touching calls hop through
 * runOnUiThread with small bounded latches.
 */
class BridgeJavascriptInterface(private val activity: MainActivity, private val webView: WebView) {

    companion object {
        private const val NOTIF_CHANNEL_ID = "imuslim_shell"
        private const val NOTIF_ID = 1001
        private const val UI_QUERY_TIMEOUT_SECONDS = 5L
    }

    @JavascriptInterface
    fun shellName(): String = "android"

    @JavascriptInterface
    fun navigate(url: String?) {
        val target = url?.trim() ?: return
        val allowed = target.startsWith("https://") || target.startsWith("http://") ||
            target.startsWith("file:///android_asset/")
        if (!allowed) return
        runOnUi { webView.loadUrl(target) }
    }

    @JavascriptInterface
    fun canGoBack(): Boolean = queryUi { activity.canGoBack }

    @JavascriptInterface
    fun canGoForward(): Boolean = queryUi { activity.canGoForward }

    @JavascriptInterface
    fun goBack() {
        runOnUi { if (webView.canGoBack()) webView.goBack() }
    }

    @JavascriptInterface
    fun goForward() {
        runOnUi { if (webView.canGoForward()) webView.goForward() }
    }

    @JavascriptInterface
    fun reload() {
        runOnUi { webView.reload() }
    }

    @JavascriptInterface
    fun openExternal(url: String?) {
        val target = url?.trim() ?: return
        if (!(target.startsWith("https://") || target.startsWith("http://"))) return
        try {
            activity.startActivity(
                Intent(Intent.ACTION_VIEW, Uri.parse(target)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        } catch (e: Exception) {
            Log.w("IMuslimShell", "openExternal failed for $target", e)
        }
    }

    /**
     * kind: notifications|camera|microphone|location|downloads → 'granted'|'denied'.
     * If the Android runtime permission is not yet granted, requests it through the
     * ActivityResultLauncher and blocks the JavaBridge thread on a latch (≤10 s).
     * reason is carried for the onboarding ledger (not used by the OS).
     */
    @JavascriptInterface
    fun requestPermission(kind: String?, reason: String?): String {
        when (kind) {
            "downloads" -> return "granted" // DownloadManager needs no runtime permission
            "camera", "microphone", "location", "notifications" -> {}
            else -> return "denied"
        }
        val androidPermission = when (kind) {
            "camera" -> Manifest.permission.CAMERA
            "microphone" -> Manifest.permission.RECORD_AUDIO
            "location" -> Manifest.permission.ACCESS_FINE_LOCATION
            else -> // notifications
                if (Build.VERSION.SDK_INT >= 33) Manifest.permission.POST_NOTIFICATIONS
                else return if (notificationsEnabled()) "granted" else "denied"
        }
        return if (activity.requestAndroidPermission(androidPermission)) "granted" else "denied"
    }

    /** Engine-native notification (no third-party service). false when the OS declines it. */
    @JavascriptInterface
    fun notify(title: String?, body: String?): Boolean {
        return try {
            if (!notificationsEnabled()) return false
            val manager = activity.getSystemService(NotificationManager::class.java) ?: return false
            if (Build.VERSION.SDK_INT >= 26) {
                manager.createNotificationChannel(
                    NotificationChannel(
                        NOTIF_CHANNEL_ID,
                        activity.getString(R.string.notif_channel_name),
                        NotificationManager.IMPORTANCE_DEFAULT
                    )
                )
            }
            val builder = if (Build.VERSION.SDK_INT >= 26) {
                Notification.Builder(activity, NOTIF_CHANNEL_ID)
            } else {
                @Suppress("DEPRECATION") Notification.Builder(activity)
            }
            builder.setContentTitle(title ?: activity.getString(R.string.app_name))
                .setContentText(body ?: "")
                .setSmallIcon(activity.applicationInfo.icon)
                .setAutoCancel(true)
            manager.notify(NOTIF_ID, builder.build())
            true
        } catch (e: Exception) {
            Log.w("IMuslimShell", "notify failed", e)
            false
        }
    }

    /**
     * Async page capture: reads title+url+selection in the page, then hands the JSON
     * back through window.imuslimShell._clipResult(callbackId, json). ASYNC by design —
     * addJavascriptInterface cannot call JS callbacks synchronously, so the page wraps
     * clipPage in a Promise (see bridge-bootstrap.js).
     */
    @JavascriptInterface
    fun clipPage(callbackId: String?) {
        val id = (callbackId ?: "").replace(Regex("[^A-Za-z0-9_-]"), "")
        if (id.isEmpty()) return
        runOnUi {
            webView.evaluateJavascript(
                "(function(){return JSON.stringify({title:document.title||''," +
                    "url:location.href||''," +
                    "text:(window.getSelection?String(window.getSelection()):'')});})()"
            ) { json ->
                val payload =
                    if (json.isNullOrBlank() || json == "null") "{\"title\":\"\",\"url\":\"\",\"text\":\"\"}"
                    else json
                webView.evaluateJavascript(
                    "if(window.imuslimShell&&window.imuslimShell._clipResult)" +
                        "{window.imuslimShell._clipResult('$id',$payload);}",
                    null
                )
            }
        }
    }

    private fun notificationsEnabled(): Boolean {
        val manager = activity.getSystemService(NotificationManager::class.java) ?: return false
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) return false
        return manager.areNotificationsEnabled()
    }

    private fun runOnUi(block: () -> Unit) {
        activity.runOnUiThread(block)
    }

    /** Runs block on the UI thread and waits (bounded) for its boolean result. */
    private fun queryUi(block: () -> Boolean): Boolean {
        val latch = CountDownLatch(1)
        var result = false
        activity.runOnUiThread {
            result = try {
                block()
            } catch (e: Exception) {
                false
            }
            latch.countDown()
        }
        latch.await(UI_QUERY_TIMEOUT_SECONDS, TimeUnit.SECONDS)
        return result
    }
}
