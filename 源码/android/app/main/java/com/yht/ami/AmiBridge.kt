package com.yht.ami

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** JS bridge exposed as window.AmiNative. Sync methods are used by the JS backend for filesystem/secrets. */
class AmiBridge(private val activity: MainActivity) {
    private val dataRoot: File get() = File(activity.filesDir, "ami-data").apply { mkdirs() }

    private fun safeFile(relPath: String): File {
        var rel = relPath.replace('\\', '/').trim()
        if (rel.startsWith("/ami-data/")) rel = rel.substring("/ami-data/".length)
        rel = rel.trimStart('/')
        val f = File(dataRoot, rel)
        val canonRoot = dataRoot.canonicalPath + File.separator
        val canon = f.canonicalFile
        if (!canon.path.startsWith(canonRoot) && canon.path != dataRoot.canonicalPath) {
            throw SecurityException("路径越界")
        }
        return canon
    }

    private fun ok(extra: JSONObject = JSONObject()): String {
        extra.put("ok", true)
        return extra.toString()
    }

    private fun err(message: String): String = JSONObject().put("ok", false).put("error", message).toString()

    @JavascriptInterface
    fun appInfo(): String {
        val info = JSONObject()
            .put("platform", "android")
            .put("version", BuildConfig.VERSION_NAME)
            .put("versionCode", BuildConfig.VERSION_CODE)
            .put("sdk", android.os.Build.VERSION.SDK_INT)
            .put("manufacturer", android.os.Build.MANUFACTURER)
            .put("model", android.os.Build.MODEL)
            .put("device", android.os.Build.MODEL)
            .put("dataRoot", dataRoot.absolutePath)
        return info.toString()
    }

    @JavascriptInterface
    fun fsOp(op: String, a: String, b: String): String {
        try {
            when (op) {
                "readUtf8" -> {
                    val f = safeFile(a)
                    if (!f.isFile) return err("文件不存在")
                    return ok(JSONObject().put("data", f.readText(Charsets.UTF_8)))
                }
                "readB64" -> {
                    val f = safeFile(a)
                    if (!f.isFile) return err("文件不存在")
                    return ok(JSONObject().put("data", Base64.encodeToString(f.readBytes(), Base64.NO_WRAP)))
                }
                "writeUtf8" -> {
                    val f = safeFile(a)
                    f.parentFile?.mkdirs()
                    f.writeText(b, Charsets.UTF_8)
                    return ok()
                }
                "writeB64" -> {
                    val f = safeFile(a)
                    f.parentFile?.mkdirs()
                    f.writeBytes(Base64.decode(b, Base64.DEFAULT))
                    return ok()
                }
                "exists" -> return ok(JSONObject().put("data", safeFile(a).exists()))
                "mkdirs" -> {
                    safeFile(a).mkdirs()
                    return ok()
                }
                "rename" -> {
                    val from = safeFile(a)
                    val to = safeFile(b)
                    to.parentFile?.mkdirs()
                    if (!from.exists()) return err("源文件不存在")
                    if (to.exists()) to.delete()
                    if (!from.renameTo(to)) return err("重命名失败")
                    return ok()
                }
                "remove" -> {
                    val f = safeFile(a)
                    if (f.exists() && !f.deleteRecursively()) return err("删除失败")
                    return ok()
                }
                "list" -> {
                    val f = safeFile(a)
                    val arr = JSONArray()
                    if (f.isDirectory) f.list()?.forEach { arr.put(it) }
                    return ok(JSONObject().put("data", arr))
                }
                "stat" -> {
                    val f = safeFile(a)
                    if (!f.exists()) return err("文件不存在")
                    val st = JSONObject()
                        .put("size", f.length())
                        .put("mtimeMs", f.lastModified())
                        .put("isFile", f.isFile)
                        .put("isDir", f.isDirectory)
                    return ok(JSONObject().put("data", st))
                }
                "readAssetUtf8" -> {
                    val rel = a.trimStart('/')
                    val text = activity.assets.open("www/assets/$rel").bufferedReader(Charsets.UTF_8).use { it.readText() }
                    return ok(JSONObject().put("data", text))
                }
                "clearCache" -> {
                    // 只清理可重建缓存，不碰业务数据
                    val cache = File(dataRoot, "cache")
                    if (cache.exists()) cache.deleteRecursively()
                    return ok()
                }
            }
            return err("未知 fs 操作：$op")
        } catch (e: Exception) {
            return err(e.message ?: e.javaClass.simpleName)
        }
    }

