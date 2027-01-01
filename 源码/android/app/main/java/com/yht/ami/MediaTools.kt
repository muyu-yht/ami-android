package com.yht.ami

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import android.util.Base64
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * 导入图片预处理：统一转码为 JPEG、按 EXIF 摆正方向、限制最长边，避免大图 / HEIC 在 WebView 中解码失败或浪费流量。
 * 仅处理应用私有目录 /ami-data 下的文件；输出到 cache 目录，可被系统清理。
 */
object MediaTools {
    private const val MAX_INPUT_BYTES = 80L * 1024 * 1024

    private fun dataRoot(context: Context): File = File(context.filesDir, "ami-data").apply { mkdirs() }

    fun dataFile(context: Context, relPath: String): File {
        var rel = relPath.replace('\\', '/').trim()
        if (rel.startsWith("/ami-data/")) rel = rel.substring("/ami-data/".length)
        rel = rel.trimStart('/')
        val root = dataRoot(context)
        val f = File(root, rel)
        val canonRoot = root.canonicalPath + File.separator
        val canon = f.canonicalFile
        if (!canon.path.startsWith(canonRoot) && canon.path != root.canonicalPath) {
            throw SecurityException("路径越界")
        }
        return canon
    }

    private fun decodeBitmap(file: File, maxDim: Int): Bitmap? {
        if (Build.VERSION.SDK_INT >= 28) {
            return try {
                val source = ImageDecoder.createSource(file)
                ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                    val w = info.size.width
                    val h = info.size.height
                    val longest = max(w, h)
                    if (longest > maxDim && longest > 0) {
                        val scale = maxDim.toFloat() / longest.toFloat()
                        decoder.setTargetSize(max(1, (w * scale).roundToInt()), max(1, (h * scale).roundToInt()))
                    }
                    decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                }
            } catch (e: Exception) {
                null
            }
        }
        // Android 8.x 兜底：先按采样率解码再按 EXIF 旋转
        return try {
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeFile(file.absolutePath, bounds)
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
            var sample = 1
            while (max(bounds.outWidth, bounds.outHeight) / sample > maxDim * 2) sample *= 2
            val opts = BitmapFactory.Options().apply { inSampleSize = sample }
            val bmp = BitmapFactory.decodeFile(file.absolutePath, opts) ?: return null
            val orientation = try {
                ExifInterface(file.absolutePath).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
            } catch (_: Exception) {
                ExifInterface.ORIENTATION_NORMAL
            }
            val matrix = Matrix()
            when (orientation) {
                ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
                ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
                ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
                ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
                ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
            }
            val rotated = if (orientation == ExifInterface.ORIENTATION_NORMAL) bmp else Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, matrix, true)
            val longest = max(rotated.width, rotated.height)
            if (longest > maxDim && longest > 0) {
                val scale = maxDim.toFloat() / longest.toFloat()
                val scaled = Bitmap.createScaledBitmap(rotated, max(1, (rotated.width * scale).roundToInt()), max(1, (rotated.height * scale).roundToInt()), true)
                if (scaled !== rotated) rotated.recycle()
                scaled
            } else rotated
        } catch (e: Exception) {
            null
        }
    }

    /** 把导入图片转成 ≤maxDim 的 JPEG；返回 {ok,path,width,height,originalWidth,originalHeight,size,mime}。 */
    fun prepareImage(context: Context, relPath: String, maxDim: Int = 2048, quality: Int = 86): JSONObject {
        try {
            val src = dataFile(context, relPath)
            if (!src.isFile) return JSONObject().put("ok", false).put("error", "图片不存在或无法读取")
            if (src.length() > MAX_INPUT_BYTES) return JSONObject().put("ok", false).put("error", "图片超过 80 MB 上限，请先压缩后再导入")
            val bitmap = decodeBitmap(src, maxDim) ?: return JSONObject().put("ok", false).put("error", "无法解码图片（支持 JPG / PNG / WebP / GIF / HEIC / HEIF）")
            val origW = bitmap.width
            val origH = bitmap.height
            val longest = max(origW, origH)
            val finalBmp: Bitmap
            if (longest > maxDim) {
                val scale = maxDim.toFloat() / longest.toFloat()
                finalBmp = Bitmap.createScaledBitmap(bitmap, max(1, (origW * scale).roundToInt()), max(1, (origH * scale).roundToInt()), true)
                if (finalBmp !== bitmap) bitmap.recycle()
            } else {
                finalBmp = bitmap
            }
            val cacheDir = File(dataRoot(context), "cache").apply { mkdirs() }
            // 只保留最近的 12 张预处理缓存，避免无限增长
            cacheDir.listFiles { f -> f.isFile && f.name.startsWith("prepared_") }?.sortedByDescending { it.lastModified() }?.drop(12)?.forEach { runCatching { it.delete() } }
            val out = File(cacheDir, "prepared_${System.currentTimeMillis()}_${Integer.toHexString(src.name.hashCode())}.jpg")
            val q = quality.coerceIn(60, 95)
            out.outputStream().use { os ->
                if (!finalBmp.compress(Bitmap.CompressFormat.JPEG, q, os)) throw Exception("图片压缩失败")
            }
            val w = finalBmp.width
            val h = finalBmp.height
            finalBmp.recycle()
            return JSONObject()
                .put("ok", true)
                .put("path", "/ami-data/cache/${out.name}")
                .put("width", w)
                .put("height", h)
                .put("originalWidth", origW)
                .put("originalHeight", origH)
                .put("size", out.length())
                .put("mime", "image/jpeg")
                .put("normalized", true)
        } catch (e: Exception) {
            return JSONObject().put("ok", false).put("error", e.message ?: "图片处理失败")
        }
    }

    /** 解码系统照片选择器返回的 content:// 图片（JPG/PNG/WebP/GIF/HEIC，自动摆正 EXIF），居中裁成 1:1 方形并压缩为 size×size JPEG data URL。 */
    fun prepareAvatarUri(context: Context, uri: Uri, size: Int = 256, quality: Int = 84): JSONObject {
        val resolver = context.contentResolver
        var bmp: Bitmap? = null
        var cropped: Bitmap? = null
        var outBmp: Bitmap? = null
        var tempFile: File? = null
        try {
            val mime = try { resolver.getType(uri) ?: "" } catch (_: Exception) { "" }
            if (mime.isNotBlank() && !mime.startsWith("image/", ignoreCase = true) && mime != "application/octet-stream") {
                return JSONObject().put("ok", false).put("error", "仅支持图片文件（JPG / PNG / WebP / HEIC）")
            }
            var reportedSize = -1L
            try {
                resolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { c ->
                    if (c.moveToFirst()) {
                        val idx = c.getColumnIndex(OpenableColumns.SIZE)
                        if (idx >= 0 && !c.isNull(idx)) reportedSize = c.getLong(idx)
                    }
                }
            } catch (_: Exception) {
            }
            if (reportedSize > MAX_AVATAR_INPUT_BYTES) {
                return JSONObject().put("ok", false).put("error", "图片超过 40 MB 上限，请先压缩或换一张照片")
            }
            val decoded: Bitmap? = if (Build.VERSION.SDK_INT >= 28) {
                try {
                    val source = ImageDecoder.createSource(resolver, uri)
                    ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                        val w = info.size.width
                        val h = info.size.height
                        val longest = max(w, h)
                        if (longest > 1024 && longest > 0) {
                            val scale = 1024f / longest.toFloat()
                            decoder.setTargetSize(max(1, (w * scale).roundToInt()), max(1, (h * scale).roundToInt()))
                        }
                        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                    }
                } catch (e: Exception) {
                    null
                }
            } else {
                // Android 8.x：先限量复制到缓存再复用 decodeBitmap（按采样率 + EXIF 旋转）
                try {
                    val cacheDir = File(context.cacheDir, "avatar_tmp").apply { mkdirs() }
                    val tmp = File(cacheDir, "avatar_${System.currentTimeMillis()}.img")
                    tempFile = tmp
                    var total = 0L
                    resolver.openInputStream(uri)?.use { ins ->
                        tmp.outputStream().use { outs ->
                            val buf = ByteArray(64 * 1024)
                            while (true) {
                                val n = ins.read(buf)
                                if (n < 0) break
                                total += n
                                if (total > MAX_AVATAR_INPUT_BYTES) throw Exception("TOO_LARGE")
                                outs.write(buf, 0, n)
                            }
                        }
                    } ?: throw Exception("NO_STREAM")
                    decodeBitmap(tmp, 1024)
                } catch (e: Exception) {
                    if (e.message == "TOO_LARGE") {
                        return JSONObject().put("ok", false).put("error", "图片超过 40 MB 上限，请先压缩或换一张照片")
                    }
                    null
                }
            }
            bmp = decoded ?: return JSONObject().put("ok", false).put("error", "无法读取这张图片，文件可能已损坏或格式不支持")
            val w = bmp.width
            val h = bmp.height
            if (min(w, h) < 32) {
                return JSONObject().put("ok", false).put("error", "图片尺寸过小，请换一张更清晰的照片")
            }
            val side = min(w, h)
            val x = (w - side) / 2
            val y = (h - side) / 2
            cropped = if (side == w && side == h) bmp else Bitmap.createBitmap(bmp, x, y, side, side)
            outBmp = if (side == size) cropped else Bitmap.createScaledBitmap(cropped, size, size, true)
            val baos = ByteArrayOutputStream()
            val q = quality.coerceIn(60, 95)
            if (!outBmp.compress(Bitmap.CompressFormat.JPEG, q, baos)) {
                return JSONObject().put("ok", false).put("error", "头像压缩失败，请换一张照片")
            }
            val bytes = baos.toByteArray()
            if (bytes.isEmpty() || bytes.size > 400 * 1024) {
                return JSONObject().put("ok", false).put("error", "头像处理结果异常，请换一张照片")
            }
            val dataUrl = "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
            return JSONObject()
                .put("ok", true)
                .put("dataUrl", dataUrl)
                .put("width", size)
                .put("height", size)
                .put("size", bytes.size)
                .put("mime", "image/jpeg")
        } catch (e: Exception) {
            return JSONObject().put("ok", false).put("error", "无法读取这张图片，文件可能已损坏或格式不支持")
        } finally {
            runCatching { outBmp?.recycle() }
            runCatching { if (cropped != null && cropped !== outBmp) cropped?.recycle() }
            runCatching { if (bmp != null && bmp !== outBmp && bmp !== cropped) bmp?.recycle() }
            runCatching { tempFile?.delete() }
        }
    }

    private const val MAX_AVATAR_INPUT_BYTES = 40L * 1024 * 1024

    /**
     * 把系统分享进来的文档 / 音频 content:// 复制到应用私有 imports 目录。
     * 返回 {path,name,size,mime}；文件内容复制后不再依赖来源 URI 的临时权限。
     */
    fun copyImportUri(context: Context, uri: Uri, fallbackName: String, maxBytes: Long = 120L * 1024 * 1024): JSONObject {
        val resolver = context.contentResolver
        var displayName = fallbackName.ifBlank { "分享文件" }
        try {
            resolver.query(uri, null, null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val nameIdx = c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
                    if (nameIdx >= 0) c.getString(nameIdx)?.takeIf { it.isNotBlank() }?.let { displayName = it }
                }
            }
        } catch (_: Exception) {
        }
        val mime = try {
            resolver.getType(uri) ?: ""
        } catch (_: Exception) {
            ""
        }
        if (!displayName.contains('.')) {
            val ext = when (mime.lowercase()) {
                "application/pdf" -> "pdf"
                "application/msword", "application/wps-office.doc" -> "doc"
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/wps-office.docx" -> "docx"
                "audio/mp4", "audio/m4a", "audio/x-m4a" -> "m4a"
                "audio/mpeg" -> "mp3"
                "audio/amr" -> "amr"
                "audio/amr-wb" -> "awb"
                "audio/3gpp" -> "3gp"
                "audio/wav", "audio/x-wav" -> "wav"
                "audio/ogg" -> "ogg"
                "audio/webm" -> "webm"
                "audio/flac" -> "flac"
                "audio/aac" -> "aac"
                else -> ""
            }
            if (ext.isNotEmpty()) displayName = "$displayName.$ext"
        }
        val safe = displayName.replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1f]"), "_").take(80).ifBlank { "分享文件" }
        val dir = File(dataRoot(context), "imports").apply { mkdirs() }
        val stored = "shf_${System.currentTimeMillis()}_${Integer.toHexString(safe.hashCode())}_$safe"
        val out = File(dir, stored)
        var total = 0L
        try {
            resolver.openInputStream(uri)?.use { ins ->
                out.outputStream().use { outs ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        val n = ins.read(buf)
                        if (n < 0) break
                        total += n
                        if (total > maxBytes) throw Exception("文件超过 ${maxBytes / (1024 * 1024)} MB 上限")
                        outs.write(buf, 0, n)
                    }
                }
            } ?: throw Exception("无法读取分享的文件")
        } catch (e: Exception) {
            runCatching { if (out.exists()) out.delete() }
            throw e
        }
        return JSONObject()
            .put("path", "/ami-data/imports/$stored")
            .put("name", displayName)
            .put("size", total)
            .put("mime", mime)
    }

    /**
     * 把分享意图中的 content:// 图片复制到应用私有 imports 目录，返回 {path,name,size,mime}。
     * 只复制文件内容，不保留原 URI 权限，避免分享来源撤销权限后失效。
     */
    fun copyImageUri(context: Context, uri: Uri, displayNameOverride: String? = null): JSONObject {
        val resolver = context.contentResolver
        var displayName = displayNameOverride?.takeIf { it.isNotBlank() } ?: "分享图片"
        if (displayNameOverride.isNullOrBlank()) {
            try {
                resolver.query(uri, null, null, null, null)?.use { c ->
                    if (c.moveToFirst()) {
                        val nameIdx = c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
                        if (nameIdx >= 0) c.getString(nameIdx)?.let { displayName = it }
                    }
                }
            } catch (_: Exception) {
            }
        }
        val mime = try {
            resolver.getType(uri) ?: ""
        } catch (_: Exception) {
            ""
        }
        if (!displayName.contains('.') && mime.startsWith("image/")) {
            val ext = when (mime.lowercase()) {
                "image/png" -> "png"
                "image/webp" -> "webp"
                "image/gif" -> "gif"
                "image/heic", "image/heif" -> "heic"
                else -> "jpg"
            }
            displayName = "$displayName.$ext"
        }
        val safe = displayName.replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1f]"), "_").take(80).ifBlank { "分享图片.jpg" }
        val dir = File(dataRoot(context), "imports").apply { mkdirs() }
        val stored = "impp_${System.currentTimeMillis()}_${Integer.toHexString(safe.hashCode())}_$safe"
        val out = File(dir, stored)
        var total = 0L
        val limit = 120L * 1024 * 1024
        resolver.openInputStream(uri)?.use { ins ->
            out.outputStream().use { outs ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = ins.read(buf)
                    if (n < 0) break
                    total += n
                    if (total > limit) throw Exception("图片超过 120 MB 上限")
                    outs.write(buf, 0, n)
                }
            }
        } ?: throw Exception("无法读取分享的图片")
        return JSONObject()
            .put("path", "/ami-data/imports/$stored")
            .put("name", displayName)
            .put("size", total)
            .put("mime", mime)
    }
}
