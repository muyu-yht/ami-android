'use strict';

// 语义检索底层（v1.3.0）：文本切块、向量规范化 / 序列化、余弦相似度、本地向量索引构建与读取。
// 索引是可重建缓存：保存在数据目录 semantic-index.json，不进业务白名单 / 备份；模型可来自任意 OpenAI 兼容 /embeddings 服务商（含本机 Ollama）。

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const INDEX_FILE = 'semantic-index.json';
const INDEX_VERSION = 1;
const DEFAULT_THRESHOLD = 0.35;
const CHUNK_SIZE = 480;
const CHUNK_OVERLAP = 60;
const MAX_CHUNKS_PER_RECORD = 12;
const EMBED_BATCH = 16;

function indexPathOf(dataDir) {
  return path.join(String(dataDir || '.'), INDEX_FILE);
}

function modelKeyOf(providerId, model) {
  return String(providerId || '') + '|' + String(model || '');
}

function hashText(s) {
  return crypto.createHash('sha256').update(String(s == null ? '' : s)).digest('hex').slice(0, 24);
}

function normalizeVector(vec) {
  const arr = vec instanceof Float32Array ? vec : Float32Array.from(vec || []);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i] * arr[i];
  const norm = Math.sqrt(sum);
  if (!norm) return arr;
  for (let i = 0; i < arr.length; i++) arr[i] /= norm;
  return arr;
}

function toBase64Float32(f32) {
  const b = Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength);
  return b.toString('base64');
}

function fromBase64Float32(b64) {
  try {
    const buf = Buffer.from(String(b64 || ''), 'base64');
    if (!buf.length || buf.length % 4 !== 0) return null;
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    return new Float32Array(ab);
  } catch {
    return null;
  }
}

