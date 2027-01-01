'use strict';

// 阿秘 v1.0.7 · 能力画像快照的一键检查与更新（纯 Node，无 Electron 依赖）
// ------------------------------------------------------------------
// 流程：
//   1. checkForUpdate：依次请求「GitHub raw → jsDelivr」；任一源成功返回并通过严格校验即停止；
//   2. 与当前生效快照比较（asOf + 画像 id / 字段差异），返回可在界面展示的摘要；
//   3. applyUpdate：只在用户确认后把校验过的快照原子写入 <数据目录>/model-profiles.remote.json；
//      写入前再次核对磁盘当前快照，避免用旧快照覆盖更新内容；
//   4. 任何失败（断网 / HTTP 错误 / 非 JSON / schema 不符 / 校验失败）都不改动现有文件；
//   5. 本地覆盖表 model-profiles.local.json 永远不碰，继续拥有最高优先级。

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const https = require('node:https');
const modelcap = require('./modelcap');

// 固定更新源：公开仓库的模型画像快照；raw 优先（更新最快），jsDelivr 作备用（国内访问更稳）。
const DEFAULT_SOURCES = [
  {
    id: 'github-raw',
    name: 'GitHub raw',
    url: 'https://raw.githubusercontent.com/muyu-yht/ami-profiles/main/model-profiles.json',
  },
  {
    id: 'jsdelivr',
    name: 'jsDelivr',
    url: 'https://cdn.jsdelivr.net/gh/muyu-yht/ami-profiles@main/model-profiles.json',
  },
];

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;
const CHECK_CACHE_TTL_MS = 10 * 60 * 1000;

function getSources() {
  // 测试 / 私有镜像可通过环境变量覆盖地址（逗号分隔，最多 4 个；源名称仍沿用主源 / 备用源语义）
  const raw = String(process.env.AMI_MODEL_PROFILES_URLS || '').trim();
  if (!raw) return DEFAULT_SOURCES.map((s) => ({ ...s }));
  const urls = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  if (!urls.length) return DEFAULT_SOURCES.map((s) => ({ ...s }));
  return urls.map((url, i) => ({
    id: i === 0 ? 'github-raw' : i === 1 ? 'jsdelivr' : `backup-${i}`,
    name: i === 0 ? 'GitHub raw' : i === 1 ? 'jsDelivr' : `备用源 ${i}`,
    url,
  }));
}

function clampText(v, max) {
  return String(v == null ? '' : v)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max || 160);
}

function describeError(err) {
  const code = err && err.code;
  const msg = clampText((err && err.message) || err || '未知错误');
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return '域名解析失败';
  if (code === 'ECONNREFUSED') return '连接被拒绝';
  if (code === 'ECONNRESET') return '连接被重置';
  if (code === 'ETIMEDOUT' || /timeout|超时/i.test(msg)) return '连接超时';
  return msg || '未知错误';
}

async function fetchBufferOnce(urlString, opts, redirectsLeft) {
  // Android 版：经原生 HTTP 桥请求（绕过 WebView CORS），保留相同的源校验 / 重定向 / 大小上限 / 超时语义
  const native = require('../shims/native');
  let current = String(urlString || '');
  let left = redirectsLeft;
  for (;;) {
    let u;
    try {
      u = new URL(current);
    } catch {
      throw new Error('更新源地址无效');
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('仅支持 http/https 更新源');
    const res = await native.nativeHttp({
      url: u.toString(),
      method: 'GET',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'Accept-Encoding': 'identity',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
        'User-Agent': 'AmiProfileUpdater/1.0.8',
      },
      timeoutMs: opts.timeoutMs,
    });
    const status = res.status || 0;
    const headers = res.headers || {};
    if (status >= 300 && status < 400 && headers.location) {
      if (left <= 0) throw new Error('重定向次数过多');
      let next;
      try {
        next = new URL(headers.location, u).toString();
      } catch {
        throw new Error('重定向地址无效');
      }
      current = next;
      left -= 1;
      continue;
    }
    if (status !== 200) throw new Error('HTTP ' + status);
    const buf = Buffer.isBuffer(res.body) ? res.body : Buffer.from(String(res.text || ''), 'utf8');
    if (buf.length > opts.maxBytes) throw new Error('响应超过大小上限（2 MB）');
    return buf;
  }
}

