'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

class Collection {
  constructor(file) {
    this.file = file;
  }
  all() {
    const v = readJson(this.file, []);
    return Array.isArray(v) ? v : [];
  }
  _write(list) {
    writeJsonAtomic(this.file, list);
  }
  find(id) {
    return this.all().find((x) => x.id === id) || null;
  }
  add(item) {
    const list = this.all();
    list.push(item);
    this._write(list);
    return item;
  }
  update(id, patch) {
    const list = this.all();
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) return null;
    list[i] = { ...list[i], ...patch, id };
    this._write(list);
    return list[i];
  }
  remove(id) {
    const list = this.all();
    const next = list.filter((x) => x.id !== id);
    if (next.length !== list.length) this._write(next);
    return next.length !== list.length;
  }
  replace(list) {
    this._write(Array.isArray(list) ? list : []);
  }
}

class SettingsStore {
  constructor(file, defaults) {
    this.file = file;
    this.defaults = defaults;
  }
  get() {
    const stored = readJson(this.file, {});
    return {
      ...this.defaults,
      ...stored,
      modelRoles: { ...this.defaults.modelRoles, ...(stored && stored.modelRoles) },
      transcribe: { ...this.defaults.transcribe, ...(stored && stored.transcribe) },
      semantic: { ...this.defaults.semantic, ...(stored && stored.semantic) },
      ocr: { ...this.defaults.ocr, ...(stored && stored.ocr) },
    };
  }
  set(patch) {
    const next = this.get();
    const p = patch || {};
    for (const k of Object.keys(p)) {
      if (k === 'modelRoles' && p.modelRoles && typeof p.modelRoles === 'object') {
        next.modelRoles = { ...next.modelRoles, ...p.modelRoles };
      } else if (['transcribe', 'semantic', 'ocr'].includes(k) && p[k] && typeof p[k] === 'object') {
        next[k] = { ...next[k], ...p[k] };
      } else {
        next[k] = p[k];
      }
    }
    writeJsonAtomic(this.file, next);
    return next;
  }
  replace(obj) {
    const o = { ...(obj || {}) };
    o.modelRoles = { ...this.defaults.modelRoles, ...((obj && obj.modelRoles) || {}) };
    o.transcribe = { ...this.defaults.transcribe, ...((obj && obj.transcribe) || {}) };
    o.semantic = { ...this.defaults.semantic, ...((obj && obj.semantic) || {}) };
    o.ocr = { ...this.defaults.ocr, ...((obj && obj.ocr) || {}) };
    writeJsonAtomic(this.file, { ...this.defaults, ...o });
  }
}

class ObjectStore {
  constructor(file) {
    this.file = file;
  }
  get() {
    const v = readJson(this.file, {});
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  set(obj) {
    writeJsonAtomic(this.file, obj || {});
  }
}

const DEFAULT_SETTINGS = {
  userName: '',
  assistantName: '阿秘',
  // v1.4.7：秘书头像（预设 id 或 custom + 相册裁切后的 256px JPEG data URL；随 settings.json 进入导出备份）
  assistantAvatar: 'seal',
  assistantAvatarData: '',
  shortcut: 'CommandOrControl+Shift+Space',
  autoLaunch: true,
  remindBefore: 15,
  briefTime: '08:30',
  autoMemory: true,
  // v1.5.0：消息发送时间戳（设置 → 通用）。关闭时不占位；开启后按 A/B 阈值与首条/跨天必显规则计算
  msgTimeShow: false,
  msgTimeHideMin: 1, // A 短间隔隐藏阈值：0–10 分钟，0=不隐藏
  msgTimeForceMin: 5, // B 强制显示上限：1–60 分钟，必须大于 A
  // v1.7.0：腾讯会议个人会议号（10 位数字；普通设置项，随 settings.json 进入导出备份）
  tencentPersonalMeeting: '',
  modelRoles: { chat: null, fast: null, smart: null },
  transcribe: { providerId: '', model: 'whisper-1' },
  // v1.3.0：语义检索（OpenAI 兼容 /embeddings；留空 providerId 即不启用）
  semantic: { providerId: '', model: '', threshold: 0.35 },
  // v1.3.0：图片识别兜底策略：auto=对话模型视觉优先，失败自动用本机离线 OCR；vision=仅视觉；system=仅本机 OCR
  // v1.9.0：本机 OCR 语言：auto=多语言自动判断；zh=简体中文（含英文）；ja=日语；ko=韩语；deva=天城文 / 印地语等
  ocr: { mode: 'auto', lang: 'auto' },
};

function createDb(dataDir) {
  ensureDir(dataDir);
  const chatsDir = path.join(dataDir, 'chats');
  ensureDir(chatsDir);

  const db = {
    dir: dataDir,
    chatsDir,
    settings: new SettingsStore(path.join(dataDir, 'settings.json'), DEFAULT_SETTINGS),
    providers: new Collection(path.join(dataDir, 'providers.json')),
    schedules: new Collection(path.join(dataDir, 'schedules.json')),
    todos: new Collection(path.join(dataDir, 'todos.json')),
    docs: new Collection(path.join(dataDir, 'docs.json')),
    meetings: new Collection(path.join(dataDir, 'meetings.json')),
    memories: new Collection(path.join(dataDir, 'memories.json')),
    contacts: new Collection(path.join(dataDir, 'contacts.json')),
    conversations: new Collection(path.join(dataDir, 'conversations.json')),
    fired: new ObjectStore(path.join(dataDir, 'fired.json')),
    snoozed: new ObjectStore(path.join(dataDir, 'snoozed.json')),
  };

  db.newId = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  db.chatPath = (id) => path.join(chatsDir, `${id}.json`);

  db.listConversations = () =>
    db.conversations
      .all()
      .slice()
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));

  db.getConversation = (id) => readJson(db.chatPath(id), null);

  db.saveConversation = (convo) => {
    if (!convo || !convo.id) return null;
    convo.updatedAt = new Date().toISOString();
    writeJsonAtomic(db.chatPath(convo.id), convo);
    const list = db.conversations.all();
    const i = list.findIndex((x) => x.id === convo.id);
    const meta = {
      id: convo.id,
      title: convo.title || '新对话',
      createdAt: convo.createdAt,
      updatedAt: convo.updatedAt,
      count: (convo.messages || []).length,
    };
    if (i < 0) list.push(meta);
    else list[i] = { ...list[i], ...meta };
    db.conversations.replace(list);
    return meta;
  };

  db.deleteConversation = (id) => {
    try {
      fs.rmSync(db.chatPath(id), { force: true });
    } catch {}
    db.conversations.replace(db.conversations.all().filter((x) => x.id !== id));
  };

  return db;
}

module.exports = { createDb, DEFAULT_SETTINGS, readJson, writeJsonAtomic };