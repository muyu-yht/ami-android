'use strict';

// 阿秘 Android · Web 渲染层的 JS 后端（替代桌面 Electron main.js 的 IPC）
// 复用桌面业务库（store / agent / search / semantic / stats / scheduler ...），
// 传输与系统能力（文件、密钥、HTTP、通知、文件选择/保存/分享）全部经 Kotlin 原生桥。

const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const native = require('../shims/native');

const { createDb } = require('../vendor-lib/store');
const { encryptSecret, decryptSecret } = require('../vendor-lib/secrets');
const { FREE_PRESETS, OTHER_PRESETS, LOCAL_PRESETS, OFFLINE_GUIDE } = require('../vendor-lib/presets');
const modelcap = require('../vendor-lib/modelcap');
const modelupdate = require('../vendor-lib/modelupdate');
const { listModels, testConnection, transcribeAudio, embedTexts } = require('./llm');
const { createAgent } = require('../vendor-lib/agent');
const { createScheduler } = require('../vendor-lib/scheduler');
const { createStats } = require('../vendor-lib/stats');
const memorygov = require('../vendor-lib/memorygov');
const todoops = require('../vendor-lib/todoops');
const { TEXT_LIMITS } = require('../vendor-lib/limits');
const searchLib = require('../vendor-lib/search');
const docimport = require('../vendor-lib/docimport');
const contactutil = require('../vendor-lib/contactutil');
const tencentMeeting = require('../vendor-lib/tencentmeeting');
const semanticLib = require('../vendor-lib/semantic');
const mdmini = require('../vendor-lib/mdmini');
const { buildDocx } = require('../vendor-lib/docx');
const T = require('../vendor-lib/timeutil');

// 虚拟根目录 '/' 映射到 Android 应用私有目录 filesDir/ami-data（见 AmiBridge.safeFile）
const DATA_DIR = '/';
const VERSION = (() => {
  try {
    return String(native.appInfo().version || '1.12.0-mobile.1');
  } catch (e) {
    return '1.12.0-mobile.1';
  }
})();

let db = null;
let agent = null;
let scheduler = null;
let statsSvc = null;
const pendingRequests = new Map(); // requestId -> AbortController
let updateCheckCache = null;
let semanticIndexCache = { dir: '', mtimeMs: 0, modelKey: '', index: null };

// ---------- 腾讯会议个人 Token（v1.6.0） ----------
// 独立加密文件，不进 settings / 普通备份 / 日志；只在本机 Keystore 可用时保存密文。
const TM_AUTH_FILE = '/tencent-meeting-auth.json';
function tmNormalizeLastTest(lt) {
  if (!lt || typeof lt !== 'object') return null;
  return { ok: !!lt.ok, at: lt.at || null, message: String(lt.message || '').slice(0, 200) };
}
function tmReadAuth() {
  let rec = null;
  try {
    rec = JSON.parse(fs.readFileSync(TM_AUTH_FILE, 'utf8'));
  } catch {
    return null;
  }
  if (!rec || typeof rec !== 'object' || !rec.tokenEnc) return null;
  let token = '';
  try {
    token = decryptSecret(String(rec.tokenEnc));
  } catch {
    token = '';
  }
  return { rec, token: token || '', broken: !token };
}
function tmWriteAuth(rec) {
  const tmp = TM_AUTH_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(rec, null, 2), 'utf8');
  fs.renameSync(tmp, TM_AUTH_FILE);
}
function tmPublicStatus() {
  const a = tmReadAuth();
  if (!a) return { configured: false, broken: false, savedAt: null, lastTest: null };
  const last = tmNormalizeLastTest(a.rec.lastTest);
  if (a.broken) {
    return {
      configured: false,
      broken: true,
      savedAt: a.rec.savedAt || null,
      lastTest: last || { ok: false, at: new Date().toISOString(), message: '本机加密数据无法解密，请重新填写 Token' },
    };
  }
  return { configured: true, broken: false, savedAt: a.rec.savedAt || null, lastTest: last };
}
// v1.7.0：个人会议号（非密钥，存 settings；Token 仍只存 Keystore 密文文件）
function tmPersonalPublic() {
  const s = db && db.settings && typeof db.settings.get === 'function' ? db.settings.get() : {};
  const raw = String((s && s.tencentPersonalMeeting) || '');
  if (!/^\d{10}$/.test(raw)) return { personalCode: '', personalJoinUrl: '' };
  return { personalCode: raw, personalJoinUrl: tencentMeeting.personalJoinUrl(raw) };
}
function tmUpdateLastTest(ok, message) {
  const a = tmReadAuth();
  if (!a) return;
  try {
    tmWriteAuth({
      ...a.rec,
      lastTest: { ok: !!ok, at: new Date().toISOString(), message: String(message || '').slice(0, 200) },
    });
  } catch {}
}
async function tmHttpPost(url, headers, payload, timeoutMs) {
  const res = await native.nativeHttp({
    url,
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    timeoutMs: timeoutMs || 30000,
  });
  let text = '';
  if (typeof res.text === 'string') text = res.text;
  else if (res.body) text = Buffer.from(res.body).toString('utf8');
  return { status: Number(res.status) || 0, headers: res.headers || {}, text };
}

// ---------- 事件总线（对齐桌面 e.sender.send 的事件名） ----------
const listeners = {};
function send(channel, payload) {
  const list = listeners[channel];
  if (!list || !list.length) return;
  list.slice().forEach((cb) => {
    try {
      cb(payload);
    } catch (e) {
      console.error('[ami-backend] listener error on ' + channel, e);
    }
  });
}

// ---------- 通用助手 ----------
function publicProvider(p) {
  return {
    id: p.id,
    presetId: p.presetId || null,
    name: p.name,
    protocol: p.protocol,
    baseUrl: p.baseUrl,
    models: p.models || [],
    hasKey: !!p.apiKeyEnc,
    createdAt: p.createdAt || null,
    lastTest: p.lastTest || null,
  };
}

function normalizeModelList(models) {
  const arr = Array.isArray(models) ? models : String(models || '').split(/[\n,，]/);
  return [...new Set(arr.map((s) => String(s).trim()).filter(Boolean))];
}

function normalizeLastTest(lt) {
  if (!lt || typeof lt !== 'object') return undefined;
  const at = typeof lt.at === 'string' && lt.at ? lt.at : new Date().toISOString();
  return { ok: !!lt.ok, at, message: String(lt.message || '').slice(0, 300) };
}

function normalizeRepeat(r) {
  return ['none', 'daily', 'weekly', 'monthly', 'yearly'].includes(r) ? r : 'none';
}

function safeName(name) {
  const s = String(name || '阿秘文档')
    .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return s || '阿秘文档';
}

function mimeForExt(ext) {
  const map = {
    json: 'application/json',
    txt: 'text/plain',
    md: 'text/markdown',
    ics: 'text/calendar',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    png: 'image/png',
    svg: 'image/svg+xml',
    csv: 'text/csv',
    html: 'text/html',
  };
  return map[ext] || 'application/octet-stream';
}

// 通过系统「保存到…」写入用户选择的位置（SAF）
async function saveBytesToUser({ name, mime, bytes }) {
  const b64 = Buffer.isBuffer(bytes) ? bytes.toString('base64') : Buffer.from(String(bytes || ''), 'utf8').toString('base64');
  const res = await native.callNative('saveFile', { name, mime, base64: b64 }, 300000);
  if (!res || !res.ok) return { ok: false, canceled: !!(res && res.canceled) };
  return { ok: true, uri: res.uri || '', name: res.name || name, bytes: Buffer.isBuffer(bytes) ? bytes.length : Buffer.byteLength(String(bytes || ''), 'utf8') };
}

async function pickOneFile(mimeTypes) {
  const res = await native.callNative('pickFile', { mimeTypes }, 300000);
  if (!res || !res.ok) return { ok: false, canceled: true };
  const f = res.files && res.files[0];
  if (!f || !f.path) return { ok: false, canceled: true };
  return { ok: true, filePath: f.path, name: f.name || '', size: f.size || 0, mime: f.mime || '' };
}

// ---------- 语义检索辅助（与桌面 v1.3.0 同口径） ----------
function semanticConfig() {
  const s = db.settings.get();
  const cfg = s.semantic || {};
  const th = Number(cfg.threshold);
  return {
    providerId: String(cfg.providerId || ''),
    model: String(cfg.model || '').trim(),
    threshold: Number.isFinite(th) ? Math.min(0.95, Math.max(0.05, th)) : semanticLib.DEFAULT_THRESHOLD,
  };
}

function semanticResolvedProvider(cfg) {
  if (!cfg.providerId || !cfg.model) return null;
  const p = db.providers.find(cfg.providerId);
  if (!p || p.protocol === 'anthropic') return null;
  return { ...p, apiKey: decryptSecret(p.apiKeyEnc) };
}

function loadSemanticIndexCached(cfg) {
  const wantKey = semanticLib.modelKeyOf(cfg.providerId, cfg.model);
  const fp = semanticLib.indexPathOf(db.dir);
  let mtimeMs = 0;
  try {
    mtimeMs = fs.statSync(fp).mtimeMs;
  } catch {
    semanticIndexCache = { dir: db.dir, mtimeMs: 0, modelKey: '', index: null };
    return { index: null, reason: 'missing' };
  }
  if (
    semanticIndexCache.index &&
    semanticIndexCache.dir === db.dir &&
    semanticIndexCache.mtimeMs === mtimeMs &&
    semanticIndexCache.modelKey === wantKey
  ) {
    return { index: semanticIndexCache.index, reason: '' };
  }
  const index = semanticLib.loadIndex(db.dir);
  if (!index) {
    semanticIndexCache = { dir: db.dir, mtimeMs, modelKey: '', index: null };
    return { index: null, reason: 'corrupt' };
  }
  semanticIndexCache = {
    dir: db.dir,
    mtimeMs,
    modelKey: index.modelKey === wantKey ? wantKey : '',
    index: index.modelKey === wantKey ? index : null,
  };
  if (index.modelKey !== wantKey) return { index: null, reason: 'model_mismatch' };
  return { index, reason: '' };
}