async function fetchFromSources(sources, opts) {
  const attempts = [];
  for (const src of sources) {
    const t0 = Date.now();
    try {
      const buf = await fetchBufferOnce(src.url, opts, MAX_REDIRECTS);
      let raw;
      try {
        const text = buf.toString('utf8').replace(/^\uFEFF/, '');
        raw = JSON.parse(text);
      } catch {
        throw new Error('返回内容不是合法 JSON');
      }
      const check = modelcap.validateSnapshotObject(raw);
      if (!check.ok) throw new Error('快照校验失败：' + check.error);
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      attempts.push({
        id: src.id,
        name: src.name,
        ok: true,
        ms: Date.now() - t0,
        bytes: buf.length,
        sha256,
      });
      return {
        ok: true,
        snapshot: raw,
        source: { id: src.id, name: src.name, url: src.url },
        bytes: buf.length,
        sha256,
        attempts,
      };
    } catch (err) {
      attempts.push({
        id: src.id,
        name: src.name,
        ok: false,
        ms: Date.now() - t0,
        error: describeError(err),
      });
    }
  }
  return {
    ok: false,
    attempts,
    error: '已尝试全部更新源，均无法获取有效快照：' + attempts.map((a) => `${a.name}（${a.error}）`).join('；'),
  };
}

function normalizeMatch(match) {
  if (Array.isArray(match)) return match.map((x) => String(x));
  if (typeof match === 'string' && match.trim()) return [match];
  return [];
}

function canonicalProfile(p) {
  const cap = {};
  for (const k of modelcap.DIM_KEYS) {
    const n = Number(p && p.cap ? p.cap[k] : 3);
    cap[k] = Math.round(Math.max(1, Math.min(5, Number.isFinite(n) ? n : 3)) * 10) / 10;
  }
  return JSON.stringify({
    id: String((p && p.id) || '').trim(),
    match: normalizeMatch(p && p.match),
    label: String((p && p.label) || '').trim(),
    vendor: String((p && p.vendor) || '').trim(),
    cap,
    confidence: (p && p.confidence) || 'low',
    basis: String((p && p.basis) || '').trim(),
    sourceNote: String((p && p.sourceNote) || '').trim(),
    sources: Array.isArray(p && p.sources) ? p.sources.map((x) => String(x)) : [],
    asOf: String((p && p.asOf) || '').trim(),
  });
}

function profileMap(snapshot) {
  const map = new Map();
  for (const p of Array.isArray(snapshot && snapshot.profiles) ? snapshot.profiles : []) {
    const id = p && typeof p.id === 'string' ? p.id.trim() : '';
    if (id && !map.has(id)) map.set(id, p);
  }
  return map;
}

function diffSnapshots(activeSnapshot, newSnapshot) {
  const oldMap = profileMap(activeSnapshot);
  const newMap = profileMap(newSnapshot);
  const added = [];
  const removed = [];
  const changed = [];
  for (const [id, p] of newMap) {
    if (!oldMap.has(id)) added.push(p.label || id);
    else if (canonicalProfile(oldMap.get(id)) !== canonicalProfile(p)) changed.push(p.label || id);
  }
  for (const [id, p] of oldMap) {
    if (!newMap.has(id)) removed.push(p.label || id);
  }
  return {
    added: added.length,
    removed: removed.length,
    changed: changed.length,
    unchanged: Math.max(0, newMap.size - added.length - changed.length),
    addedLabels: added.slice(0, 6),
    removedLabels: removed.slice(0, 6),
    changedLabels: changed.slice(0, 6),
  };
}

function publicAttempt(a) {
  return {
    id: a.id,
    name: a.name,
    ok: !!a.ok,
    ms: Number(a.ms) || 0,
    bytes: Number(a.bytes) || 0,
    error: a.ok ? null : clampText(a.error, 160),
  };
}

/**
 * 检查是否有新快照（只联网读取并比较，不写任何文件）。
 * 返回值内部带 snapshot（供主进程缓存并交给 applyUpdate），对渲染层会经 toPublicResult 去掉。
 */
async function checkForUpdate(opts = {}) {
  const dataDir = opts.dataDir || '';
  const sources = Array.isArray(opts.sources) && opts.sources.length ? opts.sources : getSources();
  const timeoutMs = Number.isFinite(Number(opts.timeoutMs)) ? Math.max(500, Number(opts.timeoutMs)) : TIMEOUT_MS;
  const maxBytes = Number.isFinite(Number(opts.maxBytes)) ? Math.max(1024, Number(opts.maxBytes)) : MAX_BYTES;
  const cat = modelcap.loadCatalog(dataDir, opts.builtinPath ? { builtinPath: opts.builtinPath } : {});
  const activeSnapshot = cat.snapshot;
  const active = {
    asOf: activeSnapshot.asOf,
    source: cat.activeSource,
    profileCount: cat.activeSource === 'remote' ? cat.remoteProfiles.length : cat.builtin.length,
    builtinProfiles: cat.builtin.length,
    remoteProfiles: cat.remoteProfiles.length,
  };
  const checkedAt = new Date().toISOString();
  const fetched = await fetchFromSources(sources, { timeoutMs, maxBytes });
  if (!fetched.ok) {
    return { ok: false, error: fetched.error, attempts: fetched.attempts, active, checkedAt };
  }
  const snapshot = fetched.snapshot;
  const diff = diffSnapshots(activeSnapshot, snapshot);
  const cmp = modelcap.compareAsOf(snapshot.asOf, activeSnapshot.asOf);
  const hasDiff = diff.added + diff.removed + diff.changed > 0;
  let status;
  if (cmp < 0) status = 'older';
  else if (cmp > 0) status = 'available';
  else status = hasDiff ? 'available' : 'up_to_date';
  const failedBefore = fetched.attempts.filter((a) => !a.ok).map(publicAttempt);
  return {
    ok: true,
    status,
    asOf: snapshot.asOf,
    profileCount: snapshot.profiles.length,
    active,
    diff,
    sameDateRevision: cmp === 0 && status === 'available',
    source: { id: fetched.source.id, name: fetched.source.name, url: fetched.source.url },
    fallbackUsed: failedBefore.length > 0,
    failedAttempts: failedBefore,
    attempts: fetched.attempts.map(publicAttempt),
    checkedAt,
    snapshot,
    sha256: fetched.sha256,
    bytes: fetched.bytes,
  };
}

