package com.yht.ami

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import org.json.JSONObject
import java.io.File

/**
 * 应用内录音控制器 + 麦克风前台服务。
 * 录音由前台服务保活：切到后台、锁屏或短暂切走时继续录制；
 * 通知栏常驻显示计时和「停止并转写」动作；来电等音频焦点丢失时自动结束并保留已录内容。
 */
object RecordingController {
    const val BITRATE = 24000
    const val SAMPLE_RATE = 16000
    const val MAX_MS = 90L * 60L * 1000L

    private val mainHandler = Handler(Looper.getMainLooper())
    private var recorder: MediaRecorder? = null
    private var file: File? = null
    private var startedAtElapsed = 0L
    private var autoStopRunnable: Runnable? = null
    private var lastResult: JSONObject? = null
    private var hasResult = false
    private var autoStopped = false
    private var lastError = ""
    private var audioManager: AudioManager? = null
    private var focusRequest: AudioFocusRequest? = null
    private var focusListener: AudioManager.OnAudioFocusChangeListener? = null

    val isActive: Boolean get() = recorder != null

    fun start(ctx: Context): JSONObject {
        val app = ctx.applicationContext
        return try {
            synchronized(this) {
                if (recorder != null) {
                    return JSONObject().put("ok", false).put("recording", true).put("error", "正在录音中")
                }
                val dir = File(app.filesDir, "ami-data/imports").apply { mkdirs() }
                val out = File(dir, "rec_${System.currentTimeMillis()}.m4a")
                @Suppress("DEPRECATION")
                val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(app) else MediaRecorder()
                try {
                    r.setAudioSource(MediaRecorder.AudioSource.MIC)
                    r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                    r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                    r.setAudioSamplingRate(SAMPLE_RATE)
                    r.setAudioEncodingBitRate(BITRATE)
                    r.setAudioChannels(1)
                    r.setOutputFile(out.absolutePath)
                    r.prepare()
                    r.start()
                } catch (e: Exception) {
                    runCatching { r.release() }
                    runCatching { if (out.exists()) out.delete() }
                    throw e
                }
                recorder = r
                file = out
                startedAtElapsed = SystemClock.elapsedRealtime()
                lastResult = null
                hasResult = false
                autoStopped = false
                lastError = ""
                requestAudioFocus(app)
                val auto = Runnable {
                    if (isActive) {
                        stopInternal(app, auto = true, reason = "max_duration")
                    }
                }
                autoStopRunnable = auto
                mainHandler.postDelayed(auto, MAX_MS)
                startForegroundService(app)
                DiagLog.append(app, "record", "started rate=$SAMPLE_RATE/$BITRATE fg=true")
                JSONObject().put("ok", true).put("recording", true)
                    .put("maxMs", MAX_MS).put("bitrate", BITRATE).put("sampleRate", SAMPLE_RATE)
            }
        } catch (e: Exception) {
            DiagLog.append(app, "record", "start failed: ${e.message}")
            JSONObject().put("ok", false).put("recording", false)
                .put("error", "无法开始录音：${e.message ?: "未知错误"}")
        }
    }

    /** 停止录音并返回结果；若已由通知栏/自动上限停止，则返回已生成的结果。 */
    fun stop(ctx: Context): JSONObject {
        val app = ctx.applicationContext
        synchronized(this) {
            if (recorder == null) {
                if (hasResult && lastResult != null) {
                    val res = lastResult ?: JSONObject().put("ok", false)
                    hasResult = false
                    lastResult = null
                    autoStopped = false
                    return res
                }
                return JSONObject().put("ok", false).put("error", "当前没有录音").put("canceled", false)
            }
            return stopInternal(app, auto = false, reason = "manual")
        }
    }

    fun cancel(ctx: Context): JSONObject {
        val app = ctx.applicationContext
        synchronized(this) {
            val r = recorder
            val f = file
            recorder = null
            file = null
            startedAtElapsed = 0L
            autoStopRunnable?.let { mainHandler.removeCallbacks(it) }
            autoStopRunnable = null
            hasResult = false
            lastResult = null
            autoStopped = false
            lastError = ""
            abandonAudioFocus(app)
            if (r != null) {
                runCatching { r.stop() }
                runCatching { r.release() }
            }
            runCatching { f?.delete() }
            stopForegroundService(app)
            return JSONObject().put("ok", true).put("canceled", true)
        }
    }

