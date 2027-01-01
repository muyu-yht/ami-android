'use strict';

// 阿秘 v1.0.7 · 模型能力画像与任务加权匹配
// ------------------------------------------------------------------
// 设计原则：
//   1. 能力为主信号：中文写作 / 指令遵循 / 推理 / 长上下文 / 工具调用 / 速度 / 成本 七个维度（1–5 级）；
//   2. 模型名只在未知模型时做「家族 + 参数规模」保守兜底，并降低置信度；
//   3. 不自动烧额度、不自动改配置：buildPlan 只产出推荐方案，用户预览确认后才由渲染层写入 settings；
//   4. 每条画像带依据（basis）、来源（sources / sourceNote）与快照日期（asOf）；
//   5. 允许用户在数据目录放 model-profiles.local.json 覆盖或新增画像（优先于内置/远端快照）；
//   6. v1.0.7 快照加载优先级：内置 assets/model-profiles.json < 数据目录 model-profiles.remote.json（校验且不旧于内置）< 本地覆盖表；
//   7. 纯函数 + 文件读取，无 Electron / 网络依赖，可被 Node 单测直接 require。

const fs = require('node:fs');
const path = require('node:path');
const presets = require('./presets');

const OVERRIDE_FILE = 'model-profiles.local.json';
const REMOTE_FILE = 'model-profiles.remote.json';
const BUILTIN_PATH = path.join(__dirname, '..', 'assets', 'model-profiles.json');
const DIM_KEYS = ['writing', 'following', 'reasoning', 'longContext', 'tool', 'speed', 'cost'];
const DIMENSIONS = {
  writing: '中文写作与文书',
  following: '指令遵循与结构化输出',
  reasoning: '推理与分析',
  longContext: '长上下文',
  tool: '工具调用与稳定性',
  speed: '速度',
  cost: '成本（越高越省）',
};
const ROLE_KEYS = ['smart', 'fast', 'chat'];
const ROLE_NAMES = { chat: '默认对话', fast: '轻量', smart: '高质量' };
const ROLE_FOCUS = {
  chat: '中文写作 23% · 指令遵循 20% · 推理分析 27% · 长上下文 5% · 工具 5% · 速度 5% · 成本 15%',
  fast: '指令遵循 45% · 速度 25% · 成本 20% · 工具 5% · 写作 5%',
  smart: '中文写作 40% · 指令遵循 20% · 长上下文 15% · 推理分析 15% · 工具 5% · 成本 5%',
};
// 权重合计 100（不含可用性加分）；数值代表“该维度占多少分”
const ROLE_WEIGHTS = {
  chat: { writing: 23, following: 20, reasoning: 27, longContext: 5, tool: 5, speed: 5, cost: 15 },
  fast: { writing: 5, following: 45, reasoning: 0, longContext: 0, tool: 5, speed: 25, cost: 20 },
  smart: { writing: 40, following: 20, reasoning: 15, longContext: 15, tool: 5, speed: 0, cost: 5 },
};

const NEUTRAL_CAP = { writing: 3.0, following: 3.3, reasoning: 3.0, longContext: 3.0, tool: 2.8, speed: 3.5, cost: 3.0 };

// 非对话模型过滤（只排除确非文本对话的：向量/重排/语音/审核/图像与视频生成；视觉理解、omni 可文本对话，保留）
const NON_CHAT_RE =
  /(embed|rerank|whisper|tts|asr|ocr|audio|speech|moderation|guard|transcrib|dall[-_ ]?e|flux|sdxl|stable[-_ ]?diffusion|midjourney|imagen|recraft|sora|veo|seedance|kling|cogvideo|wanx|wan2\.|image[-_ ]?gen|video[-_ ]?gen)/i;

const LOCAL_URL_RE = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i;

let PRESET_META = null;
function presetMeta() {
  if (PRESET_META) return PRESET_META;
  const map = new Map();
  const add = (list, group) => {
    (list || []).forEach((p) => map.set(p.id, { ...p, group }));
  };
  add(presets.FREE_PRESETS, 'free');
  add(presets.OTHER_PRESETS, 'other');
  add(presets.LOCAL_PRESETS, 'local');
  PRESET_META = map;
  return map;
}

function getPreset(provider) {
  if (!provider) return null;
  const map = presetMeta();
  if (provider.presetId && map.has(provider.presetId)) return map.get(provider.presetId);
  const base = String(provider.baseUrl || '').replace(/\/+$/, '').toLowerCase();
  if (base) {
    for (const p of map.values()) {
      if (String(p.baseUrl || '').replace(/\/+$/, '').toLowerCase() === base) return p;
    }
  }
  return null;
}

function clampCap(v, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(5, Math.round(n * 10) / 10));
}

function normalizeCap(partial, base) {
  const b = base || {};
  const out = {};
  for (const k of DIM_KEYS) out[k] = clampCap(partial && partial[k] !== undefined ? partial[k] : b[k], b[k] !== undefined ? b[k] : 3.0);
  return out;
}

