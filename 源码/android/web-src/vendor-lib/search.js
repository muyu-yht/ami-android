'use strict';

// 全局本地检索：统一检索日程、待办、文书、会议纪要、记忆与历史对话；同时为跨库问答提供带出处的资料片段。

const T = require('./timeutil');
const memorygov = require('./memorygov');

const TYPE_ORDER = ['todo', 'schedule', 'doc', 'meeting', 'memory', 'chat'];
const TYPE_LABEL = {
  todo: '待办',
  schedule: '日程',
  doc: '文书',
  meeting: '纪要',
  memory: '记忆',
  chat: '对话',
};
const PAGE = {
  todo: 'todo',
  schedule: 'schedule',
  doc: 'write',
  meeting: 'minutes',
  memory: 'memory',
  chat: 'chat',
};

const STOP_WORDS = [
  '帮我',
  '请问',
  '一下',
  '查一下',
  '找一下',
  '看看',
  '告诉我',
  '是什么',
  '有什么',
  '有哪些',
  '怎么样',
  '怎么回事',
  '上次',
  '之前',
  '以前',
  '关于',
  '我的',
  '我在',
  '我想',
  '我们',
  '哪些',
  '什么',
  '怎么',
  '哪里',
  '哪天',
  '是否',
  '有没有',
  '那个',
  '这个',
  '那个',
].sort((a, b) => b.length - a.length);

function norm(s) {
  return String(s == null ? '' : s).toLowerCase();
}

function stripStopWords(q) {
  let s = norm(q);
  for (const w of STOP_WORDS) s = s.split(w).join(' ');
  return s;
}

/** 从自然语言问题或关键词中提取检索词：空格/标点切分 + 长中文词补二元组 */
function deriveTerms(query) {
  const cleaned = stripStopWords(query).replace(/[\s\p{P}\p{S}]+/gu, ' ').trim();
  const isQuestion = cleaned.length >= 8 && /[的了吗呢什么怎么哪些哪次]|我|上次|之前|帮我/.test(cleaned);
  let q = cleaned;
  // 问句（如「我之前写的延期邮件说了什么」）按虚词再切一刀，避免整句被当成检索词、或混入无意义二元组
  if (isQuestion) {
    q = cleaned
      .split(/[的了吗呢啊吧呀我你他她它是在和与把被就给对从都也很还又请说写]+/)
      .filter(Boolean)
      .join(' ');
  }
  const out = new Set();
  const parts = q ? q.split(/\s+/).filter(Boolean) : [];
  for (const part of parts) {
    if (part.length < 2) continue;
    out.add(part);
    if (/^[\u3400-\u9fff]+$/.test(part) && part.length >= 3) {
      for (let i = 0; i < part.length - 1; i++) out.add(part.slice(i, i + 2));
    }
  }
  const whole = norm(query).trim();
  if (!isQuestion && whole.length >= 2 && whole.length <= 30) out.add(whole);
  return [...out].filter((t) => t.length >= 2).slice(0, 24);
}

function resultText(result) {
  if (!result) return '';
  if (typeof result === 'string') return result;
  const bits = [];
  if (result.summary) bits.push(String(result.summary));
  if (Array.isArray(result.topics)) {
    for (const t of result.topics) {
      if (!t) continue;
      const pts = Array.isArray(t.points) ? t.points.join('；') : '';
      bits.push(`${t.topic || ''}${pts ? '：' + pts : ''}`);
    }
  }
  if (Array.isArray(result.decisions) && result.decisions.length) bits.push('决议：' + result.decisions.join('；'));
  if (Array.isArray(result.actions) && result.actions.length) {
    bits.push(
      '行动项：' +
        result.actions
          .map((a) => `${a.owner || ''}${a.owner ? ' ' : ''}${a.title || a.name || ''}${a.due ? '（' + a.due + '）' : ''}`)
          .join('；')
    );
  }
  return bits.join('\n');
}

function yn(v) {
  return v ? '已完成' : '未完成';
}

