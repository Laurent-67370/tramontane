package com.tramontane.game

import android.app.Activity
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.util.Log
import androidx.core.content.FileProvider
import java.io.File
import kotlin.concurrent.thread

/**
 * Photos to the gallery or to another app, backups to and from a place chosen by the player.
 * Android's own file picker is used, so the game needs no storage permission.
 * `tell` receives saved, open, fail or cancel.
 */
class Files(private val act: Activity, private val tell: (String) -> Unit) {
    // What waits to be written stays on disk: Android may close the game while the picker is open.
    private val pending = File(act.cacheDir, "pending")
    @Volatile private var opened = ""

    private fun clean(name: String, end: String) = name.filter { it.isLetterOrDigit() || it == '-' }.removeSuffix(end).take(80).ifEmpty { "tramontane" } + "." + end

    /** ok, fail, or an empty string when the player is being asked where to put the photo. */
    fun savePhoto(data: String, name: String): String = try {
        val bytes = Base64.decode(data, Base64.DEFAULT)
        val file = clean(name.removeSuffix(".jpg"), "jpg")
        if (Build.VERSION.SDK_INT >= 29) { gallery(bytes, file); "ok" } else { save(bytes, file, "image/jpeg"); "" }
    } catch (e: Exception) { Log.w("Files", e); "fail" }

    private fun gallery(bytes: ByteArray, name: String) {
        if (Build.VERSION.SDK_INT < 29) return
        val to = act.contentResolver
        val row = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, name)
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Tramontane")
            put(MediaStore.Images.Media.IS_PENDING, 1)
        }
        val uri = to.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), row) ?: error("gallery refused")
        try {
            (to.openOutputStream(uri) ?: error("no stream")).use { it.write(bytes) }
            to.update(uri, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            to.delete(uri, null, null) // no half-written photo left behind
            throw e
        }
    }

    fun sendPhoto(data: String, name: String): Boolean = try {
        val dir = File(act.cacheDir, "photo").apply { mkdirs() }
        dir.listFiles()?.sortedByDescending { it.lastModified() }?.drop(4)?.forEach { it.delete() } // the last ones may still be being sent
        val file = File(dir, clean(name.removeSuffix(".jpg"), "jpg")).apply { writeBytes(Base64.decode(data, Base64.DEFAULT)) }
        val uri = FileProvider.getUriForFile(act, act.packageName + ".update", file)
        val send = Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        send.clipData = ClipData.newRawUri(null, uri)
        act.runOnUiThread { act.startActivity(Intent.createChooser(send, null)) }
        true
    } catch (e: Exception) { Log.w("Files", e); false }

    fun save(bytes: ByteArray, name: String, type: String) {
        try { pending.writeBytes(bytes) } catch (e: Exception) { Log.w("Files", e); return tell("fail") }
        ask(Intent(Intent.ACTION_CREATE_DOCUMENT).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE)
    }

    // Any type: many apps do not label a JSON file as such. The page checks the content.
    fun open() = ask(Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), OPEN)

    private fun ask(i: Intent, code: Int) = act.runOnUiThread {
        try {
            @Suppress("DEPRECATION")
            act.startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code)
        } catch (e: Exception) { Log.w("Files", e); tell("fail") }
    }

    fun answer(request: Int, uri: Uri?) {
        if (request != SAVE && request != OPEN) return
        if (uri == null) { pending.delete(); return tell("cancel") }
        thread {
            try {
                if (request == SAVE) {
                    (act.contentResolver.openOutputStream(uri, "wt") ?: error("no stream")).use { out -> pending.inputStream().use { it.copyTo(out) } }
                    pending.delete()
                    tell("saved")
                } else {
                    val bytes = (act.contentResolver.openInputStream(uri) ?: error("no stream")).use { read(it) }
                    opened = if (bytes.isEmpty()) "?" else String(bytes)
                    tell("open")
                }
            } catch (e: Exception) { Log.w("Files", e); tell("fail") }
        }
    }

    // A file far too big to be a backup is not loaded whole: the page will refuse what it gets.
    private fun read(from: java.io.InputStream): ByteArray {
        val out = java.io.ByteArrayOutputStream()
        val part = ByteArray(65536)
        while (out.size() < 20_000_000) { val n = from.read(part); if (n < 0) break; out.write(part, 0, n) }
        return out.toByteArray()
    }

    fun take(): String { val t = opened; opened = ""; return t }

    private companion object { const val SAVE = 71; const val OPEN = 72 }
}