function compareAsOf(a, b) {
  const x = String(a || '');
  const y = String(b || '');
  if (x === y) return 0;
  return x < y ? -1 : 1;
}

/**
 * 严格校验一份画像快照（内置资产、远端下载、远端缓存都用同一套规则）。
 * 通过后才允许写入/加载，避免坏文件或半截文件覆盖当前可用快照。
 */
function validateSnapshotObject(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '快照顶层必须是 JSON 对象', errors: ['快照顶层必须是 JSON 对象'] };
  }
  const errors = [];
  if (Number(raw.schema) !== 1) errors.push('schema 必须为 1');
  const asOf = typeof raw.asOf === 'string' ? raw.asOf : '';
  const dateOk =
    /^\d{4}-\d{2}-\d{2}$/.test(asOf) &&
    !Number.isNaN(Date.parse(asOf + 'T00:00:00Z')) &&
    new Date(asOf + 'T00:00:00Z').toISOString().slice(0, 10) === asOf;
  if (!dateOk) errors.push('asOf 必须是有效的 YYYY-MM-DD 日期');
  if (!Array.isArray(raw.profiles) || raw.profiles.length === 0) {
    errors.push('profiles 必须是非空数组');
  } else if (raw.profiles.length > 2000) {
    errors.push('profiles 数量超出上限（2000）');
  } else {
    const ids = new Set();
    for (let i = 0; i < raw.profiles.length; i += 1) {
      if (errors.length >= 12) break;
      const p = raw.profiles[i];
      const tag = `profiles[${i}]`;
      if (!p || typeof p !== 'object' || Array.isArray(p)) {
        errors.push(`${tag} 必须是对象`);
        continue;
      }
      const id = typeof p.id === 'string' ? p.id.trim() : '';
      if (!id) errors.push(`${tag} 缺少 id`);
      else if (ids.has(id)) errors.push(`画像 id 重复：${id}`);
      else ids.add(id);
      const pats = Array.isArray(p.match) ? p.match : typeof p.match === 'string' ? [p.match] : [];
      if (!pats.length) errors.push(`画像 ${id || tag} 缺少 match`);
      else {
        for (const src of pats) {
          if (typeof src !== 'string' || !src.trim()) {
            errors.push(`画像 ${id || tag} 的 match 含空值`);
            continue;
          }
          try {
            new RegExp(src, 'i');
          } catch {
            errors.push(`画像 ${id || tag} 的正则无效：${String(src).slice(0, 60)}`);
          }
        }
      }
      if (!p.cap || typeof p.cap !== 'object' || Array.isArray(p.cap)) {
        errors.push(`画像 ${id || tag} 缺少 cap`);
      } else {
        for (const k of DIM_KEYS) {
          const n = p.cap[k];
          if (typeof n !== 'number' || !Number.isFinite(n) || n < 1 || n > 5) {
            errors.push(`画像 ${id || tag} 的 ${k} 必须是 1–5 的数字`);
          }
        }
      }
      if (!['high', 'medium', 'low'].includes(p.confidence)) errors.push(`画像 ${id || tag} 的 confidence 无效`);
      if (typeof p.label !== 'string' || !p.label.trim()) errors.push(`画像 ${id || tag} 缺少 label`);
    }
  }
  if (errors.length) {
    return { ok: false, error: errors.slice(0, 3).join('；'), errors };
  }
  return { ok: true, error: null, errors: [] };
}

function compileProfiles(list, origin, fallbackAsOf, errors) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== 'object') continue;
    const patterns = Array.isArray(raw.match) ? raw.match : typeof raw.match === 'string' ? [raw.match] : [];
    const regexes = [];
    for (const src of patterns) {
      try {
        regexes.push(new RegExp(String(src), 'i'));
      } catch (err) {
        if (errors) errors.push(`正则无效（${raw.id || '未命名'}）：${src}`);
      }
    }
    if (!regexes.length) continue;
    const id = String(raw.id || '').trim();
    if (!id) continue;
    const cap = normalizeCap(raw.cap, origin === 'override' ? NEUTRAL_CAP : null);
    const conf = ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'low';
    out.push({
      id,
      regexes,
      patterns,
      vendor: String(raw.vendor || (origin === 'override' ? '自定义' : '')).slice(0, 40) || '未知',
      label: String(raw.label || id).slice(0, 80),
      cap,
      confidence: conf,
      basis: String(raw.basis || '').slice(0, 400),
      sourceNote: String(raw.sourceNote || (origin === 'override' ? '本地覆盖表' : '')).slice(0, 120),
      sources: Array.isArray(raw.sources) ? raw.sources.filter((x) => typeof x === 'string' && x.trim()).slice(0, 6) : [],
      asOf: String(raw.asOf || fallbackAsOf || '').slice(0, 20),
      origin,
    });
  }
  return out;
}

