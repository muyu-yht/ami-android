package com.yht.ami

import android.content.Context
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import com.google.mlkit.vision.text.devanagari.DevanagariTextRecognizerOptions
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import org.json.JSONObject
import java.io.File
import java.util.Collections
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * 端侧多语言 OCR：Google ML Kit bundled 模型（中文 + 拉丁 / 日语 + 拉丁 / 韩语 + 拉丁 / 天城文 + 拉丁），
 * 全部在设备本地推理，不上传图片、不依赖联网与厂商系统 OCR。
 *
 * - lang = auto：同时运行四种文字模型，按识别结果里的文字类型自动选择最可信的一份结果；
 * - lang = zh / ja / ko / deva：只运行指定模型，适合用户明确知道图片语言时减少耗时；
 * - 英文、数字等拉丁字母已经内置于上述每种模型中，不单独占用语言包。
 */
object OcrEngine {
    private val recognizing = AtomicBoolean(false)
    private val ALL_SCRIPTS = listOf("zh", "ja", "ko", "deva")

    private data class Candidate(
        val script: String,
        val engine: String,
        val lang: String,
        val text: String,
        val blocks: Int,
        val lines: Int,
    )

    private data class ScriptCounts(
        val han: Int = 0,
        val kana: Int = 0,
        val hangul: Int = 0,
        val deva: Int = 0,
        val latin: Int = 0,
    ) {
        val total: Int get() = han + kana + hangul + deva + latin
    }

    private fun normalizeRequest(raw: String): String {
        return when (raw.trim().lowercase()) {
            "zh", "zh-hans", "zh-cn", "chinese", "中文", "简体中文" -> "zh"
            "ja", "jp", "japanese", "日语" -> "ja"
            "ko", "kr", "korean", "韩语" -> "ko"
            "deva", "hi", "hindi", "bengali", "bn", "天城文", "印地语" -> "deva"
            else -> "auto"
        }
    }

    private fun engineOf(script: String): String = when (script) {
        "zh" -> "mlkit-zh"
        "ja" -> "mlkit-ja"
        "ko" -> "mlkit-ko"
        "deva" -> "mlkit-deva"
        else -> "mlkit-multi"
    }

    private fun langOf(script: String): String = when (script) {
        "zh" -> "zh-Hans-CN"
        "ja" -> "ja"
        "ko" -> "ko"
        "deva" -> "hi"
        else -> "multi"
    }

    private fun buildRecognizer(script: String): TextRecognizer = when (script) {
        "zh" -> TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
        "ja" -> TextRecognition.getClient(JapaneseTextRecognizerOptions.Builder().build())
        "ko" -> TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
        else -> TextRecognition.getClient(DevanagariTextRecognizerOptions.Builder().build())
    }

    /** 统计结果文本中各文字体系的字符数，用于自动模式挑选对应模型的结果。 */
    private fun countScripts(text: String): ScriptCounts {
        var han = 0
        var kana = 0
        var hangul = 0
        var deva = 0
        var latin = 0
        var i = 0
        while (i < text.length) {
            val cp = text.codePointAt(i)
            i += Character.charCount(cp)
            when (cp) {
                in 0x4E00..0x9FFF, in 0x3400..0x4DBF, in 0xF900..0xFAFF, in 0x20000..0x2FA1F -> han++
                in 0x3040..0x30FF, in 0x31F0..0x31FF, in 0xFF66..0xFF9F -> kana++
                in 0xAC00..0xD7AF, in 0x1100..0x11FF, in 0x3130..0x318F -> hangul++
                in 0x0900..0x097F, in 0x0980..0x09FF -> deva++
                in 0x0041..0x005A, in 0x0061..0x007A, in 0x00C0..0x024F -> latin++
            }
        }
        return ScriptCounts(han, kana, hangul, deva, latin)
    }

    /**
     * 自动模式的结果选择：按「模型自己的文字体系 + 拉丁字母」计有效分，并惩罚不属于该模型体系的字符。
     * 错误模型偶尔会把别种文字识别成一两个本体系字符（例如韩语模型在中文图上输出少量谚文），
     * 因此不能只看「是否出现目标字符」，而要用整体有效字符数减去异种字符惩罚；同分时按固定顺序优先中文。
     */
    private fun pickBest(list: List<Candidate>): Candidate? {
        if (list.isEmpty()) return null
        val byScript = list.associateBy { it.script }
        var best: Candidate? = null
        var bestScore = Int.MIN_VALUE
        for (script in ALL_SCRIPTS) {
            val candidate = byScript[script] ?: continue
            val c = countScripts(candidate.text)
            val own: Int
            val foreign: Int
            when (script) {
                "zh" -> {
                    own = c.han + c.latin
                    foreign = c.kana + c.hangul + c.deva
                }
                "ja" -> {
                    own = c.han + c.kana + c.latin
                    foreign = c.hangul + c.deva
                }
                "ko" -> {
                    own = c.hangul + c.latin
                    foreign = c.han + c.kana + c.deva
                }
                else -> {
                    own = c.deva + c.latin
                    foreign = c.han + c.kana + c.hangul
                }
            }
            val score = own * 2 - foreign * 3
            if (score > bestScore) {
                best = candidate
                bestScore = score
            }
        }
        if (best != null) return best
        return list.maxByOrNull { countScripts(it.text).total }
    }

