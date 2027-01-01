'use strict';

// 本地生成 Word（.docx）：纯 JS 写 OOXML + ZIP（STORE 存储，无外部依赖、不联网）
// 支持：标题、段落、粗体 / 行内代码、无序 / 有序列表、引用、代码块、GFM 表格、分隔线

const mdmini = require('./mdmini');

function escXml(s) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ---------- ZIP（store） ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(d) {
  const time = ((d.getHours() & 0x1f) << 11) | ((d.getMinutes() & 0x3f) << 5) | Math.floor(d.getSeconds() / 2) & 0x1f;
  const date = (((d.getFullYear() - 1980) & 0x7f) << 9) | (((d.getMonth() + 1) & 0x0f) << 5) | (d.getDate() & 0x1f);
  return { time, date };
}

function zipStore(entries) {
  const now = dosDateTime(new Date());
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const ent of entries) {
    const nameBuf = Buffer.from(ent.name, 'utf8');
    const data = Buffer.isBuffer(ent.data) ? ent.data : Buffer.from(String(ent.data), 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 文件名
    local.writeUInt16LE(0, 8); // store
    local.writeUInt16LE(now.time, 10);
    local.writeUInt16LE(now.date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, nameBuf, data);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(0, 10);
    cd.writeUInt16LE(now.time, 12);
    cd.writeUInt16LE(now.date, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(data.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30); // extra
    cd.writeUInt16LE(0, 32); // comment
    cd.writeUInt16LE(0, 34); // disk
    cd.writeUInt16LE(0, 36); // internal attrs
    cd.writeUInt32LE(0, 38); // external attrs
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBuf);

    offset += local.length + nameBuf.length + data.length;
  }
  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...chunks, cdBuf, eocd]);
}

// ---------- OOXML ----------
const FONT = '微软雅黑';
const INK = '2B2A26';
const MUTED = '6B6459';
const ACCENT = 'B5432A';
const PAGE_W = 11906; // A4 宽（twips）
const PAGE_H = 16838;
const MARGIN = 1440;
const CONTENT_W = PAGE_W - MARGIN * 2;

function runXml(text, opts = {}) {
  const sz = opts.sz || 21;
  const color = opts.color || INK;
  const parts = String(text == null ? '' : text).split('\n');
  const rPr =
    '<w:rPr>' +
    (opts.bold ? '<w:b/><w:bCs/>' : '') +
    (opts.code
      ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:eastAsia="' + FONT + '" w:cs="Consolas"/>'
      : '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="' + FONT + '" w:cs="Calibri"/>') +
    '<w:color w:val="' + color + '"/><w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/>' +
    '</w:rPr>';
  let out = '';
  parts.forEach((p, idx) => {
    if (idx > 0) out += '<w:r><w:br/></w:r>';
    out += '<w:r>' + rPr + '<w:t xml:space="preserve">' + escXml(p) + '</w:t></w:r>';
  });
  return out;
}

function inlineRunsXml(text, opts = {}) {
  const runs = mdmini.parseInline(text);
  if (!runs.length) return runXml('', opts);
  return runs
    .map((r) =>
      runXml(r.text, {
        ...opts,
        bold: !!(opts.bold || r.bold),
        code: !!r.code,
        sz: r.code ? Math.max(16, (opts.sz || 21) - 2) : opts.sz,
        color: r.code ? ACCENT : opts.color,
      })
    )
    .join('');
}

function paraXml(runsXml, opts = {}) {
  const pPr =
    '<w:pPr>' +
    (opts.keepNext ? '<w:keepNext/>' : '') +
    '<w:spacing w:before="' + (opts.before != null ? opts.before : 0) + '" w:after="' + (opts.after != null ? opts.after : 120) + '" w:line="' + (opts.line || 300) + '" w:lineRule="auto"/>' +
    (opts.indentLeft || opts.hanging
      ? '<w:ind w:left="' + (opts.indentLeft || 0) + '"' + (opts.hanging ? ' w:hanging="' + opts.hanging + '"' : '') + '/>'
      : '') +
    (opts.align ? '<w:jc w:val="' + opts.align + '"/>' : '') +
    (opts.bottomBorder
      ? '<w:pBdr><w:bottom w:val="single" w:sz="' + (opts.bottomBorder.sz || 8) + '" w:space="6" w:color="' + opts.bottomBorder.color + '"/></w:pBdr>'
      : '') +
    (opts.leftBorder
      ? '<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="' + ACCENT + '"/></w:pBdr>'
      : '') +
    (opts.shading ? '<w:shd w:val="clear" w:color="auto" w:fill="' + opts.shading + '"/>' : '') +
    '</w:pPr>';
  return '<w:p>' + pPr + (runsXml || '') + '</w:p>';
}