/**
 * 读取内置画像快照 + 数据目录远端缓存 + 数据目录本地覆盖表。
 * 优先级：内置快照 < 远端缓存（校验通过且日期不旧于内置）< 本地覆盖表。
 * 远端缓存格式：远端 model-profiles.json 原文 + `_meta`（来源 / 时间 / 校验值），由 lib/modelupdate.js 写入。
 * 覆盖文件格式（model-profiles.local.json）：
 * {
 *   "schema": 1,
 *   "asOf": "2026-12-28",
 *   "profiles": [ { id, match: ["^my-model$"], label, vendor, cap: {...}, confidence, basis, sources } ],
 *   "overrides": { "内置画像 id": { cap: { writing: 4.5 }, basis, confidence, sources, asOf } }
 * }
 */
function loadCatalog(dataDir, opts = {}) {
  const builtinPath = opts.builtinPath || BUILTIN_PATH;
  const builtinSnapshot = JSON.parse(fs.readFileSync(builtinPath, 'utf8'));
  const builtinErrors = [];
  const builtinProfiles = compileProfiles(builtinSnapshot.profiles, 'builtin', builtinSnapshot.asOf, builtinErrors);

  const remoteFile = dataDir ? path.join(dataDir, REMOTE_FILE) : null;
  const remoteInfo = {
    file: remoteFile,
    exists: false,
    loaded: false,
    applied: false,
    error: null,
    asOf: null,
    profileCount: 0,
    fetchedAt: null,
    sourceName: null,
    sourceUrl: null,
    sha256: null,
    bytes: null,
  };
  let remoteSnapshot = null;
  let remoteProfiles = [];
  const remoteErrors = [];
  if (remoteFile && fs.existsSync(remoteFile)) {
    remoteInfo.exists = true;
    try {
      const raw = JSON.parse(fs.readFileSync(remoteFile, 'utf8'));
      const check = validateSnapshotObject(raw);
      if (!check.ok) throw new Error(check.error);
      remoteSnapshot = raw;
      remoteInfo.asOf = raw.asOf;
      const meta = raw._meta && typeof raw._meta === 'object' && !Array.isArray(raw._meta) ? raw._meta : {};
      remoteInfo.fetchedAt = typeof meta.fetchedAt === 'string' ? meta.fetchedAt.slice(0, 40) : null;
      remoteInfo.sourceName = typeof meta.sourceName === 'string' ? meta.sourceName.slice(0, 40) : null;
      remoteInfo.sourceUrl = typeof meta.sourceUrl === 'string' ? meta.sourceUrl.slice(0, 300) : null;
      remoteInfo.sha256 = typeof meta.sha256 === 'string' ? meta.sha256.slice(0, 64) : null;
      remoteInfo.bytes = Number.isFinite(Number(meta.bytes)) ? Number(meta.bytes) : null;
      remoteProfiles = compileProfiles(raw.profiles, 'remote', raw.asOf, remoteErrors);
      if (remoteErrors.length) throw new Error(remoteErrors.slice(0, 3).join('；'));
      remoteInfo.profileCount = remoteProfiles.length;
      remoteInfo.loaded = true;
    } catch (err) {
      remoteInfo.loaded = false;
      remoteInfo.error = String((err && err.message) || err).slice(0, 200);
      remoteSnapshot = null;
      remoteProfiles = [];
    }
  }
  if (remoteInfo.loaded && remoteInfo.asOf && compareAsOf(remoteInfo.asOf, builtinSnapshot.asOf) >= 0) {
    remoteInfo.applied = true;
  }

  const activeSource = remoteInfo.applied ? 'remote' : 'builtin';
  const activeSnapshot = remoteInfo.applied ? remoteSnapshot : builtinSnapshot;
  const activeProfiles = remoteInfo.applied ? remoteProfiles : builtinProfiles;

  const overrideFile = dataDir ? path.join(dataDir, OVERRIDE_FILE) : null;
  const overrideInfo = {
    file: overrideFile,
    exists: false,
    loaded: false,
    error: null,
    asOf: null,
    profileCount: 0,
    overrideCount: 0,
  };
  let localProfiles = [];
  let overridesById = {};
  const overrideErrors = [];
  if (overrideFile && fs.existsSync(overrideFile)) {
    overrideInfo.exists = true;
    try {
      const raw = JSON.parse(fs.readFileSync(overrideFile, 'utf8'));
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('JSON 顶层必须是对象');
      overrideInfo.asOf = raw.asOf ? String(raw.asOf).slice(0, 20) : activeSnapshot.asOf;
      localProfiles = compileProfiles(raw.profiles, 'override', overrideInfo.asOf, overrideErrors);
      if (raw.overrides && typeof raw.overrides === 'object' && !Array.isArray(raw.overrides)) {
        for (const id of Object.keys(raw.overrides)) {
          const ov = raw.overrides[id];
          if (!ov || typeof ov !== 'object') continue;
          const cap = {};
          if (ov.cap && typeof ov.cap === 'object') {
            for (const k of DIM_KEYS) {
              if (ov.cap[k] !== undefined) {
                const n = Number(ov.cap[k]);
                if (Number.isFinite(n)) cap[k] = Math.max(1, Math.min(5, Math.round(n * 10) / 10));
              }
            }
          }
          overridesById[id] = {
            cap,
            basis: ov.basis ? String(ov.basis).slice(0, 400) : '',
            confidence: ['high', 'medium', 'low'].includes(ov.confidence) ? ov.confidence : '',
            sources: Array.isArray(ov.sources) ? ov.sources.filter((x) => typeof x === 'string' && x.trim()).slice(0, 6) : [],
            asOf: ov.asOf ? String(ov.asOf).slice(0, 20) : '',
          };
        }
      }
      overrideInfo.loaded = true;
    } catch (err) {
      overrideInfo.error = String((err && err.message) || err).slice(0, 200);
    }
  }
  overrideInfo.profileCount = localProfiles.length;
  overrideInfo.overrideCount = Object.keys(overridesById).length;
  const issues = builtinErrors.concat(overrideErrors);
  if (issues.length) overrideInfo.error = (overrideInfo.error ? overrideInfo.error + '；' : '') + issues.slice(0, 3).join('；');

  return {
    snapshot: activeSnapshot,
    activeSource,
    activeProfiles,
    builtinSnapshot,
    builtin: builtinProfiles,
    remoteSnapshot,
    remoteProfiles,
    remoteInfo,
    localProfiles,
    overridesById,
    overrideInfo,
    builtinIssues: builtinErrors,
  };
}

