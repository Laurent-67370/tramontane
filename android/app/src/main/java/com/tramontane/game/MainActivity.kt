package com.tramontane.game

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.net.Inet4Address
import java.net.NetworkInterface

/** Hosts the game (bundled, fully offline) and adds controllers, haptics and Back. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var updater: Updater
    private lateinit var files: Files
    @Volatile private var link = ""
    private var mask = 0
    private var axisMask = 0
    private var ax = 0f
    private var ay = 0f

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= 30) { // ask for the fastest refresh rate at the current size
            display?.let { d ->
                val now = d.mode
                d.supportedModes.filter { it.physicalWidth == now.physicalWidth && it.physicalHeight == now.physicalHeight }
                    .maxByOrNull { it.refreshRate }
                    ?.let { best -> window.attributes = window.attributes.apply { preferredDisplayModeId = best.modeId } }
            }
        }
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        web = WebView(this).apply {
            setBackgroundColor(0xFF0A1626.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.textZoom = 100
            overScrollMode = View.OVER_SCROLL_NEVER
            isFocusableInTouchMode = true
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true

                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    recreate() // out of memory: restart the game rather than crash
                    return true
                }
            }
            addJavascriptInterface(Bridge(), "TramontaneNative")
            loadUrl("https://appassets.androidplatform.net/assets/game/index.html")
        }
        if (savedInstanceState == null) keep(intent)
        files = Files(this) { what -> runOnUiThread { js("window.__file && __file('$what')") } }
        updater = Updater(this) { what, n, why -> runOnUiThread { js("window.__update && __update('$what',$n,${JSONObject.quote(why)})") } }
        setContentView(web)
        web.requestFocus()
        hideBars()
    }

    // tramontane://lien?... : a friend's run, handed over by the browser. The page checks its content.
    private fun keep(i: Intent?) {
        if (i == null || i.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
        val u = i.data ?: return
        if (u.scheme == "tramontane") link = (u.encodedQuery ?: "").take(16000)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        keep(intent)
        if (link != "") js("window.__link && __link()")
    }

    private fun hideBars() {
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideBars()
    }

    override fun onPause() {
        js("window.__pause && __pause()")
        web.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        js("window.__resume && __resume()")
        updater.resumed()
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        super.onActivityResult(request, result, data)
        files.answer(request, if (result == RESULT_OK) data?.data else null)
    }

    override fun onDestroy() {
        updater.close()
        web.destroy()
        super.onDestroy()
    }

    // Button numbers follow the W3C standard gamepad layout.
    private fun bit(code: Int): Int = when (code) {
        KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_DPAD_CENTER -> 0
        KeyEvent.KEYCODE_BUTTON_B -> 1
        KeyEvent.KEYCODE_BUTTON_X -> 2
        KeyEvent.KEYCODE_BUTTON_Y -> 3
        KeyEvent.KEYCODE_BUTTON_L1 -> 4
        KeyEvent.KEYCODE_BUTTON_R1 -> 5
        KeyEvent.KEYCODE_BUTTON_L2 -> 6
        KeyEvent.KEYCODE_BUTTON_R2 -> 7
        KeyEvent.KEYCODE_BUTTON_START, KeyEvent.KEYCODE_MENU -> 9
        KeyEvent.KEYCODE_DPAD_UP -> 12
        KeyEvent.KEYCODE_DPAD_DOWN -> 13
        KeyEvent.KEYCODE_DPAD_LEFT -> 14
        KeyEvent.KEYCODE_DPAD_RIGHT -> 15
        else -> -1
    }

    private fun InputDevice?.isPad(): Boolean =
        this != null && (supportsSource(InputDevice.SOURCE_GAMEPAD) || supportsSource(InputDevice.SOURCE_JOYSTICK) ||
            (supportsSource(InputDevice.SOURCE_DPAD) && keyboardType != InputDevice.KEYBOARD_TYPE_ALPHABETIC))

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val b = if (event.device.isPad()) bit(event.keyCode) else -1
        if (b >= 0) {
            val m = if (event.action == KeyEvent.ACTION_DOWN) mask or (1 shl b) else mask and (1 shl b).inv()
            if (m != mask) { mask = m; pad() }
            return true
        }
        if (event.keyCode == KeyEvent.KEYCODE_BACK) {
            if (event.action == KeyEvent.ACTION_UP && !event.isCanceled) {
                web.evaluateJavascript("window.__back ? __back() : false") { if (it != "true") moveTaskToBack(true) }
            }
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    override fun dispatchGenericMotionEvent(e: MotionEvent): Boolean {
        if (e.isFromSource(InputDevice.SOURCE_JOYSTICK) && e.action == MotionEvent.ACTION_MOVE) {
            fun a(i: Int) = e.getAxisValue(i)
            val x = (a(MotionEvent.AXIS_X) + a(MotionEvent.AXIS_HAT_X)).coerceIn(-1f, 1f)
            val y = (a(MotionEvent.AXIS_Y) + a(MotionEvent.AXIS_HAT_Y)).coerceIn(-1f, 1f)
            var m = 0
            if (maxOf(a(MotionEvent.AXIS_LTRIGGER), a(MotionEvent.AXIS_BRAKE)) > 0.4f) m = m or (1 shl 6)
            if (maxOf(a(MotionEvent.AXIS_RTRIGGER), a(MotionEvent.AXIS_GAS)) > 0.4f) m = m or (1 shl 7)
            if (x != ax || y != ay || m != axisMask) { ax = x; ay = y; axisMask = m; pad() }
            return true
        }
        return super.dispatchGenericMotionEvent(e)
    }

    private fun pad() {
        val m = mask or axisMask
        val dx = ((m shr 15) and 1) - ((m shr 14) and 1)
        val dy = ((m shr 13) and 1) - ((m shr 12) and 1)
        js("window.__pad && __pad(${if (dx != 0) dx.toFloat() else ax},${if (dy != 0) dy.toFloat() else ay},$m)")
    }

    private fun js(code: String) {
        if (::web.isInitialized) web.evaluateJavascript(code, null)
    }

    inner class Bridge {
        // Private IPv4 addresses (Wi-Fi, hotspot), so players on one network can find each other.
        @JavascriptInterface
        fun lanIps(): String = try {
            NetworkInterface.getNetworkInterfaces().asSequence().filter { it.isUp && !it.isLoopback }
                .flatMap { it.inetAddresses.asSequence() }.filter { it is Inet4Address && it.isSiteLocalAddress }
                .mapNotNull { it.hostAddress }.take(4).joinToString(",")
        } catch (e: Exception) { "" }

        @JavascriptInterface
        fun share(text: String) {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            runOnUiThread { startActivity(Intent.createChooser(send, null)) }
        }

        // Souvenir photos (JPEG, base64) and progress backups; see Files.
        @JavascriptInterface
        fun savePhoto(data: String, name: String): String = files.savePhoto(data, name)

        @JavascriptInterface
        fun sendPhoto(data: String, name: String): Boolean = files.sendPhoto(data, name)

        @JavascriptInterface
        fun saveFile(text: String, name: String) = files.save(text.toByteArray(), name, "application/json")

        @JavascriptInterface
        fun openFile() = files.open()

        /** The backup file just picked, once. */
        @JavascriptInterface
        fun file(): String = files.take()

        /** Closes the game and takes it off the recent apps. */
        @JavascriptInterface
        fun quit() = runOnUiThread { finishAndRemoveTask() }

        /** The link the game was opened with, once. */
        @JavascriptInterface
        fun link(): String { val l = link; link = ""; return l }

        // Updates the game itself; the page is told how it goes (see update.js).
        @JavascriptInterface
        fun update() = runOnUiThread { updater.start() }

        @JavascriptInterface
        fun install() = runOnUiThread { updater.install() }

        @JavascriptInterface
        fun openUpdate() = runOnUiThread { updater.open() }

        // Fallback: downloads the latest APK in the browser. Not left to other apps, which may
        // claim github.com links and only show the page.
        @JavascriptInterface
        fun browse() {
            val apk = Uri.parse(Updater.APK)
            runOnUiThread {
                try {
                    startActivity(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER).setData(apk).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (e: ActivityNotFoundException) {
                    try { startActivity(Intent(Intent.ACTION_VIEW, apk)) } catch (e: ActivityNotFoundException) { /* no browser at all */ }
                }
            }
        }

        @JavascriptInterface
        fun vibrate(ms: Int) {
            val v: Vibrator? = if (Build.VERSION.SDK_INT >= 31) {
                (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (v?.hasVibrator() == true) {
                v.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 1000).toLong(), VibrationEffect.DEFAULT_AMPLITUDE))
            }
        }
    }
}