/** 把本地数据摊平成统一记录 */
function collectRecords(db) {
  const out = [];

  for (const t of db.todos.all()) {
    const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
    const subText = subs.map((s) => `${s.done ? '✓' : '○'} ${s.text}`).join('；');
    out.push({
      type: 'todo',
      id: t.id,
      title: t.title || '',
      body: [t.title, t.note, subText, t.source].filter(Boolean).join('\n'),
      date: t.due || t.createdAt || '',
      meta: `${t.due ? '截止 ' + String(t.due).replace('T', ' ') : '无截止时间'} · ${yn(t.done)}`,
    });
  }

  for (const s of db.schedules.all()) {
    const repeatLabel = { daily: '每天', weekly: '每周', monthly: '每月', yearly: '每年' }[s.repeat] || '';
    out.push({
      type: 'schedule',
      id: s.id,
      title: s.title || '',
      body: [s.title, s.note].filter(Boolean).join('\n'),
      date: s.start || s.createdAt || '',
      meta: `${String(s.start || '').replace('T', ' ')}${repeatLabel ? ' · ' + repeatLabel : ''}`,
    });
  }

  for (const d of db.docs.all()) {
    out.push({
      type: 'doc',
      id: d.id,
      title: d.title || '未命名文书',
      body: String(d.content || ''),
      date: d.updatedAt || d.createdAt || '',
      meta: `文书 · ${String(d.content || '').length} 字`,
    });
  }

  for (const m of db.meetings.all()) {
    out.push({
      type: 'meeting',
      id: m.id,
      title: m.title || '未命名会议',
      body: [m.title, m.attendees, m.raw, resultText(m.result)].filter(Boolean).join('\n'),
      date: m.date || m.updatedAt || m.createdAt || '',
      meta: `会议纪要${m.attendees ? ' · ' + m.attendees : ''}`,
    });
  }

  for (const m of db.memories.all()) {
    const mm = memorygov.normalizeMemory(m);
    if (memorygov.isExpired(mm)) continue;
    out.push({
      type: 'memory',
      id: mm.id,
      title: mm.text,
      body: [mm.text, memorygov.KIND_LABEL[mm.kind] || '记忆', mm.date || ''].filter(Boolean).join('\n'),
      date: mm.updatedAt || mm.createdAt || '',
      meta: `${memorygov.KIND_LABEL[mm.kind] || '记忆'}${mm.date ? ' · ' + mm.date : ''}${mm.pinned ? ' · 置顶' : ''}`,
    });
  }

  for (const meta of db.conversations.all()) {
    const detail = db.getConversation(meta.id);
    const msgs = (detail && Array.isArray(detail.messages) && detail.messages) || [];
    const transcript = msgs
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
      .map((m) => `${m.role === 'user' ? '我' : '助手'}：${String(m.content)}`)
      .join('\n');
    out.push({
      type: 'chat',
      id: meta.id,
      title: meta.title || '新对话',
      body: [meta.title, transcript].filter(Boolean).join('\n'),
      date: meta.updatedAt || meta.createdAt || '',
      meta: `对话 · ${Math.max(0, msgs.length)} 条消息`,
    });
  }

  return out;
}

function scoreRecord(rec, terms, rawQuery) {
  const title = norm(rec.title);
  const body = norm(rec.body);
  const q = norm(rawQuery).trim();
  let score = 0;
  let matched = 0;
  if (q && title.includes(q)) score += 18;
  if (q && body.includes(q)) score += 8;
  for (const term of terms) {
    const inTitle = title.split(term).length - 1;
    const inBody = body.split(term).length - 1;
    if (inTitle || inBody) matched += 1;
    score += inTitle * (6 + Math.min(4, term.length)) + Math.min(4, inBody) * (2 + Math.min(3, term.length));
  }
  return { score, matched };
}

function makeSnippet(rec, terms) {
  const raw = String(rec.body || rec.title || '').replace(/\r/g, '');
  const flat = raw.replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const lower = flat.toLowerCase();
  let first = -1;
  for (const term of terms) {
    const i = lower.indexOf(term);
    if (i >= 0 && (first < 0 || i < first)) first = i;
  }
  const maxLen = 150;
  if (flat.length <= maxLen) return flat;
  if (first < 0) return flat.slice(0, maxLen) + '…';
  const start = Math.max(0, first - 46);
  const end = Math.min(flat.length, start + maxLen);
  return (start > 0 ? '…' : '') + flat.slice(start, end) + (end < flat.length ? '…' : '');
}

function clipFlat(text, maxLen = 150) {
  const flat = String(text || '').replace(/\r/g, '').replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  if (flat.length <= maxLen) return flat;
  return flat.slice(0, maxLen - 1) + '…';
}

function keyOfRec(rec) {
  return rec.type + ':' + rec.id;
}

