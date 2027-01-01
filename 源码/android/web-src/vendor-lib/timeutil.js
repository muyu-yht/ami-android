'use strict';

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function parseLocalDT(s) {
  if (!s) return null;
  if (s instanceof Date) return Number.isNaN(s.getTime()) ? null : s;
  const m = String(s)
    .trim()
    .match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), 0, 0);
}

function fmtDT(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function fmtDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function addDays(d, n) {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
}

function nowText(now = new Date()) {
  return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${WEEKDAYS[now.getDay()]} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

function normalizeDT(v) {
  const d = parseLocalDT(v);
  return d ? fmtDT(d) : null;
}

// 把日程（含重复规则）展开到 [from, to] 区间内的每一次发生
function expandSchedules(list, from, to) {
  const out = [];
  const fromMs = from.getTime();
  const toMs = to.getTime();

  for (const s of list || []) {
    const sStart = parseLocalDT(s.start);
    if (!sStart) continue;
    const sEnd = parseLocalDT(s.end);
    const durMs = sEnd ? Math.max(0, sEnd.getTime() - sStart.getTime()) : 0;
    const rep = s.repeat || 'none';

    const push = (occStart) => {
      if (occStart.getTime() < fromMs || occStart.getTime() > toMs) return;
      const occEnd = durMs > 0 ? new Date(occStart.getTime() + durMs) : null;
      out.push({
        occKey: `${s.id}|${fmtDT(occStart)}`,
        id: s.id,
        title: s.title,
        note: s.note || '',
        allDay: !!s.allDay,
        repeat: rep,
        remindBefore: typeof s.remindBefore === 'number' ? s.remindBefore : null,
        start: fmtDT(occStart),
        end: occEnd ? fmtDT(occEnd) : null,
        startMs: occStart.getTime(),
        endMs: occEnd ? occEnd.getTime() : null,
      });
    };

    if (rep === 'none') {
      push(sStart);
      continue;
    }

    const begin = startOfDay(new Date(Math.max(fromMs, sStart.getTime())));
    const limit = startOfDay(to);
    let d = new Date(begin.getTime());
    while (d.getTime() <= limit.getTime()) {
      const occStart = new Date(
        d.getFullYear(),
        d.getMonth(),
        d.getDate(),
        sStart.getHours(),
        sStart.getMinutes(),
        0,
        0
      );
      if (occStart.getTime() >= sStart.getTime()) {
        const matched =
          rep === 'daily' ||
          (rep === 'weekly' && occStart.getDay() === sStart.getDay()) ||
          (rep === 'monthly' && occStart.getDate() === sStart.getDate()) ||
          (rep === 'yearly' &&
            occStart.getMonth() === sStart.getMonth() &&
            occStart.getDate() === sStart.getDate());
        if (matched) push(occStart);
      }
      d = addDays(d, 1);
    }
  }

  out.sort((a, b) => a.startMs - b.startMs);
  return out;
}

// 'MM-DD' 或 'YYYY-MM-DD' → 距离今天还有几天（下一次发生，0 = 今天）
function daysUntilDate(dateStr, now = new Date()) {
  const s = String(dateStr || '').trim();
  const today = startOfDay(now);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const d = new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0, 0);
    return Math.round((d.getTime() - today.getTime()) / 86400000);
  }
  m = s.match(/^(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const mm = +m[1];
    const dd = +m[2];
    let d = new Date(today.getFullYear(), mm - 1, dd, 0, 0, 0, 0);
    if (d.getTime() < today.getTime()) d = new Date(today.getFullYear() + 1, mm - 1, dd, 0, 0, 0, 0);
    return Math.round((d.getTime() - today.getTime()) / 86400000);
  }
  return null;
}

/** 重复待办完成后，计算下一次截止时间（保留当天时分；月底自动夹到当月最后一天） */
function nextTodoDue(due, repeat) {
  const d = parseLocalDT(due);
  if (!d) return null;
  const rep = String(repeat || 'none');
  if (rep === 'none') return null;
  if (rep === 'daily') return fmtDT(addDays(d, 1));
  if (rep === 'weekly') return fmtDT(addDays(d, 7));
  if (rep === 'monthly') {
    const day = d.getDate();
    const target = new Date(d.getFullYear(), d.getMonth() + 1, 1, d.getHours(), d.getMinutes(), 0, 0);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, lastDay));
    return fmtDT(target);
  }
  if (rep === 'yearly') {
    const target = new Date(d.getFullYear() + 1, d.getMonth(), 1, d.getHours(), d.getMinutes(), 0, 0);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(d.getDate(), lastDay));
    return fmtDT(target);
  }
  return null;
}

/** 以周一为一周起点 */
function startOfWeek(d) {
  const s = startOfDay(d);
  const wd = s.getDay();
  return addDays(s, wd === 0 ? -6 : 1 - wd);
}

module.exports = {
  WEEKDAYS,
  pad2,
  parseLocalDT,
  fmtDT,
  fmtDate,
  startOfDay,
  addDays,
  startOfWeek,
  nowText,
  normalizeDT,
  expandSchedules,
  daysUntilDate,
  nextTodoDue,
};