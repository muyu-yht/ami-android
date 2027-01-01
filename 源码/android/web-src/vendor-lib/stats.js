'use strict';

// 工作统计与周报 / 月报数据摘要（只读本地数据，不联网、不编造）
const T = require('./timeutil');

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function addDays(d, n) {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
}

/** 周一作为一周起点 */
function mondayStart(d) {
  const s = startOfDay(d);
  const wd = s.getDay(); // 0 周日 .. 6 周六
  const diff = wd === 0 ? -6 : 1 - wd;
  return addDays(s, diff);
}

function toMs(v) {
  if (!v) return NaN;
  const d = v instanceof Date ? v : T.parseLocalDT(v);
  if (d) return d.getTime();
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? NaN : t;
}

function inRange(ms, fromMs, toMsV) {
  return Number.isFinite(ms) && ms >= fromMs && ms <= toMsV;
}

function pct(done, total) {
  if (!total) return null;
  return Math.round((done / total) * 100);
}

function createStats(db) {
  function rawData() {
    return {
      todos: db.todos.all(),
      schedules: db.schedules.all(),
      meetings: db.meetings.all(),
      docs: db.docs.all(),
      memories: db.memories.all(),
      conversations: db.conversations.all(),
    };
  }

  function countRange(data, fromMs, toMsV) {
    let todosCreated = 0;
    let todosDone = 0;
    for (const t of data.todos) {
      if (inRange(toMs(t.createdAt), fromMs, toMsV)) todosCreated++;
      if (t.done && inRange(toMs(t.doneAt), fromMs, toMsV)) todosDone++;
    }
    const schedules = T.expandSchedules(data.schedules, new Date(fromMs), new Date(toMsV)).length;
    let meetings = 0;
    for (const m of data.meetings) {
      const ms = toMs(m.date) || toMs(m.updatedAt) || toMs(m.createdAt);
      if (inRange(ms, fromMs, toMsV)) meetings++;
    }
    let docs = 0;
    for (const d of data.docs) {
      const ms = toMs(d.updatedAt) || toMs(d.createdAt);
      if (inRange(ms, fromMs, toMsV)) docs++;
    }
    let chats = 0;
    for (const c of data.conversations) {
      const ms = toMs(c.updatedAt) || toMs(c.createdAt);
      if (inRange(ms, fromMs, toMsV)) chats++;
    }
    return {
      fromMs,
      toMs: toMsV,
      todosCreated,
      todosDone,
      schedules,
      meetings,
      docs,
      chats,
    };
  }

  function computeStats(now = new Date()) {
    const data = rawData();
    const nowMs = now.getTime();
    const todayStart = startOfDay(now).getTime();
    const tomorrowStart = addDays(startOfDay(now), 1).getTime();

    // 近 12 周（含本周），按自然周（周一 ~ 周日）
    const thisMonday = mondayStart(now);
    const weeks = [];
    for (let k = 11; k >= 0; k--) {
      const ws = addDays(thisMonday, -7 * k);
      const we = addDays(ws, 7);
      const fromMs = ws.getTime();
      const toMsV = we.getTime() - 1;
      let created = 0;
      let completed = 0;
      for (const t of data.todos) {
        if (inRange(toMs(t.createdAt), fromMs, toMsV)) created++;
        if (t.done && inRange(toMs(t.doneAt), fromMs, toMsV)) completed++;
      }
      weeks.push({
        label: ws.getMonth() + 1 + '/' + ws.getDate(),
        startMs: fromMs,
        endMs: toMsV,
        created,
        completed,
        schedules: T.expandSchedules(data.schedules, ws, new Date(toMsV)).length,
      });
    }

    // 待办概览
    const todos = data.todos;
    const done = todos.filter((t) => t.done);
    const open = todos.filter((t) => !t.done);
    const overdue = open.filter((t) => t.due && toMs(t.due) < nowMs);
    const doing = open.length - overdue.length;
    const priorityCounts = [0, 0, 0];
    todos.forEach((t) => {
      const p = [1, 2, 3].includes(Number(t.priority)) ? Number(t.priority) : 2;
      priorityCounts[p - 1]++;
    });
    const actionTodos = todos.filter((t) => t.source === '纪要' || /^来自会议纪要/.test(String(t.note || '')));
    const actionDone = actionTodos.filter((t) => t.done).length;

    // 近 12 周日程按星期分布（周一 .. 周日）
    const w12Start = addDays(thisMonday, -7 * 11);
    const w12End = new Date(addDays(thisMonday, 7).getTime() - 1);
    const occ = T.expandSchedules(data.schedules, w12Start, w12End);
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    occ.forEach((o) => {
      const d = T.parseLocalDT(o.start);
      if (!d) return;
      const wd = d.getDay();
      weekdayCounts[wd === 0 ? 6 : wd - 1]++;
    });

    const w4Start = addDays(thisMonday, -7 * 3).getTime();
    const w12StartMs = w12Start.getTime();
    const weekEnd = w12End.getTime();
    const d7Start = startOfDay(addDays(now, -6)).getTime();
    const d30Start = startOfDay(addDays(now, -29)).getTime();

    return {
      generatedAt: new Date().toISOString(),
      nowMs,
      overview: {
        todosTotal: todos.length,
        todosDone: done.length,
        todosOpen: open.length,
        todosOverdue: overdue.length,
        todoRate: pct(done.length, todos.length),
        actionTotal: actionTodos.length,
        actionDone,
        actionRate: pct(actionDone, actionTodos.length),
        meetingsTotal: data.meetings.length,
        docsTotal: data.docs.length,
        memoriesTotal: data.memories.length,
        conversationsTotal: data.conversations.length,
      },
      weeks,
      weekdayCounts,
      priorityCounts,
      statusCounts: { done: done.length, doing: Math.max(0, doing), overdue: overdue.length },
      ranges: {
        w4: countRange(data, w4Start, nowMs),
        w12: countRange(data, w12StartMs, weekEnd),
        d7: countRange(data, d7Start, nowMs),
        d30: countRange(data, d30Start, nowMs),
      },
      today: {
        schedules: T.expandSchedules(data.schedules, new Date(todayStart), new Date(tomorrowStart - 1)).length,
        doneTodos: todos.filter((t) => t.done && inRange(toMs(t.doneAt), todayStart, tomorrowStart - 1)).length,
      },
    };
  }

  function buildReportDigest(period = 'week', now = new Date()) {
    const isMonth = period === 'month';
    const data = rawData();
    const stats = computeStats(now);
    const nowMs = now.getTime();
    const range = isMonth ? stats.ranges.d30 : stats.ranges.d7;
    const fromMs = range.fromMs;
    const toMsV = range.toMs;

    const doneTodos = data.todos
      .filter((t) => t.done && inRange(toMs(t.doneAt), fromMs, toMsV))
      .sort((a, b) => (toMs(b.doneAt) || 0) - (toMs(a.doneAt) || 0))
      .slice(0, 20)
      .map((t) => ({ title: t.title, doneAt: String(t.doneAt || '').slice(0, 10) }));

    const overdueTodos = data.todos
      .filter((t) => !t.done && t.due && toMs(t.due) < nowMs)
      .sort((a, b) => (toMs(a.due) || 0) - (toMs(b.due) || 0))
      .slice(0, 12)
      .map((t) => ({ title: t.title, due: String(t.due).replace('T', ' '), priority: t.priority || 2 }));

    const openTodos = data.todos.filter((t) => !t.done);
    const highOpen = openTodos.filter((t) => Number(t.priority) === 1).slice(0, 10).map((t) => t.title);

    const weekEnd = addDays(startOfDay(now), 8);
    const upcomingSchedules = T.expandSchedules(data.schedules, startOfDay(now), weekEnd)
      .slice(0, 12)
      .map((o) => ({
        title: o.title,
        start: String(o.start).replace('T', ' '),
        allDay: !!o.allDay,
      }));

    const meetings = data.meetings
      .filter((m) => inRange(toMs(m.date) || toMs(m.updatedAt) || toMs(m.createdAt), fromMs, toMsV))
      .slice(0, 10)
      .map((m) => ({
        title: m.title,
        date: m.date || '',
        actions: m.result && Array.isArray(m.result.actions) ? m.result.actions.length : 0,
      }));

    const docs = data.docs
      .filter((d) => inRange(toMs(d.updatedAt) || toMs(d.createdAt), fromMs, toMsV))
      .slice(0, 10)
      .map((d) => ({ title: d.title, updatedAt: String(d.updatedAt || '').slice(0, 10) }));

    const fmt = (d) => T.fmtDate(d);
    return {
      period: isMonth ? 'month' : 'week',
      periodLabel: isMonth ? '近 30 天' : '近 7 天',
      fromDate: fmt(new Date(fromMs)),
      toDate: fmt(now),
      range,
      overview: stats.overview,
      todoStats: {
        total: stats.overview.todosTotal,
        done: stats.overview.todosDone,
        open: stats.overview.todosOpen,
        overdue: stats.overview.todosOverdue,
        rate: stats.overview.todoRate,
      },
      actionTodos: { total: stats.overview.actionTotal, done: stats.overview.actionDone, rate: stats.overview.actionRate },
      doneTodos,
      overdueTodos,
      highOpen,
      upcomingSchedules,
      meetings,
      docs,
      recentWeeks: stats.weeks.slice(-4).map((w) => ({
        week: w.label,
        created: w.created,
        completed: w.completed,
        schedules: w.schedules,
      })),
      weekdayCounts: stats.weekdayCounts,
      priorityCounts: stats.priorityCounts,
    };
  }

  return { computeStats, buildReportDigest };
}

module.exports = { createStats, startOfDay, mondayStart };