function searchLibrary(db, query, opts = {}) {
  const q = String(query == null ? '' : query).trim();
  const type = opts.type && TYPE_ORDER.includes(opts.type) ? opts.type : '';
  const terms = deriveTerms(q);
  const semActive = !!opts.semanticScores && typeof opts.semanticScores.get === 'function';
  const base = { ok: true, query: q, terms, total: 0, items: [], groups: [], semanticUsed: semActive };
  if (!q) return base;
  const records = collectRecords(db).filter((r) => (type ? r.type === type : true));
  let scored = [];
  for (const rec of records) {
    const sc = scoreRecord(rec, terms, q);
    if (!sc.score || !sc.matched) continue;
    scored.push({ rec, score: sc.score, matched: sc.matched });
  }
  if (semActive) {
    // 混合检索：关键词命中保留原分，并叠加最高语义相似度 × 30；纯语义命中（关键词 0 命中）也进入结果
    const kwKeys = new Set(scored.map((x) => keyOfRec(x.rec)));
    const merged = scored.map((x) => {
      const sem = opts.semanticScores.get(keyOfRec(x.rec));
      return {
        rec: x.rec,
        score: x.score + (sem ? sem.sim * 30 : 0),
        matched: x.matched,
        semantic: !!sem,
        semanticSim: sem ? sem.sim : 0,
        semanticSnippet: sem ? sem.snippet : '',
      };
    });
    if (opts.semanticScores.size > 0) {
      for (const rec of records) {
        const key = keyOfRec(rec);
        if (kwKeys.has(key)) continue;
        const sem = opts.semanticScores.get(key);
        if (!sem) continue;
        merged.push({
          rec,
          score: sem.sim * 30,
          matched: 0,
          semantic: true,
          semanticSim: sem.sim,
          semanticSnippet: sem.snippet || '',
        });
      }
    }
    merged.sort((a, b) => b.score - a.score || String(b.rec.date || '').localeCompare(String(a.rec.date || '')));
    scored = merged;
  } else {
    scored.sort((a, b) => b.score - a.score || String(b.rec.date || '').localeCompare(String(a.rec.date || '')));
  }
  const limited = scored.slice(0, 120);
  const items = limited.map(({ rec, score, matched, semantic, semanticSim, semanticSnippet }) => ({
    type: rec.type,
    typeLabel: TYPE_LABEL[rec.type],
    id: rec.id,
    title: rec.title,
    snippet: semantic && !matched ? clipFlat(semanticSnippet) : makeSnippet(rec, terms),
    date: rec.date ? String(rec.date).slice(0, 16).replace('T', ' ') : '',
    meta: rec.meta || '',
    page: PAGE[rec.type],
    score,
    ...(semantic ? { semantic: true, semanticSim: Number((semanticSim || 0).toFixed(3)) } : {}),
  }));
  const groups = [];
  for (const tp of TYPE_ORDER) {
    const arr = items.filter((x) => x.type === tp);
    if (arr.length) groups.push({ type: tp, label: TYPE_LABEL[tp], count: arr.length, items: arr });
  }
  return { ...base, total: items.length, items, groups };
}

/** 组装给模型的资料片段；返回 hits 用于展示出处（编号从 1 开始） */
function buildQuestionContext(db, question, opts = {}) {
  const limit = Number.isFinite(Number(opts.limit)) ? Math.max(1, Number(opts.limit)) : 6;
  const res = searchLibrary(db, question, {
    semanticScores: opts.semanticScores,
  });
  const hits = [];
  const seen = new Set();
  const pushHit = (item, queryTerm) => {
    const key = item.type + ':' + item.id;
    if (seen.has(key) || hits.length >= limit) return;
    seen.add(key);
    hits.push({
      index: hits.length + 1,
      type: item.type,
      typeLabel: item.typeLabel || TYPE_LABEL[item.type] || '资料',
      id: item.id,
      title: item.title,
      snippet: item.snippet,
      date: item.date || '',
      meta: item.meta || '',
      page: PAGE[item.type] || 'todo',
      queryTerm: queryTerm || '',
    });
  };
  for (const item of res.items) pushHit(item, '');
  // 检索命中不足时，优先补充置顶与问题相关的长期记忆，保证问答有基本背景
  if (hits.length < limit) {
    const mems = memorygov.selectForContext(db.memories.all(), question, { limit: 6 });
    for (const m of mems) {
      pushHit(
        {
          type: 'memory',
          typeLabel: TYPE_LABEL.memory,
          id: m.id,
          title: m.text,
          snippet: m.text,
          date: m.date || '',
          meta: `${memorygov.KIND_LABEL[m.kind] || '记忆'}${m.pinned ? ' · 置顶' : ''}`,
          page: 'memory',
        },
        ''
      );
    }
  }
  return { query: String(question || '').trim(), terms: res.terms, hits, total: res.total };
}

function formatHitContext(hits) {
  if (!hits || !hits.length) return '（本地资料中没有检索到直接相关的内容）';
  return hits
    .map((h) => `[${h.index}] 类型：${h.typeLabel}｜标题：${h.title}｜日期：${h.date || '未知'}\n内容：${h.snippet}`)
    .join('\n\n');
}

module.exports = {
  TYPE_ORDER,
  TYPE_LABEL,
  PAGE,
  collectRecords,
  deriveTerms,
  searchLibrary,
  buildQuestionContext,
  formatHitContext,
};