    private fun stopInternal(app: Context, auto: Boolean, reason: String): JSONObject {
        val r = recorder
        val f = file
        val started = startedAtElapsed
        recorder = null
        file = null
        startedAtElapsed = 0L
        autoStopRunnable?.let { mainHandler.removeCallbacks(it) }
        autoStopRunnable = null
        abandonAudioFocus(app)
        if (r == null) {
            stopForegroundService(app)
            return JSONObject().put("ok", false).put("error", "当前没有录音").put("canceled", false)
        }
        var stopped = false
        var err = ""
        try {
            r.stop()
            stopped = true
        } catch (e: Exception) {
            err = e.message ?: "录音失败"
        } finally {
            runCatching { r.release() }
        }
        val duration = if (started > 0) SystemClock.elapsedRealtime() - started else 0L
        val res: JSONObject
        if (!stopped || f == null || !f.isFile || f.length() <= 0L) {
            runCatching { f?.delete() }
            lastError = err.ifBlank { "录音失败" }
            DiagLog.append(app, "record", "stop failed: $err reason=$reason")
            res = JSONObject().put("ok", false).put("error", lastError).put("canceled", false)
        } else {
            res = JSONObject()
                .put("ok", true)
                .put("filePath", "/ami-data/imports/${f.name}")
                .put("name", f.name)
                .put("size", f.length())
                .put("durationMs", duration)
                .put("mime", "audio/mp4")
                .put("autoStopped", auto)
                .put("reason", reason)
            lastError = ""
            DiagLog.append(app, "record", "stopped size=${f.length()} duration=$duration reason=$reason")
        }
        lastResult = res
        hasResult = true
        autoStopped = auto
        stopForegroundService(app)
        return res
    }

    /** 通知栏「停止并转写」：先停止录音，随后由 MainActivity 回到纪要页消费结果并自动转写。 */
    fun stopFromNotification(ctx: Context) {
        val app = ctx.applicationContext
        synchronized(this) {
            if (isActive) stopInternal(app, auto = false, reason = "notification")
        }
    }

    fun onServiceDestroyed() {
        synchronized(this) {
            if (recorder != null) {
                stopInternal(appContext ?: return, auto = false, reason = "service_destroyed")
            }
        }
    }

    fun statusJson(): JSONObject {
        synchronized(this) {
            val active = recorder != null
            val res = JSONObject()
                .put("ok", true)
                .put("recording", active)
                .put("elapsedMs", if (active) SystemClock.elapsedRealtime() - startedAtElapsed else 0L)
                .put("size", file?.takeIf { it.isFile }?.length() ?: 0L)
                .put("maxMs", MAX_MS)
                .put("error", lastError)
            if (!active && hasResult) {
                res.put("autoStopped", true)
                res.put("reason", lastResult?.optString("reason") ?: "")
                lastResult?.let { res.put("result", it) }
            } else {
                res.put("autoStopped", false)
            }
            return res
        }
    }

    fun elapsedMs(): Long {
        synchronized(this) {
            return if (recorder != null) SystemClock.elapsedRealtime() - startedAtElapsed else 0L
        }
    }

    private var appContext: Context? = null

    private fun startForegroundService(app: Context) {
        appContext = app
        val i = Intent(app, RecordingService::class.java).setAction(RecordingService.ACTION_START)
        if (Build.VERSION.SDK_INT >= 26) app.startForegroundService(i) else app.startService(i)
    }

    private fun stopForegroundService(app: Context) {
        runCatching { app.stopService(Intent(app, RecordingService::class.java)) }
        runCatching {
            val nm = app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(RecordingService.NOTIF_ID)
        }
    }

    private fun requestAudioFocus(app: Context) {
        try {
            val am = app.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            audioManager = am
            val listener = AudioManager.OnAudioFocusChangeListener { change ->
                if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
                    mainHandler.post {
                        synchronized(this) {
                            if (recorder != null) {
                                stopInternal(app, auto = false, reason = "audio_focus_lost")
                            }
                        }
                    }
                }
            }
            focusListener = listener
            if (Build.VERSION.SDK_INT >= 26) {
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
                val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
                    .setAudioAttributes(attrs)
                    .setOnAudioFocusChangeListener(listener)
                    .build()
                focusRequest = req
                am.requestAudioFocus(req)
            } else {
                @Suppress("DEPRECATION")
                am.requestAudioFocus(listener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            }
        } catch (_: Exception) {
        }
    }

