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
import androidx.core.content.IntentCompat
import androidx.core.content.pm.PackageInfoCompat
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Downloads the published APK and hands it to Android, which checks the signature.
 * `tell` reports: allow, refused, down (percent), ready, confirm, cancel, fail.
 * From Android 12 on, a game that updates itself may need no confirmation.
 */
class Updater(private val act: Activity, private val tell: (String, Int) -> Unit) {
    private val file = File(act.cacheDir, "update.apk")
    private val action = act.packageName + ".INSTALL_STATUS"
    private var asking = false
    @Volatile private var busy = false

    private val status = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            when (i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
                PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                    val ask = IntentCompat.getParcelableExtra(i, Intent.EXTRA_INTENT, Intent::class.java)
                    try { act.startActivity(ask!!); tell("confirm", 0) } catch (e: Exception) { tell("fail", 0) }
                }
                PackageInstaller.STATUS_SUCCESS -> Unit // the game has already been closed
                PackageInstaller.STATUS_FAILURE_ABORTED -> tell("cancel", 0)
                else -> tell("fail", 0)
            }
        }
    }

    init { ContextCompat.registerReceiver(act, status, IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED) }

    fun close() = act.unregisterReceiver(status)

    fun start() {
        if (busy) return
        if (act.packageManager.canRequestPackageInstalls()) return download()
        try {
            act.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.packageName)))
            asking = true
            tell("allow", 0)
        } catch (e: ActivityNotFoundException) { tell("fail", 0) }
    }

    /** Back from the settings page. */
    fun resumed() {
        if (!asking) return
        asking = false
        if (act.packageManager.canRequestPackageInstalls()) download() else tell("refused", 0)
    }

    private fun download() {
        busy = true
        tell("down", 0)
        thread {
            try { fetch(); check(newer()) { "not a newer version of this game" }; tell("ready", 100) } catch (e: Exception) { Log.w("Updater", e); file.delete(); tell("fail", 0) }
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
                    if (p != shown) { shown = p; tell("down", p) }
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
        busy = true
        thread {
            val pi = act.packageManager.packageInstaller
            try {
                pi.mySessions.forEach { try { pi.abandonSession(it.sessionId) } catch (e: Exception) { /* already closed */ } }
                val p = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
                p.setAppPackageName(act.packageName)
                p.setSize(file.length())
                if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
                val id = pi.createSession(p)
                pi.openSession(id).use { s ->
                    s.openWrite("tramontane.apk", 0, file.length()).use { out ->
                        file.inputStream().use { it.copyTo(out) }
                        s.fsync(out)
                    }
                    // Android adds the result to this intent, so it has to be mutable.
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
                    s.commit(PendingIntent.getBroadcast(act, id, Intent(action).setPackage(act.packageName), flags).intentSender)
                }
            } catch (e: Exception) { Log.w("Updater", e); tell("fail", 0) }
            file.delete()
            busy = false
        }
    }

    companion object { const val APK = "https://github.com/Laurent-67370/tramontane/releases/download/apk/tramontane.apk" }
}