    // ---------- 密钥：Android Keystore AES/GCM（替代桌面 DPAPI） ----------
    private fun keyStore(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    private fun masterKey(): SecretKey {
        val ks = keyStore()
        if (ks.containsAlias(KEY_ALIAS)) {
            return (ks.getEntry(KEY_ALIAS, null) as KeyStore.SecretKeyEntry).secretKey
        }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        gen.init(spec)
        return gen.generateKey()
    }

    @JavascriptInterface
    fun secretEnc(plain: String): String {
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, masterKey())
            val iv = cipher.iv
            val ct = cipher.doFinal(plain.toByteArray(Charsets.UTF_8))
            val enc = "v1:" + Base64.encodeToString(iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP)
            return ok(JSONObject().put("data", enc))
        } catch (e: Exception) {
            return err(e.message ?: e.javaClass.simpleName)
        }
    }

    @JavascriptInterface
    fun secretDec(stored: String): String {
        try {
            val parts = stored.split(":")
            if (parts.size != 3 || parts[0] != "v1") return err("无法解密：格式不支持")
            val iv = Base64.decode(parts[1], Base64.DEFAULT)
            val ct = Base64.decode(parts[2], Base64.DEFAULT)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, masterKey(), GCMParameterSpec(128, iv))
            val plain = String(cipher.doFinal(ct), Charsets.UTF_8)
            return ok(JSONObject().put("data", plain))
        } catch (e: Exception) {
            return err("解密失败：" + (e.message ?: e.javaClass.simpleName))
        }
    }

    // ---------- 其它同步桥接 ----------
    @JavascriptInterface
    fun clipboardWrite(text: String): Boolean {
        return try {
            val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("阿秘", text))
            true
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun clipboardRead(): String {
        return try {
            val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val clip = cm.primaryClip
            val text = if (clip != null && clip.itemCount > 0) {
                clip.getItemAt(0).coerceToText(activity)?.toString() ?: ""
            } else ""
            ok(JSONObject().put("text", text))
        } catch (e: Exception) {
            err(e.message ?: "读取剪贴板失败")
        }
    }

    @JavascriptInterface
    fun openTencentMeeting(): String {
        return try {
            val launch = activity.packageManager.getLaunchIntentForPackage(ReminderScheduler.TENCENT_MEETING_PACKAGE)
            if (launch == null) {
                err("未检测到腾讯会议 App，请先在应用商店安装腾讯会议")
            } else {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                activity.startActivity(launch)
                ok()
            }
        } catch (e: Exception) {
            err(e.message ?: "打开腾讯会议失败，请手动打开腾讯会议 App")
        }
    }

    @JavascriptInterface
    fun openExternal(url: String): Boolean {
        return try {
            val i = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(i)
            true
        } catch (e: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun prepareImage(path: String, maxDim: Int, quality: Int): String {
        val j = MediaTools.prepareImage(activity, path, if (maxDim > 0) maxDim else 2048, if (quality > 0) quality else 86)
        return j.toString()
    }

    @JavascriptInterface
    fun log(level: String, message: String) {
        Log.i("AMI_WEB", "[$level] $message")
        val lv = level.lowercase()
        if (lv == "error" || lv == "warn" || lv == "warning") {
            DiagLog.append(activity, "web/$lv", message)
        }
    }

    @JavascriptInterface
    fun call(callbackId: String, method: String, payloadJson: String) {
        activity.handleNativeCall(callbackId, method, payloadJson)
    }

    @JavascriptInterface
    fun httpStart(requestId: String, requestJson: String) {
        activity.httpBridge.start(requestId, requestJson)
    }

    @JavascriptInterface
    fun httpAbort(requestId: String) {
        activity.httpBridge.abort(requestId)
    }

    @JavascriptInterface
    fun notify(id: String, title: String, body: String, page: String): Boolean {
        return activity.postNotification(id, title, body, page)
    }

    @JavascriptInterface
    fun syncAlarms(json: String): Boolean {
        return activity.syncAlarms(json)
    }

    @JavascriptInterface
    fun ensureNotificationPermission(): Boolean {
        return activity.ensureNotificationPermission()
    }

    companion object {
        private const val KEY_ALIAS = "ami_master_key_v1"
    }
}