function getCatalogInfo(dataDir, opts = {}) {
  const cat = loadCatalog(dataDir, opts);
  return {
    snapshotAsOf: cat.snapshot.asOf,
    activeSource: cat.activeSource,
    builtinAsOf: cat.builtinSnapshot.asOf,
    builtinProfiles: cat.builtin.length,
    remoteFile: REMOTE_FILE,
    remoteFileExists: cat.remoteInfo.exists,
    remoteLoaded: cat.remoteInfo.loaded,
    remoteApplied: cat.remoteInfo.applied,
    remoteAsOf: cat.remoteInfo.asOf,
    remoteProfiles: cat.remoteInfo.profileCount,
    remoteError: cat.remoteInfo.error,
    remoteFetchedAt: cat.remoteInfo.fetchedAt,
    remoteSourceName: cat.remoteInfo.sourceName,
    remoteSourceUrl: cat.remoteInfo.sourceUrl,
    overrideFile: OVERRIDE_FILE,
    overrideFileExists: cat.overrideInfo.exists,
    overrideLoaded: cat.overrideInfo.loaded,
    overrideAsOf: cat.overrideInfo.asOf,
    overrideProfiles: cat.overrideInfo.profileCount,
    overrideOverrides: cat.overrideInfo.overrideCount,
    overrideError: cat.overrideInfo.error,
  };
}

function ensureOverrideTemplate(dataDir, opts = {}) {
  if (!dataDir) return { ok: false, error: '数据目录不可用' };
  const file = path.join(dataDir, OVERRIDE_FILE);
  if (fs.existsSync(file)) return { ok: true, created: false, path: file };
  let snapshot = null;
  try {
    snapshot = loadCatalog(dataDir, opts).snapshot;
  } catch {}
  const tpl = {
    schema: 1,
    asOf: (snapshot && snapshot.asOf) || '2026-12-28',
    note: '阿秘本地模型能力覆盖表：profiles 里的条目优先于内置画像匹配（match 为正则数组，匹配模型名）；overrides 按画像 id 局部调整 cap（每项 1–5 级）。保存后重新点「智能分配」即生效。示例见 _examples（不会被读取）。',
    profiles: [],
    overrides: {},
    _examples: {
      profiles: [
        {
          id: 'my-model',
          match: ['^my-model$'],
          label: '我的模型',
          vendor: '自定义',
          cap: { writing: 4.5, following: 4.2, reasoning: 4.2, longContext: 4.0, tool: 4.1, speed: 4.0, cost: 4.0 },
          confidence: 'high',
          basis: '我的实测：中文文书与结构化输出稳定',
        },
      ],
      overrides: {
        'agnes-3.0-flash': { cap: { writing: 4.3 }, basis: '我的实测补充：中文写作比默认画像好' },
      },
    },
  };
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(tpl, null, 2), 'utf8');
    fs.renameSync(tmp, file);
    return { ok: true, created: true, path: file };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

function isChatModel(model) {
  const m = String(model || '').trim();
  if (!m) return false;
  return !NON_CHAT_RE.test(m);
}

function isLocalProvider(provider, preset) {
  const p = preset || getPreset(provider);
  if (p && p.group === 'local') return true;
  return LOCAL_URL_RE.test(String((provider && provider.baseUrl) || '').trim());
}

