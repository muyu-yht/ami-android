'use strict';

// 「阿秘」的大脑：人设 prompt、模型角色解析、指令解析（新建 + 受控修改/删除）、记忆提取、今日简报、本地资料问答

const { chatCompletion } = require('./llm');
const { decryptSecret } = require('./secrets');
const T = require('./timeutil');
const memorygov = require('./memorygov');
const todoops = require('./todoops');
const { TEXT_LIMITS } = require('./limits');
const searchLib = require('./search');

const ROLE_FALLBACK = {
  chat: ['chat', 'smart', 'fast'],
  fast: ['fast', 'chat', 'smart'],
  smart: ['smart', 'chat', 'fast'],
};

const MEMORY_KINDS = ['preference', 'fact', 'contact', 'date'];
const PRIORITY_LABEL = { 1: '高', 2: '中', 3: '低' };
const REPEAT_LABEL = { none: '不重复', daily: '每天', weekly: '每周', monthly: '每月', yearly: '每年' };

function findBalanced(s, openIdx) {
  const open = s[openIdx];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = openIdx; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') {
      inStr = true;
      continue;
    }
    if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return s.slice(openIdx, i + 1);
    }
  }
  return null;
}

function extractJson(text) {
  if (!text) return null;
  const s = String(text)
    .replace(/^\s*```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  const tries = [s];
  for (const opener of ['{', '[']) {
    const i = s.indexOf(opener);
    if (i >= 0) {
      const seg = findBalanced(s, i);
      if (seg) tries.push(seg);
    }
  }
  for (const t of tries) {
    try {
      return JSON.parse(t);
    } catch {}
  }
  return null;
}

function normalizeDateStr(v) {
  const s = String(v || '').trim();
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s) || /^\d{1,2}-\d{1,2}$/.test(s)) return memorygov.normalizeDateField(s) || s;
  return null;
}

function createAgent({ db }) {
  function withKey(provider) {
    return { ...provider, apiKey: decryptSecret(provider.apiKeyEnc) };
  }

  function resolveRole(role) {
    const settings = db.settings.get();
    const order = ROLE_FALLBACK[role] || ROLE_FALLBACK.chat;
    const providers = db.providers.all();
    for (const r of order) {
      const sel = settings.modelRoles && settings.modelRoles[r];
      if (!sel || !sel.providerId || !sel.model) continue;
      const p = providers.find((x) => x.id === sel.providerId);
      if (p) {
        return {
          roleUsed: r,
          model: sel.model,
          provider: withKey(p),
          providerId: p.id,
          providerName: p.name,
        };
      }
    }
    return null;
  }

  async function callRole(role, messages, opts = {}) {
    const r = resolveRole(role);
    if (!r) {
      const err = new Error('未接入模型：请先到「设置 → 模型接入」添加服务商并分配模型');
      err.code = 'NO_PROVIDER';
      throw err;
    }
    const res = await chatCompletion(r.provider, r.model, { ...opts, messages });
    return { ...res, providerName: r.providerName, model: r.model };
  }

  // ---------- 上下文与系统提示 ----------

  function buildContextDigest(now = new Date(), query = '') {
    const out = [];
    const todayStart = T.startOfDay(now);
    const todayEnd = new Date(todayStart.getTime() + 86400000 - 1);

    const occ = T.expandSchedules(db.schedules.all(), todayStart, todayEnd);
    if (occ.length) out.push('今日日程：' + occ.map((o) => `${o.allDay ? '全天' : o.start.slice(11, 16)} ${o.title}`).join('；'));
    else out.push('今日暂无日程。');

    const openTodos = db.todos.all().filter((t) => !t.done);
    const horizon = new Date(todayStart.getTime() + 3 * 86400000);
    const soon = openTodos
      .filter((t) => !t.due || T.parseLocalDT(t.due) <= horizon)
      .sort((a, b) => {
        const da = a.due ? T.parseLocalDT(a.due).getTime() : Infinity;
        const dbb = b.due ? T.parseLocalDT(b.due).getTime() : Infinity;
        return da - dbb;
      })
      .slice(0, 6);
    if (soon.length) {
      out.push(
        '近期待办：' +
          soon.map((t) => `${t.title}${t.due ? `（${String(t.due).replace('T', ' ')} 截止）` : ''}`).join('；')
      );
    }

    const mems = memorygov.selectForContext(db.memories.all(), query, { limit: 16, now });
    if (mems.length) {
      out.push('长期记忆：' + mems.map((m) => `${m.pinned ? '[置顶] ' : ''}${m.text}`).join('；'));
    }

    if (query) {
      const qc = searchLib.buildQuestionContext(db, query, { limit: 5 });
      if (qc.hits.length) {
        out.push('本地资料摘录（回答时若引用请标注编号，如 [1]）：\n' + searchLib.formatHitContext(qc.hits));
      }
    }
    return out.join('\n');
  }

  function buildChatSystem(query = '') {
    const s = db.settings.get();
    const assistantName = s.assistantName || '阿秘';
    const now = new Date();
    const lines = [];
    lines.push(`你是「${assistantName}」，${s.userName ? `用户「${s.userName}」` : '用户'}的私人 AI 秘书。`);
    if (assistantName !== '阿秘') {
      lines.push(`用户习惯叫你「${assistantName}」：需要自称或署名时用这个名字，但不必每句都带，保持自然。`);
    }
    lines.push('你的职业榜样是顶级高管秘书：守时、准确、简洁、有分寸、提前预判。');
    lines.push('行为准则：');
    lines.push('1. 先给结论，再给必要细节；不寒暄、不说空话。');
    lines.push('2. 回答时结合下方「当前情形」与「本地资料摘录」中真实的日程、待办、记忆、文书与纪要，不编造不存在的数据；引用资料时用 [1] 这样的编号标明出处。');
    lines.push('3. 不知道就直说；涉及对外发送、删除、付款等动作，先提醒用户确认。');
    lines.push('4. 默认用中文回答，除非用户要求其他语言。');
    lines.push(`当前时间：${T.nowText(now)}。`);
    const ctx = buildContextDigest(now, query);
    if (ctx) lines.push('', '【当前情形】', ctx);
    return lines.join('\n');
  }

  // ---------- 指令解析：新建待办/日程/记忆，以及受控修改已有事项 ----------

  function buildCommandSnapshot(now) {
    const lines = [];
    const todos = db.todos
      .all()
      .slice()
      .sort((a, b) => {
        if (!!a.done !== !!b.done) return a.done ? 1 : -1;
        const da = a.due ? T.parseLocalDT(a.due).getTime() : Infinity;
        const dbb = b.due ? T.parseLocalDT(b.due).getTime() : Infinity;
        return da - dbb;
      })
      .slice(0, 80);
    if (todos.length) {
      lines.push('【可操作待办】');
      for (const t of todos) {
        lines.push(
          `id=${t.id} | 标题=${t.title} | 截止=${t.due || '无'} | 优先级=${PRIORITY_LABEL[t.priority] || '中'} | 状态=${
            t.done ? '已完成' : '未完成'
          } | 重复=${REPEAT_LABEL[t.repeat] || '不重复'}`
        );
      }
    }
    const schedules = db.schedules
      .all()
      .slice()
      .sort((a, b) => String(b.start || '').localeCompare(String(a.start || '')))
      .slice(0, 80);
    if (schedules.length) {
      lines.push('【可操作日程】');
      for (const s of schedules) {
        lines.push(
          `id=${s.id} | 标题=${s.title} | 开始=${s.start || '无'} | 结束=${s.end || '无'} | 全天=${s.allDay ? '是' : '否'} | 重复=${
            REPEAT_LABEL[s.repeat] || '不重复'
          } | 备注=${String(s.note || '').slice(0, 60)}`
        );
      }
    }
    const memories = db.memories
      .all()
      .map(memorygov.normalizeMemory)
      .filter((m) => m.text && !memorygov.isExpired(m, now))
      .slice(-80);
    if (memories.length) {
      lines.push('【可操作记忆】');
      for (const m of memories) {
        lines.push(
          `id=${m.id} | 类型=${memorygov.KIND_LABEL[m.kind] || '事实'} | 内容=${m.text} | 日期=${m.date || '无'} | 有效期至=${
            m.expiresAt || '长期'
          }`
        );
      }
    }
    return lines.join('\n') || '（当前没有可操作的待办、日程或记忆）';
  }

  function intentSystem(now, mode = 'create') {
    const assistantName = db.settings.get().assistantName || '阿秘';
    const isCommand = mode === 'command';
    const lines = [];
    lines.push('【指令解析器】');
    lines.push(`现在时间：${T.nowText(now)}。`);
    lines.push(`你是「${assistantName}」秘书助手的指令解析器。判断用户的话里是否包含要记入系统的新事项，或者要对已有事项做的修改。`);
    lines.push('只输出严格 JSON（不要解释、不要 markdown 代码块）。');
    if (!isCommand) {
      lines.push('格式：{"items":[]}');
    } else {
      lines.push('格式：{"items":[],"ops":[]}');
    }
    lines.push('items 每个元素只能是以下三种之一：');
    lines.push('- {"type":"todo","title":"事项","due":"YYYY-MM-DD HH:mm" 或 null,"priority":1,"note":"","repeat":"none|daily|weekly|monthly|yearly"}   priority：1 高 / 2 中 / 3 低');
    lines.push('- {"type":"schedule","title":"事项","start":"YYYY-MM-DD HH:mm","end":null 或 "YYYY-MM-DD HH:mm","note":"","remindBefore":15}');
    lines.push('- {"type":"memory","kind":"preference|fact|contact|date","text":"内容","date":null 或 "MM-DD"}');
    lines.push('规则：');
    lines.push('1. 普通闲聊、提问、知识问答 → 输出空列表；');
    lines.push('2. 时间必须结合“现在时间”换算成绝对日期；没说时间的待办 due 为 null；无法确定日期时间的安排不要输出 schedule；');
    lines.push('3. “提醒我…要做某事” → todo；有明确日期时间点的会议/约会/安排 → schedule；明确要求“记住…”或透露值得长期记住的个人信息 → memory；');
    lines.push('4. 只提取明确表达的内容，不臆测。');
    if (isCommand) {
      lines.push('5. 只有在用户明确要求“新建/记一下/提醒我/记住/安排”时才放进 items；如果是在查询、完成、修改、延期、删除已有事项，只能用 ops，不要重复新建。');
      lines.push('ops 每个元素必须是以下之一，id 必须原样取自下方清单，不确定或找不到匹配项时不要输出该 op：');
      lines.push('- {"action":"complete_todo","id":"t_xxx"}');
      lines.push('- {"action":"update_todo","id":"t_xxx","title":"可选","due":"YYYY-MM-DD HH:mm 可选","priority":1,"note":"可选"}');
      lines.push('- {"action":"delete_todo","id":"t_xxx"}');
      lines.push('- {"action":"update_schedule","id":"s_xxx","title":"可选","start":"YYYY-MM-DD HH:mm 可选","end":"可选","note":"可选","remindBefore":15}');
      lines.push('- {"action":"delete_schedule","id":"s_xxx"}');
      lines.push('- {"action":"update_memory","id":"m_xxx","text":"可选","kind":"可选","date":"可选"}');
      lines.push('- {"action":"delete_memory","id":"m_xxx"}');
      lines.push('6. 修改日程时要同时给出修改后的 start（或 end）；重复日程改时间会影响整个重复系列。');
      lines.push('7. 删除类 op 会交给用户在界面上二次确认，你只需要给出目标 id。');
      lines.push('');
      lines.push(buildCommandSnapshot(now));
    }
    return lines.join('\n');
  }

  function sanitizeTodo(it) {
    const todo = todoops.addTodo(db, {
      title: it.title,
      due: it.due,
      priority: it.priority,
      note: it.note,
      repeat: it.repeat,
      source: '对话',
    });
    return todo;
  }

  function sanitizeSchedule(it) {
    const title = String(it.title || '').trim().slice(0, TEXT_LIMITS.scheduleTitle);
    const start = T.normalizeDT(it.start);
    if (!title || !start) return null;
    const schedule = {
      id: db.newId('s'),
      title,
      start,
      end: T.normalizeDT(it.end) || null,
      allDay: !!it.allDay,
      repeat: 'none',
      remindBefore: Number.isFinite(Number(it.remindBefore)) ? Number(it.remindBefore) : 15,
      note: String(it.note || '').slice(0, TEXT_LIMITS.scheduleNote),
      createdAt: new Date().toISOString(),
    };
    db.schedules.add(schedule);
    return schedule;
  }

  function sanitizeMemory(it) {
    const text = String(it.text || '').trim().slice(0, TEXT_LIMITS.memoryText);
    if (!text) return null;
    const kind = MEMORY_KINDS.includes(it.kind) ? it.kind : 'fact';
    const now = new Date().toISOString();
    const memory = {
      id: db.newId('m'),
      kind,
      text,
      date: kind === 'date' ? normalizeDateStr(it.date) : null,
      pinned: false,
      expiresAt: null,
      source: 'chat',
      createdAt: now,
      updatedAt: now,
    };
    db.memories.add(memory);
    return memory;
  }

  function formatChangedLine(change) {
    const dueText = change.due ? `，截止 ${String(change.due).replace('T', ' ')}` : '';
    const startText = change.start ? `，开始 ${String(change.start).replace('T', ' ')}` : '';
    return `${change.action}${change.typeLabel}「${change.title}」${dueText}${startText}`;
  }

  function applyOp(op, out) {
    if (!op || typeof op !== 'object') return;
    const action = String(op.action || '').trim();
    const id = String(op.id || '').trim();
    if (!action || !id) return;

    if (action === 'complete_todo' || action === 'update_todo') {
      const before = db.todos.find(id);
      if (!before) return;
      const patch = {};
      if (action === 'complete_todo') {
        patch.done = true;
      } else {
        if (op.title !== undefined && String(op.title).trim()) patch.title = op.title;
        if (Object.prototype.hasOwnProperty.call(op, 'due')) {
          if (op.due === null || op.due === '') patch.due = null;
          else {
            const nd = T.normalizeDT(op.due);
            if (nd) patch.due = nd;
          }
        }
        if (op.priority !== undefined && [1, 2, 3].includes(Number(op.priority))) patch.priority = Number(op.priority);
        if (op.note !== undefined) patch.note = op.note;
        if (op.done !== undefined) patch.done = !!op.done;
      }
      if (!Object.keys(patch).length) return;
      const res = todoops.updateTodo(db, id, patch);
      if (!res) return;
      const change = {
        type: 'todo',
        typeLabel: '待办',
        action: action === 'complete_todo' ? '已完成' : '已更新',
        id,
        title: res.item.title,
        due: action === 'update_todo' && res.item.due ? res.item.due : null,
      };
      if (res.spawnedNext) change.spawnedNext = { id: res.spawnedNext.id, title: res.spawnedNext.title, due: res.spawnedNext.due };
      out.changed.push(change);
      return;
    }

    if (action === 'update_schedule') {
      const before = db.schedules.find(id);
      if (!before) return;
      const patch = {};
      if (op.title !== undefined && String(op.title).trim()) patch.title = String(op.title).trim().slice(0, TEXT_LIMITS.scheduleTitle);
      if (op.start !== undefined) {
        const ns = T.normalizeDT(op.start);
        if (ns) patch.start = ns;
      }
      if (op.end !== undefined) {
        if (op.end === null || op.end === '') patch.end = null;
        else {
          const ne = T.normalizeDT(op.end);
          if (ne) patch.end = ne;
        }
      }
      if (op.note !== undefined) patch.note = String(op.note).slice(0, TEXT_LIMITS.scheduleNote);
      if (op.remindBefore !== undefined && Number.isFinite(Number(op.remindBefore))) patch.remindBefore = Number(op.remindBefore);
      if (!Object.keys(patch).length) return;
      const updated = db.schedules.update(id, patch);
      if (!updated) return;
      out.changed.push({
        type: 'schedule',
        typeLabel: '日程',
        action: '已更新',
        id,
        title: updated.title,
        start: updated.start,
      });
      return;
    }

    if (action === 'update_memory') {
      const before = db.memories.find(id);
      if (!before) return;
      const patch = {};
      if (op.text !== undefined && String(op.text).trim()) patch.text = String(op.text).trim().slice(0, TEXT_LIMITS.memoryText);
      if (op.kind !== undefined && MEMORY_KINDS.includes(op.kind)) patch.kind = op.kind;
      if (op.date !== undefined) patch.date = normalizeDateStr(op.date);
      if (op.expiresAt !== undefined) patch.expiresAt = op.expiresAt ? memorygov.normalizeExpiresAt(op.expiresAt) : null;
      if (!Object.keys(patch).length) return;
      if (patch.kind && patch.kind !== 'date') patch.date = null;
      patch.updatedAt = new Date().toISOString();
      const updated = db.memories.update(id, patch);
      if (!updated) return;
      out.changed.push({
        type: 'memory',
        typeLabel: '记忆',
        action: '已更新',
        id,
        title: updated.text,
      });
      return;
    }

    if (action === 'delete_todo' || action === 'delete_schedule' || action === 'delete_memory') {
      const type = action === 'delete_todo' ? 'todo' : action === 'delete_schedule' ? 'schedule' : 'memory';
      const typeLabel = { todo: '待办', schedule: '日程', memory: '记忆' }[type];
      const target = type === 'todo' ? db.todos.find(id) : type === 'schedule' ? db.schedules.find(id) : db.memories.find(id);
      if (!target) return;
      out.pending.push({
        action,
        id,
        type,
        typeLabel,
        title: String(target.title || target.text || '未命名').slice(0, 80),
      });
    }
  }

  function executeOps(ops = []) {
    const deleted = [];
    for (const op of Array.isArray(ops) ? ops : []) {
      if (!op || typeof op !== 'object') continue;
      const action = String(op.action || '').trim();
      const id = String(op.id || '').trim();
      if (!id) continue;
      if (action === 'delete_todo') {
        const t = db.todos.find(id);
        if (!t) continue;
        db.todos.remove(id);
        deleted.push({ type: 'todo', typeLabel: '待办', id, title: t.title });
      } else if (action === 'delete_schedule') {
        const s = db.schedules.find(id);
        if (!s) continue;
        db.schedules.remove(id);
        deleted.push({ type: 'schedule', typeLabel: '日程', id, title: s.title });
      } else if (action === 'delete_memory') {
        const m = db.memories.find(id);
        if (!m) continue;
        db.memories.remove(id);
        deleted.push({ type: 'memory', typeLabel: '记忆', id, title: m.text || '未命名记忆' });
      }
    }
    return { ok: true, deleted };
  }

  async function runIntent(text, opts = {}) {
    const mode = opts && opts.mode === 'command' ? 'command' : 'create';
    const now = new Date();
    let out;
    try {
      out = await callRole(
        'fast',
        [
          { role: 'system', content: intentSystem(now, mode) },
          { role: 'user', content: String(text || '') },
        ],
        { maxTokens: mode === 'command' ? 1400 : 800, temperature: 0.1 }
      );
    } catch (e) {
      if (e.code === 'NO_PROVIDER') return { ok: false, code: 'NO_PROVIDER', created: [], changed: [], pending: [] };
      return { ok: false, error: e.userMessage || e.message || String(e), created: [], changed: [], pending: [] };
    }

    const obj = extractJson(out.content);
    const items = Array.isArray(obj) ? obj : obj && Array.isArray(obj.items) ? obj.items : [];
    const ops = mode === 'command' && obj && Array.isArray(obj.ops) ? obj.ops : [];
    const created = [];
    for (const it of items) {
      if (!it || typeof it !== 'object') continue;
      if (it.type === 'todo') {
        const t = sanitizeTodo(it);
        if (t) created.push({ type: 'todo', id: t.id, title: t.title, due: t.due, priority: t.priority, repeat: t.repeat });
      } else if (it.type === 'schedule') {
        const s = sanitizeSchedule(it);
        if (s) created.push({ type: 'schedule', id: s.id, title: s.title, start: s.start, end: s.end });
      } else if (it.type === 'memory') {
        const m = sanitizeMemory(it);
        if (m) created.push({ type: 'memory', id: m.id, text: m.text, kind: m.kind });
      }
    }
    const outOps = { changed: [], pending: [] };
    for (const op of ops) applyOp(op, outOps);
    return { ok: true, created, changed: outOps.changed, pending: outOps.pending };
  }

  // ---------- 记忆提取（对话结束后静默调用） ----------

  const MEMORY_SYSTEM = `【记忆提取】
从下面的对话中，提取用户值得长期记住的信息：个人偏好（preference）、常用事实（fact）、联系人与人物信息（contact）、重要日期（date，如生日、纪念日）。
只输出严格 JSON 数组，不要解释、不要 markdown：
[{"kind":"preference|fact|contact|date","text":"……","date":null 或 "MM-DD"}]
要求：没有可记的就输出 []；每条 text 自足、简短（不超过 60 字）、用第三人称陈述（如“用户喜欢简短直接的汇报”）；不要记录一次性事务（如“明天要开会”）。`;

  async function extractMemories(history) {
    const exists = resolveRole('fast') || resolveRole('chat');
    if (!exists) return { ok: false, added: [] };
    const payload = (history || [])
      .slice(-6)
      .map((m) => `${m.role === 'user' ? '用户' : '助手'}：${m.content}`)
      .join('\n');
    let out;
    try {
      out = await callRole(
        'fast',
        [
          { role: 'system', content: MEMORY_SYSTEM },
          { role: 'user', content: payload },
        ],
        { maxTokens: 500, temperature: 0.1 }
      );
    } catch {
      return { ok: false, added: [] };
    }
    const arr = extractJson(out.content);
    const list = Array.isArray(arr) ? arr : [];
    const now = new Date();
    const seen = new Set(
      db.memories
        .all()
        .map(memorygov.normalizeMemory)
        .filter((m) => !memorygov.isExpired(m, now))
        .map((m) => memorygov.normalizeText(m.text))
        .filter(Boolean)
    );
    const added = [];
    for (const it of list) {
      if (!it || !it.text) continue;
      const text = String(it.text).trim().slice(0, TEXT_LIMITS.memoryText);
      const key = memorygov.normalizeText(text);
      if (!text || !key || seen.has(key)) continue;
      seen.add(key);
      const kind = MEMORY_KINDS.includes(it.kind) ? it.kind : 'fact';
      const iso = new Date().toISOString();
      const memory = {
        id: db.newId('m'),
        kind,
        text,
        date: kind === 'date' ? normalizeDateStr(it.date) : null,
        pinned: false,
        expiresAt: null,
        source: 'chat',
        createdAt: iso,
        updatedAt: iso,
      };
      db.memories.add(memory);
      added.push(memory);
    }
    return { ok: true, added };
  }

  // ---------- 图片理解（v1.2.0：把图片转为图文消息交给当前对话模型） ----------

  const IMAGE_SYSTEM = `【图片理解】
你是「阿秘」秘书，正在帮用户识别图片内容。
要求：
1. 先完整提取图片中可辨认的文字（保留标题、列表、表格等结构，用 Markdown 表达）；
2. 如果用户给了额外指令（如总结、提炼待办、改写），在提取文字之后按要求处理；
3. 看不清或不确定的地方明确标注「[看不清]」，不要编造；
4. 纯照片 / 截图没有文字时，客观描述画面要点。`;

  async function analyzeImage({ mediaType = 'image/png', data = '', prompt = '', filename = '' } = {}) {
    const b64 = String(data || '').trim();
    if (!b64) return { ok: false, code: 'EMPTY', error: '图片内容为空' };
    const r = resolveRole('chat');
    if (!r) return { ok: false, code: 'NO_PROVIDER', error: '未接入模型：请先到「设置 → 模型接入」添加服务商并分配对话模型' };
    const extra = String(prompt || '').trim().slice(0, 2000);
    const userPrompt =
      (extra ? `用户指令：${extra}\n\n` : '') +
      (filename ? `图片文件名：${filename}\n\n` : '') +
      '请处理这张图片：先提取图片中的文字，再按上面的指令输出。';
    let out;
    try {
      out = await callRole(
        'chat',
        [
          { role: 'system', content: IMAGE_SYSTEM },
          {
            role: 'user',
            content: [
              { type: 'text', text: userPrompt },
              { type: 'image', mediaType, data: b64 },
            ],
          },
        ],
        { maxTokens: 2000, temperature: 0.2, timeoutMs: 120000 }
      );
    } catch (e) {
      const raw = e.userMessage || e.message || String(e);
      const looksUnsupported =
        e.code === 'NO_PROVIDER' ||
        /(image|vision|visual|multimodal|image_url|图片|视觉|多模态|unsupported|not support|不支持|invalid.*content|content.*type)/i.test(raw) ||
        [400, 404, 415, 422].includes(Number(e.status));
      return {
        ok: false,
        code: e.code || null,
        error: looksUnsupported
          ? `当前对话模型（${r.model}）可能不支持图片理解，请在「设置 → 模型分档」把对话模型换成支持视觉的模型后重试。\n原始错误：${raw}`
          : raw,
      };
    }
    const text = String(out.content || '').trim();
    if (!text) return { ok: false, code: 'EMPTY', error: '模型没有返回图片识别结果' };
    return { ok: true, text, model: out.model, providerName: out.providerName };
  }

  // ---------- 本地资料问答（跨库检索 + 带出处回答，不写入数据库） ----------

  const ANSWER_SYSTEM = `【本地资料问答】
你是「阿秘」秘书的本地资料问答助手。只能依据给定的「本地资料摘录」和「当前情形」回答用户问题，不得编造未提供的数据、日期、人名或文书内容。
要求：
1. 先给直接结论，再列出必要依据；
2. 引用资料时在句末标注对应编号，如 [1]；不要引用不存在的编号；
3. 如果本地资料没有直接依据，明确说“本地资料里没有找到直接相关内容”，可以再给出不带事实断言的建议；
4. 用中文简洁回答，必要时用列表。`;

  async function answerFromLibrary(question, opts = {}) {
    const q = String(question || '').trim();
    if (!q) return { ok: false, code: 'EMPTY', error: '请先输入问题' };
    const now = new Date();
    const ctx = searchLib.buildQuestionContext(db, q, { limit: 6, semanticScores: opts.semanticScores });
    const digest = buildContextDigest(now, '');
    const userContent = [
      `问题：${q}`,
      '',
      '【本地资料摘录】',
      searchLib.formatHitContext(ctx.hits),
      '',
      '【当前情形】',
      digest,
    ].join('\n');
    let out;
    try {
      out = await callRole(
        'chat',
        [
          { role: 'system', content: ANSWER_SYSTEM },
          { role: 'user', content: userContent },
        ],
        { maxTokens: 1600, temperature: 0.2 }
      );
    } catch (e) {
      return {
        ok: false,
        code: e.code || null,
        error: e.userMessage || e.message || String(e),
        sources: ctx.hits,
      };
    }
    const answer = String(out.content || '').trim();
    if (!answer) return { ok: false, code: 'EMPTY', error: '模型返回为空', sources: ctx.hits };
    return { ok: true, answer, sources: ctx.hits, model: out.model, providerName: out.providerName };
  }

  // ---------- 思维导图大纲（把回答 / 纪要 / 文书提炼成树形结构） ----------

  const OUTLINE_SYSTEM = `【思维导图大纲】
你是顶级秘书，需要把一段内容提炼成便于汇报的思维导图大纲。
只输出严格 JSON（不要 markdown 代码块、不要任何解释），格式：
{"title":"中心主题（不超过 16 字）","children":[{"text":"一级分支","children":[{"text":"要点","children":[]}]}]}
要求：
1. 最多 4 层；一级分支 3–6 个；全文节点不超过 40 个；
2. 每个节点 text 不超过 18 字，用简洁名词短语，不要整句；
3. 只依据原文，不编造；中心主题优先使用给定标题；
4. 同级要点按重要程度排序。`;

  async function generateOutline({ title = '', text = '' } = {}) {
    const clean = String(text || '').trim().slice(0, 8000);
    if (!clean) return { ok: false, code: 'EMPTY', error: '内容为空，无法生成导图' };
    let out;
    try {
      out = await callRole(
        'fast',
        [
          { role: 'system', content: OUTLINE_SYSTEM },
          { role: 'user', content: `标题：${String(title || '').trim() || '（未指定）'}\n\n内容：\n${clean}` },
        ],
        { maxTokens: 1800, temperature: 0.2 }
      );
    } catch (e) {
      return { ok: false, code: e.code || null, error: e.userMessage || e.message || String(e) };
    }
    const obj = extractJson(out.content);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, code: 'BAD_FORMAT', error: '模型未返回有效的导图大纲' };
    }
    return { ok: true, outline: obj, model: out.model, providerName: out.providerName };
  }

  // ---------- 工作周报 / 月报（基于本地真实统计摘要起草） ----------

  function reportSystem(period) {
    const isMonth = period === 'month';
    return `【${isMonth ? '工作月报' : '工作周报'}】
你是顶级秘书，正在为老板撰写${isMonth ? '月度' : '周度'}工作汇报。只依据给定的本地数据统计撰写，不得编造未提供的数字、事项或人员。
输出 Markdown，结构固定：
# ${isMonth ? '月度工作汇报' : '本周工作汇报'}
## 一、总体概览
（3–4 条要点，包含关键数字：新增 / 完成待办、会议纪要、文书、日程等）
## 二、完成事项
（只列数据中给出的已完成事项；没有就写“本阶段暂无已完成的待办”）
## 三、未完成与风险
（列出逾期 / 未完成与临近截止事项；没有就如实说明）
## 四、${isMonth ? '下月' : '下周'}重点建议
（2–4 条可执行建议，紧扣上面的风险与未完成事项）
要求：正式、简洁、先结论；可用列表、加粗与简单表格；不要客套话。`;
  }

  async function generateReport({ period = 'week', digest } = {}) {
    const p = period === 'month' ? 'month' : 'week';
    let user = '';
    try {
      user = JSON.stringify(digest || {}, null, 2);
    } catch {
      user = String(digest || '');
    }
    if (user.length > 9000) user = user.slice(0, 9000) + '\n…（已截断）';
    let out;
    try {
      out = await callRole(
        'smart',
        [
          { role: 'system', content: reportSystem(p) },
          { role: 'user', content: `以下是本地统计与事项摘要（JSON）：\n${user}` },
        ],
        { maxTokens: 1800, temperature: 0.3 }
      );
    } catch (e) {
      return { ok: false, code: e.code || null, error: e.userMessage || e.message || String(e) };
    }
    const content = String(out.content || '').trim();
    if (!content) return { ok: false, code: 'EMPTY', error: '模型返回为空' };
    return { ok: true, content, model: out.model, providerName: out.providerName };
  }

  // ---------- 今日简报 ----------

  function getBrief(now = new Date()) {
    const todayStart = T.startOfDay(now);
    const tomorrowStart = T.addDays(todayStart, 1);
    const todayEnd = new Date(tomorrowStart.getTime() - 1);
    const allSchedules = db.schedules.all();

    const todaySchedules = T.expandSchedules(allSchedules, todayStart, todayEnd);
    const upcomingSchedules = T.expandSchedules(
      allSchedules,
      tomorrowStart,
      new Date(T.addDays(tomorrowStart, 7).getTime() - 1)
    ).slice(0, 8);

    const todos = db.todos.all();
    const open = todos.filter((t) => !t.done);
    const byDue = (a, b) => T.parseLocalDT(a.due).getTime() - T.parseLocalDT(b.due).getTime();
    const overdueTodos = open.filter((t) => t.due && T.parseLocalDT(t.due) < now).sort(byDue);
    const todayTodos = open
      .filter((t) => t.due && T.parseLocalDT(t.due) >= now && T.parseLocalDT(t.due) <= todayEnd)
      .sort(byDue);
    const restTodos = open
      .filter((t) => !t.due || T.parseLocalDT(t.due) > todayEnd)
      .sort((a, b) => {
        const da = a.due ? T.parseLocalDT(a.due).getTime() : Infinity;
        const dbb = b.due ? T.parseLocalDT(b.due).getTime() : Infinity;
        return da - dbb;
      })
      .slice(0, 6);

    const importantDates = db.memories
      .all()
      .map(memorygov.normalizeMemory)
      .filter((m) => m.kind === 'date' && m.date && !memorygov.isExpired(m, now))
      .map((m) => ({ ...m, daysUntil: T.daysUntilDate(m.date, now) }))
      .filter((x) => x.daysUntil != null && x.daysUntil >= 0 && x.daysUntil <= 30)
      .sort((a, b) => a.daysUntil - b.daysUntil);

    const doneToday = todos.filter(
      (t) => t.done && t.doneAt && T.parseLocalDT(t.doneAt) && T.parseLocalDT(t.doneAt) >= todayStart
    ).length;

    // v1.2.0 行动项跟进：来自会议纪要、未完成，且 24 小时内到期或已逾期
    const followUpLimit = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const followUpTodos = open
      .filter((t) => t.followUp && t.due && T.parseLocalDT(t.due) && T.parseLocalDT(t.due) <= followUpLimit)
      .sort(byDue);

    return {
      now: now.getTime(),
      todaySchedules,
      upcomingSchedules,
      overdueTodos,
      todayTodos,
      restTodos,
      followUpTodos,
      importantDates,
      stats: {
        todayCount: todaySchedules.length,
        openCount: open.length,
        overdueCount: overdueTodos.length,
        doneToday,
      },
    };
  }

  return {
    resolveRole,
    callRole,
    buildChatSystem,
    buildContextDigest,
    runIntent,
    executeOps,
    extractMemories,
    answerFromLibrary,
    analyzeImage,
    generateOutline,
    generateReport,
    getBrief,
  };
}

module.exports = { createAgent, extractJson, MEMORY_KINDS };