    fun recognize(context: Context, relPath: String, langRaw: String = "auto", onDone: (JSONObject) -> Unit) {
        val file: File = try {
            MediaTools.dataFile(context, relPath)
        } catch (e: Exception) {
            onDone(JSONObject().put("ok", false).put("error", "图片路径无效").put("code", "OCR_BAD_PATH"))
            return
        }
        if (!file.isFile) {
            onDone(JSONObject().put("ok", false).put("error", "图片不存在").put("code", "OCR_NO_FILE"))
            return
        }
        if (!recognizing.compareAndSet(false, true)) {
            onDone(JSONObject().put("ok", false).put("error", "上一张图片还在识别中，请稍候").put("code", "OCR_BUSY"))
            return
        }

        val requested = normalizeRequest(langRaw)
        val scripts = if (requested == "auto") ALL_SCRIPTS else listOf(requested)
        val recognizers = LinkedHashMap<String, TextRecognizer>()
        val completed = AtomicBoolean(false)
        val remaining = AtomicInteger(scripts.size)
        val candidates = Collections.synchronizedList(mutableListOf<Candidate>())
        val failures = Collections.synchronizedList(mutableListOf<String>())

        fun closeAll() {
            recognizers.values.forEach { runCatching { it.close() } }
        }

        fun finishAll(res: JSONObject) {
            if (!completed.compareAndSet(false, true)) return
            recognizing.set(false)
            closeAll()
            onDone(res)
        }

        fun completeOne() {
            if (remaining.decrementAndGet() != 0) return
            val list = synchronized(candidates) { candidates.toList() }
            if (list.isEmpty()) {
                val errs = synchronized(failures) { failures.toList() }
                if (errs.isNotEmpty() && errs.size == scripts.size) {
                    val msg = errs.joinToString("；").take(240)
                    finishAll(
                        JSONObject()
                            .put("ok", false)
                            .put("error", "本机 OCR 识别失败：$msg")
                            .put("code", "OCR_FAILED")
                            .put("engine", if (requested == "auto") "mlkit-multi" else engineOf(requested))
                    )
                } else {
                    finishAll(
                        JSONObject()
                            .put("ok", false)
                            .put("error", "没有识别到文字，请换一张更清晰的图片")
                            .put("code", "OCR_EMPTY")
                            .put("engine", if (requested == "auto") "mlkit-multi" else engineOf(requested))
                    )
                }
                return
            }
            val chosen = pickBest(list) ?: return
            val res = JSONObject()
                .put("ok", true)
                .put("text", chosen.text)
                .put("chars", chosen.text.length)
                .put("blocks", chosen.blocks)
                .put("lines", chosen.lines)
                .put("engine", chosen.engine)
                .put("lang", chosen.lang)
                .put("script", chosen.script)
                .put("offline", true)
                .put("auto", requested == "auto")
            finishAll(res)
        }

        try {
            val image = InputImage.fromFilePath(context, Uri.fromFile(file))
            // 先创建全部 recognizer，再统一发起识别；回调完成前不关闭，避免竞态
            for (script in scripts) recognizers[script] = buildRecognizer(script)
            for ((script, recognizer) in recognizers) {
                recognizer.process(image)
                    .addOnSuccessListener { txt ->
                        try {
                            val text = txt.text.trim()
                            if (text.isNotEmpty()) {
                                candidates.add(
                                    Candidate(
                                        script = script,
                                        engine = engineOf(script),
                                        lang = langOf(script),
                                        text = text,
                                        blocks = txt.textBlocks.size,
                                        lines = txt.textBlocks.sumOf { it.lines.size },
                                    )
                                )
                            } else {
                                failures.add(script + ": 未识别到文字")
                            }
                        } catch (e: Exception) {
                            failures.add(script + ": " + (e.message ?: "解析结果失败"))
                        }
                        completeOne()
                    }
                    .addOnFailureListener { e ->
                        failures.add(script + ": " + (e.message ?: "未知错误"))
                        completeOne()
                    }
            }
        } catch (e: Exception) {
            finishAll(
                JSONObject()
                    .put("ok", false)
                    .put("error", "本机 OCR 启动失败：" + (e.message ?: "未知错误"))
                    .put("code", "OCR_ERROR")
                    .put("engine", if (requested == "auto") "mlkit-multi" else engineOf(requested))
            )
        }
    }
}