function tableXml(block) {
  const cols = Math.max(1, block.header.length);
  const total = CONTENT_W;
  const widths = [];
  for (let i = 0; i < cols; i++) widths.push(Math.floor(total / cols));
  const border =
    '<w:tblBorders>' +
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map((k) => '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="D9D1C2"/>')
      .join('') +
    '</w:tblBorders>';
  let xml =
    '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/>' + border +
    '<w:tblCellMar><w:top w:w="70" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar>' +
    '</w:tblPr><w:tblGrid>' +
    widths.map((w) => '<w:gridCol w:w="' + w + '"/>').join('') +
    '</w:tblGrid>';
  const jcOf = (a) => (a === 'center' ? 'center' : a === 'right' ? 'right' : 'left');
  const cellXml = (text, idx, isHead, align) => {
    const shade = isHead ? '<w:shd w:val="clear" w:color="auto" w:fill="F3EEE2"/>' : '';
    return (
      '<w:tc><w:tcPr><w:tcW w:w="' + widths[idx] + '" w:type="dxa"/>' + shade +
      '<w:vAlign w:val="center"/></w:tcPr>' +
      paraXml(inlineRunsXml(text, { bold: isHead, sz: 20 }), {
        before: 20,
        after: 20,
        line: 260,
        align: jcOf(align),
      }) +
      '</w:tc>'
    );
  };
  xml += '<w:tr><w:trPr><w:tblHeader/></w:trPr>';
  block.header.forEach((c, idx) => (xml += cellXml(c, idx, true, block.aligns[idx])));
  xml += '</w:tr>';
  for (const row of block.rows) {
    xml += '<w:tr>';
    for (let idx = 0; idx < cols; idx++) xml += cellXml(row[idx] != null ? row[idx] : '', idx, false, block.aligns[idx]);
    xml += '</w:tr>';
  }
  xml += '</w:tbl>';
  // 表后留一点间距
  xml += paraXml('', { before: 0, after: 60, line: 200 });
  return xml;
}

function bodyXmlFromBlocks(blocks) {
  let xml = '';
  for (const b of blocks) {
    if (b.type === 'heading') {
      const lv = Math.min(4, Math.max(1, b.level));
      const sz = lv === 1 ? 32 : lv === 2 ? 26 : lv === 3 ? 24 : 22;
      xml += paraXml(runXml(b.text, { bold: true, sz, color: INK }), {
        before: lv <= 2 ? 280 : 200,
        after: lv <= 2 ? 140 : 100,
        line: 300,
        keepNext: true,
      });
    } else if (b.type === 'p') {
      xml += paraXml(inlineRunsXml(b.text, { sz: 21 }), { before: 0, after: 120, line: 320 });
    } else if (b.type === 'li') {
      const prefix = b.ordered ? (b.num || '1') + '. ' : '• ';
      xml += paraXml(runXml(prefix, { sz: 21, color: ACCENT, bold: b.ordered }) + inlineRunsXml(b.text, { sz: 21 }), {
        before: 0,
        after: 70,
        line: 310,
        indentLeft: 420 + (b.level || 0) * 360,
        hanging: 300,
      });
    } else if (b.type === 'quote') {
      xml += paraXml(inlineRunsXml(b.text, { sz: 21, color: MUTED }), {
        before: 60,
        after: 140,
        line: 310,
        indentLeft: 360,
        leftBorder: true,
      });
    } else if (b.type === 'code') {
      xml += paraXml(runXml(b.text, { sz: 18, code: true, color: INK }), {
        before: 60,
        after: 160,
        line: 280,
        indentLeft: 220,
        shading: 'F5F1E8',
      });
    } else if (b.type === 'hr') {
      xml += paraXml('', { before: 60, after: 160, line: 200, bottomBorder: { sz: 6, color: 'D9D1C2' } });
    } else if (b.type === 'table') {
      xml += tableXml(b);
    }
  }
  return xml;
}

function stylesXml() {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="' + FONT + '" w:cs="Calibri"/>' +
    '<w:color w:val="' + INK + '"/><w:sz w:val="21"/><w:szCs w:val="21"/>' +
    '<w:lang w:val="en-US" w:eastAsia="zh-CN"/>' +
    '</w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
    '</w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    '</w:styles>'
  );
}

function buildDocx({ title = '', markdown = '' }) {
  const blocks = mdmini.mdToBlocks(String(markdown || ''));
  const titleText = String(title || '').trim();
  let body = '';
  if (titleText) {
    body += paraXml(runXml(titleText, { bold: true, sz: 36, color: INK }), {
      before: 0,
      after: 120,
      line: 340,
      align: 'center',
    });
    body += paraXml('', { before: 0, after: 200, line: 200, bottomBorder: { sz: 12, color: ACCENT } });
  }
  body += bodyXmlFromBlocks(blocks);
  if (!body) body = paraXml(runXml('（空文档）', { sz: 21, color: MUTED }), {});

  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<w:body>' +
    body +
    '<w:sectPr><w:pgSz w:w="' + PAGE_W + '" w:h="' + PAGE_H + '"/>' +
    '<w:pgMar w:top="' + MARGIN + '" w:right="' + MARGIN + '" w:bottom="' + MARGIN + '" w:left="' + MARGIN + '" w:header="720" w:footer="720" w:gutter="0"/>' +
    '</w:sectPr></w:body></w:document>';

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
    '</Relationships>';

  const docRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>';

  const nowIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const coreXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    '<dc:title>' + escXml(titleText || '阿秘文档') + '</dc:title>' +
    '<dc:creator>阿秘</dc:creator><cp:lastModifiedBy>阿秘</cp:lastModifiedBy>' +
    '<dcterms:created xsi:type="dcterms:W3CDTF">' + nowIso + '</dcterms:created>' +
    '<dcterms:modified xsi:type="dcterms:W3CDTF">' + nowIso + '</dcterms:modified>' +
    '</cp:coreProperties>';

  const appXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" ' +
    'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
    '<Application>阿秘</Application><Company></Company></Properties>';

  return zipStore([
    { name: '[Content_Types].xml', data: contentTypes },
    { name: '_rels/.rels', data: rootRels },
    { name: 'word/document.xml', data: documentXml },
    { name: 'word/styles.xml', data: stylesXml() },
    { name: 'word/_rels/document.xml.rels', data: docRels },
    { name: 'docProps/core.xml', data: coreXml },
    { name: 'docProps/app.xml', data: appXml },
  ]);
}

module.exports = { buildDocx, zipStore, crc32 };