async function semanticScoresForQuery(query) {
  const cfg = semanticConfig();
  if (!cfg.providerId || !cfg.model) return { scores: null, note: '' };
  const provider = semanticResolvedProvider(cfg);
  if (!provider) {
    return { scores: null, note: '语义检索服务商不可用（已删除或不是 OpenAI 兼容协议），本次已使用关键词检索' };
  }
  const { index, reason } = loadSemanticIndexCached(cfg);
  if (!index) {
    const why =
      reason === 'model_mismatch'
        ? '语义索引与当前嵌入模型不匹配'
        : reason === 'corrupt'
          ? '语义索引文件损坏'
          : '语义索引尚未建立';
    return { scores: null, note: `${why}，本次已使用关键词检索；可到「设置 → 语义检索」重建索引` };
  }
  try {
    const res = await embedTexts(provider, cfg.model, [String(query || '').trim()], { timeoutMs: 20000 });
    const scores = semanticLib.scoreIndex(index, res.embeddings[0], { threshold: cfg.threshold });
    return { scores, note: '' };
  } catch (err) {
    const msg = (err && (err.userMessage || err.message)) || String(err);
    return { scores: null, note: `语义检索暂不可用（${msg}），本次已使用关键词检索` };
  }
}

// ---------- Android 系统提醒同步（后台由原生 AlarmManager + Notification 送达） ----------
let alarmSyncTimer = null;
function computeBriefMs(day, briefTime) {
  const parts = String(briefTime || '08:30').split(':');
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    Number.isFinite(hh) ? hh : 8,
    Number.isFinite(mm) ? mm : 30,
    0,
    0
  ).getTime();
}

function isTencentMeetingNote(note, title) {
  return /腾讯会议|meeting\.tencent\.com|meeting\.qq\.com/i.test(String(note || '') + '\n' + String(title || ''));
}

function buildAlarms(now) {
  const nowMs = now.getTime();
  const settings = db.settings.get();
  const defaultBefore = Number(settings.remindBefore ?? 15);
  const briefTime = settings.briefTime || '08:30';
  const snoozed = db.snoozed.get() || {};
  const items = [];
  const snoozeKeysUsed = {};
  const push = (id, at, title, body, page, tencentMeeting) => {
    if (!at || at <= nowMs + 500) return;
    if (at > nowMs + 30 * 86400000) return;
    const item = { id: String(id).slice(0, 80), at: Math.round(at), title: String(title).slice(0, 60), body: String(body || '').slice(0, 160), page: String(page || 'today') };
    if (tencentMeeting) item.tm = true;
    items.push(item);
  };

  // 1) 日程（未来 30 天展开）
  try {
    const start = T.startOfDay(now);
    const end = new Date(start.getTime() + 30 * 86400000);
    const occ = T.expandSchedules(db.schedules.all(), start, end);
    for (const o of occ) {
      const snKey = `schedule|${o.occKey}`;
      const sn = snoozed[snKey];
      const tm = isTencentMeetingNote(o.note, o.title);
      if (sn && T.parseLocalDT(sn.until)) {
        snoozeKeysUsed[snKey] = true;
        push('snooze-sched|' + o.occKey, T.parseLocalDT(sn.until).getTime(), '日程稍后提醒', o.title, 'schedule', tm || sn.tm === true);
        continue;
      }
      const beforeMin = o.remindBefore != null && Number.isFinite(Number(o.remindBefore)) ? Number(o.remindBefore) : defaultBefore;
      if (beforeMin < 0) continue;
      if (o.allDay) {
        const at = computeBriefMs(T.parseLocalDT(o.start.slice(0, 10) + 'T00:00') || now, briefTime);
        push('sched-allday|' + o.occKey, at, '全天日程', '今天：' + o.title, 'schedule', tm);
      } else {
        const at = o.startMs - beforeMin * 60000;
        push('sched|' + o.occKey + '|' + beforeMin, at, '日程提醒', `${o.start.slice(11, 16)} ${o.title}${beforeMin > 0 ? `（${beforeMin} 分钟后开始）` : '（现在开始）'}`, 'schedule', tm);
      }
    }
  } catch (e) {
    console.error('[ami-backend] build schedule alarms failed', e);
  }
  // 其他 snoozed 日程（不在展开窗口内）
  for (const key of Object.keys(snoozed)) {
    const sn = snoozed[key];
    if (!sn || sn.kind !== 'schedule' || snoozeKeysUsed[key]) continue;
    const until = T.parseLocalDT(sn.until);
    if (until) push('snooze-sched|' + (sn.occKey || key), until.getTime(), '日程稍后提醒', sn.title || '日程提醒', 'schedule', sn.tm === true || isTencentMeetingNote(sn.note));
  }

  // 2) 待办到期 / 稍后提醒
  for (const t of db.todos.all()) {
    if (t.done || !t.due) continue;
    const due = T.parseLocalDT(t.due);
    if (!due) continue;
    const snKey = `todo|${t.id}|${t.due}`;
    const sn = snoozed[snKey];
    if (sn && T.parseLocalDT(sn.until)) {
      push('snooze-todo|' + t.id + '|' + t.due, T.parseLocalDT(sn.until).getTime(), '待办稍后提醒', `${t.title}（${String(t.due).replace('T', ' ')} 截止）`, 'todo');
      continue;
    }
    push('todo|' + t.id + '|' + t.due, due.getTime(), '待办到期', `${t.title}（${String(t.due).replace('T', ' ')}）`, 'todo');
  }

  // 3) 重要日子：提前 7 / 3 / 1 天与当天，在每日简报时间提醒（与桌面版 scheduler 口径一致）
  try {
    const advanceDays = [7, 3, 1, 0];
    const briefToday = computeBriefMs(now, briefTime);
    for (const raw of db.memories.all()) {
      const m = memorygov.normalizeMemory(raw);
      if (m.kind !== 'date' || !m.date || memorygov.isExpired(m, now)) continue;
      const days = T.daysUntilDate(m.date, now);
      if (days == null || advanceDays.indexOf(days) < 0) continue;
      const title = days === 0 ? '重要日子' : '重要日子提醒';
      const body = days === 0 ? `今天是「${m.text}」` : `还有 ${days} 天是「${m.text}」（${m.date}）`;
      push(`date|${m.id}|${T.fmtDate(now)}|${days}`, briefToday, title, body, 'memory');
    }
  } catch (e) {
    console.error('[ami-backend] build memory date alarms failed', e);
  }

  // 4) 行动项跟进：每日简报时间对 24 小时内到期或已逾期的会议行动项汇总提醒一次
  try {
    const followLimit = nowMs + 24 * 60 * 60 * 1000;
    const dueFollow = db.todos
      .all()
      .filter((t) => {
        if (t.done || !t.followUp || !t.due) return false;
        const d = T.parseLocalDT(t.due);
        return !!d && d.getTime() <= followLimit;
      })
      .sort((a, b) => T.parseLocalDT(a.due).getTime() - T.parseLocalDT(b.due).getTime());
    if (dueFollow.length) {
      const names = dueFollow.slice(0, 3).map((t) => t.title);
      push(
        `followup|${T.fmtDate(now)}`,
        computeBriefMs(now, briefTime),
        '行动项跟进',
        `${dueFollow.length} 项会议行动项待跟进：${names.join('、')}${dueFollow.length > 3 ? ' 等' : ''}`,
        'todo'
      );
    }
  } catch (e) {
    console.error('[ami-backend] build followup alarms failed', e);
  }

  // 5) 每日简报：预排未来 14 天，正文按当日真实日程与未完成待办动态生成
  try {
    const allTodos = db.todos.all();
    const allSchedules = db.schedules.all();
    for (let i = 0; i < 14; i++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const dayStart = T.startOfDay(day);
      const dayEnd = new Date(dayStart.getTime() + 86400000 - 1);
      let schedCount = 0;
      let todoCount = 0;
      try {
        schedCount = T.expandSchedules(allSchedules, dayStart, dayEnd).length;
      } catch (e) {}
      try {
        todoCount = allTodos.filter((t) => {
          if (t.done || !t.due) return false;
          const d = T.parseLocalDT(t.due);
          return !!d && d.getTime() >= dayStart.getTime() && d.getTime() <= dayEnd.getTime();
        }).length;
      } catch (e) {}
      const parts = [];
      if (schedCount > 0) parts.push(`${schedCount} 项日程`);
      if (todoCount > 0) parts.push(`${todoCount} 项待办到期`);
      const body = parts.length
        ? `今天有 ${parts.join('、')}，点开查看今天的安排`
        : '今天暂无日程与到期待办，打开阿秘看看其他安排';
      push('brief|' + T.fmtDate(day), computeBriefMs(day, briefTime), '今日简报', body, 'today');
    }
  } catch (e) {
    console.error('[ami-backend] build brief alarms failed', e);
  }

  // 去重 + 按时间排序 + 最多 96 条
  const seen = {};
  const uniq = [];
  for (const it of items.sort((a, b) => a.at - b.at)) {
    if (seen[it.id]) continue;
    seen[it.id] = true;
    uniq.push(it);
    if (uniq.length >= 96) break;
  }
  return uniq;
}

function syncNativeAlarmsNow() {
  try {
    if (!ddb()) return;
    const alarms = buildAlarms(new Date());
    window.AmiNative.syncAlarms(JSON.stringify(alarms));
  } catch (e) {
    console.error('[ami-backend] syncAlarms failed', e);
  }
}
function ddb() {
  return db;
}
function scheduleAlarmSync() {
  if (alarmSyncTimer) clearTimeout(alarmSyncTimer);
  alarmSyncTimer = setTimeout(() => {
    alarmSyncTimer = null;
    syncNativeAlarmsNow();
  }, 700);
}

function nativeNotify({ title, body, page }) {
  try {
    window.AmiNative.notify('inapp_' + Date.now(), String(title || '提醒'), String(body || ''), String(page || 'today'));
  } catch (e) {}
  send('data:changed', { entity: 'notify' });
}

// 原生文件选择器会把选中文件复制为 impp_<时间戳>_<随机hex>_<原文件名>，展示标题时去掉这段内部前缀
function prettyImportTitle(title) {
  const s = String(title || '')
    .trim()
    .replace(/^impp_\d+_[0-9a-f]+_/i, '');
  return s || '未命名文档';
}

