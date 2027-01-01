'use strict';

// 轻量 Markdown 解析（导出用）：把模型 / 文书 / 纪要产生的 Markdown 转成
// 1) 结构化 block（docx 生成） 2) 独立打印 HTML（PDF） 3) 纯文本（txt）
// 支持：标题、段落、无序 / 有序列表、代码块、引用、GFM 表格、分隔线、**粗体**、`行内代码`

function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 拆出行内片段：粗体 / 行内代码（其余按纯文本） */
function parseInline(text) {
  const s = String(text == null ? '' : text);
  const runs = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`/g;
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    if (m.index > last) runs.push({ text: s.slice(last, m.index) });
    if (m[1] != null) {
      // 粗体内部再去掉行内代码标记
      runs.push({ text: m[1].replace(/`/g, ''), bold: true });
    } else if (m[2] != null) {
      runs.push({ text: m[2], code: true });
    }
    last = m.index + m[0].length;
  }
  if (last < s.length) runs.push({ text: s.slice(last) });
  return runs.filter((r) => r.text !== '');
}

function inlinePlain(text) {
  return parseInline(text)
    .map((r) => r.text)
    .join('');
}

function splitTableRow(line) {
  let t = String(line || '').trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split('|').map((c) => c.trim());
}

const TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/;

function isTableSep(line) {
  return TABLE_SEP_RE.test(String(line || ''));
}

/** Markdown → blocks */
function mdToBlocks(md) {
  const src = String(md == null ? '' : md).replace(/\r\n?/g, '\n');
  const lines = src.split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) {
      i++;
      continue;
    }
    // 代码块
    if (/^```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        buf.push(lines[i]);
        i++;
      }
      i++; // 跳过结束围栏
      blocks.push({ type: 'code', text: buf.join('\n') });
      continue;
    }
    // 表格
    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const header = splitTableRow(line);
      const aligns = splitTableRow(lines[i + 1]).map((c) => {
        const l = c.startsWith(':');
        const r = c.endsWith(':');
        return l && r ? 'center' : r ? 'right' : 'left';
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const cols = Math.max(header.length, ...rows.map((r) => r.length));
      blocks.push({
        type: 'table',
        header: header.concat(new Array(Math.max(0, cols - header.length)).fill('')),
        rows: rows.map((r) => r.concat(new Array(Math.max(0, cols - r.length)).fill(''))),
        aligns: aligns.concat(new Array(Math.max(0, cols - aligns.length)).fill('left')),
      });
      continue;
    }
    // 标题
    let m = line.match(/^(#{1,4})\s+(.*)$/);
    if (m) {
      blocks.push({ type: 'heading', level: m[1].length, text: m[2].trim() });
      i++;
      continue;
    }
    // 分隔线
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }
    // 引用
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        buf.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'quote', text: buf.join('\n') });
      continue;
    }
    // 无序列表
    m = raw.match(/^(\s*)[-*+•·]\s+(.*)$/);
    if (m) {
      const level = Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2));
      blocks.push({ type: 'li', ordered: false, level, text: m[2].trim() });
      i++;
      continue;
    }
    // 有序列表
    m = raw.match(/^(\s*)(\d+)[.、)]\s+(.*)$/);
    if (m) {
      const level = Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2));
      blocks.push({ type: 'li', ordered: true, level, num: m[2], text: m[3].trim() });
      i++;
      continue;
    }
    // 段落（合并连续非空普通行，遇到特殊块停止）
    const buf = [line];
    i++;
    while (i < lines.length) {
      const l = lines[i].trim();
      if (!l) break;
      if (/^(#{1,4}\s|```|>\s?|[-*+•·]\s|\d+[.、)]\s)/.test(l)) break;
      if (l.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) break;
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(l)) break;
      buf.push(l);
      i++;
    }
    blocks.push({ type: 'p', text: buf.join('\n') });
  }
  return blocks;
}

function inlineHtml(text) {
  return parseInline(text)
    .map((r) => {
      const t = escHtml(r.text).replace(/\n/g, '<br/>');
      if (r.bold) return '<strong>' + t + '</strong>';
      if (r.code) return '<code>' + t + '</code>';
      return t;
    })
    .join('');
}

/** Markdown → 正文 HTML 片段（打印 / PDF 用） */
function mdToHtmlBody(md) {
  const blocks = mdToBlocks(md);
  let html = '';
  let listOpen = null; // {tag}
  const closeList = () => {
    if (listOpen) {
      html += '</' + listOpen.tag + '>';
      listOpen = null;
    }
  };
  for (const b of blocks) {
    if (b.type !== 'li') closeList();
    if (b.type === 'heading') {
      const lv = Math.min(4, Math.max(1, b.level));
      html += `<h${lv}>${inlineHtml(b.text)}</h${lv}>`;
    } else if (b.type === 'p') {
      html += '<p>' + inlineHtml(b.text) + '</p>';
    } else if (b.type === 'li') {
      const tag = b.ordered ? 'ol' : 'ul';
      if (!listOpen || listOpen.tag !== tag) {
        closeList();
        html += '<' + tag + '>';
        listOpen = { tag };
      }
      html += '<li>' + inlineHtml(b.text) + '</li>';
    } else if (b.type === 'quote') {
      html += '<blockquote>' + inlineHtml(b.text) + '</blockquote>';
    } else if (b.type === 'code') {
      html += '<pre><code>' + escHtml(b.text) + '</code></pre>';
    } else if (b.type === 'hr') {
      html += '<hr/>';
    } else if (b.type === 'table') {
      html += '<table class="tbl"><thead><tr>';
      b.header.forEach((c, idx) => {
        html += `<th style="text-align:${b.aligns[idx] || 'left'}">${inlineHtml(c)}</th>`;
      });
      html += '</tr></thead><tbody>';
      b.rows.forEach((row) => {
        html += '<tr>';
        row.forEach((c, idx) => {
          html += `<td style="text-align:${b.aligns[idx] || 'left'}">${inlineHtml(c)}</td>`;
        });
        html += '</tr>';
      });
      html += '</tbody></table>';
    }
  }
  closeList();
  return html;
}

/** Markdown → 纯文本 */
function mdToPlain(md) {
  const blocks = mdToBlocks(md);
  const out = [];
  for (const b of blocks) {
    if (b.type === 'heading') out.push(inlinePlain(b.text));
    else if (b.type === 'p') out.push(inlinePlain(b.text));
    else if (b.type === 'li') out.push((b.ordered ? b.num + '. ' : '• ') + '  '.repeat(b.level) + inlinePlain(b.text));
    else if (b.type === 'quote') out.push(inlinePlain(b.text));
    else if (b.type === 'code') out.push(b.text);
    else if (b.type === 'hr') out.push('————————');
    else if (b.type === 'table') {
      out.push(b.header.map(inlinePlain).join(' | '));
      out.push(b.header.map(() => '---').join(' | '));
      b.rows.forEach((r) => out.push(r.map(inlinePlain).join(' | ')));
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

module.exports = { mdToBlocks, mdToHtmlBody, mdToPlain, parseInline, inlinePlain, escHtml, isTableSep, splitTableRow };