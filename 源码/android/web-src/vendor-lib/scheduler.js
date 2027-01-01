'use strict';

// 定时检查：日程提醒（含全天与稍后提醒）、待办到期（含稍后提醒）、重要日子提前提醒、每日简报。触发后经 notify 弹系统通知，fired 去重。

const T = require('./timeutil');
const memorygov = require('./memorygov');

function createScheduler({ db, getBrief, notify, nowProvider }) {
  let timer = null;
  let startupTimer = null;

  function markFired(fired, key, nowMs) {
    fired[key] = nowMs;
    // 只保留最近 5 天，避免文件无限增长
    const cutoff = nowMs - 5 * 86400000;
    for (const k of Object.keys(fired)) {
      if (typeof fired[k] === 'number' && fired[k] < cutoff) delete fired[k];
    }
  }

  function briefMsOf(now, settings) {
    const parts = String(settings.briefTime || '08:30').split(':');
    const hh = Number(parts[0]);
    const mm = Number(parts[1]);
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      Number.isFinite(hh) ? hh : 8,
      Number.isFinite(mm) ? mm : 30,
      0,
      0
    ).getTime();
  }

  function check() {
    const now = nowProvider ? nowProvider() : new Date();
    const nowMs = now.getTime();
    const fired = db.fired.get();
    const snoozed = db.snoozed.get();
    let dirty = false;
    let snoozedDirty = false;

    // 清理 5 天前已过期的稍后提醒记录
    for (const k of Object.keys(snoozed)) {
      const until = snoozed[k] && T.parseLocalDT(snoozed[k].until);
      if (!until || until.getTime() < nowMs - 5 * 86400000) {
        delete snoozed[k];
        snoozedDirty = true;
      }
    }

    const settings = db.settings.get();
    const defaultBefore = Number(settings.remindBefore ?? 15);
    const briefAt = briefMsOf(now, settings);

    // 1) 日程提醒（全天日程在每日简报时间提醒；稍后提醒命中 snoozed 表）
    const todayStart = T.startOfDay(now);
    const horizon = new Date(todayStart.getTime() + 2 * 86400000);
    const occ = T.expandSchedules(db.schedules.all(), todayStart, horizon);
    for (const o of occ) {
      const snoozeKey = `schedule|${o.occKey}`;
      const sn = snoozed[snoozeKey];
      if (sn && T.parseLocalDT(sn.until)) {
        const untilMs = T.parseLocalDT(sn.until).getTime();
        if (nowMs >= untilMs && nowMs < untilMs + 10 * 60000) {
          const key = `snooze-sched|${o.occKey}|${sn.until}`;
          if (!fired[key]) {
            notify({
              title: '日程稍后提醒',
              body: `${o.start.slice(11, 16)} ${o.title}`,
              page: 'schedule',
            });
            markFired(fired, key, nowMs);
            dirty = true;
          }
        }
        continue;
      }

      if (o.allDay) {
        if (o.start.slice(0, 10) !== T.fmtDate(now)) continue;
        const beforeMin = o.remindBefore != null ? Number(o.remindBefore) : defaultBefore;
        if (beforeMin < 0) continue;
        if (nowMs >= briefAt) {
          const key = `sched-allday|${o.occKey}`;
          if (!fired[key]) {
            notify({ title: '全天日程', body: `今天：${o.title}`, page: 'schedule' });
            markFired(fired, key, nowMs);
            dirty = true;
          }
        }
        continue;
      }

      const beforeMin = o.remindBefore != null ? Number(o.remindBefore) : defaultBefore;
      if (beforeMin < 0) continue; // -1 表示不提醒
      const beforeMs = beforeMin * 60000;
      const remindAt = o.startMs - beforeMs;
      if (nowMs >= remindAt && nowMs < o.startMs + 60000) {
        const key = `sched|${o.occKey}|${beforeMs}`;
        if (!fired[key]) {
          notify({
            title: '日程提醒',
            body: `${o.start.slice(11, 16)} ${o.title}${beforeMin > 0 ? `（${beforeMin} 分钟后开始）` : '（现在开始）'}`,
            page: 'schedule',
          });
          markFired(fired, key, nowMs);
          dirty = true;
        }
      }
    }

    // 2) 待办到期提醒（命中 snoozed 时改为稍后提醒时间触发）
    for (const t of db.todos.all()) {
      if (t.done || !t.due) continue;
      const due = T.parseLocalDT(t.due);
      if (!due) continue;
      const dueMs = due.getTime();
      const snoozeKey = `todo|${t.id}|${t.due}`;
      const sn = snoozed[snoozeKey];
      if (sn && T.parseLocalDT(sn.until)) {
        const untilMs = T.parseLocalDT(sn.until).getTime();
        if (nowMs >= untilMs && nowMs < untilMs + 10 * 60000) {
          const key = `snooze-todo|${t.id}|${t.due}|${sn.until}`;
          if (!fired[key]) {
            notify({
              title: '待办稍后提醒',
              body: `${t.title}（${String(t.due).replace('T', ' ')} 截止）`,
              page: 'todo',
            });
            markFired(fired, key, nowMs);
            dirty = true;
          }
        }
        continue;
      }
      if (nowMs >= dueMs && nowMs < dueMs + 10 * 60000) {
        const key = `todo|${t.id}|${t.due}`;
        if (!fired[key]) {
          notify({
            title: '待办到期',
            body: `${t.title}（${String(t.due).replace('T', ' ')}）`,
            page: 'todo',
          });
          markFired(fired, key, nowMs);
          dirty = true;
        }
      }
    }

    // 3) 重要日子：提前 7 / 3 / 1 天与当天各提醒一次（过期记忆不提醒）
    const advanceDays = [7, 3, 1, 0];
    for (const raw of db.memories.all()) {
      const m = memorygov.normalizeMemory(raw);
      if (m.kind !== 'date' || !m.date || memorygov.isExpired(m, now)) continue;
      const days = T.daysUntilDate(m.date, now);
      if (days == null || !advanceDays.includes(days)) continue;
      const key = `date|${m.id}|${T.fmtDate(now)}|${days}`;
      if (!fired[key]) {
        notify({
          title: days === 0 ? '重要日子' : '重要日子提醒',
          body: days === 0 ? `今天是「${m.text}」` : `还有 ${days} 天是「${m.text}」（${m.date}）`,
          page: 'memory',
        });
        markFired(fired, key, nowMs);
        dirty = true;
      }
    }

    // 4) 每日简报
    if (nowMs >= briefAt) {
      const key = `brief|${T.fmtDate(now)}`;
      if (!fired[key]) {
        try {
          const b = getBrief();
          const bits = [];
          bits.push(`今日日程 ${b.stats.todayCount} 个`);
          bits.push(`待办 ${b.stats.openCount} 项${b.stats.overdueCount ? `（已逾期 ${b.stats.overdueCount} 项）` : ''}`);
          if (b.todaySchedules.length) {
            const first = b.todaySchedules[0];
            bits.push(`第一项：${first.allDay ? '全天' : first.start.slice(11, 16)} ${first.title}`);
          }
          notify({ title: '今日简报', body: bits.join(' · '), page: 'today' });
        } catch (e) {
          console.error('brief notify failed', e);
        }
        markFired(fired, key, nowMs);
        dirty = true;
      }

      // 5) v1.2.0 行动项跟进：每日简报时间对「来自会议纪要、未完成、24 小时内到期或已逾期」的行动项发一次汇总通知
      const followKey = `followup|${T.fmtDate(now)}`;
      if (!fired[followKey]) {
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
          notify({
            title: '行动项跟进',
            body: `${dueFollow.length} 项会议行动项待跟进：${names.join('、')}${dueFollow.length > 3 ? ' 等' : ''}`,
            page: 'todo',
          });
        }
        markFired(fired, followKey, nowMs);
        dirty = true;
      }
    }

    if (dirty) db.fired.set(fired);
    if (snoozedDirty) db.snoozed.set(snoozed);
  }

  function start() {
    if (timer) return;
    startupTimer = setTimeout(() => {
      startupTimer = null;
      try {
        check();
      } catch (e) {
        console.error('scheduler check failed', e);
      }
    }, 4000);
    timer = setInterval(() => {
      try {
        check();
      } catch (e) {
        console.error('scheduler check failed', e);
      }
    }, 20000);
  }

  function stop() {
    if (startupTimer) {
      clearTimeout(startupTimer);
      startupTimer = null;
    }
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  return { start, stop, check };
}

module.exports = { createScheduler };