// ---------- 文档导出（Word / Markdown / TXT；PDF 在手机端隐藏并由后端明确拒绝） ----------
function stripLeadingTitle(markdown, title) {
  const md = String(markdown || '').replace(/\r\n?/g, '\n').trim();
  const t = String(title || '').trim();
  if (!t) return md;
  const first = md.split('\n')[0] || '';
  const m = first.match(/^#\s+(.*)$/);
  if (m && m[1].trim() === t) return md.split('\n').slice(1).join('\n').replace(/^\n+/, '');
  return md;
}

async function exportDocument(payload) {
  const format = String(payload.format || 'md').toLowerCase();
  const title = String(payload.title || '').trim().slice(0, 100);
  const markdown = String(payload.markdown == null ? '' : payload.markdown).slice(0, 400000);
  if (!['docx', 'md', 'txt', 'pdf'].includes(format)) return { ok: false, error: '不支持的导出格式：' + format };
  if (!markdown.trim() && !title) return { ok: false, error: '内容为空，没有可导出的内容' };
  const bodyMd = stripLeadingTitle(markdown, title);
  const fullMd = title && !/^#\s+/.test(bodyMd.trim()) ? '# ' + title + '\n\n' + bodyMd.trim() : bodyMd.trim() || title;
  let bytes;
  const name = safeName(title || (format === 'docx' ? '阿秘文档' : format === 'pdf' ? '阿秘导出' : '阿秘导出')) + '.' + format;
  if (format === 'pdf') {
    const pdfPayload = bodyMd.trim() || title;
    const rendered = await native.callNative('makePdf', { title: title || '阿秘导出', text: pdfPayload }, 300000);
    if (!rendered || !rendered.ok || !rendered.base64) {
      return { ok: false, error: (rendered && rendered.error) || '生成 PDF 失败' };
    }
    bytes = Buffer.from(String(rendered.base64), 'base64');
  } else if (format === 'md') bytes = Buffer.from(fullMd + '\n', 'utf8');
  else if (format === 'txt') bytes = Buffer.from(mdmini.mdToPlain(fullMd) + '\n', 'utf8');
  else bytes = buildDocx({ title, markdown: bodyMd.trim() });
  const res = await saveBytesToUser({ name, mime: format === 'pdf' ? 'application/pdf' : mimeForExt(format), bytes });
  if (!res.ok) return { ok: false, canceled: !!res.canceled };
  return { ok: true, filePath: res.name || res.uri, uri: res.uri, format, bytes: bytes.length };
}

// ---------- 核心通道实现 ----------
const handlers = {
  'app:info': () => ({
    name: '阿秘',
    version: VERSION,
    isPackaged: true,
    dataDir: '应用私有目录（不参与系统自动备份；卸载会清除，请用导出备份迁移）',
    defaultDataDir: '应用私有目录',
    dataDirIsCustom: false,
    dataDirSource: 'android-private',
    dataDirMissing: null,
    platform: 'android',
    capabilities: {
      offlineOcr: 'mlkit-multi',
      offlineOcrLangs: ['zh-Hans', 'en', 'ja', 'ko', 'hi'],
      offlineOcrScripts: ['zh', 'ja', 'ko', 'deva'],
      systemShare: true,
      systemShareKinds: ['text', 'images', 'document', 'documents', 'audio', 'audios'],
      pdfExport: true,
      inAppRecording: true,
      recordingMaxMs: 90 * 60 * 1000,
      diagnosticLog: true,
      notificationActions: true,
      photoCapture: true,
      exportOpenShare: true,
      notificationGuide: true,
      chatListSheet: true,
      scheduleMobileAgenda: true,
      avatarCustomize: true,
      mindmapPinchAnchor: true,
      scheduleQuickPicker: true,
      settingsDirectory: true,
      chatActionsTapReveal: true,
      settingsStableDecor: true,
      chatListTimeGroups: true,
      messageTimestamps: true,
      widgetPreviewImages: true,
      contactsResponsiveCards: true,
      tencentMeetingMcp: true,
      tencentMeetingPersonal: true,
      tencentMeetingClipboard: true,
      tencentMeetingOpenApp: true,
      appLock: true,
      widgets: ['today', 'quick'],
      shortcuts: ['new_todo', 'schedule', 'ask'],
      audioFormats: ['amr', '3gp', '3gpp', 'awb'],
      imageFormats: ['jpg', 'png', 'webp', 'gif', 'heic', 'heif'],
      charLimitHints: true,
      textLimits: { ...TEXT_LIMITS },
    },
    presets: { free: FREE_PRESETS, other: OTHER_PRESETS, local: LOCAL_PRESETS, offline: OFFLINE_GUIDE },
  }),

  'settings:get': () => db.settings.get(),
  'settings:set': (patch = {}) => {
    const p = { ...(patch || {}) };
    // v1.7.0：个人会议号校验（10 位数字或空；支持粘贴「#腾讯会议：123-456-7890」）
    if (Object.prototype.hasOwnProperty.call(p, 'tencentPersonalMeeting')) {
      const np = tencentMeeting.normalizePersonalCode(p.tencentPersonalMeeting);
      if (!np.ok) return { ok: false, error: np.error };
      p.tencentPersonalMeeting = np.code;
    }
    // v1.5.0：消息发送时间戳参数校验（前端已阻止非法保存，这里做服务端兜底）
    if (Object.prototype.hasOwnProperty.call(p, 'msgTimeShow')) {
      p.msgTimeShow = p.msgTimeShow === true;
    }
    const hasHideMin = Object.prototype.hasOwnProperty.call(p, 'msgTimeHideMin');
    const hasForceMin = Object.prototype.hasOwnProperty.call(p, 'msgTimeForceMin');
    if (hasHideMin || hasForceMin) {
      const cur = db.settings.get();
      const hideMin = Number(hasHideMin ? p.msgTimeHideMin : cur.msgTimeHideMin);
      const forceMin = Number(hasForceMin ? p.msgTimeForceMin : cur.msgTimeForceMin);
      if (!Number.isInteger(hideMin) || hideMin < 0 || hideMin > 10) {
        return { ok: false, error: '短间隔隐藏阈值需为 0–10 的整数分钟' };
      }
      if (!Number.isInteger(forceMin) || forceMin < 1 || forceMin > 60) {
        return { ok: false, error: '强制显示上限需为 1–60 的整数分钟' };
      }
      if (!(forceMin > hideMin)) {
        return { ok: false, error: '强制显示上限必须大于短间隔隐藏阈值，本次未保存' };
      }
      p.msgTimeHideMin = hideMin;
      p.msgTimeForceMin = forceMin;
    }
    if (Object.prototype.hasOwnProperty.call(p, 'assistantAvatarData')) {
      const d = String(p.assistantAvatarData || '');
      const okData = d.length <= 560000 && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/i.test(d);
      p.assistantAvatarData = okData ? d : '';
    }
    if (Object.prototype.hasOwnProperty.call(p, 'assistantAvatar')) {
      const a = String(p.assistantAvatar || 'seal');
      p.assistantAvatar = ['seal', 'jade', 'ink', 'illustration', 'custom'].includes(a) ? a : 'seal';
      if (p.assistantAvatar !== 'custom' && !Object.prototype.hasOwnProperty.call(p, 'assistantAvatarData')) {
        p.assistantAvatarData = '';
      }
    }
    // v1.9.0：本机 OCR 策略与语言白名单校验（settings:set 的 ocr 对象为浅合并）
    if (Object.prototype.hasOwnProperty.call(p, 'ocr')) {
      if (!p.ocr || typeof p.ocr !== 'object' || Array.isArray(p.ocr)) {
        return { ok: false, error: '图片识别设置格式不正确' };
      }
      const ocrPatch = { ...p.ocr };
      if (Object.prototype.hasOwnProperty.call(ocrPatch, 'mode') && !['auto', 'vision', 'system'].includes(ocrPatch.mode)) {
        return { ok: false, error: '不支持的图片识别策略' };
      }
      if (Object.prototype.hasOwnProperty.call(ocrPatch, 'lang') && !['auto', 'zh', 'ja', 'ko', 'deva'].includes(ocrPatch.lang)) {
        return { ok: false, error: '不支持的本机 OCR 语言' };
      }
      p.ocr = ocrPatch;
    }
    const next = db.settings.set(p);
    send('data:changed', { entity: 'settings' });
    scheduleAlarmSync();
    return { ok: true, settings: next, shortcutOk: true };
  },

  'providers:list': () => db.providers.all().map(publicProvider),
  'providers:add': (data = {}) => {
    const name = String(data.name || '').trim();
    const baseUrl = String(data.baseUrl || '').trim();
    if (!name) return { ok: false, error: '请填写服务商名称' };
    if (!baseUrl) return { ok: false, error: '请填写 Base URL' };
    if (!data.apiKey) return { ok: false, error: '请填写 API Key' };
    const p = {
      id: 'p_' + crypto.randomUUID().slice(0, 8),
      presetId: data.presetId || null,
      name,
      protocol: data.protocol === 'anthropic' ? 'anthropic' : 'openai',
      baseUrl,
      apiKeyEnc: encryptSecret(String(data.apiKey).trim()),
      models: normalizeModelList(data.models),
      lastTest: normalizeLastTest(data.lastTest) || null,
      createdAt: new Date().toISOString(),
    };
    db.providers.add(p);
    send('data:changed', { entity: 'providers' });
    return { ok: true, provider: publicProvider(p) };
  },
  'providers:update': (data = {}) => {
    const p = db.providers.find(data.id);
    if (!p) return { ok: false, error: '服务商不存在' };
    const patch = {};
    if (data.name !== undefined) patch.name = String(data.name).trim() || p.name;
    if (data.baseUrl !== undefined) patch.baseUrl = String(data.baseUrl).trim() || p.baseUrl;
    if (data.protocol !== undefined) patch.protocol = data.protocol === 'anthropic' ? 'anthropic' : 'openai';
    if (data.models !== undefined) patch.models = normalizeModelList(data.models);
    if (data.apiKey) patch.apiKeyEnc = encryptSecret(String(data.apiKey).trim());
    const lt = normalizeLastTest(data.lastTest);
    if (lt) patch.lastTest = lt;
    const updated = db.providers.update(data.id, patch);
    send('data:changed', { entity: 'providers' });
    return { ok: true, provider: publicProvider(updated) };
  },
  'providers:remove': ({ id } = {}) => {
    db.providers.remove(id);
    const s = db.settings.get();
    let dirty = false;
    for (const role of ['chat', 'fast', 'smart']) {
      if (s.modelRoles && s.modelRoles[role] && s.modelRoles[role].providerId === id) {
        s.modelRoles[role] = null;
        dirty = true;
      }
    }
    if (s.transcribe && s.transcribe.providerId === id) {
      db.settings.set({ transcribe: { providerId: '', model: s.transcribe.model || 'whisper-1' } });
    }
    if (s.semantic && s.semantic.providerId === id) {
      db.settings.set({ semantic: { providerId: '', model: s.semantic.model || '' } });
    }
    if (dirty) db.settings.set({ modelRoles: s.modelRoles });
    send('data:changed', { entity: 'providers' });
    return { ok: true };
  },
  'providers:models': async (payload = {}) => {
    try {
      let provider;
      if (payload.id) {
        const p = db.providers.find(payload.id);
        if (!p) return { ok: false, error: '服务商不存在' };
        provider = {
          ...p,
          protocol: payload.protocol || p.protocol,
          baseUrl: payload.baseUrl || p.baseUrl,
          apiKey: payload.apiKey ? String(payload.apiKey).trim() : decryptSecret(p.apiKeyEnc),
        };
      } else {
        provider = { protocol: payload.protocol || 'openai', baseUrl: payload.baseUrl, apiKey: payload.apiKey };
      }
      const models = await listModels(provider);
      return { ok: true, models };
    } catch (err) {
      return { ok: false, error: err.userMessage || err.message || String(err) };
    }
  },
  'providers:test': async ({ id } = {}) => {
    const p = db.providers.find(id);
    if (!p) return { ok: false, message: '服务商不存在' };
    const result = await testConnection({ ...p, apiKey: decryptSecret(p.apiKeyEnc) });
    db.providers.update(id, { lastTest: { ok: !!result.ok, at: new Date().toISOString(), message: result.message || '' } });
    send('data:changed', { entity: 'providers' });
    return result;
  },
  'providers:testDraft': async (data = {}) => {
    const baseUrl = String(data.baseUrl || '').trim();
    if (!baseUrl) return { ok: false, kind: 'config', message: '请填写 Base URL' };
    let apiKey = data.apiKey ? String(data.apiKey).trim() : '';
    if (!apiKey && data.id) {
      const saved = db.providers.find(data.id);
      if (saved) apiKey = decryptSecret(saved.apiKeyEnc);
    }
    if (!apiKey) return { ok: false, kind: 'config', message: '请填写 API Key' };
    const provider = {
      protocol: data.protocol === 'anthropic' ? 'anthropic' : 'openai',
      baseUrl,
      apiKey,
      models: normalizeModelList(data.models),
    };
    try {
      return await testConnection(provider);
    } catch (err) {
      return { ok: false, kind: 'transient', message: (err && (err.userMessage || err.message)) || String(err) };
    }
  },
  'providers:probeLocal': async () => ({
    results: LOCAL_PRESETS.map((lp) => ({
      id: lp.id,
      name: lp.name,
      baseUrl: lp.baseUrl,
      running: false,
      models: [],
      error: '手机端不探测本机离线推理服务（Ollama / LM Studio 等仅桌面端可用）',
    })),
  }),

  'modelcap:info': () => {
    try {
      return { ok: true, ...modelcap.getCatalogInfo(db.dir) };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },
  'modelcap:plan': () => {
    try {
      const providers = db.providers.all().map(publicProvider);
      const settings = db.settings.get();
      return modelcap.buildPlan({ providers, roles: settings.modelRoles || {}, dataDir: db.dir });
    } catch (err) {
      return { ok: false, status: 'error', message: String((err && err.message) || err), roles: { chat: null, fast: null, smart: null }, meta: {}, warnings: [] };
    }
  },
  'modelcap:ensureOverride': () => {
    try {
      return modelcap.ensureOverrideTemplate(db.dir);
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },
  'modelcap:checkUpdate': async () => {
    try {
      const res = await modelupdate.checkForUpdate({ dataDir: db.dir });
      updateCheckCache = res && res.ok && res.status === 'available' ? { at: Date.now(), dataDir: db.dir, result: res } : null;
      return modelupdate.toPublicResult(res);
    } catch (err) {
      updateCheckCache = null;
      return { ok: false, error: String((err && err.message) || err) };
    }
  },
  'modelcap:applyUpdate': async () => {
    try {
      let res = null;
      if (updateCheckCache && updateCheckCache.dataDir === db.dir && Date.now() - updateCheckCache.at <= modelupdate.CHECK_CACHE_TTL_MS) {
        res = updateCheckCache.result;
      }
      if (!res) {
        res = await modelupdate.checkForUpdate({ dataDir: db.dir });
        if (res && res.ok && res.status === 'available') updateCheckCache = { at: Date.now(), dataDir: db.dir, result: res };
      }
      if (!res || !res.ok) return { ok: false, error: (res && res.error) || '检查更新失败' };
      if (res.status === 'up_to_date') return { ok: false, code: 'up_to_date', error: '当前已是最新能力画像快照，无需更新' };
      if (res.status === 'older') return { ok: false, code: 'older', error: '远端快照比当前快照旧，已忽略，不会覆盖' };
      const applied = modelupdate.applyUpdate({ dataDir: db.dir, check: res });
      if (applied && (applied.ok || applied.code === 'up_to_date' || applied.code === 'older')) updateCheckCache = null;
      return applied;
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },

  // ---- 日程 ----
  'schedules:list': () => db.schedules.all(),
  'schedules:add': (data = {}) => {
    const title = String(data.title || '').trim();
    const start = T.normalizeDT(data.start);
    if (!title) return { ok: false, error: '请填写日程标题' };
    if (!start) return { ok: false, error: '请选择开始时间' };
    const item = {
      id: db.newId('s'),
      title: title.slice(0, TEXT_LIMITS.scheduleTitle),
      start,
      end: T.normalizeDT(data.end),
      allDay: !!data.allDay,
      repeat: normalizeRepeat(data.repeat),
      remindBefore: Number.isFinite(Number(data.remindBefore)) ? Number(data.remindBefore) : db.settings.get().remindBefore,
      note: String(data.note || '').slice(0, TEXT_LIMITS.scheduleNote),
      createdAt: new Date().toISOString(),
    };
    db.schedules.add(item);
    send('data:changed', { entity: 'schedules' });
    scheduleAlarmSync();
    return { ok: true, item };
  },
  'schedules:update': (data = {}) => {
    if (!data.id) return { ok: false, error: '缺少 id' };
    const patch = {};
    if (data.title !== undefined) patch.title = String(data.title).trim().slice(0, TEXT_LIMITS.scheduleTitle);
    if (data.start !== undefined) patch.start = T.normalizeDT(data.start) || data.start;
    if (data.end !== undefined) patch.end = T.normalizeDT(data.end);
    if (data.allDay !== undefined) patch.allDay = !!data.allDay;
    if (data.repeat !== undefined) patch.repeat = normalizeRepeat(data.repeat);
    if (data.remindBefore !== undefined) patch.remindBefore = Number(data.remindBefore);
    if (data.note !== undefined) patch.note = String(data.note).slice(0, TEXT_LIMITS.scheduleNote);
    const item = db.schedules.update(data.id, patch);
    send('data:changed', { entity: 'schedules' });
    scheduleAlarmSync();
    return item ? { ok: true, item } : { ok: false, error: '日程不存在' };
  },
  'schedules:remove': ({ id } = {}) => {
    db.schedules.remove(id);
    send('data:changed', { entity: 'schedules' });
    scheduleAlarmSync();
    return { ok: true };
  },

  // ---- 待办 ----
  'todos:list': () => db.todos.all(),
  'todos:add': (data = {}) => {
    const title = String(data.title || '').trim();
    if (!title) return { ok: false, error: '请填写待办内容' };
    const item = todoops.addTodo(db, data);
    if (!item) return { ok: false, error: '请填写待办内容' };
    send('data:changed', { entity: 'todos' });
    scheduleAlarmSync();
    return { ok: true, item };
  },
  'todos:update': (data = {}) => {
    if (!data.id) return { ok: false, error: '缺少 id' };
    const res = todoops.updateTodo(db, data.id, data);
    if (!res) return { ok: false, error: '待办不存在' };
    send('data:changed', { entity: 'todos' });
    scheduleAlarmSync();
    return { ok: true, item: res.item, spawnedNext: res.spawnedNext || null };
  },
  'todos:remove': ({ id } = {}) => {
    db.todos.remove(id);
    send('data:changed', { entity: 'todos' });
    scheduleAlarmSync();
    return { ok: true };
  },

  // ---- 文书 ----
  'docs:list': () => db.docs.all(),
  'docs:save': (data = {}) => {
    const content = String(data.content || '');
    if (!content.trim()) return { ok: false, error: '文书内容为空' };
    const title = String(data.title || '').trim().slice(0, 80) || '未命名文书';
    const now = new Date().toISOString();
    let item;
    if (data.id && db.docs.find(data.id)) {
      item = db.docs.update(data.id, { type: data.type || 'other', title, content, updatedAt: now });
    } else {
      item = { id: db.newId('d'), type: data.type || 'other', title, content, createdAt: now, updatedAt: now };
      db.docs.add(item);
    }
    send('data:changed', { entity: 'docs' });
    return { ok: true, item };
  },
  'docs:remove': ({ id } = {}) => {
    db.docs.remove(id);
    send('data:changed', { entity: 'docs' });
    return { ok: true };
  },

  // ---- 会议纪要 ----
  'meetings:list': () => db.meetings.all(),
  'meetings:save': (data = {}) => {
    const title = String(data.title || '').trim().slice(0, 120) || '未命名会议';
    const raw = String(data.raw || '');
    if (raw.length > TEXT_LIMITS.meetingRaw) {
      return {
        ok: false,
        error:
          '会议记录最多 ' +
          TEXT_LIMITS.meetingRaw +
          ' 字，已超出 ' +
          (raw.length - TEXT_LIMITS.meetingRaw) +
          ' 字，请删减后再保存',
      };
    }
    const now = new Date().toISOString();
    const record = {
      title,
      date: data.date || T.fmtDate(new Date()),
      attendees: String(data.attendees || '').slice(0, 300),
      raw: raw,
      result: data.result || null,
      updatedAt: now,
    };
    let item;
    if (data.id && db.meetings.find(data.id)) item = db.meetings.update(data.id, record);
    else {
      item = { id: db.newId('mt'), ...record, createdAt: now };
      db.meetings.add(item);
    }
    send('data:changed', { entity: 'meetings' });
    return { ok: true, item };
  },
  'meetings:remove': ({ id } = {}) => {
    db.meetings.remove(id);
    send('data:changed', { entity: 'meetings' });
    return { ok: true };
  },
  'meetings:actionsToTodos': ({ actions = [], meetingTitle = '', meetingId = '' } = {}) => {
    const created = [];
    for (const a of actions) {
      const title = String((a && (a.title || a.name)) || '').trim();
      if (!title) continue;
      const owner = String((a && a.owner) || '').trim().slice(0, 40);
      const due = a && a.due ? T.normalizeDT(`${String(a.due).slice(0, 10)}T18:00`) : null;
      const item = {
        id: db.newId('t'),
        title: `${owner ? owner + '：' : ''}${title}`.slice(0, 120),
        due,
        priority: 2,
        done: false,
        note: meetingTitle ? `来自会议纪要：${meetingTitle}` : '来自会议纪要',
        source: '纪要',
        followUp: true,
        owner,
        meetingTitle: String(meetingTitle || '').slice(0, 120),
        meetingId: meetingId ? String(meetingId) : null,
        createdAt: new Date().toISOString(),
      };
      db.todos.add(item);
      created.push(item);
    }
    send('data:changed', { entity: 'todos' });
    scheduleAlarmSync();
    return { ok: true, created };
  },

  // ---- 记忆 ----
  'memories:list': () => db.memories.all().map(memorygov.normalizeMemory),
  'memories:add': (data = {}) => {
    const text = String(data.text || '').trim();
    if (!text) return { ok: false, error: '请填写记忆内容' };
    const kind = ['preference', 'fact', 'contact', 'date'].includes(data.kind) ? data.kind : 'fact';
    const rawExp = data.expiresAt == null ? '' : String(data.expiresAt).trim();
    const expiresAt = rawExp ? memorygov.normalizeExpiresAt(rawExp) : null;
    if (rawExp && !expiresAt) return { ok: false, error: '有效期格式应为 YYYY-MM-DD' };
    const rawDate = String(data.date || '').trim();
    const date = kind === 'date' && /^\d{1,2}-\d{1,2}$|^\d{4}-\d{1,2}-\d{1,2}$/.test(rawDate) ? memorygov.normalizeDateField(rawDate) : null;
    const now = new Date().toISOString();
    const item = {
      id: db.newId('m'),
      kind,
      text: text.slice(0, TEXT_LIMITS.memoryText),
      date,
      pinned: !!data.pinned,
      expiresAt,
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    };
    db.memories.add(item);
    send('data:changed', { entity: 'memories' });
    return { ok: true, item: memorygov.normalizeMemory(item) };
  },
  'memories:update': (data = {}) => {
    if (!data.id) return { ok: false, error: '缺少 id' };
    const before = db.memories.find(data.id);
    if (!before) return { ok: false, error: '记忆不存在' };
    const patch = {};
    if (data.text !== undefined) {
      const t = String(data.text).trim().slice(0, TEXT_LIMITS.memoryText);
      if (!t) return { ok: false, error: '记忆内容不能为空' };
      patch.text = t;
    }
    if (data.kind !== undefined) patch.kind = ['preference', 'fact', 'contact', 'date'].includes(data.kind) ? data.kind : 'fact';
    if (data.date !== undefined) {
      const rawDate = String(data.date || '').trim();
      patch.date = rawDate ? memorygov.normalizeDateField(rawDate) : null;
      if (rawDate && !patch.date) return { ok: false, error: '日期格式请写 MM-DD 或 YYYY-MM-DD' };
    }
    if (data.expiresAt !== undefined) {
      const rawExp = data.expiresAt == null ? '' : String(data.expiresAt).trim();
      patch.expiresAt = rawExp ? memorygov.normalizeExpiresAt(rawExp) : null;
      if (rawExp && !patch.expiresAt) return { ok: false, error: '有效期格式应为 YYYY-MM-DD' };
    }
    if (data.pinned !== undefined) patch.pinned = !!data.pinned;
    const nextKind = patch.kind !== undefined ? patch.kind : before.kind;
    if (nextKind !== 'date') patch.date = null;
    patch.updatedAt = new Date().toISOString();
    const item = db.memories.update(data.id, patch);
    send('data:changed', { entity: 'memories' });
    return item ? { ok: true, item: memorygov.normalizeMemory(item) } : { ok: false, error: '记忆不存在' };
  },
  'memories:remove': ({ id } = {}) => {
    db.memories.remove(id);
    send('data:changed', { entity: 'memories' });
    return { ok: true };
  },
  'memories:findDuplicates': () => {
    try {
      const groups = memorygov.findDuplicateGroups(db.memories.all());
      return { ok: true, groups };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err), groups: [] };
    }
  },
  'memories:merge': (data = {}) => {
    const keepId = String(data.keepId || '');
    const removeIds = Array.isArray(data.removeIds) ? data.removeIds.map(String).filter((x) => x && x !== keepId) : [];
    const keep = db.memories.find(keepId);
    if (!keep || !removeIds.length) return { ok: false, error: '合并目标不存在或没有可合并的重复项' };
    const others = removeIds.map((id) => db.memories.find(id)).filter(Boolean);
    if (!others.length) return { ok: false, error: '没有找到可合并的重复项' };
    const all = [memorygov.normalizeMemory(keep), ...others.map(memorygov.normalizeMemory)];
    const longest = all.slice().sort((a, b) => b.text.length - a.text.length)[0];
    const dateItem = all.find((x) => x.date);
    const expItem = all.find((x) => x.expiresAt);
    const patch = {
      text: longest.text,
      pinned: all.some((x) => x.pinned),
      date: all[0].date || (dateItem && dateItem.date) || null,
      expiresAt: all[0].expiresAt || (expItem && expItem.expiresAt) || null,
      updatedAt: new Date().toISOString(),
    };
    const merged = db.memories.update(keepId, patch);
    for (const id of removeIds) db.memories.remove(id);
    send('data:changed', { entity: 'memories' });
    return { ok: true, item: memorygov.normalizeMemory(merged), removed: removeIds.length };
  },

  // ---- 联系人 / 邮件 / 会议邀请 ----
  'contacts:list': () => db.contacts.all().slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hans-CN')),
  'contacts:add': (data = {}) => {
    const v = contactutil.validateContact(data);
    if (!v.ok) return { ok: false, error: v.error };
    const now = new Date().toISOString();
    const item = { id: db.newId('c'), ...v.value, createdAt: now, updatedAt: now };
    db.contacts.add(item);
    send('data:changed', { entity: 'contacts' });
    return { ok: true, item };
  },
  'contacts:update': (data = {}) => {
    if (!data.id) return { ok: false, error: '缺少 id' };
    const before = db.contacts.find(data.id);
    if (!before) return { ok: false, error: '联系人不存在' };
    const merged = { ...before, ...data };
    const v = contactutil.validateContact(merged);
    if (!v.ok) return { ok: false, error: v.error };
    const item = db.contacts.update(data.id, { ...v.value, updatedAt: new Date().toISOString() });
    send('data:changed', { entity: 'contacts' });
    return item ? { ok: true, item } : { ok: false, error: '联系人不存在' };
  },
  'contacts:remove': ({ id } = {}) => {
    db.contacts.remove(id);
    send('data:changed', { entity: 'contacts' });
    return { ok: true };
  },
  'contacts:mailto': (payload = {}) => contactutil.buildMailtoUrl(payload),
  'contacts:inviteText': (payload = {}) => ({ ok: true, text: contactutil.buildInviteText(payload) }),
  'contacts:saveIcs': async (payload = {}) => {
    const built = contactutil.buildIcs(payload);
    if (!built.ok) return built;
    const res = await saveBytesToUser({ name: safeName(payload.title || '会议邀请') + '.ics', mime: 'text/calendar', bytes: Buffer.from(built.content, 'utf8') });
    if (!res.ok) return { ok: false, canceled: !!res.canceled };
    return { ok: true, filePath: res.name || res.uri, uri: res.uri, uid: built.uid, bytes: Buffer.byteLength(built.content, 'utf8') };
  },

  // ---- 腾讯会议个人 Token（v1.6.0；只返回状态，绝不回传 Token 或密文） ----
  // v1.7.0：status 附带已保存的个人会议号与固定链接，邀请弹窗一次调用即可决定快捷入口
  'tencentMeeting:status': () => ({ ok: true, ...tmPublicStatus(), ...tmPersonalPublic() }),
  // v1.7.0：解析剪贴板里的腾讯会议邀请文本（只识别官方域名链接与 9/10 位会议号）
  'tencentMeeting:parseInvite': ({ text } = {}) => tencentMeeting.parseInviteText(text),
  'tencentMeeting:saveToken': async ({ token } = {}) => {
    const nt = tencentMeeting.normalizeToken(token);
    if (!nt.ok) return { ok: false, code: 'INVALID_TOKEN_FORMAT', error: nt.error, ...tmPublicStatus() };
    const tested = await tencentMeeting.testConnection({ token: nt.token, httpPost: tmHttpPost });
    if (!tested.ok) {
      return { ok: false, code: tested.code || 'TEST_FAILED', error: tested.error || '连接测试失败，Token 未保存', ...tmPublicStatus() };
    }
    let enc = '';
    try {
      enc = encryptSecret(nt.token);
    } catch {
      enc = '';
    }
    if (!enc || !String(enc).startsWith('enc:')) {
      return { ok: false, code: 'ENCRYPT_FAILED', error: '系统加密不可用，无法安全保存 Token', ...tmPublicStatus() };
    }
    const now = new Date().toISOString();
    try {
      tmWriteAuth({
        version: 1,
        tokenEnc: enc,
        savedAt: now,
        lastTest: { ok: true, at: now, message: '连接正常' },
      });
    } catch (err) {
      return { ok: false, code: 'WRITE_FAILED', error: '保存 Token 失败：' + String((err && err.message) || err), ...tmPublicStatus() };
    }
    return { ok: true, ...tmPublicStatus() };
  },
  'tencentMeeting:test': async ({ token } = {}) => {
    let useToken = '';
    let usingStored = false;
    const entered = token != null ? String(token).trim() : '';
    if (entered) {
      const nt = tencentMeeting.normalizeToken(entered);
      if (!nt.ok) return { ok: false, code: 'INVALID_TOKEN_FORMAT', error: nt.error, ...tmPublicStatus() };
      useToken = nt.token;
    } else {
      const a = tmReadAuth();
      if (!a) return { ok: false, code: 'NOT_CONFIGURED', error: '尚未配置腾讯会议 Token，请先粘贴 Token 并保存', ...tmPublicStatus() };
      if (a.broken) return { ok: false, code: 'TOKEN_UNREADABLE', error: '本机保存的 Token 无法解密，请重新填写 Token', ...tmPublicStatus() };
      useToken = a.token;
      usingStored = true;
    }
    const r = await tencentMeeting.testConnection({ token: useToken, httpPost: tmHttpPost });
    if (usingStored) tmUpdateLastTest(r.ok, r.ok ? '连接正常' : (r.error || '连接失败'));
    if (!r.ok) return { ok: false, code: r.code || 'TEST_FAILED', error: r.error || '连接失败', ...tmPublicStatus() };
    return { ok: true, testedSaved: usingStored, ...tmPublicStatus() };
  },
  'tencentMeeting:clear': () => {
    try {
      fs.rmSync(TM_AUTH_FILE, { force: true });
    } catch (err) {
      return { ok: false, error: '清除 Token 失败：' + String((err && err.message) || err), ...tmPublicStatus() };
    }
    return { ok: true, ...tmPublicStatus() };
  },
  'tencentMeeting:create': async (payload = {}) => {
    const a = tmReadAuth();
    if (!a) return { ok: false, code: 'NOT_CONFIGURED', error: '尚未配置腾讯会议 Token，请到设置 → 腾讯会议 配置后再试' };
    if (a.broken) return { ok: false, code: 'TOKEN_UNREADABLE', error: '本机保存的 Token 无法解密，请到设置 → 腾讯会议 重新填写' };
    const r = await tencentMeeting.createMeeting({
      token: a.token,
      subject: payload.subject,
      date: payload.date,
      start: payload.start,
      end: payload.end,
      description: payload.description,
      httpPost: tmHttpPost,
    });
    if (!r.ok) {
      if (r.code === 'TOKEN_INVALID') tmUpdateLastTest(false, r.error);
      return { ok: false, code: r.code || 'CREATE_FAILED', error: r.error || '创建腾讯会议失败' };
    }
    tmUpdateLastTest(true, '连接正常');
    return { ok: true, meeting: r.meeting };
  },
  'tencentMeeting:update': async (payload = {}) => {
    const a = tmReadAuth();
    if (!a) return { ok: false, code: 'NOT_CONFIGURED', error: '尚未配置腾讯会议 Token，请到设置 → 腾讯会议 配置后再试' };
    if (a.broken) return { ok: false, code: 'TOKEN_UNREADABLE', error: '本机保存的 Token 无法解密，请到设置 → 腾讯会议 重新填写' };
    const r = await tencentMeeting.updateMeeting({
      token: a.token,
      meetingId: payload.meetingId,
      subject: payload.subject,
      date: payload.date,
      start: payload.start,
      end: payload.end,
      description: payload.description,
      fallbackMeeting: payload.fallbackMeeting,
      httpPost: tmHttpPost,
    });
    if (!r.ok) {
      if (r.code === 'TOKEN_INVALID') tmUpdateLastTest(false, r.error);
      return { ok: false, code: r.code || 'UPDATE_FAILED', error: r.error || '更新腾讯会议失败' };
    }
    tmUpdateLastTest(true, '连接正常');
    return { ok: true, meeting: r.meeting };
  },

  // ---- 文件导入 ----
  'files:pick': async ({ kind = 'document' } = {}) => {
    const map = {
      document: [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'application/vnd.ms-word',
        'application/wps-office.docx',
        'application/wps-office.doc',
        'text/plain',
        'text/markdown',
        'text/x-markdown',
        'application/octet-stream',
      ],
      // image/* 让系统选择器把 HEIC / HEIF / WebP / 截图等全部显示出来；具体能否解码由原生预处理兜底并给出明确提示
      image: ['image/*'],
      audio: ['audio/*', 'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg', 'audio/flac', 'audio/aac', 'audio/amr', 'audio/amr-wb', 'audio/3gpp', 'application/octet-stream'],
      json: ['application/json', 'text/plain', 'application/octet-stream'],
    };
    const mimeTypes = map[kind] || map.document;
    const r = await pickOneFile(mimeTypes);
    if (!r.ok) return { ok: false, canceled: true };
    return { ok: true, filePath: r.filePath, name: r.name, size: r.size, mime: r.mime };
  },

  'files:importDocument': async ({ filePath } = {}) => {
    try {
      const r = await docimport.importDocument(filePath);
      if (r && r.ok && r.title) r.title = prettyImportTitle(r.title);
      return r;
    } catch (err) {
      return { ok: false, error: '解析文档失败：' + String((err && err.message) || err) };
    }
  },

  'files:importImage': async ({ filePath, prompt = '', mode: modeOverride = '' } = {}) => {
    const fp = String(filePath || '').trim();
    if (!fp) return { ok: false, error: '缺少文件路径' };
    const IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.heic', '.heif'];
    let st;
    try {
      st = fs.statSync(fp);
    } catch {
      return { ok: false, error: '图片不存在或无法读取' };
    }
    if (!st.isFile()) return { ok: false, error: '请选择图片文件' };
    const ext = path.extname(fp).toLowerCase();
    if (!IMAGE_EXT.includes(ext)) return { ok: false, error: '仅支持 JPG / PNG / WebP / GIF / HEIC / HEIF 图片' };
    if (st.size > 80 * 1024 * 1024) return { ok: false, error: '图片超过 80 MB 上限，请先压缩后再试' };
    const title = path.basename(fp).replace(/\.[^.]+$/, '').replace(/^impp_\d+_[0-9a-f]+_/i, '').trim() || '图片';
    // 原生预处理：EXIF 摆正、HEIC/HEIF 转码、最长边压到 2048 的 JPEG（视觉模型与离线 OCR 共用）
    let prep = null;
    try {
      if (window.AmiNative && typeof window.AmiNative.prepareImage === 'function') {
        const raw = window.AmiNative.prepareImage(fp, 2048, 86);
        prep = JSON.parse(raw);
      }
    } catch (e) {
      prep = { ok: false, error: '图片预处理失败：' + String((e && e.message) || e) };
    }
    if (prep && !prep.ok) {
      return { ok: false, error: prep.error || '图片解码失败（支持 JPG / PNG / WebP / GIF / HEIC / HEIF）', code: 'IMAGE_DECODE_FAILED', engine: 'none' };
    }
    const visionPath = prep && prep.ok && prep.path ? prep.path : fp;
    const visionMime = prep && prep.ok && prep.mime ? prep.mime : (ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/jpeg');
    const s = db.settings.get();
    let mode = s.ocr && ['auto', 'vision', 'system'].includes(s.ocr.mode) ? s.ocr.mode : 'auto';
    if (modeOverride && ['auto', 'vision', 'system'].includes(modeOverride)) mode = modeOverride;

    let visionError = '';
    let visionCode = null;
    if (mode !== 'system') {
      let data;
      try {
        data = fs.readFileSync(visionPath).toString('base64');
      } catch (err) {
        visionError = '读取图片失败：' + String((err && err.message) || err);
      }
      if (!visionError) {
        try {
          const res = await agent.analyzeImage({ mediaType: visionMime, data, prompt, filename: title + (visionMime === 'image/png' ? '.png' : '.jpg') });
          if (res && res.ok) {
            return {
              ok: true,
              title,
              text: res.text,
              model: res.model,
              providerName: res.providerName,
              engine: 'vision',
              chars: res.text.length,
              normalized: !!(prep && prep.ok),
              width: prep && prep.ok ? prep.width : undefined,
              height: prep && prep.ok ? prep.height : undefined,
            };
          }
          visionError = (res && res.error) || '图片理解失败';
          visionCode = (res && res.code) || null;
        } catch (err) {
          visionError = String((err && err.message) || err);
        }
      }
      if (mode === 'vision') {
        return { ok: false, error: visionError || '图片理解失败', code: visionCode, engine: 'vision' };
      }
    }

    // 本机离线多语言 OCR（ML Kit bundled）：auto 模式在未接入模型 / 视觉失败时兜底，system 模式直接走它
    const ocrLang = s.ocr && ['auto', 'zh', 'ja', 'ko', 'deva'].includes(s.ocr.lang) ? s.ocr.lang : 'auto';
    let ocr;
    try {
      ocr = await native.callNative('ocrImage', { filePath: visionPath, lang: ocrLang }, 90000);
    } catch (err) {
      ocr = { ok: false, error: String((err && err.message) || err) };
    }
    const ocrText = ocr && ocr.ok ? String(ocr.text || '').trim() : '';
    if (ocrText) {
      return {
        ok: true,
        title,
        text: ocrText,
        engine: ocr.engine || 'mlkit-zh',
        lang: ocr.lang || undefined,
        script: ocr.script || undefined,
        auto: !!ocr.auto,
        offline: true,
        chars: ocrText.length,
        blocks: ocr.blocks || undefined,
        lines: ocr.lines || undefined,
        normalized: !!(prep && prep.ok),
        width: prep && prep.ok ? prep.width : undefined,
        height: prep && prep.ok ? prep.height : undefined,
        fallbackFrom: visionError ? 'vision' : undefined,
      };
    }
    const ocrError = (ocr && ocr.error) || '没有识别到文字';
    const ocrEngineOnFail = (ocr && ocr.engine) || (ocrLang === 'auto' ? 'mlkit-multi' : 'mlkit-' + ocrLang);
    if (mode === 'system') {
      return { ok: false, error: ocrError, code: (ocr && ocr.code) || 'OCR_FAILED', engine: ocrEngineOnFail };
    }
    return {
      ok: false,
      error: '视觉模型识别失败（' + (visionError || '未配置或调用失败') + '），本机 OCR 也未识别成功（' + ocrError + '）',
      code: 'OCR_BOTH_FAILED',
      engine: 'none',
    };
  },

  'files:transcribeAudio': async ({ filePath, language = '' } = {}) => {
    const fp = String(filePath || '').trim();
    if (!fp) return { ok: false, error: '缺少文件路径' };
    const AUDIO_MIME = {
      '.mp3': 'audio/mpeg',
      '.m4a': 'audio/mp4',
      '.mp4': 'audio/mp4',
      '.wav': 'audio/wav',
      '.webm': 'audio/webm',
      '.ogg': 'audio/ogg',
      '.opus': 'audio/ogg',
      '.flac': 'audio/flac',
      '.aac': 'audio/aac',
      // 手机录音 / 通话录音常见格式（是否可转写取决于所选服务商是否支持该编码）
      '.amr': 'audio/amr',
      '.3gp': 'audio/3gpp',
      '.3gpp': 'audio/3gpp',
      '.awb': 'audio/amr-wb',
    };
    let st;
    try {
      st = fs.statSync(fp);
    } catch {
      return { ok: false, error: '音频文件不存在或无法读取' };
    }
    if (!st.isFile()) return { ok: false, error: '请选择音频文件' };
    const ext = path.extname(fp).toLowerCase();
    const mime = AUDIO_MIME[ext];
    if (!mime) return { ok: false, error: '暂不支持该音频格式：支持 MP3 / M4A / WAV / WebM / OGG / FLAC / AAC / OPUS / AMR / 3GP / AWB' };
    if (st.size > 25 * 1024 * 1024) return { ok: false, error: '音频超过 25 MB 上限，请压缩或分段后再试' };
    const settings = db.settings.get();
    const cfg = settings.transcribe || {};
    let provider = null;
    let providerName = '';
    let model = '';
    if (cfg.providerId) {
      const p = db.providers.find(cfg.providerId);
      if (p) {
        provider = { ...p, apiKey: decryptSecret(p.apiKeyEnc) };
        providerName = p.name;
        model = String(cfg.model || 'whisper-1').trim() || 'whisper-1';
      }
    }
    if (!provider) {
      for (const role of ['fast', 'chat']) {
        const sel = settings.modelRoles && settings.modelRoles[role];
        if (!sel || !sel.providerId) continue;
        const p = db.providers.find(sel.providerId);
        if (p && p.protocol !== 'anthropic') {
          provider = { ...p, apiKey: decryptSecret(p.apiKeyEnc) };
          providerName = p.name;
          model = String(cfg.model || 'whisper-1').trim() || 'whisper-1';
          break;
        }
      }
    }
    if (!provider) {
      return { ok: false, error: '未配置语音转写服务商，请到「设置 → 语音转文字」选择支持 /audio/transcriptions 的服务商与模型' };
    }
    if (provider.protocol === 'anthropic') {
      return { ok: false, error: '当前语音转写仅支持 OpenAI 兼容协议服务商（需提供 /audio/transcriptions 接口）' };
    }
    let buffer;
    try {
      buffer = fs.readFileSync(fp);
    } catch (err) {
      return { ok: false, error: '读取音频失败：' + String((err && err.message) || err) };
    }
    try {
      const res = await transcribeAudio(provider, model, {
        buffer,
        filename: path.basename(fp),
        mime,
        language: String(language || '').trim().slice(0, 12),
        timeoutMs: 180000,
      });
      const text = String(res.text || '').trim();
      if (!text) return { ok: false, error: '转写结果为空，请检查音频内容或更换语音转写模型' };
      return { ok: true, title: prettyImportTitle(path.basename(fp).replace(/\.[^.]+$/, '')), text, chars: text.length, providerName, model };
    } catch (err) {
      return { ok: false, error: err.userMessage || err.message || String(err), code: err.code || null };
    }
  },

  // ---- 今日简报 / 对话 ----
  'brief:get': () => agent.getBrief(),
  'chat:list': () => db.listConversations(),
  'chat:load': ({ id } = {}) => db.getConversation(id),
  'chat:save': (convo) => {
    const meta = db.saveConversation(convo);
    send('data:changed', { entity: 'chat' });
    return meta ? { ok: true, meta } : { ok: false, error: '保存失败' };
  },
  'chat:remove': ({ id } = {}) => {
    db.deleteConversation(id);
    send('data:changed', { entity: 'chat' });
    return { ok: true };
  },
  'chat:stream': async ({ requestId, role = 'chat', messages = [], maxTokens, temperature } = {}) => {
    const ac = new AbortController();
    pendingRequests.set(requestId, ac);
    let msgs = Array.isArray(messages) ? messages.slice() : [];
    try {
      if ((role || 'chat') === 'chat' && (!msgs.length || msgs[0].role !== 'system')) {
        const lastUser = [...msgs].reverse().find((m) => m && m.role === 'user');
        const q = lastUser ? String(lastUser.content || '') : '';
        msgs = [{ role: 'system', content: agent.buildChatSystem(q) }, ...msgs];
      }
      const res = await agent.callRole(role || 'chat', msgs, {
        stream: true,
        onDelta: (delta) => {
          try {
            send('llm:delta', { requestId, delta });
          } catch (e) {}
        },
        signal: ac.signal,
        maxTokens,
        temperature,
      });
      return {
        ok: true,
        content: res.content,
        usage: res.usage || null,
        model: res.model,
        providerName: res.providerName,
      };
    } catch (err) {
      return {
        ok: false,
        error: err.userMessage || err.message || String(err),
        aborted: err.status === -2 || err.code === 'NO_PROVIDER',
        code: err.code || null,
      };
    } finally {
      pendingRequests.delete(requestId);
    }
  },
  'chat:cancel': ({ requestId } = {}) => {
    const ac = pendingRequests.get(requestId);
    if (ac) {
      ac.abort();
      return { ok: true };
    }
    return { ok: false };
  },

  'agent:intent': async ({ text, mode } = {}) => {
    const res = await agent.runIntent(text, { mode });
    if ((res.created && res.created.length) || (res.changed && res.changed.length)) {
      send('data:changed', { entity: 'intent' });
      scheduleAlarmSync();
    }
    return res;
  },
  'agent:executeOps': ({ ops = [] } = {}) => {
    const res = agent.executeOps(ops);
    if (res.deleted && res.deleted.length) {
      send('data:changed', { entity: 'intent' });
      scheduleAlarmSync();
    }
    return res;
  },
  'agent:extractMemories': async ({ messages = [] } = {}) => {
    const res = await agent.extractMemories(messages);
    if (res.added && res.added.length) send('data:changed', { entity: 'memories' });
    return res;
  },

  // ---- 全局搜索与本地资料问答 ----
  'search:query': async ({ query = '', type = '' } = {}) => {
    try {
      const sem = await semanticScoresForQuery(query);
      const res = searchLib.searchLibrary(db, query, { type, semanticScores: sem.scores });
      if (sem.note) res.semanticNote = sem.note;
      return res;
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err), query: String(query || ''), terms: [], total: 0, items: [], groups: [], semanticUsed: false };
    }
  },
  'search:ask': async ({ question = '' } = {}) => {
    try {
      const sem = await semanticScoresForQuery(question);
      const res = await agent.answerFromLibrary(question, { semanticScores: sem.scores });
      if (sem.note) res.semanticNote = sem.note;
      return res;
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err), code: err.code || null, sources: [] };
    }
  },

  // ---- 语义检索 ----
  'semantic:status': () => {
    try {
      const cfg = semanticConfig();
      const p = cfg.providerId ? db.providers.find(cfg.providerId) : null;
      const providerValid = !!p && p.protocol !== 'anthropic';
      const st = semanticLib.statusOfIndex(db.dir, cfg.providerId, cfg.model);
      return {
        ok: true,
        enabled: !!(cfg.providerId && cfg.model && providerValid),
        configured: !!(cfg.providerId && cfg.model),
        providerId: cfg.providerId,
        providerName: p ? p.name : '',
        providerValid,
        model: cfg.model,
        threshold: cfg.threshold,
        index: st,
      };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },
  'semantic:rebuild': async () => {
    const cfg = semanticConfig();
    const provider = semanticResolvedProvider(cfg);
    if (!cfg.providerId || !cfg.model) return { ok: false, error: '请先在「设置 → 语义检索」选择服务商并填写嵌入模型' };
    if (!provider) return { ok: false, error: '语义检索服务商不可用：请选择 OpenAI 兼容协议服务商（需提供 /embeddings 接口）' };
    if (!provider.apiKey) return { ok: false, error: '所选服务商缺少 API Key，请先在「设置 → 模型接入」补充' };
    const records = searchLib.collectRecords(db);
    if (!records.length) return { ok: false, error: '本机暂无可建立索引的本地资料' };
    try {
      const stats = await semanticLib.buildIndex({
        dataDir: db.dir,
        records,
        providerId: cfg.providerId,
        model: cfg.model,
        embed: async (texts, { signal } = {}) => {
          const res = await embedTexts(provider, cfg.model, texts, { timeoutMs: 60000, signal });
          return res.embeddings;
        },
        onProgress: (p) => {
          try {
            send('semantic:progress', p);
          } catch (e) {}
        },
      });
      semanticIndexCache = { dir: '', mtimeMs: 0, modelKey: '', index: null };
      try {
        send('data:changed', { entity: 'semantic' });
      } catch (e) {}
      return { ...stats, ok: true };
    } catch (err) {
      return { ok: false, error: (err && (err.userMessage || err.message)) || String(err) };
    }
  },
  'semantic:clear': () => {
    const res = semanticLib.clearIndex(db.dir);
    semanticIndexCache = { dir: '', mtimeMs: 0, modelKey: '', index: null };
    return res;
  },

  // ---- Android 端：ML Kit 多语言 bundled 模型（中文+拉丁 / 日语 / 韩语 / 天城文），本机离线识别 ----
  'ocr:status': async () => ({
    ok: true,
    available: true,
    langs: ['zh-Hans', 'en', 'ja', 'ko', 'hi'],
    scripts: ['zh', 'ja', 'ko', 'deva'],
    engines: ['mlkit-zh', 'mlkit-ja', 'mlkit-ko', 'mlkit-deva'],
    displayLangs: '简体中文 / 英文 / 日语 / 韩语 / 天城文',
    engineLang: 'multi',
    zh: true,
    ja: true,
    ko: true,
    deva: true,
    multi: true,
    engine: 'mlkit-multi',
    offline: true,
    note: 'ML Kit 多语言离线文字识别（简体中文、英文、日语、韩语、天城文 / 印地语等）',
  }),

  // ---- 稍后提醒 ----
  'reminders:list': () => db.snoozed.get(),
  'reminders:snooze': ({ kind, id, occKey, until } = {}) => {
    const untilNorm = T.normalizeDT(until);
    if (!untilNorm) return { ok: false, error: '请选择有效的提醒时间' };
    if (kind === 'todo') {
      const t = db.todos.find(String(id || ''));
      if (!t) return { ok: false, error: '待办不存在' };
      if (t.done) return { ok: false, error: '已完成的待办不需要稍后提醒' };
      const key = `todo|${t.id}|${t.due || ''}`;
      const map = db.snoozed.get();
      map[key] = { until: untilNorm, at: new Date().toISOString(), kind: 'todo', id: t.id, title: t.title };
      db.snoozed.set(map);
      send('data:changed', { entity: 'reminders' });
      scheduleAlarmSync();
      return { ok: true, key, until: untilNorm };
    }
    if (kind === 'schedule') {
      const s = db.schedules.find(String(id || ''));
      if (!s) return { ok: false, error: '日程不存在' };
      const keyOcc = String(occKey || '').trim();
      if (!keyOcc || !keyOcc.startsWith(s.id + '|')) return { ok: false, error: '缺少日程发生实例' };
      const key = `schedule|${keyOcc}`;
      const map = db.snoozed.get();
      map[key] = { until: untilNorm, at: new Date().toISOString(), kind: 'schedule', id: s.id, occKey: keyOcc, title: s.title, tm: isTencentMeetingNote(s.note, s.title) };
      db.snoozed.set(map);
      send('data:changed', { entity: 'reminders' });
      scheduleAlarmSync();
      return { ok: true, key, until: untilNorm };
    }
    return { ok: false, error: '不支持的提醒类型' };
  },

  // ---- 备份（JSON） ----
  'backup:export': async () => {
    const chats = {};
    for (const c of db.conversations.all()) {
      const detail = db.getConversation(c.id);
      if (detail) chats[c.id] = detail;
    }
    const data = {
      app: '阿秘',
      version: VERSION,
      exportedAt: new Date().toISOString(),
      settings: db.settings.get(),
      providers: db.providers.all(),
      schedules: db.schedules.all(),
      todos: db.todos.all(),
      docs: db.docs.all(),
      meetings: db.meetings.all(),
      memories: db.memories.all(),
      contacts: db.contacts.all(),
      conversations: db.conversations.all(),
      chats,
      snoozed: db.snoozed.get(),
    };
    const res = await saveBytesToUser({
      name: `阿秘备份-${T.fmtDate(new Date())}.json`,
      mime: 'application/json',
      bytes: Buffer.from(JSON.stringify(data, null, 2), 'utf8'),
    });
    if (!res.ok) return { ok: false, canceled: !!res.canceled };
    return { ok: true, filePath: res.name || res.uri, uri: res.uri };
  },
  'backup:import': async () => {
    const picked = await pickOneFile(['application/json', 'text/plain', 'application/octet-stream']);
    if (!picked.ok) return { ok: false, canceled: true };
    try {
      const data = JSON.parse(fs.readFileSync(picked.filePath, 'utf8'));
      if (data.settings) db.settings.replace(data.settings);
      if (Array.isArray(data.providers)) {
        // 跨设备/重装后 Android Keystore 密钥不同：导入的 API Key 密文可能无法在本机解密。
        // 不能让它停留在「看似有 Key、实际解不开」的状态——清空密文并标注需重新填写。
        const nowIso = new Date().toISOString();
        const rekeyProviders = [];
        const sanitizedProviders = data.providers.map((p) => {
          const item = { ...p };
          if (item.apiKeyEnc) {
            let plain = '';
            try { plain = decryptSecret(item.apiKeyEnc); } catch (e) { plain = ''; }
            if (!plain) {
              item.apiKeyEnc = '';
              item.lastTest = { ok: false, at: nowIso, message: '该备份来自其他设备（或重装前），API Key 无法在本机解密，请重新填写' };
              rekeyProviders.push(String(item.name || '未命名服务商'));
            }
          }
          return item;
        });
        db.providers.replace(sanitizedProviders);
        data.__rekeyProviders = rekeyProviders;
      }
      if (Array.isArray(data.schedules)) db.schedules.replace(data.schedules);
      if (Array.isArray(data.todos)) db.todos.replace(data.todos);
      if (Array.isArray(data.docs)) db.docs.replace(data.docs);
      if (Array.isArray(data.meetings)) db.meetings.replace(data.meetings);
      if (Array.isArray(data.memories)) db.memories.replace(data.memories);
      if (Array.isArray(data.contacts)) db.contacts.replace(data.contacts);
      if (data.snoozed && typeof data.snoozed === 'object' && !Array.isArray(data.snoozed)) db.snoozed.set(data.snoozed);
      if (data.chats && typeof data.chats === 'object') {
        for (const id of Object.keys(data.chats)) {
          const convo = data.chats[id];
          if (convo && convo.id) db.saveConversation(convo);
        }
      }
      semanticIndexCache = { dir: '', mtimeMs: 0, modelKey: '', index: null };
      send('data:changed', { entity: 'settings' });
      send('data:changed', { entity: 'chat' });
      scheduleAlarmSync();
      return { ok: true, rekeyProviders: Array.isArray(data.__rekeyProviders) ? data.__rekeyProviders : [] };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },

  // ---- 桌面数据目录 / 窗口 / 重启等：Android 端明确不支持，返回可读提示 ----
  'dataDir:pick': () => ({ ok: false, error: '手机端数据保存在应用私有目录，不支持自定义数据目录；请用「备份 → 导出 / 导入」迁移数据' }),
  'dataDir:change': () => ({ ok: false, error: '手机端不支持更改数据目录，请使用备份导出 / 导入' }),
  'dataDir:resetDefault': () => ({ ok: false, error: '手机端始终使用应用私有目录，无需恢复默认' }),
  'dataDir:cleanupInfo': () => ({ ok: false, error: '手机端不提供桌面数据目录维护；缓存由系统管理' }),
  'dataDir:cleanBackups': () => ({ ok: false, error: '手机端不支持清理旧备份', removedBackups: [], removedOldCopies: [], skipped: [], errors: [], freedBytes: 0 }),
  'dataDir:cleanCache': () => ({ ok: false, error: '手机端不支持清理缓存', restart: false }),
  'app:relaunch': () => ({ ok: false, error: '手机端不支持自动重启，请手动重新打开阿秘' }),
  'app:openDataDir': () => ({ ok: false, error: '手机端数据位于应用私有目录，无法用文件管理器直接打开；请使用备份导出' }),
  'win:min': () => null,
  'win:max': () => null,
  'win:close': () => null,

  // ---- 导出 ----
  'export:save': async (payload = {}) => {
    try {
      return await exportDocument(payload || {});
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },
  'file:saveData': async (payload = {}) => {
    try {
      const ext = String(payload.ext || 'txt').toLowerCase().replace(/[^a-z0-9]/g, '') || 'txt';
      const defaultName = safeName(payload.defaultName || '阿秘导出');
      const raw = payload.data == null ? '' : String(payload.data);
      const bytes = payload.encoding === 'base64' ? Buffer.from(raw, 'base64') : Buffer.from(raw, 'utf8');
      const res = await saveBytesToUser({ name: defaultName + '.' + ext, mime: mimeForExt(ext), bytes });
      if (!res.ok) return { ok: false, canceled: !!res.canceled };
      return { ok: true, filePath: res.name || res.uri, uri: res.uri, bytes: bytes.length };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },

  // ---- 思维导图 / 统计 / 报告 ----
  'mindmap:outline': async ({ title = '', text = '' } = {}) => {
    try {
      return await agent.generateOutline({ title, text });
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err), code: (err && err.code) || null };
    }
  },
  'stats:get': () => statsSvc.computeStats(new Date()),
  'report:generate': async ({ period = 'week' } = {}) => {
    const p = period === 'month' ? 'month' : 'week';
    const digest = statsSvc.buildReportDigest(p, new Date());
    try {
      const res = await agent.generateReport({ period: p, digest });
      return { ...res, period: p, digest };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err), code: (err && err.code) || null, period: p, digest };
    }
  },

  // ---- 系统外壳 / 剪贴板 ----
  'shell:open': ({ url } = {}) => {
    const u = String(url || '');
    if (/^https?:\/\//i.test(u)) {
      try {
        window.AmiNative.openExternal(u);
      } catch (e) {}
    }
    return { ok: true };
  },
  'shell:openMailto': ({ url } = {}) => {
    const u = String(url || '');
    if (/^mailto:[^\s]+/i.test(u) && u.length <= 16000) {
      try {
        window.AmiNative.openExternal(u);
      } catch (e) {}
      return { ok: true };
    }
    return { ok: false, error: '邮件链接格式不正确' };
  },
  'clipboard:write': ({ text } = {}) => {
    try {
      const ok = window.AmiNative.clipboardWrite(String(text == null ? '' : text));
      return { ok: !!ok };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },
  // v1.7.0：读取剪贴板（仅用户在前台点击「从剪贴板识别」时调用；Android 10+ 由前台焦点保障）
  'clipboard:read': () => {
    try {
      if (!window.AmiNative || typeof window.AmiNative.clipboardRead !== 'function') {
        return { ok: false, error: '当前环境不支持读取剪贴板' };
      }
      const raw = window.AmiNative.clipboardRead();
      let r = null;
      try {
        r = JSON.parse(String(raw == null ? '' : raw));
      } catch {
        return { ok: false, error: '读取剪贴板失败，请长按地点输入框手动粘贴' };
      }
      if (!r || !r.ok) return { ok: false, error: String((r && r.error) || '读取剪贴板失败') };
      return { ok: true, text: String(r.text || '') };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },
  // v1.8.0：一键调起腾讯会议 App（仅用户点击邀请卡片「打开腾讯会议」时调用）
  'app:openTencentMeeting': () => {
    try {
      if (!window.AmiNative || typeof window.AmiNative.openTencentMeeting !== 'function') {
        return { ok: false, error: '当前环境不支持打开腾讯会议 App' };
      }
      const raw = window.AmiNative.openTencentMeeting();
      let r = null;
      try {
        r = JSON.parse(String(raw == null ? '' : raw));
      } catch {
        return { ok: false, error: '打开腾讯会议失败，请手动打开腾讯会议 App' };
      }
      if (!r || !r.ok) {
        return { ok: false, error: String((r && r.error) || '打开腾讯会议失败，请手动打开腾讯会议 App') };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  },
};

async function invoke(channel, payload) {
  const fn = handlers[channel];
  if (typeof fn !== 'function') {
    throw new Error('手机端暂未实现该操作：' + channel);
  }
  return await fn(payload);
}

// ---------- 暴露给渲染层：window.ami（与桌面 preload 的接口一致） ----------
window.ami = {
  invoke: function (channel, payload) {
    return invoke(channel, payload).catch((err) => {
      throw new Error((err && err.message) || String(err));
    });
  },
  on: function (channel, cb) {
    if (typeof cb !== 'function') return function () {};
    if (!listeners[channel]) listeners[channel] = [];
    listeners[channel].push(cb);
    return function () {
      const list = listeners[channel];
      if (!list) return;
      const i = list.indexOf(cb);
      if (i >= 0) list.splice(i, 1);
    };
  },
};

// 原生通知点击 / 快捷方式 / 小组件跳转：Kotlin 调用 window.__amiNativeNavigate(page, quick)
window.__amiNativeNavigate = function (page, quick) {
  send('navigate', { page: String(page || 'today'), quick: quick ? String(quick) : '' });
};

// 通知栏「标记完成」：Kotlin 拉起应用后调用，由后端直接落盘待办状态（不依赖当前渲染页面）
window.__amiNativeAction = function (type, payloadJson) {
  try {
    let data = {};
    try { data = payloadJson ? JSON.parse(String(payloadJson)) : {}; } catch (e) { data = {}; }
    if (type === 'todo_done') {
      const id = String(data.id || '');
      if (!id || !db) return;
      const t = db.todos.find(id);
      if (!t || t.done) return;
      const res = todoops.updateTodo(db, id, { done: true });
      if (res && res.item) {
        send('data:changed', { entity: 'todos' });
        scheduleAlarmSync();
        try { native.callNative('refreshWidgets', {}, 5000).catch(function () {}); } catch (e) {}
      }
    }
  } catch (e) {
    console.error('[ami-backend] native action failed', e);
  }
};

// 供 mobile.js 调原生能力（如申请通知权限）
window.amiMobileCall = native.callNative;

// ---------- 启动 ----------
function boot() {
  try {
    db = createDb(DATA_DIR);
    agent = createAgent({ db });
    statsSvc = createStats(db);
    // Android 端的提醒统一由「原生闹钟 + ReminderReceiver」发出（应用关闭时也生效）；
    // 前台 JS 调度器只负责维护 fired / snoozed 状态，不再重复弹通知，避免同一提醒出现两条。
    scheduler = createScheduler({ db, getBrief: agent.getBrief, notify: function () {} });
    scheduler.start();
    syncNativeAlarmsNow();
    // 设置变更 / 页面回到前台时重排一次原生提醒
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) scheduleAlarmSync();
    });
    window.addEventListener('focus', function () {
      scheduleAlarmSync();
    });
  } catch (e) {
    console.error('[ami-backend] boot failed', e);
    window.__amiBootError = String((e && e.message) || e);
  }
}

if (document.readyState === 'loading') boot();
else boot();

