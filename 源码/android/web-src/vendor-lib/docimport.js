'use strict';

// 本地文档导入：Word(.docx) / PDF / TXT / Markdown → 纯文本
// - docx：读取 ZIP 中央目录 + zlib.inflateRawSync 解压 word/document.xml（无第三方依赖）
// - pdf：使用随包内置的 pdfjs-dist（legacy build，纯本地、不联网）
// - txt/md：按 BOM 识别 UTF-8 / UTF-16LE

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_CHARS = 200000;

function clipText(s) {
  const t = String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (t.length <= MAX_TEXT_CHARS) return { text: t, clipped: false };
  return { text: t.slice(0, MAX_TEXT_CHARS) + '\n…（内容过长，已截断）', clipped: true };
}

function decodeXmlEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
      try {
        return String.fromCodePoint(parseInt(h, 16));
      } catch {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_, d) => {
      try {
        return String.fromCodePoint(parseInt(d, 10));
      } catch {
        return '';
      }
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function readZipEntry(buf, entryName) {
  if (!buf || buf.length < 22) throw new Error('DOCX 文件损坏（文件过短）');
  const minPos = Math.max(0, buf.length - 65557);
  let eocd = -1;
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('DOCX 文件损坏（找不到 ZIP 目录）');
  const total = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (cdOffset === 0xffffffff || total === 0xffff) throw new Error('暂不支持 ZIP64 格式的超大 DOCX，请拆分后再导入');
  let p = cdOffset;
  for (let n = 0; n < total; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    p += 46 + nameLen + extraLen + commentLen;
    if (name !== entryName) continue;
    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error('DOCX 文件损坏（条目头非法）');
    }
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const compressed = buf.slice(dataStart, dataStart + compSize);
    if (compressed.length < compSize) throw new Error('DOCX 文件损坏（数据不完整）');
    if (method === 0) return compressed;
    if (method === 8) return zlib.inflateRawSync(compressed);
    throw new Error('DOCX 使用了不支持的压缩方式（method=' + method + '）');
  }
  return null;
}

function docxXmlToText(xml) {
  let s = String(xml || '');
  // 先去掉域代码（目录 / 超链接域等）的指令文本，只保留显示文本
  s = s.replace(/<w:instrText[^>]*>[\s\S]*?<\/w:instrText>/g, '');
  s = s.replace(/<w:tab\/>/g, '\t');
  s = s.replace(/<w:br[^>]*\/>/g, '\n');
  s = s.replace(/<w:cr[^>]*\/>/g, '\n');
  s = s.replace(/<\/w:tc>/g, '\t');
  s = s.replace(/<\/w:tr>/g, '\n');
  s = s.replace(/<\/w:p>/g, '\n');
  s = s.replace(/<[^>]+>/g, '');
  return decodeXmlEntities(s);
}

function extractDocx(buf) {
  const xml = readZipEntry(buf, 'word/document.xml');
  if (!xml) throw new Error('这不是有效的 Word(.docx) 文档（缺少 word/document.xml）');
  const raw = docxXmlToText(xml.toString('utf8'));
  return clipText(raw);
}