function cosine(a, b) {
  if (!a || !b || a.length !== b.length || !a.length) return 0;
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/** 按字符切块，优先在段落 / 句末断开，带少量重叠，控制单条记录块数 */
function chunkText(text, opts = {}) {
  const size = opts.size || CHUNK_SIZE;
  const overlap = opts.overlap == null ? CHUNK_OVERLAP : opts.overlap;
  const maxChunks = opts.maxChunks || MAX_CHUNKS_PER_RECORD;
  const raw = String(text == null ? '' : text).replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!raw) return [];
  if (raw.length <= size) return [raw];
  const out = [];
  let start = 0;
  while (start < raw.length && out.length < maxChunks) {
    let end = Math.min(raw.length, start + size);
    if (end < raw.length) {
      // 在窗口后半段找自然断点，避免把句子拦腰截断
      const from = start + Math.floor(size * 0.6);
      let cut = -1;
      for (let i = end; i >= from; i--) {
        const ch = raw[i];
        if (ch === '\n' || '。！？；.!?;'.includes(ch)) {
          cut = i + 1;
          break;
        }
      }
      if (cut > start) end = cut;
    }
    const piece = raw.slice(start, end).trim();
    if (piece) out.push(piece);
    if (end >= raw.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return out;
}

function recordKey(rec) {
  return `${rec.type}:${rec.id}`;
}

function recordText(rec) {
  return [rec.title || '', rec.body || ''].filter(Boolean).join('\n');
}

function cleanRawEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const entries = {};
  let dims = Number(raw.dims) || 0;
  for (const key of Object.keys(raw.entries || {})) {
    const e = raw.entries[key];
    if (!e || !Array.isArray(e.chunks)) continue;
    const chunks = [];
    for (const c of e.chunks) {
      if (!c || typeof c.text !== 'string' || !c.vec) continue;
      chunks.push({ text: c.text, vec: String(c.vec) });
    }
    entries[key] = { hash: String(e.hash || ''), title: String(e.title || ''), chunks };
  }
  return {
    version: Number(raw.version) || 0,
    modelKey: String(raw.modelKey || ''),
    dims,
    updatedAt: String(raw.updatedAt || ''),
    stats: raw.stats && typeof raw.stats === 'object' ? raw.stats : null,
    entries,
  };
}

function readRawIndex(dataDir) {
  try {
    const j = JSON.parse(fs.readFileSync(indexPathOf(dataDir), 'utf8'));
    return cleanRawEntry(j);
  } catch {
    return null;
  }
}

/**
 * 读取并解码本地索引；不存在 / 版本不符 / 损坏都返回 null（调用方回退关键词检索）。
 */
function loadIndex(dataDir) {
  const raw = readRawIndex(dataDir);
  if (!raw || raw.version !== INDEX_VERSION || !raw.modelKey || !raw.dims) return null;
  const entries = new Map();
  let chunkCount = 0;
  for (const key of Object.keys(raw.entries)) {
    const e = raw.entries[key];
    const chunks = [];
    for (const c of e.chunks) {
      const vec = fromBase64Float32(c.vec);
      if (!vec || vec.length !== raw.dims) continue;
      chunks.push({ text: c.text, vec });
      chunkCount += 1;
    }
    if (chunks.length) entries.set(key, { hash: e.hash, title: e.title, chunks });
  }
  if (!entries.size) return null;
  return {
    modelKey: raw.modelKey,
    dims: raw.dims,
    updatedAt: raw.updatedAt,
    records: entries.size,
    chunks: chunkCount,
    entries,
  };
}

function statusOfIndex(dataDir, providerId, model) {
  const raw = readRawIndex(dataDir);
  if (!raw || raw.version !== INDEX_VERSION) {
    return { exists: false, updatedAt: '', records: 0, chunks: 0, dims: 0, modelKey: '', modelKeyMatches: false };
  }
  let records = 0;
  let chunks = 0;
  for (const key of Object.keys(raw.entries)) {
    const cs = raw.entries[key].chunks || [];
    if (cs.length) {
      records += 1;
      chunks += cs.length;
    }
  }
  const want = modelKeyOf(providerId, model);
  return {
    exists: records > 0,
    updatedAt: raw.updatedAt || '',
    records,
    chunks,
    dims: raw.dims || 0,
    modelKey: raw.modelKey,
    modelKeyMatches: !!providerId && !!model && raw.modelKey === want,
  };
}

function clearIndex(dataDir) {
  try {
    const fp = indexPathOf(dataDir);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

/**
 * 构建 / 增量更新索引。
 * @param {object} opts { dataDir, records, providerId, model, embed(texts,{signal})->Promise<number[][]>, onProgress?, signal? }
 */
async function buildIndex(opts = {}) {
  const dataDir = String(opts.dataDir || '');
  const providerId = String(opts.providerId || '');
  const model = String(opts.model || '');
  const records = Array.isArray(opts.records) ? opts.records : [];
  const embed = opts.embed;
  if (!dataDir) throw new Error('缺少数据目录');
  if (!providerId || !model) throw new Error('请先配置语义检索服务商与嵌入模型');
  if (typeof embed !== 'function') throw new Error('缺少向量生成函数');

  const modelKey = modelKeyOf(providerId, model);
  const oldRaw = readRawIndex(dataDir);
  const canReuse = oldRaw && oldRaw.version === INDEX_VERSION && oldRaw.modelKey === modelKey && oldRaw.dims > 0;
  const oldEntries = canReuse ? oldRaw.entries : {};
  let dims = canReuse ? oldRaw.dims : 0;

  const nextEntries = {};
  const pending = []; // { key, text }
  let reusedChunks = 0;
  let order = [];

  for (const rec of records) {
    const key = recordKey(rec);
    const text = recordText(rec);
    const hash = hashText(text);
    const old = oldEntries[key];
    if (old && old.hash === hash && old.chunks && old.chunks.length) {
      const chunks = [];
      for (const c of old.chunks) {
        const vec = fromBase64Float32(c.vec);
        if (!vec || vec.length !== dims) continue;
        chunks.push({ text: c.text, vec: c.vec });
      }
      if (chunks.length) {
        nextEntries[key] = { hash, title: String(rec.title || ''), chunks };
        reusedChunks += chunks.length;
        order.push(key);
        continue;
      }
    }
    const parts = chunkText(text);
    if (!parts.length) continue;
    nextEntries[key] = { hash, title: String(rec.title || ''), chunks: [] };
    order.push(key);
    for (const part of parts) pending.push({ key, text: part });
  }

  const totalPending = pending.length;
  for (let i = 0; i < totalPending; i += EMBED_BATCH) {
    if (opts.signal && opts.signal.aborted) throw new Error('已取消');
    const batch = pending.slice(i, i + EMBED_BATCH);
    const vecs = await embed(
      batch.map((x) => x.text),
      { signal: opts.signal }
    );
    if (!Array.isArray(vecs) || vecs.length !== batch.length) {
      throw new Error('嵌入接口返回条数不符');
    }
    for (let j = 0; j < batch.length; j++) {
      const norm = normalizeVector(vecs[j]);
      if (!norm.length) throw new Error('嵌入接口返回了空向量');
      if (!dims) dims = norm.length;
      else if (norm.length !== dims) throw new Error('嵌入接口返回的向量维度不一致（与已有索引 / 同批不一致）');
      nextEntries[batch[j].key].chunks.push({ text: batch[j].text, vec: toBase64Float32(norm) });
    }
    if (typeof opts.onProgress === 'function') {
      try {
        opts.onProgress({ done: Math.min(totalPending, i + batch.length), total: totalPending, chunks: totalPending, records: order.length });
      } catch {}
    }
  }

  // 清理没有向量的空条目（理论上不会发生，防御）
  let chunkCount = 0;
  for (const key of Object.keys(nextEntries)) {
    const cs = nextEntries[key].chunks;
    if (!cs.length) delete nextEntries[key];
    else chunkCount += cs.length;
  }
  const updatedAt = new Date().toISOString();
  const stored = {
    version: INDEX_VERSION,
    modelKey,
    dims,
    updatedAt,
    stats: {
      records: Object.keys(nextEntries).length,
      chunks: chunkCount,
      embedded: totalPending,
      reused: reusedChunks,
    },
    entries: nextEntries,
  };
  const fp = indexPathOf(dataDir);
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = fp + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(stored), 'utf8');
  fs.renameSync(tmp, fp);
  return {
    ok: true,
    modelKey,
    dims,
    updatedAt,
    records: stored.stats.records,
    chunks: stored.stats.chunks,
    embedded: stored.stats.embedded,
    reused: stored.stats.reused,
    indexPath: fp,
  };
}

/** 查询向量与索引内每条记录的所有块取最高余弦相似度；只返回 ≥ 阈值的记录 */
function scoreIndex(index, queryVec, opts = {}) {
  const threshold = Number.isFinite(Number(opts.threshold)) ? Number(opts.threshold) : DEFAULT_THRESHOLD;
  if (!index || !queryVec || !index.entries || queryVec.length !== index.dims) return new Map();
  const q = normalizeVector(queryVec);
  const out = new Map();
  for (const [key, entry] of index.entries) {
    let best = -1;
    let bestText = '';
    for (const c of entry.chunks) {
      const sim = cosine(q, c.vec);
      if (sim > best) {
        best = sim;
        bestText = c.text;
      }
    }
    if (best >= threshold) out.set(key, { sim: best, snippet: bestText || entry.title || '' });
  }
  return out;
}

module.exports = {
  INDEX_FILE,
  INDEX_VERSION,
  DEFAULT_THRESHOLD,
  CHUNK_SIZE,
  CHUNK_OVERLAP,
  MAX_CHUNKS_PER_RECORD,
  EMBED_BATCH,
  indexPathOf,
  modelKeyOf,
  hashText,
  normalizeVector,
  toBase64Float32,
  fromBase64Float32,
  cosine,
  chunkText,
  recordKey,
  recordText,
  loadIndex,
  statusOfIndex,
  clearIndex,
  buildIndex,
  scoreIndex,
};