function freeStatus(provider, model, preset) {
  const lower = String(model || '').trim().toLowerCase();
  const meta = preset || getPreset(provider);
  if (isLocalProvider(provider, meta)) {
    return { free: true, definite: false, freeTier: false, local: true, note: '本机离线推理（无 API 费用）' };
  }
  let definite = false;
  if (lower.endsWith(':free') || lower === 'openrouter/free') definite = true;
  const fm = (meta && Array.isArray(meta.freeModels) && meta.freeModels) || [];
  if (fm.some((x) => String(x).trim().toLowerCase() === lower)) definite = true;
  if (meta && meta.id === 'qianfan' && /ernie[-_ ]?(speed|lite)/i.test(lower)) definite = true;
  // 只有「整平台以免费额度为主」的平台才给未具名模型一点成本加分（Zhipu/Agnes/SiliconFlow 等只对个别模型免费，不能混算）
  const FREE_TIER_PLATFORMS = new Set(['modelscope', 'gemini', 'nvidia']);
  const freeTier = !definite && !!(meta && FREE_TIER_PLATFORMS.has(meta.id));
  return {
    free: definite,
    definite,
    freeTier,
    local: false,
    note: definite ? '预设免费档（以平台实时为准）' : freeTier ? '所在平台有免费额度（以平台实时为准）' : '',
  };
}

function localFamily(model) {
  const m = String(model || '').toLowerCase();
  if (/deepseek/.test(m)) return 'deepseek';
  if (/qwen|qwq/.test(m)) return 'qwen';
  if (/glm|chatglm/.test(m)) return 'glm';
  if (/llama/.test(m)) return 'llama';
  if (/gemma/.test(m)) return 'gemma';
  if (/mistral|mixtral/.test(m)) return 'mistral';
  if (/phi/.test(m)) return 'phi';
  if (/yi[-_ ]/.test(m)) return 'yi';
  if (/doubao/.test(m)) return 'doubao';
  if (/kimi|moonshot/.test(m)) return 'kimi';
  if (/minimax/.test(m)) return 'minimax';
  if (/hunyuan/.test(m)) return 'hunyuan';
  return null;
}

function localHeuristic(model) {
  const m = String(model || '');
  const lower = m.toLowerCase();
  const matches = [...lower.matchAll(/(\d+(?:\.\d+)?)\s*b(?![a-z])/g)];
  const paramB = matches.length ? Number(matches[matches.length - 1][1]) : 7;
  let cap;
  if (paramB <= 4) cap = { writing: 2.8, following: 3.2, reasoning: 2.8, longContext: 3.0, tool: 2.6, speed: 4.8, cost: 5.0 };
  else if (paramB <= 9) cap = { writing: 3.2, following: 3.5, reasoning: 3.2, longContext: 3.5, tool: 3.0, speed: 4.4, cost: 5.0 };
  else if (paramB <= 16) cap = { writing: 3.5, following: 3.8, reasoning: 3.6, longContext: 3.9, tool: 3.3, speed: 4.0, cost: 5.0 };
  else if (paramB <= 32) cap = { writing: 3.8, following: 4.0, reasoning: 3.9, longContext: 4.2, tool: 3.6, speed: 3.5, cost: 5.0 };
  else if (paramB <= 70) cap = { writing: 4.1, following: 4.2, reasoning: 4.2, longContext: 4.5, tool: 4.0, speed: 3.0, cost: 5.0 };
  else cap = { writing: 4.3, following: 4.4, reasoning: 4.5, longContext: 4.7, tool: 4.3, speed: 2.6, cost: 5.0 };
  const fam = localFamily(model);
  if (['qwen', 'glm', 'deepseek', 'doubao', 'hunyuan', 'kimi', 'yi', 'minimax'].includes(fam)) cap.writing += 0.3;
  if (['llama', 'mistral', 'gemma', 'phi'].includes(fam)) cap.writing -= 0.2;
  if (/(reasoner|thinking|r1[-_.:]|\br1\b)/i.test(lower)) {
    cap.reasoning += 0.5;
    cap.speed -= 0.4;
    cap.following -= 0.2;
  }
  if (/(coder|code)/i.test(lower)) {
    cap.tool += 0.4;
    cap.writing -= 0.3;
  }
  cap = normalizeCap(cap, NEUTRAL_CAP);
  const famLabel = fam ? `，家族近似 ${fam}` : '';
  return {
    id: `local-heuristic-${paramB}b`,
    label: `${m || '本机模型'}（本机离线）`,
    vendor: '本机离线',
    cap,
    confidence: fam ? 'medium' : 'low',
    basis: `本机离线模型（约 ${paramB}B${famLabel}）：按参数规模与家族保守估算，实际表现取决于量化精度与硬件；可在本地覆盖表中写实测值。`,
    sourceNote: 'Ollama 模型库 + 参数规模启发式',
    sources: ['https://ollama.com/library'],
    asOf: '',
  };
}

function matchCatalogProfile(model, catalog) {
  const lower = String(model || '').trim().toLowerCase();
  for (const p of catalog.localProfiles) {
    if (p.regexes.some((re) => re.test(lower))) return p;
  }
  for (const p of catalog.activeProfiles) {
    if (p.regexes.some((re) => re.test(lower))) return p;
  }
  return null;
}

