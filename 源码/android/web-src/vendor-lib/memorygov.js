'use strict';

// 记忆治理：过期判定 / 重复检测 / 合并 / 对话上下文选取。纯函数，便于单测。

const T = require('./timeutil');

const KINDS = ['preference', 'fact', 'contact', 'date'];
const KIND_LABEL = { preference: '偏好', fact: '事实', contact: '联系人', date: '重要日期' };

function normalizeDatePortable(s) {
  const m = String(s == null ? '' : s).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  return `${m[1]}-${T.pad2(+m[2])}-${T.pad2(+m[3])}`;
}

function normalizeDateField(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
    const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    return `${m[1]}-${T.pad2(+m[2])}-${T.pad2(+m[3])}`;
  }
  if (/^\d{1,2}-\d{1,2}$/.test(s)) {
    const m = s.match(/^(\d{1,2})-(\d{1,2})$/);
    return `${T.pad2(+m[1])}-${T.pad2(+m[2])}`;
  }
  return null;
}

/** 旧数据字段补全；不修改原对象 */
function normalizeMemory(m) {
  const src = m && typeof m === 'object' ? m : {};
  const createdAt = String(src.createdAt || '');
  const rawExp = String(src.expiresAt || '').trim();
  return {
    ...src,
    id: src.id || '',
    kind: KINDS.includes(src.kind) ? src.kind : 'fact',
    text: String(src.text || ''),
    date: src.date ? String(src.date) : null,
    pinned: !!src.pinned,
    expiresAt: /^\d{4}-\d{1,2}-\d{1,2}$/.test(rawExp) ? normalizeDatePortable(rawExp) : null,
    source: src.source === 'chat' || src.source === 'manual' ? src.source : src.source ? String(src.source) : 'manual',
    createdAt,
    updatedAt: String(src.updatedAt || createdAt),
  };
}

function normalizeDatePortable(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  return `${m[1]}-${T.pad2(+m[2])}-${T.pad2(+m[3])}`;
}

/** 过期日当天仍有效；从次日 00:00 起视为过期 */
function isExpired(m, now = new Date()) {
  const exp = normalizeDatePortable(m && m.expiresAt);
  if (!exp) return false;
  return exp < T.fmtDate(now);
}

function normalizeText(s) {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/^(用户|本人)/g, '')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function bigrams(s) {
  const out = [];
  if (s.length <= 1) return s ? [s] : [];
  for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
  return out;
}

/** 保守相似度：归一后完全相同=1；否则用字符二元组 Dice 系数 */
function similarity(a, b) {
  const x = normalizeText(a);
  const y = normalizeText(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const bx = bigrams(x);
  const by = bigrams(y);
  if (!bx.length || !by.length) return 0;
  const map = new Map();
  for (const g of bx) map.set(g, (map.get(g) || 0) + 1);
  let hit = 0;
  for (const g of by) {
    const n = map.get(g) || 0;
    if (n > 0) {
      hit++;
      map.set(g, n - 1);
    }
  }
  return (2 * hit) / (bx.length + by.length);
}

function pickKeeper(group) {
  return group
    .slice()
    .sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (b.text.length !== a.text.length) return b.text.length - a.text.length;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    })[0];
}

/**
 * 查找重复/近似重复记忆。只在同一 kind 内比较。
 * 返回 [{ keepId, removeIds, mergedText, kind, items, reasons }]
 */
function findDuplicateGroups(list, opts = {}) {
  const threshold = Number.isFinite(Number(opts.threshold)) ? Number(opts.threshold) : 0.82;
  const all = (Array.isArray(list) ? list : []).map(normalizeMemory).filter((m) => m.id && m.text.trim());
  const groups = [];
  const used = new Set();
  for (let i = 0; i < all.length; i++) {
    if (used.has(all[i].id)) continue;
    const group = [all[i]];
    for (let j = i + 1; j < all.length; j++) {
      if (used.has(all[j].id)) continue;
      if (all[j].kind !== all[i].kind) continue;
      if (similarity(all[i].text, all[j].text) >= threshold) {
        group.push(all[j]);
        used.add(all[j].id);
      }
    }
    if (group.length >= 2) {
      used.add(all[i].id);
      const keeper = pickKeeper(group);
      const longest = group.slice().sort((a, b) => b.text.length - a.text.length)[0];
      const dateItem = group.find((x) => x.date);
      const expItem = group.find((x) => x.expiresAt);
      const sorted = group.slice().sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
      groups.push({
        keepId: keeper.id,
        removeIds: group.filter((x) => x.id !== keeper.id).map((x) => x.id),
        mergedText: longest.text,
        mergedDate: keeper.date || (dateItem && dateItem.date) || null,
        mergedExpiresAt: keeper.expiresAt || (expItem && expItem.expiresAt) || null,
        pinned: group.some((x) => x.pinned),
        kind: keeper.kind,
        items: sorted,
      });
    }
  }
  return groups;
}

/** 用于对话上下文的记忆选择：置顶必选，其次与问题相关的，再按最近更新补足 */
function queryTerms(query) {
  const q = String(query == null ? '' : query).toLowerCase();
  const parts = q
    .split(/[\s,，。、；;:：!?！？()（）【】\[\]"“”'‘’<>《》/\\|]+/)
    .map((x) => x.trim())
    .filter((x) => x.length >= 2);
  const terms = new Set(parts);
  for (const p of parts) {
    if (/^[\u3400-\u9fff]+$/.test(p) && p.length >= 3) {
      for (let i = 0; i < p.length - 1; i++) terms.add(p.slice(i, i + 2));
    }
  }
  if (q.trim().length >= 2 && q.trim().length <= 24) terms.add(q.trim());
  return [...terms].slice(0, 24);
}

function selectForContext(list, query, opts = {}) {
  const limit = Number.isFinite(Number(opts.limit)) ? Math.max(1, Number(opts.limit)) : 16;
  const now = opts.now || new Date();
  const active = (Array.isArray(list) ? list : [])
    .map(normalizeMemory)
    .filter((m) => m.text.trim() && !isExpired(m, now));
  const terms = queryTerms(query);
  const pinned = active.filter((m) => m.pinned).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const rest = active.filter((m) => !m.pinned);
  const score = (m) => {
    if (!terms.length) return 0;
    const t = m.text.toLowerCase();
    let s = 0;
    for (const term of terms) {
      if (t.includes(term)) s += Math.min(4, term.length);
    }
    return s;
  };
  const matched = rest
    .map((m) => ({ m, s: score(m) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || String(b.m.updatedAt || '').localeCompare(String(a.m.updatedAt || '')))
    .map((x) => x.m);
  const recent = rest
    .slice()
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  const out = [];
  const seen = new Set();
  for (const arr of [pinned, matched, recent]) {
    for (const m of arr) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      out.push(m);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

module.exports = {
  KINDS,
  KIND_LABEL,
  normalizeMemory,
  normalizeExpiresAt: normalizeDatePortable,
  normalizeDateField,
  isExpired,
  normalizeText,
  similarity,
  findDuplicateGroups,
  queryTerms,
  selectForContext,
};