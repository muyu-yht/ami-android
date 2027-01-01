package com.yht.ami

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlarmManager
import android.app.KeyguardManager
import android.app.NotificationManager
import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.Color
import android.graphics.drawable.Icon
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.FileProvider
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

class MainActivity : Activity() {
    lateinit var webView: WebView
    private lateinit var bridge: AmiBridge
    lateinit var httpBridge: HttpBridge
    private lateinit var rootContainer: FrameLayout

    private var pageLoaded = false
    private var pendingPage: String? = null
    private var pendingQuick: String? = null
    private var pendingShare: JSONObject? = null
    private var pendingAction: JSONObject? = null

    private var pendingPickCallback: String? = null
    private var pendingAvatarCallback: String? = null
    private var pendingSaveCallback: String? = null
    private var pendingSaveBase64: String? = null
    private var pendingSaveName: String? = null
    private var pendingNotifyPermissionRequest = false
    private var pendingNotifyCallback: String? = null
    private var pendingRecordPermissionCallback: String? = null
    private var pendingCaptureCallback: String? = null
    private var pendingCaptureFile: File? = null
    private var backCallback: Any? = null

    // ---------- 应用内录音 ----------
    // 录音由 RecordingService 前台服务保活，状态与结果经 RecordingController 读取

    // ---------- 应用锁 ----------
    private var lockOverlay: View? = null
    private var lockPinBtn: View? = null
    private var isLocked = false
    private var authInProgress = false
    private var initialLockChecked = false
    private var backgroundAt = 0L
    private var pendingDisableCallback: String? = null
    private var biometricCancel: CancellationSignal? = null
    private var biometricActive = false
    private var pendingSysCallback: String? = null
    private var pendingSysPayload: JSONObject? = null
    private var pendingSysAction: String? = null

    companion object {
        private const val REQ_PICK = 4101
        private const val REQ_SAVE = 4102
        private const val REQ_NOTIFY_PERM = 4103
        private const val REQ_UNLOCK = 4104
        private const val REQ_RECORD_AUDIO = 4105
        private const val REQ_SYS_CALENDAR = 4106
        private const val REQ_SYS_CONTACT = 4107
        private const val REQ_CAPTURE = 4108
        private const val REQ_AVATAR = 4109
        private const val SECURITY_PREFS = "ami_security"
        private const val KEY_APP_LOCK = "app_lock_enabled"
        private const val KEY_LOCK_GRACE = "app_lock_grace_seconds"
        private const val KEY_APP_PIN_HASH = "app_lock_pin_hash"
        private const val LOCK_GRACE_MS = 60_000L
    }

    @SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        httpBridge = HttpBridge(this)
        bridge = AmiBridge(this)
        ReminderScheduler.ensureChannel(this)
        DiagLog.append(this, "app", "onCreate ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})")

        rootContainer = FrameLayout(this)
        rootContainer.setBackgroundColor(0xFFFFFBF3.toInt())
        webView = WebView(this)
        webView.setBackgroundColor(0xFFFFFBF3.toInt())
        rootContainer.addView(webView, FrameLayout.LayoutParams(-1, -1))
        setContentView(rootContainer)
        // 浅色主题：强制状态栏 / 导航栏使用深色图标（Android 15 edge-to-edge 下避免白字看不清）
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR

        // Android 15 edge-to-edge：给系统栏和输入法留出安全区
        rootContainer.setOnApplyWindowInsetsListener { v, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(
                    WindowInsets.Type.systemBars() or WindowInsets.Type.ime() or WindowInsets.Type.displayCutout()
                )
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            } else {
                @Suppress("DEPRECATION")
                v.setPadding(
                    insets.systemWindowInsetLeft,
                    insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight,
                    insets.systemWindowInsetBottom
                )
            }
            insets
        }

        val s = webView.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.cacheMode = WebSettings.LOAD_DEFAULT
        s.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        s.mediaPlaybackRequiresUserGesture = false
        s.setSupportZoom(false)
        s.builtInZoomControls = false
        s.textZoom = 100

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        webView.addJavascriptInterface(bridge, "AmiNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                val uri = request?.url ?: return null
                if (uri.host != "appassets.androidplatform.net") return null
                return serveAsset(uri.path ?: "/")
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return false
                if (uri.host == "appassets.androidplatform.net") return false
                val scheme = (uri.scheme ?: "").lowercase()
                if (scheme == "http" || scheme == "https" || scheme == "mailto" || scheme == "tel") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (e: Exception) {
                        Toast.makeText(this@MainActivity, "未找到可打开该链接的应用", Toast.LENGTH_SHORT).show()
                    }
                    return true
                }
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                pageLoaded = true
                pendingPage?.let { deliverPage(it, pendingQuick) }
                pendingPage = null
                pendingQuick = null
                pendingAction?.let { deliverAction(it) }
                pendingAction = null
                pendingShare?.let { deliverShare(it) }
                pendingShare = null
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(consoleMessage: android.webkit.ConsoleMessage): Boolean {
                Log.i("AMI_CONSOLE", "[${consoleMessage.messageLevel()}] ${consoleMessage.message()} @${consoleMessage.lineNumber()}")
                return true
            }
        }

        buildLockOverlay()
        publishShortcuts()
        applySecureFlag(isAppLockEnabled())

        // Android 13+ 使用 OnBackInvokedCallback 接管手势返回（预测性返回框架），旧系统回退 onBackPressed
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                val cb = OnBackInvokedCallback { handleBackGesture() }
                onBackInvokedDispatcher.registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    cb
                )
                backCallback = cb
            } catch (_: Exception) {
            }
        }

        handleIncomingIntent(intent)
        webView.loadUrl("https://appassets.androidplatform.net/www/index.html")
        ensureNotificationPermission(silent = true)
        AmiWidgetUpdater.refreshAll(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    /** 统一处理深链页面、通知动作、快捷方式、系统分享。 */
    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null) return
        val action = intent.action ?: ""
        if (action == RecordingService.ACTION_STOP_AND_TRANSCRIBE) {
            // 通知栏「停止并转写」：先停止录音并移除通知，再把阿秘切到前台纪要页消费结果自动转写
            try {
                RecordingController.stopFromNotification(this)
            } catch (e: Exception) {
                DiagLog.append(this, "record", "stop from notification failed: ${e.message}")
            }
            try {
                val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
                nm.cancel(RecordingService.NOTIF_ID)
            } catch (_: Exception) {
            }
            intent.action = null
            if (intent.getStringExtra("ami_page").isNullOrBlank()) intent.putExtra("ami_page", "minutes")
            DiagLog.append(this, "record", "notification stop handled in MainActivity")
        }
        if (action == ReminderScheduler.ACTION_TODO_DONE) {
            val todoId = intent.getStringExtra("ami_action_id") ?: ""
            val notifId = intent.getStringExtra("ami_notif_id") ?: ""
            if (notifId.isNotEmpty()) {
                try {
                    val nm = getSystemService(NOTIFICATION_SERVICE) as android.app.NotificationManager
                    nm.cancel(notifId.hashCode())
                } catch (_: Exception) {
                }
            }
            if (todoId.isNotEmpty()) {
                val act = JSONObject().put("type", "todo_done").put("id", todoId)
                if (pageLoaded) deliverAction(act) else pendingAction = act
            }
            intent.action = null
            intent.removeExtra("ami_action_id")
            intent.removeExtra("ami_notif_id")
        }
        val page = intent.getStringExtra("ami_page")
        val quick = intent.getStringExtra("ami_quick")
        if (!page.isNullOrBlank()) {
            if (pageLoaded) deliverPage(page, quick) else {
                pendingPage = page
                pendingQuick = quick
            }
        }
        if (action == Intent.ACTION_SEND || action == Intent.ACTION_SEND_MULTIPLE) {
            val payload = captureShareIntent(intent, action)
            if (payload != null) {
                if (pageLoaded) deliverShare(payload) else pendingShare = payload
            }
            // 消费掉分享内容，避免 Activity 重建时重复导入
            intent.action = null
            intent.removeExtra(Intent.EXTRA_STREAM)
            intent.removeExtra(Intent.EXTRA_TEXT)
            intent.removeExtra(Intent.EXTRA_SUBJECT)
        }
    }

    private fun shareStreamUris(intent: Intent, action: String): ArrayList<Uri> {
        val uris = ArrayList<Uri>()
        if (action == Intent.ACTION_SEND_MULTIPLE) {
            val list: ArrayList<Uri>? = if (Build.VERSION.SDK_INT >= 33) {
                intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM)
            }
            if (list != null) uris.addAll(list)
        } else {
            val one: Uri? = if (Build.VERSION.SDK_INT >= 33) {
                intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(Intent.EXTRA_STREAM)
            }
            if (one != null) uris.add(one)
        }
        // 兜底：部分应用把分享内容放在 ClipData 或 intent.data 而不是 EXTRA_STREAM
        if (uris.isEmpty()) {
            try {
                val cd = intent.clipData
                if (cd != null) {
                    for (i in 0 until cd.itemCount) {
                        cd.getItemAt(i)?.uri?.let { uris.add(it) }
                    }
                }
            } catch (_: Exception) {
            }
        }
        if (uris.isEmpty()) {
            try {
                intent.data?.let { uris.add(it) }
            } catch (_: Exception) {
            }
        }
        return uris
    }

    private fun isDocumentShareMime(mime: String): Boolean {
        return mime == "application/pdf" ||
            mime == "application/msword" ||
            mime == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
            mime == "application/wps-office.doc" ||
            mime == "application/wps-office.docx"
    }

    private fun captureShareIntent(intent: Intent, action: String): JSONObject? {
        val mime = (intent.type ?: "").lowercase(Locale.US)
        val text = (intent.getCharSequenceExtra(Intent.EXTRA_TEXT) ?: intent.getCharSequenceExtra(Intent.EXTRA_SUBJECT))?.toString()?.trim() ?: ""
        val payload = JSONObject()
        if (action == Intent.ACTION_SEND && mime.startsWith("text/")) {
            if (text.isEmpty()) return null
            payload.put("kind", "text").put("text", text.take(20000))
            return payload
        }
        if (mime.startsWith("image/")) {
            val images = JSONArray()
            val errors = JSONArray()
            val uris = shareStreamUris(intent, action)
            val capped = uris.take(9)
            for ((idx, u) in capped.withIndex()) {
                try {
                    images.put(MediaTools.copyImageUri(this, u))
                } catch (e: Exception) {
                    errors.put("第 ${idx + 1} 张图片读取失败：${e.message ?: "未知错误"}")
                }
            }
            if (uris.size > 9) errors.put("一次最多处理 9 张图片，已忽略其余 ${uris.size - 9} 张")
            if (images.length() == 0 && text.isEmpty()) {
                Toast.makeText(this, errors.optString(0, "没有可接收的图片"), Toast.LENGTH_LONG).show()
                return null
            }
            payload.put("kind", "images")
            payload.put("images", images)
            payload.put("text", text.take(4000))
            payload.put("errors", errors)
            return payload
        }
        val isDoc = isDocumentShareMime(mime)
        val isAudio = mime.startsWith("audio/")
        if ((isDoc || isAudio) && (action == Intent.ACTION_SEND || action == Intent.ACTION_SEND_MULTIPLE)) {
            val uris = shareStreamUris(intent, action)
            if (uris.size > 1) {
                val files = JSONArray()
                val errors = JSONArray()
                for ((idx, u) in uris.take(9).withIndex()) {
                    try {
                        val copied = MediaTools.copyImportUri(this, u, if (isAudio) "分享音频" else "分享文档")
                        files.put(
                            JSONObject()
                                .put("kind", if (isAudio) "audio" else "document")
                                .put("filePath", copied.optString("path"))
                                .put("name", copied.optString("name"))
                                .put("mime", copied.optString("mime").ifBlank { mime })
                                .put("size", copied.optLong("size"))
                        )
                    } catch (e: Exception) {
                        errors.put("第 ${idx + 1} 个文件读取失败：${e.message ?: "未知错误"}")
                    }
                }
                if (uris.size > 9) errors.put("一次最多处理 9 个文件，已忽略其余 ${uris.size - 9} 个")
                if (files.length() == 0) {
                    Toast.makeText(this, errors.optString(0, "读取分享文件失败"), Toast.LENGTH_LONG).show()
                    if (text.isEmpty()) return null
                } else {
                    payload.put("kind", if (isAudio) "audios" else "documents")
                    payload.put("files", files)
                    payload.put("errors", errors)
                    if (text.isNotEmpty()) payload.put("text", text.take(4000))
                    DiagLog.append(this, "share", "multi kind=${payload.optString("kind")} count=${files.length()}")
                    return payload
                }
            }
            val uri = uris.firstOrNull()
            if (uri != null) {
                try {
                    val copied = MediaTools.copyImportUri(this, uri, if (isAudio) "分享音频" else "分享文档")
                    val kind = if (isAudio) "audio" else "document"
                    payload.put("kind", kind)
                    payload.put("filePath", copied.optString("path"))
                    payload.put("name", copied.optString("name"))
                    payload.put("mime", copied.optString("mime").ifBlank { mime })
                    payload.put("size", copied.optLong("size"))
                    if (text.isNotEmpty()) payload.put("text", text.take(4000))
                    DiagLog.append(this, "share", "file kind=$kind size=${copied.optLong("size")} mime=$mime")
                    return payload
                } catch (e: Exception) {
                    DiagLog.append(this, "share", "file failed: ${e.message}")
                    Toast.makeText(this, "读取分享文件失败：${e.message ?: "未知错误"}", Toast.LENGTH_LONG).show()
                    if (text.isEmpty()) return null
                }
            }
        }
        if (text.isEmpty()) return null
        payload.put("kind", "text").put("text", text.take(20000))
        return payload
    }

    private fun deliverPage(page: String, quick: String?) {
        val qp = JSONObject.quote(page)
        val qq = if (quick.isNullOrBlank()) "null" else JSONObject.quote(quick)
        webView.evaluateJavascript("window.__amiNativeNavigate && window.__amiNativeNavigate($qp, $qq);", null)
    }

    private fun deliverShare(payload: JSONObject) {
        val raw = JSONObject.quote(payload.toString())
        webView.evaluateJavascript("window.__amiNativeShare && window.__amiNativeShare($raw);", null)
    }

    private fun deliverAction(action: JSONObject) {
        val qType = JSONObject.quote(action.optString("type"))
        val qPayload = JSONObject.quote(action.toString())
        webView.evaluateJavascript("window.__amiNativeAction && window.__amiNativeAction($qType, $qPayload);", null)
    }

    private fun mimeOf(name: String): String {
        return when (name.substringAfterLast('.', "").lowercase()) {
            "html", "htm" -> "text/html"
            "js", "mjs" -> "application/javascript"
            "css" -> "text/css"
            "json" -> "application/json"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "svg" -> "image/svg+xml"
            "ico" -> "image/x-icon"
            "woff", "woff2", "ttf" -> "font/woff"
            "pdf" -> "application/pdf"
            "txt", "md" -> "text/plain"
            else -> "application/octet-stream"
        }
    }

    private fun serveAsset(rawPath: String): WebResourceResponse? {
        var rel = rawPath.trimStart('/')
        if (rel.isEmpty() || rel == "www" || rel == "www/") rel = "www/index.html"
        if (rel == "/") rel = "www/index.html"
        if (rel.contains("..")) return WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), null)
        return try {
            val stream = assets.open(rel)
            val mime = mimeOf(rel)
            val charset = if (mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg")) "utf-8" else null
            WebResourceResponse(mime, charset, stream)
        } catch (e: Exception) {
            Log.w("AMI_ASSET", "asset not found: $rel")
            WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), null)
        }
    }

    private fun publishShortcuts() {
        try {
            val sm = getSystemService(ShortcutManager::class.java) ?: return
            val icon = Icon.createWithResource(this, R.drawable.ic_ami)
            fun shortcut(id: String, label: String, page: String, quick: String? = null): ShortcutInfo {
                val i = Intent(this, MainActivity::class.java).apply {
                    action = "com.yht.ami.action.SHORTCUT"
                    putExtra("ami_page", page)
                    if (quick != null) putExtra("ami_quick", quick)
                }
                return ShortcutInfo.Builder(this, id)
                    .setShortLabel(label)
                    .setLongLabel(label)
                    .setIcon(icon)
                    .setIntent(i)
                    .build()
            }
            sm.dynamicShortcuts = listOf(
                shortcut("new_todo", "新建待办", "todo", "new_todo"),
                shortcut("schedule", "日程", "schedule"),
                shortcut("ask", "问阿秘", "search")
            )
        } catch (_: Exception) {
        }
    }

    // ---------- 应用锁 ----------
    private fun isAppLockEnabled(): Boolean =
        getSharedPreferences(SECURITY_PREFS, MODE_PRIVATE).getBoolean(KEY_APP_LOCK, false)

    private fun setAppLockEnabledPref(enabled: Boolean) {
        getSharedPreferences(SECURITY_PREFS, MODE_PRIVATE).edit().putBoolean(KEY_APP_LOCK, enabled).apply()
    }

    private fun isDeviceSecure(): Boolean {
        return try {
            val km = getSystemService(KEYGUARD_SERVICE) as KeyguardManager
            km.isDeviceSecure
        } catch (_: Exception) {
            false
        }
    }

    private fun applySecureFlag(enabled: Boolean) {
        try {
            if (enabled) window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } catch (_: Exception) {
        }
    }

    private fun buildLockOverlay() {
        val overlay = FrameLayout(this)
        overlay.setBackgroundColor(0xFFFFFBF3.toInt())
        overlay.isClickable = true
        overlay.visibility = View.GONE
        val box = LinearLayout(this)
        box.orientation = LinearLayout.VERTICAL
        box.gravity = Gravity.CENTER_HORIZONTAL
        val seal = TextView(this).apply {
            text = "秘"
            textSize = 34f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setBackgroundColor(0xFF8B5E34.toInt())
        }
        box.addView(seal, LinearLayout.LayoutParams(dp(64), dp(64)))
        val title = TextView(this).apply {
            text = "阿秘已锁定"
            textSize = 22f
            setTextColor(0xFF2B241D.toInt())
            gravity = Gravity.CENTER
        }
        val p = LinearLayout.LayoutParams(-2, -2)
        p.topMargin = dp(18)
        box.addView(title, p)
        val desc = TextView(this).apply {
            text = "验证指纹、人脸或锁屏密码后继续使用\n保护你的日程、待办与文书不被他人看到"
            textSize = 13f
            setTextColor(0xFF7A6A58.toInt())
            gravity = Gravity.CENTER
            setLineSpacing(0f, 1.35f)
        }
        val p2 = LinearLayout.LayoutParams(-2, -2)
        p2.topMargin = dp(8)
        box.addView(desc, p2)
        val btn = Button(this).apply {
            text = "解锁阿秘"
            textSize = 15f
            setTextColor(Color.WHITE)
            setBackgroundColor(0xFF8B5E34.toInt())
            setOnClickListener { requestUnlock() }
        }
        val p3 = LinearLayout.LayoutParams(dp(180), dp(46))
        p3.topMargin = dp(24)
        box.addView(btn, p3)
        val pinBtn = Button(this).apply {
            text = "输入阿秘密码"
            textSize = 14f
            setTextColor(0xFF8B5E34.toInt())
            setBackgroundColor(0x00000000)
            visibility = View.GONE
            setOnClickListener { promptAppPin() }
        }
        val p4 = LinearLayout.LayoutParams(dp(180), dp(42))
        p4.topMargin = dp(6)
        box.addView(pinBtn, p4)
        lockPinBtn = pinBtn
        overlay.addView(box, FrameLayout.LayoutParams(-1, -1, Gravity.CENTER))
        rootContainer.addView(overlay, FrameLayout.LayoutParams(-1, -1))
        lockOverlay = overlay
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density + 0.5f).toInt()

    private fun lockApp(autoPrompt: Boolean) {
        isLocked = true
        lockOverlay?.visibility = View.VISIBLE
        lockPinBtn?.visibility = if (hasAppPin()) View.VISIBLE else View.GONE
        if (autoPrompt && !hasAppPin()) requestUnlock()
    }

    private fun lockGraceMs(): Long {
        val sec = getSharedPreferences(SECURITY_PREFS, MODE_PRIVATE).getInt(KEY_LOCK_GRACE, 60).coerceIn(0, 3600)
        return sec * 1000L
    }

    private fun lockGraceSeconds(): Int = (lockGraceMs() / 1000L).toInt()

    private fun setLockGraceSeconds(sec: Int): Int {
        val v = sec.coerceIn(0, 3600)
        getSharedPreferences(SECURITY_PREFS, MODE_PRIVATE).edit().putInt(KEY_LOCK_GRACE, v).apply()
        return v
    }

    private fun pinHash(pin: String): String {
        return try {
            val md = java.security.MessageDigest.getInstance("SHA-256")
            val bytes = md.digest(("ami-lock|$packageName|$pin").toByteArray(Charsets.UTF_8))
            bytes.joinToString("") { "%02x".format(it) }
        } catch (_: Exception) {
            ""
        }
    }

    private fun hasAppPin(): Boolean = !getSharedPreferences(SECURITY_PREFS, MODE_PRIVATE).getString(KEY_APP_PIN_HASH, "").isNullOrBlank()

    private fun verifyAppPin(pin: String): Boolean {
        val saved = getSharedPreferences(SECURITY_PREFS, MODE_PRIVATE).getString(KEY_APP_PIN_HASH, "") ?: return false
        if (saved.isBlank() || pin.isBlank()) return false
        val h = pinHash(pin)
        if (h.length != saved.length) return false
        var diff = 0
        for (i in h.indices) diff = diff or (h[i].code xor saved[i].code)
        return diff == 0
    }

    private fun promptAppPin() {
        val box = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding(dp(20), dp(8), dp(20), dp(4))
        }
        val input = android.widget.EditText(this).apply {
            inputType = android.text.InputType.TYPE_CLASS_NUMBER or android.text.InputType.TYPE_NUMBER_VARIATION_PASSWORD
            hint = "输入阿秘密码（4–8 位数字）"
            isSingleLine = true
            textSize = 16f
        }
        box.addView(input)
        val dlg = android.app.AlertDialog.Builder(this)
            .setTitle("输入阿秘密码")
            .setMessage("忘记密码可在「设置 → 应用锁」关闭应用锁后重新设置")
            .setView(box)
            .setPositiveButton("解锁", null)
            .setNegativeButton("取消", null)
            .create()
        dlg.setOnShowListener {
            dlg.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val pin = input.text.toString().trim()
                if (verifyAppPin(pin)) {
                    dlg.dismiss()
                    unlockApp()
                } else {
                    input.setText("")
                    Toast.makeText(this, "密码不正确，请重试", Toast.LENGTH_SHORT).show()
                    input.requestFocus()
                }
            }
        }
        try { dlg.show() } catch (_: Exception) {
        }
    }

    private fun unlockApp() {
        if (biometricActive) {
            biometricActive = false
            try {
                biometricCancel?.cancel()
            } catch (_: Exception) {
            }
        }
        biometricCancel = null
        isLocked = false
        authInProgress = false
        backgroundAt = 0L
        lockOverlay?.visibility = View.GONE
    }

    private fun requestUnlock(): Boolean {
        if (authInProgress) return true
        return try {
            if (!isDeviceSecure()) {
                Toast.makeText(this, "请先在系统设置中设置锁屏密码（或指纹/人脸/图案），再使用应用锁", Toast.LENGTH_LONG).show()
                return false
            }
            // Android 11+ 优先使用系统 BiometricPrompt：指纹/人脸识别失败或未录入时自动回退到锁屏密码/图案
            if (Build.VERSION.SDK_INT >= 30 && showPlatformBiometricPrompt()) {
                return true
            }
            val km = getSystemService(KEYGUARD_SERVICE) as KeyguardManager
            val i = km.createConfirmDeviceCredentialIntent("解锁阿秘", "验证身份后继续使用") ?: return false
            authInProgress = true
            @Suppress("DEPRECATION")
            startActivityForResult(i, REQ_UNLOCK)
            true
        } catch (e: Exception) {
            authInProgress = false
            Toast.makeText(this, "无法调起系统身份验证：" + (e.message ?: "未知错误"), Toast.LENGTH_LONG).show()
            false
        }
    }

    private fun showPlatformBiometricPrompt(): Boolean {
        if (Build.VERSION.SDK_INT < 30) return false
        return try {
            val bm = getSystemService(BIOMETRIC_SERVICE) as? BiometricManager
            val auth = BiometricManager.Authenticators.BIOMETRIC_STRONG or
                BiometricManager.Authenticators.DEVICE_CREDENTIAL
            if (bm == null || bm.canAuthenticate(auth) != BiometricManager.BIOMETRIC_SUCCESS) {
                return false
            }
            val cancel = CancellationSignal()
            val prompt = BiometricPrompt.Builder(this)
                .setTitle("解锁阿秘")
                .setSubtitle("验证指纹、人脸或锁屏密码后继续使用")
                .setAllowedAuthenticators(auth)
                .setConfirmationRequired(false)
                .build()
            authInProgress = true
            biometricCancel = cancel
            biometricActive = true
            prompt.authenticate(cancel, mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
                    if (!biometricActive) return
                    biometricActive = false
                    biometricCancel = null
                    authInProgress = false
                    DiagLog.append(this@MainActivity, "lock", "biometric unlock succeeded")
                    completeUnlockSuccess()
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
                    if (!biometricActive) return
                    biometricActive = false
                    biometricCancel = null
                    authInProgress = false
                    DiagLog.append(this@MainActivity, "lock", "biometric auth canceled/error code=$errorCode")
                    completeUnlockCanceled()
                }

                override fun onAuthenticationFailed() {
                    // 单次识别失败（如指纹不匹配）时系统弹窗保持打开，用户可重试或改用锁屏密码
                }
            })
            true
        } catch (e: Exception) {
            biometricActive = false
            biometricCancel = null
            authInProgress = false
            DiagLog.append(this, "lock", "biometric prompt unavailable: ${e.message}")
            false
        }
    }

    private fun completeUnlockSuccess() {
        val disableCb = pendingDisableCallback
        pendingDisableCallback = null
        if (disableCb != null) {
            setAppLockEnabledPref(false)
            applySecureFlag(false)
            resolveCall(disableCb, true, JSONObject().put("ok", true).put("enabled", false).toString())
        }
        unlockApp()
    }

    private fun completeUnlockCanceled() {
        val disableCb = pendingDisableCallback
        pendingDisableCallback = null
        if (disableCb != null) {
            resolveCall(
                disableCb, true,
                JSONObject().put("ok", false).put("enabled", true).put("canceled", true)
                    .put("error", "已取消身份验证").toString()
            )
        }
        // 当前处于锁定状态时保留遮罩，等用户再次点「解锁阿秘」或输入阿秘密码
    }

    private fun lockStatusJson(): JSONObject = JSONObject()
        .put("ok", true)
        .put("enabled", isAppLockEnabled())
        .put("secure", isDeviceSecure())
        .put("locked", isLocked)
        .put("graceSeconds", lockGraceSeconds())
        .put("hasPin", hasAppPin())

    override fun onResume() {
        super.onResume()
        if (isAppLockEnabled() && !isLocked && !authInProgress) {
            if (!initialLockChecked) {
                lockApp(autoPrompt = true)
            } else if (backgroundAt > 0L && SystemClock.elapsedRealtime() - backgroundAt >= lockGraceMs()) {
                lockApp(autoPrompt = true)
            }
        }
        initialLockChecked = true
        backgroundAt = 0L
    }

    override fun onStop() {
        super.onStop()
        if (isAppLockEnabled() && !authInProgress && !isLocked) {
            backgroundAt = SystemClock.elapsedRealtime()
        }
        AmiWidgetUpdater.refreshAll(this)
    }

    // ---------- 原生异步调用（文件选择/保存/分享/OCR/应用锁） ----------
    fun handleNativeCall(callbackId: String, method: String, payloadJson: String) {
        runOnUiThread {
            try {
                val payload = if (payloadJson.isBlank()) JSONObject() else JSONObject(payloadJson)
                when (method) {
                    "pickFile" -> startPick(callbackId, payload)
                    "pickAvatar" -> startAvatarPick(callbackId)
                    "saveFile" -> startSave(callbackId, payload)
                    "shareText" -> {
                        val text = payload.optString("text", "")
                        val title = payload.optString("title", "分享")
                        val send = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_TEXT, text)
                        }
                        startActivity(Intent.createChooser(send, title))
                        resolveCall(callbackId, true, JSONObject().put("ok", true).toString())
                    }
                    "toast" -> {
                        Toast.makeText(this, payload.optString("text", ""), Toast.LENGTH_SHORT).show()
                        resolveCall(callbackId, true, JSONObject().put("ok", true).toString())
                    }
                    "openAppSettings" -> {
                        val i = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        startActivity(i)
                        resolveCall(callbackId, true, JSONObject().put("ok", true).toString())
                    }
                    "notificationPermission" -> requestNotificationPermissionCall(callbackId)
                    "notificationStatus" -> resolveCall(callbackId, true, notificationStatusJson().toString())
                    "openNotificationSettings" -> {
                        openNotificationSettings()
                        resolveCall(callbackId, true, JSONObject().put("ok", true).toString())
                    }
                    "capturePhoto" -> startCapture(callbackId)
                    "openSavedFile" -> openSavedFileCall(callbackId, payload)
                    "shareSavedFile" -> shareSavedFileCall(callbackId, payload)
                    "exactAlarmStatus" -> {
                        resolveCall(callbackId, true, JSONObject().put("ok", true).put("granted", canExactAlarm()).toString())
                    }
                    "requestExactAlarm" -> {
                        openExactAlarmSettings()
                        resolveCall(callbackId, true, JSONObject().put("ok", true).put("granted", canExactAlarm()).toString())
                    }
                    "ocrImage" -> {
                        val filePath = payload.optString("filePath", "")
                        val lang = payload.optString("lang", "auto")
                        if (filePath.isBlank()) {
                            resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "缺少图片路径").put("code", "OCR_BAD_PATH").toString())
                        } else {
                            OcrEngine.recognize(this, filePath, lang) { res -> resolveCall(callbackId, true, res.toString()) }
                        }
                    }
                    "appLockStatus" -> resolveCall(callbackId, true, lockStatusJson().toString())
                    "snoozeMinutesGet" -> resolveCall(callbackId, true, JSONObject().put("ok", true).put("minutes", ReminderScheduler.getSnoozeMinutes(this)).toString())
                    "snoozeMinutesSet" -> {
                        val v = ReminderScheduler.setSnoozeMinutes(this, payload.optInt("minutes", 30))
                        resolveCall(callbackId, true, JSONObject().put("ok", true).put("minutes", v).toString())
                    }
                    "makePdf" -> {
                        try {
                            val bytes = PdfExport.render(payload.optString("title", "阿秘导出"), payload.optString("text", ""))
                            val b64 = android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
                            resolveCall(callbackId, true, JSONObject().put("ok", true).put("base64", b64).put("size", bytes.size).toString())
                        } catch (e: Exception) {
                            resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "生成 PDF 失败：${e.message ?: "未知错误"}").toString())
                        }
                    }
                    "appLockSet" -> handleAppLockSet(callbackId, payload)
                    "appLockGraceSet" -> {
                        val v = setLockGraceSeconds(payload.optInt("seconds", 60))
                        resolveCall(callbackId, true, lockStatusJson().put("graceSeconds", v).toString())
                    }
                    "appLockPinSet" -> {
                        val pin = payload.optString("pin", "").trim()
                        if (pin.isEmpty()) {
                            getSharedPreferences(SECURITY_PREFS, MODE_PRIVATE).edit().remove(KEY_APP_PIN_HASH).apply()
                            resolveCall(callbackId, true, JSONObject().put("ok", true).put("hasPin", false).toString())
                        } else if (!Regex("^\\d{4,8}$").matches(pin)) {
                            resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "密码需为 4–8 位数字").toString())
                        } else {
                            getSharedPreferences(SECURITY_PREFS, MODE_PRIVATE).edit().putString(KEY_APP_PIN_HASH, pinHash(pin)).apply()
                            resolveCall(callbackId, true, JSONObject().put("ok", true).put("hasPin", true).toString())
                        }
                    }
                    "notifyDismiss" -> {
                        val id = payload.optString("id", "")
                        if (id.isNotEmpty()) {
                            try {
                                val nm = getSystemService(NOTIFICATION_SERVICE) as android.app.NotificationManager
                                nm.cancel(id.hashCode())
                            } catch (_: Exception) {
                            }
                        }
                        resolveCall(callbackId, true, JSONObject().put("ok", true).toString())
                    }
                    "refreshWidgets" -> {
                        AmiWidgetUpdater.refreshAll(this)
                        resolveCall(callbackId, true, JSONObject().put("ok", true).toString())
                    }
                    "recordingStatus" -> resolveCall(callbackId, true, RecordingController.statusJson().toString())
                    "startRecording" -> startRecordingCall(callbackId)
                    "stopRecording" -> resolveCall(callbackId, true, RecordingController.stop(this).toString())
                    "cancelRecording" -> resolveCall(callbackId, true, RecordingController.cancel(this).toString())
                    "systemCalendarAdd" -> handleSystemWrite(callbackId, payload, "calendar")
                    "systemContactAdd" -> handleSystemWrite(callbackId, payload, "contact")
                    "diagnosticInfo" -> resolveCall(callbackId, true, diagnosticInfoJson().toString())
                    else -> resolveCall(callbackId, false, JSONObject().put("ok", false).put("error", "未知原生方法：$method").toString())
                }
            } catch (e: Exception) {
                DiagLog.append(this, "native", "$method failed: ${e.message}")
                resolveCall(callbackId, false, JSONObject().put("ok", false).put("error", e.message ?: "原生调用失败").toString())
            }
        }
    }

    // ---------- 应用内录音（低码率 M4A，90 分钟自动停止，麦克风前台服务保活） ----------
    private fun startRecordingCall(callbackId: String) {
        if (RecordingController.isActive) {
            resolveCall(callbackId, true, JSONObject().put("ok", false).put("recording", true).put("error", "正在录音中").toString())
            return
        }
        // 录音同时申请通知权限：Android 13+ 没有通知权限时，前台服务通知与「停止并转写」按钮不会显示
        val missing = ArrayList<String>()
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.RECORD_AUDIO)
        }
        if (Build.VERSION.SDK_INT >= 33 && !hasNotificationPermission()) {
            missing.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        if (missing.isNotEmpty()) {
            if (pendingRecordPermissionCallback != null) {
                resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "正在等待录音权限").toString())
                return
            }
            pendingRecordPermissionCallback = callbackId
            requestPermissions(missing.toTypedArray(), REQ_RECORD_AUDIO)
            return
        }
        startRecordingNow(callbackId)
    }

    private fun startRecordingNow(callbackId: String, notifyGranted: Boolean = hasNotificationPermission()) {
        val res = RecordingController.start(this)
        if (res.optBoolean("ok", false) && !notifyGranted) {
            res.put("notifyDenied", true)
        }
        resolveCall(callbackId, true, res.toString())
    }

    private fun diagnosticInfoJson(): JSONObject {
        val sb = StringBuilder()
        sb.appendLine("应用：阿秘 Android")
        sb.appendLine("版本：${BuildConfig.VERSION_NAME} (versionCode ${BuildConfig.VERSION_CODE})")
        sb.appendLine("构建类型：${BuildConfig.BUILD_TYPE} / debug=${BuildConfig.DEBUG}")
        sb.appendLine("设备：${Build.MANUFACTURER} ${Build.MODEL}")
        sb.appendLine("Android：${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})")
        sb.appendLine("ABI：${Build.SUPPORTED_ABIS.joinToString(", ")}")
        sb.appendLine("语言/时区：${Locale.getDefault()} / ${TimeZone.getDefault().id}")
        try {
            val pkg = WebView.getCurrentWebViewPackage()
            if (pkg != null) sb.appendLine("WebView：${pkg.packageName} ${pkg.versionName}")
        } catch (_: Exception) {
        }
        try {
            val dm = resources.displayMetrics
            sb.appendLine("屏幕：${dm.widthPixels}x${dm.heightPixels} @${dm.density}")
        } catch (_: Exception) {
        }
        val log = DiagLog.tail(this, 200)
        return JSONObject().put("ok", true).put("text", sb.toString().trim()).put("nativeLog", log)
    }

    private fun handleAppLockSet(callbackId: String, payload: JSONObject) {
        val enabled = payload.optBoolean("enabled", false)
        if (enabled) {
            if (!isDeviceSecure()) {
                resolveCall(
                    callbackId,
                    true,
                    JSONObject().put("ok", false).put("enabled", false)
                        .put("error", "请先在系统设置中设置锁屏密码（或指纹/人脸/图案）后再开启应用锁").toString()
                )
                return
            }
            setAppLockEnabledPref(true)
            applySecureFlag(true)
            resolveCall(callbackId, true, JSONObject().put("ok", true).put("enabled", true).toString())
            return
        }
        // 关闭应用锁前先让系统验证一次身份，避免旁人拿到解锁中的手机直接关掉
        if (!isAppLockEnabled()) {
            resolveCall(callbackId, true, JSONObject().put("ok", true).put("enabled", false).toString())
            return
        }
        if (pendingDisableCallback != null) {
            resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "正在验证身份，请稍候").toString())
            return
        }
        pendingDisableCallback = callbackId
        if (!requestUnlock()) {
            pendingDisableCallback = null
            resolveCall(callbackId, true, JSONObject().put("ok", false).put("enabled", true).put("error", "无法调起系统身份验证，未关闭应用锁").toString())
        }
    }

    private fun startCapture(callbackId: String) {
        if (pendingCaptureCallback != null) {
            resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "已有拍照操作正在进行").toString())
            return
        }
        var file: File? = null
        try {
            val dir = File(filesDir, "ami-data/imports").apply { mkdirs() }
            val ts = System.currentTimeMillis()
            val out = File(dir, "impp_${ts}_${Integer.toHexString(ts.hashCode())}_拍照.jpg")
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", out)
            val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                clipData = ClipData.newRawUri("capture", uri)
                addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            file = out
            pendingCaptureCallback = callbackId
            pendingCaptureFile = out
            @Suppress("DEPRECATION")
            startActivityForResult(intent, REQ_CAPTURE)
        } catch (e: Exception) {
            pendingCaptureCallback = null
            pendingCaptureFile = null
            runCatching { file?.delete() }
            resolveCall(
                callbackId, true,
                JSONObject().put("ok", false)
                    .put("error", "未找到可用的相机应用，请改用「识别图片」从相册选择：" + (e.message ?: "无法启动相机"))
                    .toString()
            )
        }
    }

    private fun openSavedFileCall(callbackId: String, payload: JSONObject) {
        try {
            val uriStr = payload.optString("uri", "").trim()
            val uri = Uri.parse(uriStr)
            if (uriStr.isBlank() || uri.scheme != "content") {
                resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "缺少可打开的文件地址").toString())
                return
            }
            var mime = payload.optString("mime", "").trim()
            if (mime.isBlank()) {
                mime = try {
                    contentResolver.getType(uri) ?: ""
                } catch (_: Exception) {
                    ""
                }
            }
            if (mime.isBlank()) mime = "*/*"
            val i = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, mime)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(i)
            resolveCall(callbackId, true, JSONObject().put("ok", true).toString())
        } catch (e: Exception) {
            DiagLog.append(this, "export", "open saved file failed: ${e.message}")
            resolveCall(
                callbackId, true,
                JSONObject().put("ok", false)
                    .put("error", "没有找到可以打开此文件的应用，可改用「分享文件」发送到其他应用")
                    .toString()
            )
        }
    }

    private fun shareSavedFileCall(callbackId: String, payload: JSONObject) {
        try {
            val uriStr = payload.optString("uri", "").trim()
            val uri = Uri.parse(uriStr)
            if (uriStr.isBlank() || uri.scheme != "content") {
                resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "缺少可分享的文件地址").toString())
                return
            }
            var mime = payload.optString("mime", "").trim()
            if (mime.isBlank()) {
                mime = try {
                    contentResolver.getType(uri) ?: ""
                } catch (_: Exception) {
                    ""
                }
            }
            if (mime.isBlank()) mime = "*/*"
            val title = payload.optString("title", "").ifBlank { "分享文件" }
            val send = Intent(Intent.ACTION_SEND).apply {
                type = mime
                putExtra(Intent.EXTRA_STREAM, uri)
                clipData = ClipData.newUri(contentResolver, title, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(Intent.createChooser(send, title))
            resolveCall(callbackId, true, JSONObject().put("ok", true).toString())
        } catch (e: Exception) {
            DiagLog.append(this, "export", "share saved file failed: ${e.message}")
            resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "无法分享此文件：" + (e.message ?: "未知错误")).toString())
        }
    }

    private fun startPick(callbackId: String, payload: JSONObject) {
        if (pendingPickCallback != null) {
            resolveCall(callbackId, false, JSONObject().put("ok", false).put("error", "已有文件选择正在进行").toString())
            return
        }
        pendingPickCallback = callbackId
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            val mimes = payload.optJSONArray("mimeTypes")
            if (mimes != null && mimes.length() > 0) {
                val arr = Array(mimes.length()) { mimes.optString(it) }
                putExtra(Intent.EXTRA_MIME_TYPES, arr)
            }
        }
        try {
            startActivityForResult(intent, REQ_PICK)
        } catch (e: Exception) {
            pendingPickCallback = null
            resolveCall(callbackId, false, JSONObject().put("ok", false).put("error", "无法打开文件选择器").toString())
        }
    }

    private fun startAvatarPick(callbackId: String) {
        if (pendingAvatarCallback != null || pendingPickCallback != null) {
            resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "已有文件选择正在进行").toString())
            return
        }
        pendingAvatarCallback = callbackId
        // Android 13+ 优先系统照片选择器（无需存储权限）；旧系统回退到系统文档选择器（同样不申请存储权限）
        val primary = if (Build.VERSION.SDK_INT >= 33) {
            Intent(MediaStore.ACTION_PICK_IMAGES).apply { type = "image/*" }
        } else {
            Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "image/*"
            }
        }
        try {
            startActivityForResult(primary, REQ_AVATAR)
        } catch (e: Exception) {
            if (Build.VERSION.SDK_INT >= 33) {
                try {
                    val fallback = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                    }
                    startActivityForResult(fallback, REQ_AVATAR)
                    return
                } catch (_: Exception) {
                }
            }
            pendingAvatarCallback = null
            resolveCall(callbackId, true, JSONObject().put("ok", false).put("error", "无法打开系统照片选择器").toString())
        }
    }

    private fun startSave(callbackId: String, payload: JSONObject) {
        if (pendingSaveCallback != null) {
            resolveCall(callbackId, false, JSONObject().put("ok", false).put("error", "已有保存操作正在进行").toString())
            return
        }
        val name = payload.optString("name", "阿秘导出.txt")
        val mime = payload.optString("mime", "application/octet-stream")
        val b64 = payload.optString("base64", "")
        pendingSaveCallback = callbackId
        pendingSaveBase64 = b64
        pendingSaveName = name
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mime
            putExtra(Intent.EXTRA_TITLE, name)
        }
        try {
            startActivityForResult(intent, REQ_SAVE)
        } catch (e: Exception) {
            pendingSaveCallback = null
            pendingSaveBase64 = null
            resolveCall(callbackId, false, JSONObject().put("ok", false).put("error", "无法打开保存位置").toString())
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_AVATAR) {
            val cb = pendingAvatarCallback ?: return
            pendingAvatarCallback = null
            if (resultCode != RESULT_OK || data?.data == null) {
                resolveCall(cb, true, JSONObject().put("ok", false).put("canceled", true).toString())
                return
            }
            val res = MediaTools.prepareAvatarUri(this, data.data!!, 256, 84)
            resolveCall(cb, true, res.toString())
        } else if (requestCode == REQ_PICK) {
            val cb = pendingPickCallback ?: return
            pendingPickCallback = null
            if (resultCode != RESULT_OK || data?.data == null) {
                resolveCall(cb, true, JSONObject().put("ok", false).put("canceled", true).toString())
                return
            }
            try {
                val res = copyUriToImports(data.data!!)
                resolveCall(cb, true, res.toString())
            } catch (e: Exception) {
                resolveCall(cb, false, JSONObject().put("ok", false).put("error", e.message ?: "读取文件失败").toString())
            }
        } else if (requestCode == REQ_SAVE) {
            val cb = pendingSaveCallback ?: return
            val b64 = pendingSaveBase64
            pendingSaveCallback = null
            pendingSaveBase64 = null
            if (resultCode != RESULT_OK || data?.data == null) {
                resolveCall(cb, true, JSONObject().put("ok", false).put("canceled", true).toString())
                return
            }
            try {
                val uri = data.data!!
                val bytes = Base64.decode(b64 ?: "", Base64.DEFAULT)
                contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: throw Exception("无法写入目标文件")
                resolveCall(cb, true, JSONObject().put("ok", true).put("uri", uri.toString()).put("name", pendingSaveName ?: "").toString())
            } catch (e: Exception) {
                resolveCall(cb, false, JSONObject().put("ok", false).put("error", e.message ?: "保存失败").toString())
            }
        } else if (requestCode == REQ_UNLOCK) {
            authInProgress = false
            if (resultCode == RESULT_OK) completeUnlockSuccess() else completeUnlockCanceled()
        } else if (requestCode == REQ_CAPTURE) {
            val cb = pendingCaptureCallback
            val f = pendingCaptureFile
            pendingCaptureCallback = null
            pendingCaptureFile = null
            if (cb == null) return
            if (f != null && f.isFile && f.length() > 0L) {
                DiagLog.append(this, "capture", "ok size=${f.length()}")
                resolveCall(
                    cb, true,
                    JSONObject().put("ok", true)
                        .put("filePath", "/ami-data/imports/${f.name}")
                        .put("name", f.name)
                        .put("size", f.length())
                        .put("mime", "image/jpeg")
                        .toString()
                )
            } else {
                runCatching { f?.delete() }
                DiagLog.append(this, "capture", "canceled resultCode=$resultCode")
                resolveCall(cb, true, JSONObject().put("ok", false).put("canceled", true).toString())
            }
        }
    }

    private fun copyUriToImports(uri: Uri): JSONObject {
        var displayName = "导入文件"
        var size = -1L
        contentResolver.query(uri, null, null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val nameIdx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIdx = c.getColumnIndex(OpenableColumns.SIZE)
                if (nameIdx >= 0) c.getString(nameIdx)?.let { displayName = it }
                if (sizeIdx >= 0 && !c.isNull(sizeIdx)) size = c.getLong(sizeIdx)
            }
        }
        if (size > 120L * 1024 * 1024) throw Exception("文件超过 120 MB 上限")
        val safe = displayName.replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1f]"), "_").take(80).ifBlank { "导入文件" }
        val dir = File(filesDir, "ami-data/imports").apply { mkdirs() }
        val stored = "impp_${System.currentTimeMillis()}_${Integer.toHexString(safe.hashCode())}_$safe"
        val out = File(dir, stored)
        var total = 0L
        contentResolver.openInputStream(uri)?.use { ins ->
            out.outputStream().use { outs ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = ins.read(buf)
                    if (n < 0) break
                    total += n
                    if (total > 120L * 1024 * 1024) throw Exception("文件超过 120 MB 上限")
                    outs.write(buf, 0, n)
                }
            }
        } ?: throw Exception("无法读取所选文件")
        return JSONObject()
            .put("ok", true)
            .put("files", JSONArray().put(
                JSONObject()
                    .put("path", "/ami-data/imports/$stored")
                    .put("name", displayName)
                    .put("size", total)
                    .put("mime", contentResolver.getType(uri) ?: "")
            ))
    }

    private fun resolveCall(callbackId: String, ok: Boolean, payloadJson: String) {
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__amiNativeResolve && window.__amiNativeResolve(${JSONObject.quote(callbackId)}, $ok, ${JSONObject.quote(payloadJson)});",
                null
            )
        }
    }

    // ---------- 通知权限 / 通知 / 闹钟 ----------
    private fun hasNotificationPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= 33) {
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        } else true
    }

    fun ensureNotificationPermission(): Boolean {
        if (hasNotificationPermission()) return true
        ensureNotificationPermission(silent = false)
        return false
    }

    private fun ensureNotificationPermission(silent: Boolean) {
        if (hasNotificationPermission()) return
        if (Build.VERSION.SDK_INT >= 33) {
            if (silent) return
            if (!pendingNotifyPermissionRequest) {
                pendingNotifyPermissionRequest = true
                requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIFY_PERM)
            }
        }
    }

    /** 设置页「允许通知提醒」按钮：等待系统授权结果后再回调 JS，避免提示“再点一次确认”。 */
    private fun requestNotificationPermissionCall(callbackId: String) {
        if (hasNotificationPermission()) {
            resolveCall(callbackId, true, JSONObject().put("ok", true).put("granted", true).toString())
            return
        }
        if (Build.VERSION.SDK_INT < 33) {
            resolveCall(callbackId, true, JSONObject().put("ok", true).put("granted", true).toString())
            return
        }
        if (pendingNotifyCallback != null) {
            resolveCall(
                callbackId, true,
                JSONObject().put("ok", false).put("granted", hasNotificationPermission())
                    .put("error", "正在等待通知权限授权结果").toString()
            )
            return
        }
        pendingNotifyCallback = callbackId
        if (!pendingNotifyPermissionRequest) {
            pendingNotifyPermissionRequest = true
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIFY_PERM)
        }
    }

    private fun notificationStatusJson(): JSONObject {
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        val notificationsEnabled = try {
            nm.areNotificationsEnabled()
        } catch (_: Exception) {
            hasNotificationPermission()
        }
        var channelEnabled = true
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                val ch = nm.getNotificationChannel(ReminderScheduler.CHANNEL_ID)
                channelEnabled = ch != null && ch.importance != NotificationManager.IMPORTANCE_NONE
            } catch (_: Exception) {
                channelEnabled = true
            }
        }
        val batteryUnrestricted = if (Build.VERSION.SDK_INT >= 23) {
            try {
                (getSystemService(POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(packageName)
            } catch (_: Exception) {
                false
            }
        } else true
        return JSONObject()
            .put("ok", true)
            .put("permissionGranted", hasNotificationPermission())
            .put("notificationsEnabled", notificationsEnabled)
            .put("channelEnabled", channelEnabled)
            .put("exactAlarm", canExactAlarm())
            .put("batteryUnrestricted", batteryUnrestricted)
    }

    private fun openNotificationSettings() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                val i = Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).apply {
                    putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                    putExtra(Settings.EXTRA_CHANNEL_ID, ReminderScheduler.CHANNEL_ID)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(i)
            } else {
                startActivity(
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            }
        } catch (e: Exception) {
            try {
                startActivity(
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            } catch (_: Exception) {
                Toast.makeText(this, "无法打开系统通知设置，请手动进入 系统设置 → 应用 → 阿秘 → 通知", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun handleSystemWrite(callbackId: String, payload: JSONObject, kind: String) {
        val perms = if (kind == "calendar") arrayOf(Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR) else arrayOf(Manifest.permission.WRITE_CONTACTS)
        val req = if (kind == "calendar") REQ_SYS_CALENDAR else REQ_SYS_CONTACT
        if (perms.any { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }) {
            pendingSysCallback = callbackId
            pendingSysPayload = payload
            pendingSysAction = kind
            requestPermissions(perms, req)
            return
        }
        runSystemWrite(callbackId, payload, kind)
    }

    private fun runSystemWrite(callbackId: String, payload: JSONObject, kind: String) {
        val res = if (kind == "calendar") SystemSync.addCalendarEvent(this, payload) else SystemSync.addContact(this, payload)
        resolveCall(callbackId, true, res.toString())
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_SYS_CALENDAR || requestCode == REQ_SYS_CONTACT) {
            val cb = pendingSysCallback
            val payload = pendingSysPayload
            val kind = pendingSysAction
            pendingSysCallback = null
            pendingSysPayload = null
            pendingSysAction = null
            if (cb != null && payload != null && kind != null) {
                val granted = grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }
                if (granted) {
                    runSystemWrite(cb, payload, kind)
                } else {
                    resolveCall(
                        cb, true,
                        JSONObject().put("ok", false)
                            .put("permissionDenied", true)
                            .put("error", if (kind == "calendar") "未授予日历权限，无法写入系统日历；可在系统设置中为阿秘开启日历权限" else "未授予通讯录权限，无法写入系统通讯录；可在系统设置中为阿秘开启通讯录权限")
                            .toString()
                    )
                }
            }
            return
        }
        if (requestCode == REQ_NOTIFY_PERM) {
            pendingNotifyPermissionRequest = false
            val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
            val cb = pendingNotifyCallback
            pendingNotifyCallback = null
            if (cb != null) {
                resolveCall(cb, true, JSONObject().put("ok", true).put("granted", granted).toString())
            } else {
                Toast.makeText(this, if (granted) "已开启通知权限" else "未开启通知权限，可在系统设置中为阿秘允许通知", Toast.LENGTH_SHORT).show()
            }
        } else if (requestCode == REQ_RECORD_AUDIO) {
            val cb = pendingRecordPermissionCallback
            pendingRecordPermissionCallback = null
            if (cb == null) return
            val audioIdx = permissions.indexOf(Manifest.permission.RECORD_AUDIO)
            val granted = if (audioIdx >= 0) {
                audioIdx < grantResults.size && grantResults[audioIdx] == PackageManager.PERMISSION_GRANTED
            } else {
                checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
            }
            if (granted) {
                val notifyGranted = hasNotificationPermission()
                if (!notifyGranted) {
                    Toast.makeText(this, "未开启通知权限：通知栏不会显示录音停止按钮，可在设置中开启", Toast.LENGTH_LONG).show()
                }
                startRecordingNow(cb, notifyGranted)
            } else {
                DiagLog.append(this, "record", "permission denied")
                resolveCall(
                    cb, true,
                    JSONObject().put("ok", false).put("recording", false)
                        .put("error", "未授予麦克风权限，无法录音；可在系统设置中为阿秘开启麦克风权限后重试")
                        .put("permissionDenied", true).toString()
                )
            }
        }
    }

    fun canExactAlarm(): Boolean {
        if (Build.VERSION.SDK_INT < 31) return true
        return try {
            val am = getSystemService(ALARM_SERVICE) as AlarmManager
            am.canScheduleExactAlarms()
        } catch (e: Exception) {
            false
        }
    }

    private fun openExactAlarmSettings() {
        if (Build.VERSION.SDK_INT >= 31 && !canExactAlarm()) {
            try {
                startActivity(
                    Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName"))
                )
            } catch (e: Exception) {
                try {
                    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
                } catch (_: Exception) {
                }
            }
        }
    }

    fun postNotification(id: String, title: String, body: String, page: String): Boolean {
        if (!hasNotificationPermission()) {
            runOnUiThread { ensureNotificationPermission(silent = false) }
            return false
        }
        return ReminderScheduler.postNotification(this, id, title, body, page)
    }

    fun syncAlarms(json: String): Boolean {
        val ok = ReminderScheduler.sync(this, json)
        if (ok) {
            // 只在确有用户创建的提醒（日程 / 待办 / 重要日子）时才在首次调度时申请通知权限；
            // 仅预排每日简报（全新安装空数据）不在启动时弹系统权限框，改由设置页按钮或首次新建提醒时申请。
            val hasUserReminder = try {
                val arr = JSONArray(json)
                var found = false
                for (i in 0 until arr.length()) {
                    val id = arr.optJSONObject(i)?.optString("id") ?: ""
                    if (id.startsWith("sched|") || id.startsWith("todo|") || id.startsWith("date|")) {
                        found = true
                        break
                    }
                }
                found
            } catch (_: Exception) {
                false
            }
            if (hasUserReminder) runOnUiThread { ensureNotificationPermission(silent = false) }
            runOnUiThread { AmiWidgetUpdater.refreshAll(this) }
        }
        return ok
    }

    private fun handleBackGesture() {
        if (isLocked) return
        if (!pageLoaded) {
            finish()
            return
        }
        webView.evaluateJavascript("(window.amiMobile && window.amiMobile.handleBack && window.amiMobile.handleBack()) === true") { result ->
            if (result != "true") {
                if (webView.canGoBack()) webView.goBack() else finish()
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        handleBackGesture()
    }

    override fun onDestroy() {
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                (backCallback as? OnBackInvokedCallback)?.let {
                    onBackInvokedDispatcher.unregisterOnBackInvokedCallback(it)
                }
            } catch (_: Exception) {
            }
        }
        backCallback = null
        if (biometricActive) {
            biometricActive = false
            try {
                biometricCancel?.cancel()
            } catch (_: Exception) {
            }
        }
        biometricCancel = null
        // 录音由前台服务保活，Activity 销毁不中断录音
        try {
            webView.removeJavascriptInterface("AmiNative")
            webView.destroy()
        } catch (_: Exception) {
        }
        super.onDestroy()
    }
}