function resolveProfile(provider, model, catalog) {
  const preset = getPreset(provider);
  const local = isLocalProvider(provider, preset);
  const free = freeStatus(provider, model, preset);
  const verified = !!(provider && provider.lastTest && provider.lastTest.ok === true);
  const modelStr = String(model || '').trim();
  let entry;
  let matchedBy;
  let overridden = false;

  // 用户显式覆盖画像（profiles）永远最优先，包括本机模型
  const explicit = catalog.localProfiles.find((p) => p.regexes.some((re) => re.test(modelStr.toLowerCase())));
  if (explicit) {
    entry = { ...explicit, cap: { ...explicit.cap }, sources: explicit.sources.slice() };
    matchedBy = 'override';
    overridden = true;
  } else if (local) {
    entry = localHeuristic(modelStr);
    entry.asOf = catalog.overrideInfo.asOf || catalog.snapshot.asOf;
    matchedBy = 'local-heuristic';
  } else {
    const hit = catalog.activeProfiles.find((p) => p.regexes.some((re) => re.test(modelStr.toLowerCase())));
    if (hit) {
      entry = { ...hit, cap: { ...hit.cap }, sources: hit.sources.slice() };
      matchedBy = catalog.activeSource === 'remote' ? 'remote' : 'builtin';
      const ov = catalog.overridesById[hit.id];
      if (ov) {
        entry.cap = { ...entry.cap, ...ov.cap };
        if (ov.basis) entry.basis = ov.basis;
        else entry.basis = (entry.basis || '') + '（已由本地覆盖表调整）';
        if (ov.confidence) entry.confidence = ov.confidence;
        if (ov.sources && ov.sources.length) entry.sources = ov.sources.slice();
        if (ov.asOf) entry.asOf = ov.asOf;
        matchedBy = 'override';
        overridden = true;
      }
    } else {
      entry = {
        id: `unknown:${modelStr.toLowerCase()}`,
        label: modelStr,
        vendor: '未知',
        cap: { ...NEUTRAL_CAP },
        confidence: 'low',
        basis: '内置画像暂未收录该模型：按中性能力保守估计并降低置信度；可在本地覆盖表补充实测画像。',
        sourceNote: '保守推断（未收录）',
        sources: [],
        asOf: catalog.overrideInfo.asOf || catalog.snapshot.asOf,
      };
      matchedBy = 'unknown';
    }
  }

  let cap = { ...entry.cap };
  if (local) cap.cost = 5.0;
  else if (free.definite) cap.cost = 5.0;
  else if (free.freeTier) cap.cost = Math.max(cap.cost, 4.2);
  cap = normalizeCap(cap, NEUTRAL_CAP);

  const flags = {
    verified,
    free: free.local || free.definite,
    definiteFree: free.definite,
    freeTier: free.freeTier,
    local: free.local,
  };
  return {
    profileId: entry.id,
    label: entry.label || modelStr,
    vendor: entry.vendor || '未知',
    cap,
    confidence: entry.confidence || 'low',
    basis: entry.basis || '',
    sourceNote: entry.sourceNote || '',
    sources: entry.sources || [],
    asOf: entry.asOf || catalog.snapshot.asOf,
    matchedBy,
    overridden,
    freeNote: free.note,
    flags,
    presetId: preset ? preset.id : provider && provider.presetId ? provider.presetId : null,
    providerGroup: preset ? preset.group : local ? 'local' : 'other',
  };
}

function weightedScore(cap, role) {
  const weights = ROLE_WEIGHTS[role];
  if (!weights) return 0;
  let sum = 0;
  for (const k of DIM_KEYS) sum += ((weights[k] || 0) * (Number(cap[k]) || 0)) / 5;
  return Math.round(Math.min(100, Math.max(0, sum)) * 10) / 10;
}

function scoreCandidate(c, role) {
  let s = weightedScore(c.cap, role);
  if (c.flags && c.flags.verified) s += 3;
  if (c.matchedBy === 'unknown') s -= 8;
  else if (c.confidence === 'low') s -= 3;
  if (c.matchedBy === 'local-heuristic') s -= 1;
  return Math.round(Math.min(100, Math.max(0, s)) * 10) / 10;
}

function buildReason(c, role, score) {
  const weights = ROLE_WEIGHTS[role] || {};
  const picked = DIM_KEYS.filter((k) => (weights[k] || 0) >= 10 || (role === 'smart' && k === 'cost' && (weights[k] || 0) > 0));
  const parts = picked.map((k) => `${DIMENSIONS[k].replace(/（.*）/, '')} ${Number(c.cap[k]).toFixed(1)}`);
  const tags = [];
  if (c.flags && c.flags.verified) tags.push('已测试通过');
  if (c.freeNote) tags.push(c.freeNote);
  if (c.overridden) tags.push('本地覆盖画像');
  else if (c.matchedBy === 'unknown') tags.push('未收录·保守推断');
  else if (c.matchedBy === 'local-heuristic') tags.push('本机估算');
  else if (c.matchedBy === 'remote') tags.push('远端快照画像');
  return (
    `契合「${ROLE_NAMES[role]}」权重（${ROLE_FOCUS[role]}）：` +
    parts.join('、') +
    `；综合 ${score} 分` +
    (tags.length ? '，' + tags.join('，') : '')
  );
}