function toPublicResult(res) {
  if (!res) return { ok: false, error: '检查更新未返回结果' };
  if (!res.ok) {
    return {
      ok: false,
      error: clampText(res.error, 260),
      attempts: Array.isArray(res.attempts) ? res.attempts.map(publicAttempt) : [],
      active: res.active || null,
      checkedAt: res.checkedAt || null,
    };
  }
  return {
    ok: true,
    status: res.status,
    asOf: res.asOf,
    profileCount: res.profileCount,
    active: res.active,
    diff: res.diff,
    sameDateRevision: !!res.sameDateRevision,
    source: res.source,
    fallbackUsed: !!res.fallbackUsed,
    failedAttempts: res.failedAttempts || [],
    attempts: res.attempts || [],
    checkedAt: res.checkedAt,
  };
}

/**
 * 用户确认后写入远端缓存（原子写）。写入前再次核对磁盘当前快照，旧快照或已最新的结果会被拒绝。
 * 不触碰 model-profiles.local.json、settings.json 或任何其它文件。
 */
function applyUpdate(input = {}) {
  const dataDir = input.dataDir || '';
  const check = input.check || null;
  if (!dataDir) return { ok: false, error: '数据目录不可用' };
  if (!check || !check.ok) return { ok: false, error: (check && check.error) || '没有可用的更新检查结果' };
  if (check.status !== 'available') {
    return {
      ok: false,
      code: check.status,
      error: check.status === 'up_to_date' ? '当前已是最新能力画像快照，无需更新' : '远端快照比当前快照旧，已忽略，不会覆盖',
    };
  }
  const verify = modelcap.validateSnapshotObject(check.snapshot);
  if (!verify.ok) return { ok: false, error: '快照校验失败：' + verify.error };

  let current;
  try {
    current = modelcap.loadCatalog(dataDir);
  } catch (err) {
    return { ok: false, error: '读取当前能力画像失败：' + String((err && err.message) || err) };
  }
  const cmp = modelcap.compareAsOf(check.snapshot.asOf, current.snapshot.asOf);
  if (cmp < 0) return { ok: false, code: 'older', error: '本地当前快照已比待更新快照更新，已取消更新' };
  if (cmp === 0) {
    const nowDiff = diffSnapshots(current.snapshot, check.snapshot);
    if (nowDiff.added + nowDiff.removed + nowDiff.changed === 0) {
      return { ok: false, code: 'up_to_date', error: '当前已是最新能力画像快照，无需更新' };
    }
  }

  const fetchedAt = new Date(Number.isFinite(Number(input.now)) ? Number(input.now) : Date.now()).toISOString();
  const payload = JSON.parse(JSON.stringify(check.snapshot));
  payload._meta = {
    format: 1,
    source: (check.source && check.source.id) || '',
    sourceName: (check.source && check.source.name) || '',
    sourceUrl: (check.source && check.source.url) || '',
    fetchedAt,
    checkedAt: check.checkedAt || fetchedAt,
    sha256: check.sha256 || null,
    bytes: check.bytes || null,
  };
  const file = path.join(dataDir, modelcap.REMOTE_FILE);
  const tmp = file + '.tmp';
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, file);
  } catch (err) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {}
    return { ok: false, error: '写入远端快照缓存失败：' + String((err && err.message) || err) };
  }
  let info;
  try {
    info = modelcap.getCatalogInfo(dataDir);
  } catch (err) {
    return { ok: false, error: '写入完成但重新读取失败：' + String((err && err.message) || err) };
  }
  return {
    ok: true,
    applied: {
      asOf: payload.asOf,
      profileCount: payload.profiles.length,
      source: check.source,
      fetchedAt,
      fallbackUsed: !!check.fallbackUsed,
      diff: check.diff,
    },
    info,
  };
}

module.exports = {
  DEFAULT_SOURCES,
  MAX_BYTES,
  TIMEOUT_MS,
  CHECK_CACHE_TTL_MS,
  getSources,
  diffSnapshots,
  fetchFromSources,
  checkForUpdate,
  toPublicResult,
  applyUpdate,
};