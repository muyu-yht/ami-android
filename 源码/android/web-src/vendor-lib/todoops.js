'use strict';

// 待办写入与状态迁移：重复待办下一次生成、子任务清单规范化。主进程与对话操作共用。

const T = require('./timeutil');
const { TEXT_LIMITS } = require('./limits');

const TODO_REPEATS = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

function nowIso() {
  return new Date().toISOString();
}

function normalizeSubtasks(db, list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const raw of list.slice(0, TEXT_LIMITS.subtaskCount)) {
    if (raw == null) continue;
    const text = String(typeof raw === 'string' ? raw : raw.text || '').trim().slice(0, TEXT_LIMITS.subtaskText);
    if (!text) continue;
    out.push({
      id: raw && raw.id ? String(raw.id) : db.newId('st'),
      text,
      done: !!(raw && raw.done),
    });
  }
  return out;
}

function normalizeRepeat(v) {
  return TODO_REPEATS.includes(v) ? v : 'none';
}

function addTodo(db, data = {}) {
  const title = String(data.title || '').trim().slice(0, TEXT_LIMITS.todoTitle);
  if (!title) return null;
  const due = T.normalizeDT(data.due) || null;
  let repeat = normalizeRepeat(data.repeat);
  if (!due) repeat = 'none';
  const now = nowIso();
  const item = {
    id: db.newId('t'),
    title,
    due,
    priority: [1, 2, 3].includes(Number(data.priority)) ? Number(data.priority) : 2,
    done: false,
    doneAt: null,
    note: String(data.note || '').slice(0, TEXT_LIMITS.todoNote),
    source: String(data.source || '手动').slice(0, TEXT_LIMITS.todoSource),
    repeat,
    subtasks: normalizeSubtasks(db, data.subtasks),
    createdAt: now,
    updatedAt: now,
  };
  db.todos.add(item);
  return item;
}

/**
 * 更新待办。若把一个重复待办的 done 从 false 改为 true，且尚未生成过下一次，
 * 自动创建下一次（保留时分与子任务，子任务重置为未完成）。
 * 返回 { item, spawnedNext } 或 null。
 */
function updateTodo(db, id, data = {}) {
  const before = db.todos.find(id);
  if (!before) return null;
  const patch = {};
  if (data.title !== undefined) {
    const t = String(data.title).trim().slice(0, TEXT_LIMITS.todoTitle);
    if (t) patch.title = t;
  }
  if (data.due !== undefined) patch.due = T.normalizeDT(data.due) || null;
  if (data.priority !== undefined) {
    patch.priority = [1, 2, 3].includes(Number(data.priority)) ? Number(data.priority) : 2;
  }
  if (data.note !== undefined) patch.note = String(data.note).slice(0, TEXT_LIMITS.todoNote);
  if (data.repeat !== undefined) patch.repeat = normalizeRepeat(data.repeat);
  if (data.subtasks !== undefined) patch.subtasks = normalizeSubtasks(db, data.subtasks);
  if (data.done !== undefined) {
    patch.done = !!data.done;
    patch.doneAt = patch.done ? nowIso() : null;
  }

  const nextDue = patch.due !== undefined ? patch.due : before.due || null;
  const nextRepeat = patch.repeat !== undefined ? normalizeRepeat(patch.repeat) : normalizeRepeat(before.repeat);
  if (!nextDue) patch.repeat = 'none';
  else if (patch.repeat !== undefined) patch.repeat = nextRepeat;
  patch.updatedAt = nowIso();

  const updated = db.todos.update(id, patch);
  let spawnedNext = null;
  const becameDone = patch.done === true && !before.done;
  if (becameDone && updated && nextRepeat !== 'none' && updated.due) {
    const existingNext = before.generatedNextId ? db.todos.find(before.generatedNextId) : null;
    if (!existingNext) {
      const dueNext = T.nextTodoDue(updated.due, nextRepeat);
      if (dueNext) {
        const now = nowIso();
        spawnedNext = {
          id: db.newId('t'),
          title: updated.title,
          due: dueNext,
          priority: updated.priority || 2,
          done: false,
          doneAt: null,
          note: updated.note || '',
          source: '重复',
          repeat: nextRepeat,
          subtasks: (updated.subtasks || []).map((st) => ({
            id: db.newId('st'),
            text: st.text,
            done: false,
          })),
          repeatFromId: updated.id,
          createdAt: now,
          updatedAt: now,
        };
        db.todos.add(spawnedNext);
        const again = db.todos.update(updated.id, { generatedNextId: spawnedNext.id });
        if (again) return { item: again, spawnedNext };
      }
    }
  }
  return { item: updated, spawnedNext };
}

module.exports = { TODO_REPEATS, normalizeSubtasks, normalizeRepeat, addTodo, updateTodo };