function confidenceLabel(conf) {
  return conf === 'high' ? '高' : conf === 'medium' ? '中' : '低';
}

function compactRec(item) {
  return {
    key: item.key,
    providerId: item.providerId,
    providerName: item.providerName,
    model: item.model,
    profileId: item.profileId,
    label: item.label,
    vendor: item.vendor,
    score: item.score,
    confidence: item.confidence,
    confidenceLabel: confidenceLabel(item.confidence),
    matchedBy: item.matchedBy,
    overridden: item.overridden,
    flags: item.flags,
    cap: item.cap,
    basis: item.basis,
    reason: item.reason,
    sourceNote: item.sourceNote,
    sources: item.sources,
    asOf: item.asOf,
    freeNote: item.freeNote,
  };
}

function tieBreak(a, b) {
  const av = a.flags && a.flags.verified ? 1 : 0;
  const bv = b.flags && b.flags.verified ? 1 : 0;
  if (av !== bv) return bv - av;
  const af = a.flags && a.flags.free ? 1 : 0;
  const bf = b.flags && b.flags.free ? 1 : 0;
  if (af !== bf) return bf - af;
  const cr = { high: 3, medium: 2, low: 1 };
  const ac = cr[a.confidence] || 0;
  const bc = cr[b.confidence] || 0;
  if (ac !== bc) return bc - ac;
  return String(a.key).localeCompare(String(b.key));
}

