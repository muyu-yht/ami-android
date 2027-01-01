package com.yht.ami

import android.content.Context
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * 脱敏诊断日志：只记录技术事件（分享/录音/原生调用失败等），不记录用户正文、文件内容或 API Key。
 * 存放在应用私有目录 /ami-data/logs/diag.log，供「设置 → 导出诊断日志」导出给开发者排查真机问题。
 */
object DiagLog {
    private const val MAX_BYTES = 256L * 1024L
    private const val MAX_KEEP_BYTES = 128L * 1024L
    private val timeFmt = SimpleDateFormat("MM-dd HH:mm:ss", Locale.US)
    private const val MAX_MSG_CHARS = 500

    private fun logFile(context: Context): File {
        val dir = File(context.filesDir, "ami-data/logs").apply { mkdirs() }
        return File(dir, "diag.log")
    }

    fun sanitize(raw: String?): String {
        var s = (raw ?: "").replace(Regex("[\\r\\n\\t]+"), " ").trim()
        s = s.replace(Regex("sk-[A-Za-z0-9_-]{8,}"), "sk-***")
        s = s.replace(Regex("(?<!\\d)1[3-9]\\d{9}(?!\\d)"), "1**********")
        s = s.replace(Regex("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}"), "***@***")
        if (s.length > MAX_MSG_CHARS) s = s.take(MAX_MSG_CHARS) + "…"
        return s
    }

    @Synchronized
    fun append(context: Context, tag: String, message: String?) {
        try {
            val f = logFile(context)
            val now = timeFmt.format(Date())
            val line = "$now [${sanitize(tag).take(40)}] ${sanitize(message)}\n"
            f.appendText(line, Charsets.UTF_8)
            if (f.length() > MAX_BYTES) trim(f)
        } catch (_: Exception) {
        }
    }

    private fun trim(f: File) {
        try {
            val bytes = f.readBytes()
            if (bytes.size <= MAX_KEEP_BYTES.toInt()) return
            val cut = bytes.size - MAX_KEEP_BYTES.toInt()
            var start = cut
            while (start < bytes.size && bytes[start] != '\n'.code.toByte()) start++
            if (start < bytes.size) start++
            f.writeBytes(bytes.copyOfRange(start, bytes.size))
        } catch (_: Exception) {
        }
    }

    @Synchronized
    fun tail(context: Context, maxLines: Int = 160): String {
        return try {
            val f = logFile(context)
            if (!f.isFile) return ""
            val lines = f.readLines(Charsets.UTF_8).filter { it.isNotBlank() }
            lines.takeLast(maxLines).joinToString("\n")
        } catch (_: Exception) {
            ""
        }
    }
}
