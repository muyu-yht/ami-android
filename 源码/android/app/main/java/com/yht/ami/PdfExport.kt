package com.yht.ami

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import java.io.ByteArrayOutputStream

/**
 * 手机端本地 PDF 导出：把标题 + Markdown 文本排成 A4 多页 PDF。
 * 纯本地绘制，不依赖网络与第三方库。
 */
object PdfExport {
    private const val PAGE_W = 595
    private const val PAGE_H = 842
    private const val MARGIN = 46f
    private const val BODY_SIZE = 11f
    private const val LINE_H = 17.5f
    private const val TITLE_SIZE = 19f

    private fun cleanLine(raw: String): String {
        var s = raw.trim()
        if (s.isEmpty()) return ""
        s = s.replace(Regex("^#{1,6}\\s*"), "")
        s = s.replace(Regex("^>\\s?"), "")
        s = s.replace(Regex("^[-*+]\\s+"), "• ")
        s = s.replace(Regex("^\\d+\\.\\s+"), { m -> m.value })
        s = s.replace("**", "").replace("__", "").replace("`", "")
        s = s.replace(Regex("!\\[([^\\]]*)\\]\\([^)]*\\)"), "$1")
        s = s.replace(Regex("\\[([^\\]]+)\\]\\([^)]*\\)"), "$1")
        s = s.replace("|", "  ")
        return s
    }

    fun render(title: String, markdown: String): ByteArray {
        val doc = PdfDocument()
        val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#1F2A24")
            textSize = TITLE_SIZE
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val bodyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#243029")
            textSize = BODY_SIZE
        }
        val mutedPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#7A867E")
            textSize = 9f
        }
        val width = PAGE_W - MARGIN * 2
        var page: PdfDocument.Page? = null
        var pageNo = 0
        var y = 0f
        val pending = ArrayList<Pair<String, Float>>()

        fun newPage() {
            page?.let { doc.finishPage(it) }
            pageNo++
            val p = doc.startPage(PdfDocument.PageInfo.Builder(PAGE_W, PAGE_H, pageNo).create())
            val c: Canvas = p.canvas
            // 页脚
            c.drawText("阿秘 · $title", MARGIN, PAGE_H - 26f, mutedPaint)
            val pn = "第 $pageNo 页"
            c.drawText(pn, PAGE_W - MARGIN - mutedPaint.measureText(pn), PAGE_H - 26f, mutedPaint)
            page = p
            y = MARGIN + BODY_SIZE + 6f
        }

        fun wrap(text: String, paint: Paint, maxW: Float): List<String> {
            if (text.isEmpty()) return listOf("")
            val out = ArrayList<String>()
            var rest = text
            while (rest.isNotEmpty()) {
                val count = paint.breakText(rest, true, maxW, null).coerceAtLeast(1)
                out.add(rest.substring(0, count))
                rest = rest.substring(count)
            }
            return out
        }

        newPage()
        val canvas0 = page!!.canvas
        if (title.isNotBlank()) {
            for (line in wrap(title.trim(), titlePaint, width)) {
                canvas0.drawText(line, MARGIN, y + TITLE_SIZE, titlePaint)
                y += TITLE_SIZE + 7f
            }
            y += 6f
            canvas0.drawLine(MARGIN, y - 2f, PAGE_W - MARGIN, y - 2f, Paint().apply {
                color = Color.parseColor("#C9D8CF")
                strokeWidth = 0.8f
            })
            y += 6f
        }
        val bodyLines = markdown.replace("\r\n", "\n").replace('\r', '\n').split('\n')
        for (raw in bodyLines) {
            val cleaned = cleanLine(raw)
            if (cleaned.isEmpty()) {
                y += LINE_H * 0.6f
                continue
            }
            for (line in wrap(cleaned, bodyPaint, width)) {
                if (y + LINE_H > PAGE_H - 44f) newPage()
                page!!.canvas.drawText(line, MARGIN, y, bodyPaint)
                y += LINE_H
            }
        }
        page?.let { doc.finishPage(it) }
        val out = ByteArrayOutputStream()
        doc.writeTo(out)
        doc.close()
        return out.toByteArray()
    }
}