function buildPlan(input = {}) {
  const providers = Array.isArray(input.providers) ? input.providers : [];
  const currentRoles = input.roles || {};
  const catalog = loadCatalog(input.dataDir, input.builtinPath ? { builtinPath: input.builtinPath } : {});

  const candidates = [];
  let skippedNoKey = 0;
  let skippedNonChat = 0;
  let providersWithoutModels = 0;

  for (const p of providers) {
    if (!p || !p.id) continue;
    if (p.hasKey === false) {
      skippedNoKey += 1;
      continue;
    }
    const models = Array.isArray(p.models) ? p.models : [];
    if (!models.length) {
      providersWithoutModels += 1;
      continue;
    }
    for (const raw of models) {
      const model = String(raw || '').trim();
      if (!model) continue;
      if (!isChatModel(model)) {
        skippedNonChat += 1;
        continue;
      }
      const prof = resolveProfile(p, model, catalog);
      candidates.push({
        key: `${p.id}::${model}`,
        providerId: p.id,
        providerName: p.name || '未命名服务商',
        model,
        ...prof,
      });
    }
  }

  const meta = {
    asOf: catalog.snapshot.asOf,
    activeSource: catalog.activeSource,
    builtinAsOf: catalog.builtinSnapshot.asOf,
    builtinProfiles: catalog.builtin.length,
    remoteFile: REMOTE_FILE,
    remoteLoaded: catalog.remoteInfo.loaded,
    remoteApplied: catalog.remoteInfo.applied,
    remoteAsOf: catalog.remoteInfo.asOf,
    remoteProfiles: catalog.remoteInfo.profileCount,
    remoteError: catalog.remoteInfo.error,
    remoteSourceName: catalog.remoteInfo.sourceName,
    remoteFetchedAt: catalog.remoteInfo.fetchedAt,
    overrideFile: OVERRIDE_FILE,
    overrideLoaded: catalog.overrideInfo.loaded,
    overrideAsOf: catalog.overrideInfo.asOf,
    overrideProfiles: catalog.overrideInfo.profileCount,
    overrideOverrides: catalog.overrideInfo.overrideCount,
    overrideError: catalog.overrideInfo.error,
    providerCount: providers.length,
    candidateCount: candidates.length,
    skippedNoKey,
    skippedNonChat,
    providersWithoutModels,
  };

  const warnings = [];
  if (catalog.remoteInfo.exists && !catalog.remoteInfo.loaded) {
    warnings.push('远端画像缓存读取失败（已忽略，使用内置快照）：' + (catalog.remoteInfo.error || '未知错误'));
  } else if (catalog.remoteInfo.loaded && !catalog.remoteInfo.applied) {
    warnings.push('远端画像缓存日期（' + catalog.remoteInfo.asOf + '）旧于内置快照（' + catalog.builtinSnapshot.asOf + '），已忽略并使用内置快照。');
  }
  if (catalog.overrideInfo.error) warnings.push('本地覆盖表读取失败（已忽略）：' + catalog.overrideInfo.error);
  const unknownCount = candidates.filter((c) => c.matchedBy === 'unknown').length;
  if (unknownCount) warnings.push(`有 ${unknownCount} 个模型不在内置画像中，已按中性能力保守推断（低置信度），可在本地覆盖表补充。`);

  if (!candidates.length) {
    let message = '还没有可分配的对话模型：请先在「模型接入」里添加服务商并拉取或填写模型清单。';
    if (skippedNonChat > 0 && providersWithoutModels === 0) {
      message = '已接入的模型里没有可用于文本对话的模型（向量/语音/图像/视频等已自动排除），请补充对话模型。';
    } else if (skippedNoKey > 0 && providersWithoutModels === 0) {
      message = '已接入的服务商缺少 API Key，无法分配模型。';
    }
    return {
      ok: true,
      status: 'none',
      message,
      roles: { chat: null, fast: null, smart: null },
      meta,
      warnings,
      changed: false,
    };
  }

  const ranked = {};
  for (const role of ['chat', 'fast', 'smart']) {
    ranked[role] = candidates
      .map((c) => {
        const score = scoreCandidate(c, role);
        return { ...c, score, reason: buildReason(c, role, score) };
      })
      .sort((a, b) => b.score - a.score || tieBreak(a, b));
  }

  const mapByKey = new Map(candidates.map((c) => [c.key, c]));
  const viewFor = (role, chosenKey) => {
    const list = ranked[role];
    const chosen = list.find((x) => x.key === chosenKey) || list[0];
    const pool = list.slice(0, 8);
    if (!pool.some((x) => x.key === chosen.key)) pool.unshift(chosen);
    return {
      ...compactRec(chosen),
      role,
      reason: chosen.reason,
      ranked: pool.map(compactRec),
    };
  };

  const unsetView = (role, why) => ({
    unset: true,
    role,
    key: '',
    providerId: null,
    providerName: '',
    model: '',
    reason: why,
    ranked: [],
  });

  let chatKey, fastKey, smartKey;
  let status = 'multi';
  let message = '';

  if (candidates.length === 1) {
    status = 'single';
    chatKey = ranked.chat[0].key;
    fastKey = null;
    smartKey = null;
    message = '只有 1 个可用模型：只设置「默认对话」，轻量与高质量自动回退到默认对话，不再把三档都硬填成同一个模型。';
  } else {
    // 1) 高质量档：质量权重最高，直接取最优，不为“看起来不同”而牺牲写作能力
    const topSmart = ranked.smart[0];
    smartKey = topSmart.key;
    // 2) 轻量档：优先与高质量档落在不同模型上（若存在其它候选）
    const fastDistinct = ranked.fast.find((x) => x.key !== smartKey);
    fastKey = (fastDistinct || ranked.fast[0]).key;
    // 3) 默认对话：取综合最优；若恰好与轻量档撞车，且存在 5 分以内的其它候选，则错开
    let topChat = ranked.chat[0];
    if (topChat.key === fastKey) {
      const alt = ranked.chat.find((x) => x.key !== fastKey && x.score >= topChat.score - 5);
      if (alt) topChat = alt;
    }
    chatKey = topChat.key;
    const distinctCount = new Set([chatKey, fastKey, smartKey]).size;
    message =
      distinctCount === 3
        ? '已按能力画像把三档分配给 3 个不同模型：专业的事交给专业的人。'
        : distinctCount === 2
          ? '当前可用模型中，三档分配落在 2 个模型上（强模型兼顾高质量/对话，另一个偏快或偏省）。'
          : '当前只有 2 个可用模型且综合表现接近，三档暂按综合最优分配；接入更多模型后会自动错开。';
  }

  const rolesOut = {
    chat: viewFor('chat', chatKey),
    fast: fastKey ? viewFor('fast', fastKey) : unsetView('fast', '不单独设置：自动回退到默认对话模型'),
    smart: smartKey ? viewFor('smart', smartKey) : unsetView('smart', '不单独设置：自动回退到默认对话模型'),
  };

  const curKey = (role) => {
    const cur = currentRoles && currentRoles[role];
    return cur && cur.providerId && cur.model ? `${cur.providerId}::${cur.model}` : '';
  };
  const planKey = (role) => (rolesOut[role] && !rolesOut[role].unset ? rolesOut[role].key : '');
  const changes = {
    chat: curKey('chat') !== planKey('chat'),
    fast: curKey('fast') !== planKey('fast'),
    smart: curKey('smart') !== planKey('smart'),
  };

  return {
    ok: true,
    status,
    message,
    roles: rolesOut,
    meta: { ...meta, distinctCount: new Set([chatKey, fastKey, smartKey].filter(Boolean)).size },
    warnings,
    changes,
    changed: !!(changes.chat || changes.fast || changes.smart),
    currentRoles: { chat: curKey('chat'), fast: curKey('fast'), smart: curKey('smart') },
  };
}

module.exports = {
  OVERRIDE_FILE,
  REMOTE_FILE,
  BUILTIN_PATH,
  DIM_KEYS,
  DIMENSIONS,
  ROLE_KEYS,
  ROLE_NAMES,
  ROLE_FOCUS,
  ROLE_WEIGHTS,
  NEUTRAL_CAP,
  compareAsOf,
  validateSnapshotObject,
  isChatModel,
  loadCatalog,
  getCatalogInfo,
  ensureOverrideTemplate,
  resolveProfile,
  weightedScore,
  scoreCandidate,
  buildPlan,
};