    private fun abandonAudioFocus(app: Context) {
        try {
            val am = audioManager ?: (app.getSystemService(Context.AUDIO_SERVICE) as AudioManager)
            if (Build.VERSION.SDK_INT >= 26) {
                focusRequest?.let { am.abandonAudioFocusRequest(it) }
            } else {
                @Suppress("DEPRECATION")
                focusListener?.let { am.abandonAudioFocus(it) }
            }
        } catch (_: Exception) {
        }
        focusRequest = null
        focusListener = null
        audioManager = null
    }
}

class RecordingService : Service() {
    companion object {
        const val ACTION_START = "com.yht.ami.recording.START"
        const val ACTION_STOP = "com.yht.ami.recording.STOP"
        const val ACTION_STOP_AND_TRANSCRIBE = "com.yht.ami.action.STOP_AND_TRANSCRIBE"
        const val CHANNEL_ID = "ami_recording"
        const val NOTIF_ID = 4111
    }

    private val handler = Handler(Looper.getMainLooper())
    private val ticker = object : Runnable {
        override fun run() {
            if (!RecordingController.isActive) return
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(NOTIF_ID, buildNotification())
            handler.postDelayed(this, 1000L)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        ensureChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                RecordingController.stopFromNotification(this)
                finishService()
                return START_NOT_STICKY
            }
            else -> {
                if (!RecordingController.isActive) {
                    finishService()
                    return START_NOT_STICKY
                }
                val notification = buildNotification()
                try {
                    if (Build.VERSION.SDK_INT >= 29) {
                        startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
                    } else {
                        startForeground(NOTIF_ID, notification)
                    }
                } catch (e: Exception) {
                    DiagLog.append(this, "record", "startForeground failed: ${e.message}")
                    RecordingController.stopFromNotification(this)
                    stopSelf()
                    return START_NOT_STICKY
                }
                handler.removeCallbacks(ticker)
                handler.postDelayed(ticker, 1000L)
                return START_STICKY
            }
        }
    }

    private fun finishService() {
        handler.removeCallbacks(ticker)
        try {
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE) else @Suppress("DEPRECATION") stopForeground(true)
        } catch (_: Exception) {
        }
        stopSelf()
    }

    override fun onDestroy() {
        handler.removeCallbacks(ticker)
        if (RecordingController.isActive) {
            RecordingController.onServiceDestroyed()
        }
        super.onDestroy()
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                val ch = NotificationChannel(CHANNEL_ID, "应用内录音", NotificationManager.IMPORTANCE_LOW)
                ch.description = "录音进行中的常驻通知与停止按钮"
                ch.setShowBadge(false)
                ch.lockscreenVisibility = Notification.VISIBILITY_PRIVATE
                nm.createNotificationChannel(ch)
            }
        }
    }

    private fun buildNotification(): Notification {
        val elapsed = RecordingController.elapsedMs()
        val sec = (elapsed / 1000L).coerceAtLeast(0L)
        val time = "%02d:%02d".format(sec / 60, sec % 60)
        val open = Intent(this, MainActivity::class.java).apply {
            action = "com.yht.ami.action.OPEN_RECORDING"
            putExtra("ami_page", "minutes")
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openPi = PendingIntent.getActivity(this, 4111, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        // 点「停止并转写」直接拉起阿秘纪要页：在 MainActivity 里同步停止录音并消费结果自动转写
        val stop = Intent(this, MainActivity::class.java).apply {
            action = ACTION_STOP_AND_TRANSCRIBE
            putExtra("ami_page", "minutes")
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val stopPi = PendingIntent.getActivity(this, 4112, stop, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CHANNEL_ID) else @Suppress("DEPRECATION") Notification.Builder(this)
        val stopIcon = android.graphics.drawable.Icon.createWithResource(this, android.R.drawable.ic_media_pause)
        val stopAction = Notification.Action.Builder(stopIcon, "停止并转写", stopPi).build()
        return builder
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("阿秘正在录音 · $time")
            .setContentText("录音只保存在本机，切到后台或锁屏会继续录制")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setCategory(Notification.CATEGORY_SERVICE)
            .setContentIntent(openPi)
            .addAction(stopAction)
            .build()
    }
}
