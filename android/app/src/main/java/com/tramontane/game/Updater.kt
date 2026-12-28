package com.tramontane.game

import android.app.Activity
import android.app.PendingIntent
import android.content.ActivityNotFoundException
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.content.IntentCompat
import androidx.core.content.pm.PackageInfoCompat
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Downloads the published APK and hands it to Android, which checks the signature.
 * `tell` reports: allow, refused, down (percent), ready, confirm, cancel, fail; the last
 * two with 1 when the file is still there for `open`, and with Android's own reason.
 * From Android 12 on, a game that updates itself may need no confirmation.
 */
class Updater(private val act: Activity, private val tell: (String, Int, String) -> Unit) {
    private val file = File(File(act.cacheDir, "update").apply { mkdirs() }, "tramontane.apk")
    private val action = act.packageName + ".INSTALL_STATUS"
    private var asking = false
    private var opened = false
    private val prefs = act.getSharedPreferences("updater", 0)

    // Xiaomi's Android aborts installations asked for by an app, whatever the player answers, but
    // its ordinary installer works. Any other phone that aborted once is treated the same way.
    private val plain get() = Build.MANUFACTURER.lowercase() in setOf("xiaomi", "redmi", "poco") || prefs.getBoolean("plain", false)
    @Volatile private var busy = false
    @Volatile private var session = -1

    private val status = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            // Starting again drops the previous attempt: its end must not be shown as a cancelled update.
            if (i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1) != session) return
            when (i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
                PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                    val ask = IntentCompat.getParcelableExtra(i, Intent.EXTRA_INTENT, Intent::class.java)
                    try { act.startActivity(ask!!); tell("confirm", 0, "") } catch (e: Exception) { failed("fail", e.message) }
                }
                PackageInstaller.STATUS_SUCCESS -> Unit // the game has already been closed
                PackageInstaller.STATUS_FAILURE_ABORTED -> { prefs.edit().putBoolean("plain", true).apply(); failed("cancel", why(i)) }
                else -> failed("fail", why(i))
            }
        }
    }

    private fun why(i: Intent) = "" + i.getIntExtra(PackageInstaller.EXTRA_STATUS, -9) + " " + (i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "")
    private fun failed(what: String, reason: String?) = tell(what, if (file.exists()) 1 else 0, (reason ?: "").take(120))

    init {
        ContextCompat.registerReceiver(act, status, IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED)
        thread { if (!busy && file.exists() && !newer()) file.delete() } // already installed
    }

    /** Second way: Android's ordinary installer, as when the file is opened by hand. */
    fun open() {
        if (busy) return
        if (!file.exists()) return start()
        session = -1
        val uri = FileProvider.getUriForFile(act, act.packageName + ".update", file)
        try {
            act.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            opened = true
            tell("confirm", 0, "")
        } catch (e: Exception) { Log.w("Updater", e); failed("fail", e.message) }
    }

    fun close() = act.unregisterReceiver(status)

    fun start() {
        if (busy) return
        if (act.packageManager.canRequestPackageInstalls()) return download()
        try {
            act.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.packageName)))
            asking = true
            tell("allow", 0, "")
        } catch (e: ActivityNotFoundException) { tell("fail", 0, "") }
    }

    /** Back from the settings page, or from the installer without having installed. */
    fun resumed() {
        if (opened) { opened = false; failed("cancel", "") }
        if (!asking) return
        asking = false
        if (act.packageManager.canRequestPackageInstalls()) download() else tell("refused", 0, "")
    }

    private fun download() {
        busy = true
        tell("down", 0, "")
        thread {
            try { fetch(); check(newer()) { "not a newer version of this game" }; busy = false; tell("ready", 100, "") } catch (e: Exception) { Log.w("Updater", e); file.delete(); tell("fail", 0, e.message ?: "") }
            busy = false
        }
    }

    private fun fetch() {
        val c = URL(APK).openConnection() as HttpURLConnection
        c.connectTimeout = 15000
        c.readTimeout = 20000
        try {
            if (c.responseCode != 200) throw IOException("HTTP " + c.responseCode)
            val size = c.contentLengthLong
            var done = 0L
            var shown = 0
            c.inputStream.use { from -> file.outputStream().use { to ->
                val b = ByteArray(65536)
                while (true) {
                    val n = from.read(b)
                    if (n < 0) break
                    to.write(b, 0, n)
                    done += n
                    val p = if (size > 0) (done * 100 / size).toInt() else 0
                    if (p != shown) { shown = p; tell("down", p, "") }
                }
            } }
            if (size > 0 && done != size) throw IOException("incomplete")
        } finally { c.disconnect() }
    }

    private fun newer(): Boolean {
        val pm = act.packageManager
        val got = pm.getPackageArchiveInfo(file.path, 0) ?: return false
        return got.packageName == act.packageName &&
            PackageInfoCompat.getLongVersionCode(got) > PackageInfoCompat.getLongVersionCode(pm.getPackageInfo(act.packageName, 0))
    }

    fun install() {
        if (busy || !file.exists()) return
        if (plain) return open()
        busy = true
        thread {
            val pi = act.packageManager.packageInstaller
            try {
                session = -1
                pi.mySessions.forEach { try { pi.abandonSession(it.sessionId) } catch (e: Exception) { /* already closed */ } }
                val p = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
                p.setAppPackageName(act.packageName)
                p.setSize(file.length())
                if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
                val id = pi.createSession(p)
                session = id
                pi.openSession(id).use { s ->
                    s.openWrite("tramontane.apk", 0, file.length()).use { out ->
                        file.inputStream().use { it.copyTo(out) }
                        s.fsync(out)
                    }
                    // Android adds the result to this intent, so it has to be mutable.
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
                    s.commit(PendingIntent.getBroadcast(act, id, Intent(action).setPackage(act.packageName), flags).intentSender)
                }
            } catch (e: Exception) { Log.w("Updater", e); failed("fail", e.message) }
            busy = false
        }
    }

    companion object { const val APK = "https://github.com/Laurent-67370/tramontane/releases/download/apk/tramontane.apk" }
}