async function extractPdf(buf) {
  const vendorDir = path.join(__dirname, '..', 'vendor', 'pdfjs');
  const pdfjsPath = path.join(vendorDir, 'build', 'pdf.min.js');
  if (!fs.existsSync(pdfjsPath)) throw new Error('缺少内置 PDF 解析组件，无法导入 PDF');
  // pdfjs 在纯文本提取场景不需要 canvas 渲染；临时压掉可选 canvas 缺失警告，保持日志干净
  const origWarn = console.warn;
  let pdfjsLib;
  try {
    console.warn = function (...args) {
      if (String(args[0] || '').indexOf('Cannot polyfill') >= 0) return;
      origWarn.apply(console, args);
    };
    // eslint-disable-next-line global-require
    pdfjsLib = require(pdfjsPath);
  } finally {
    console.warn = origWarn;
  }
  try {
    if (pdfjsLib.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = path.join(vendorDir, 'build', 'pdf.worker.min.js');
    }
  } catch {}
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(buf),
    cMapUrl: path.join(vendorDir, 'cmaps') + path.sep,
    cMapPacked: true,
    standardFontDataUrl: path.join(vendorDir, 'standard_fonts') + path.sep,
    useWorkerFetch: false,
    isEvalSupported: false,
    disableFontFace: true,
  });
  const doc = await task.promise;
  try {
    const pages = [];
    const pageCount = Math.min(doc.numPages, 200);
    for (let i = 1; i <= pageCount; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let text = '';
      let prevAsciiWord = false;
      let lastY = null;
      for (const it of content.items || []) {
        const str = String((it && it.str) || '');
        if (!str) continue;
        const y = it && it.transform && it.transform.length >= 6 ? Number(it.transform[5]) : null;
        if (text && y != null && lastY != null && Math.abs(y - lastY) > 2 && !/\n$/.test(text)) {
          text += '\n';
        }
        if (text && prevAsciiWord && /^[A-Za-z0-9]/.test(str) && /[A-Za-z0-9.,;:!?)]$/.test(text.slice(-1))) {
          text += ' ';
        }
        text += str;
        if (it.hasEOL) text += '\n';
        prevAsciiWord = /[A-Za-z0-9]$/.test(str);
        if (y != null) lastY = y;
      }
      pages.push(text.trim());
      try {
        page.cleanup();
      } catch {}
    }
    const joined = pages.join('\n\n');
    const out = clipText(joined);
    if (doc.numPages > pageCount) out.text += `\n…（共 ${doc.numPages} 页，仅提取前 ${pageCount} 页）`;
    return out;
  } finally {
    try {
      await doc.destroy();
    } catch {}
  }
}

function extractTextFile(buf) {
  let text;
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    text = buf.slice(2).toString('utf16le');
  } else {
    text = buf.slice(0, 3).toString('hex') === 'efbbbf' ? buf.slice(3).toString('utf8') : buf.toString('utf8');
  }
  return clipText(text);
}

function safeBaseName(filePath) {
  try {
    return path.basename(filePath).replace(/\.[^.]+$/, '');
  } catch {
    return '导入文档';
  }
}

/**
 * 导入本地文档并提取文本。
 * @param {string} filePath
 * @returns {Promise<{ok:boolean, kind?:string, title?:string, text?:string, chars?:number, clipped?:boolean, error?:string}>}
 */
async function importDocument(filePath) {
  const fp = String(filePath || '').trim();
  if (!fp) return { ok: false, error: '缺少文件路径' };
  let st;
  try {
    st = fs.statSync(fp);
  } catch {
    return { ok: false, error: '文件不存在或无法读取' };
  }
  if (!st.isFile()) return { ok: false, error: '请选择文件' };
  if (st.size > MAX_FILE_BYTES) return { ok: false, error: '文件超过 25 MB 上限，请拆分后再导入' };
  const ext = path.extname(fp).toLowerCase();
  let buf;
  try {
    buf = fs.readFileSync(fp);
  } catch (e) {
    return { ok: false, error: '读取文件失败：' + String((e && e.message) || e) };
  }
  try {
    let res;
    let kind = ext.replace('.', '');
    if (ext === '.docx') res = extractDocx(buf);
    else if (ext === '.pdf') {
      // Android 首版：PDF 解析依赖 pdfjs 大包，暂不随 APK 分发，给出清晰替代路径
      return { ok: false, error: '手机端暂不支持直接导入 PDF，请转成 Word / TXT 后导入，或截图后按图片识别' };
    } else if (ext === '.txt' || ext === '.md' || ext === '.markdown') {
      res = extractTextFile(buf);
      kind = ext === '.txt' ? 'txt' : 'md';
    } else {
      return { ok: false, error: '暂不支持该文件类型：仅支持 .docx / .pdf / .txt / .md' };
    }
    if (!res || !String(res.text || '').trim()) {
      return {
        ok: false,
        error: ext === '.pdf' ? 'PDF 中没有提取到可复制文字（可能是扫描件或图片型 PDF，可尝试截图后按图片导入）' : '文档中没有可读取的文字内容',
      };
    }
    return {
      ok: true,
      kind,
      title: safeBaseName(fp),
      text: res.text,
      chars: res.text.length,
      clipped: !!res.clipped,
    };
  } catch (e) {
    return { ok: false, error: '解析文档失败：' + String((e && e.message) || e) };
  }
}

module.exports = {
  MAX_FILE_BYTES,
  MAX_TEXT_CHARS,
  decodeXmlEntities,
  docxXmlToText,
  extractDocx,
  extractPdf,
  extractTextFile,
  importDocument,
};