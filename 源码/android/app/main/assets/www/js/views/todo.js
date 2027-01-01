/* 阿秘 · 待办（分级分组 / 重复待办 / 子任务 / 稍后提醒；v1.1.0） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var PRIO_LABEL = { 1: '高', 2: '中', 3: '低' };
  var REPEAT_LABEL = { none: '', daily: '每天', weekly: '每周', monthly: '每月', yearly: '每年' };
  var REPEAT_OPTS = [
    ['none', '不重复'],
    ['daily', '每天'],
    ['weekly', '每周'],
    ['monthly', '每月'],
    ['yearly', '每年']
  ];
  var MAX_TODO_TITLE = 120;
  var MAX_TODO_NOTE = 10000;

  function pad2(n) {
    return D.pad2(n);
  }

  function shortDT(s) {
    var d = D.parseDT(s);
    if (!d) return String(s || '');
    return D.dayLabel(d) + ' ' + D.clock(d);
  }

  function dueText(due, done) {
    var overdue = due && !done && due.getTime() < Date.now();
    return (overdue ? '已逾期 · ' : '') + D.dayLabel(due) + ' ' + D.clock(due);
  }

  function repeatOptions(cur) {
    return REPEAT_OPTS.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === (cur || 'none') ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('');
  }

  function prioOptions(cur) {
    return [1, 2, 3]
      .map(function (p) {
        return '<option value="' + p + '"' + (Number(cur) === p ? ' selected' : '') + '>' + PRIO_LABEL[p] + '</option>';
      })
      .join('');
  }

  function snoozeLabel(sn) {
    if (!sn || !sn.until) return '';
    var d = D.parseDT(sn.until);
    if (!d) return '';
    var today = D.dateKey(new Date());
    return '稍后提醒 ' + (D.dateKey(d) === today ? D.clock(d) : D.shortDate(d) + ' ' + D.clock(d));
  }

  function todoHtml(t, snoozed) {
    var due = t.due ? D.parseDT(t.due) : null;
    var tags = '';
    if (due && !t.done) {
      tags += '<span class="tag ' + (due.getTime() < Date.now() ? 'accent' : '') + '">' + esc(dueText(due, t.done)) + '</span>';
    }
    if (t.repeat && t.repeat !== 'none' && REPEAT_LABEL[t.repeat]) {
      tags += '<span class="tag jade">' + REPEAT_LABEL[t.repeat] + '</span>';
    }
    if (t.priority === 1) tags += '<span class="tag accent">高优先级</span>';
    else if (t.priority === 3) tags += '<span class="tag">低优先级</span>';
    if (t.followUp) tags += '<span class="tag gold">行动项跟进</span>';
    if (t.source && t.source !== '手动') tags += '<span class="tag">' + esc(t.source) + '</span>';
    var sn = snoozed && !t.done ? snoozed['todo|' + t.id + '|' + (t.due || '')] : null;
    var snLabel = snoozeLabel(sn);
    if (snLabel) tags += '<span class="tag gold">' + esc(snLabel) + '</span>';
    if (t.done && t.doneAt) {
      var da = new Date(t.doneAt);
      if (!isNaN(da.getTime())) tags += '<span class="tag jade">完成于 ' + esc(D.shortDate(da) + ' ' + D.clock(da)) + '</span>';
    }

    var subs = Array.isArray(t.subtasks) ? t.subtasks : [];
    var subDone = subs.filter(function (s) { return s.done; }).length;
    var subtasksHtml = '';
    if (subs.length) {
      if (!t.done) tags += '<span class="tag">子任务 ' + subDone + '/' + subs.length + '</span>';
      subtasksHtml =
        '<div class="subtask-list' +
        (t.done ? ' muted' : '') +
        '">' +
        subs
          .map(function (st) {
            return (
              '<div class="subtask-row' +
              (st.done ? ' done' : '') +
              '"><button class="subtask-check' +
              (st.done ? ' on' : '') +
              '" data-act="subtask" data-sid="' +
              esc(st.id) +
              '" title="' +
              (st.done ? '标记未完成' : '标记完成') +
              '">' +
              icon('check', 11) +
              '</button><span class="subtask-text">' +
              esc(st.text) +
              '</span></div>'
            );
          })
          .join('') +
        '</div>';
    }

    return (
      '<div class="todo-row' +
      (t.done ? ' done' : '') +
      '" data-id="' +
      t.id +
      '">' +
      '<button class="todo-check' +
      (t.done ? ' on' : '') +
      '" data-act="toggle" title="' +
      (t.done ? '标记未完成' : '标记完成') +
      '">' +
      icon('check', 13) +
      '</button>' +
      '<div class="todo-main"><div class="todo-title">' +
      esc(t.title) +
      '</div>' +
      (tags ? '<div class="todo-meta">' + tags + '</div>' : '') +
      subtasksHtml +
      (t.note
        ? '<div class="s-note-wrap"><div class="s-note s-note-clamp">' +
          esc(t.note) +
          '</div><button class="s-note-toggle" type="button" data-act="note-toggle" aria-expanded="false" hidden>展开全部</button></div>'
        : '') +
      '</div>' +
      '<div class="row-actions">' +
      (!t.done
        ? '<button class="icon-btn" data-act="snooze" title="稍后提醒">' + icon('clock', 15) + '</button>'
        : '') +
      '<button class="icon-btn" data-act="edit" title="编辑">' +
      icon('edit', 15) +
      '</button>' +
      '<button class="icon-btn danger" data-act="del" title="删除">' +
      icon('trash', 15) +
      '</button>' +
      '</div></div>'
    );
  }

  function openTodoModal(t, el) {
    var isEdit = !!(t && t.id);
    var subs = (t && Array.isArray(t.subtasks) ? t.subtasks : []).map(function (s) {
      return { id: s.id, text: s.text, done: !!s.done };
    });
    var bodyHtml =
      '<div class="field"><label>待办内容</label><input id="etTitle" class="input" maxlength="120" value="' +
      esc(t ? t.title : '') +
      '" placeholder="要做什么？" /></div>' +
      '<div class="two-col">' +
      '<div class="field"><label>截止时间（可选）</label><input id="etDue" type="datetime-local" class="input" value="' +
      esc(t && t.due ? t.due : '') +
      '" /></div>' +
      '<div class="field"><label>优先级</label><select id="etPrio" class="select">' +
      prioOptions(t ? t.priority : 2) +
      '</select></div>' +
      '</div>' +
      '<div class="field"><label>重复（需要设置截止时间）</label><select id="etRepeat" class="select">' +
      repeatOptions(t ? t.repeat : 'none') +
      '</select></div>' +
      '<div class="field"><label>子任务清单（可选）</label>' +
      '<div class="subtask-editor"><div id="etSubList"></div>' +
      '<div class="subtask-add-row"><input id="etSubNew" class="input sm" placeholder="添加一个子任务，回车确认" maxlength="120" autocomplete="off" />' +
      '<button type="button" class="btn ghost sm" id="etSubAdd">' +
      icon('plus', 13) +
      ' 添加</button></div></div></div>' +
      '<div class="field"><label>备注（可选）</label><textarea id="etNote" class="textarea" rows="2" placeholder="补充说明、链接、代码片段…">' +
      esc(t ? t.note || '' : '') +
      '</textarea><div id="etNoteHint" class="f-hint char-hint" aria-live="polite"></div></div>';

    D.showModal({
      title: isEdit ? '编辑待办' : '新建待办',
      bodyHtml: bodyHtml,
      footerHtml: '<button class="btn ghost" data-act="cancel">取消</button><button class="btn primary" data-act="save">保存</button>',
      onMount: function (card, close) {
        var listBox = card.querySelector('#etSubList');
        var newInput = card.querySelector('#etSubNew');
        function renderSubs() {
          if (!subs.length) {
            listBox.innerHTML = '<div class="subtask-empty">还没有子任务</div>';
            return;
          }
          listBox.innerHTML = subs
            .map(function (s, idx) {
              return (
                '<div class="subtask-edit-row" data-sidx="' +
                idx +
                '"><input type="checkbox" ' +
                (s.done ? 'checked' : '') +
                ' class="subtask-edit-check" />' +
                '<input class="input sm subtask-edit-text" value="' +
                esc(s.text) +
                '" maxlength="120" />' +
                '<button type="button" class="icon-btn danger" data-del-sub title="移除">' +
                icon('x', 13) +
                '</button></div>'
              );
            })
            .join('');
          D.$$('.subtask-edit-row', listBox).forEach(function (row) {
            var idx = Number(row.getAttribute('data-sidx'));
            var chk = row.querySelector('.subtask-edit-check');
            var txt = row.querySelector('.subtask-edit-text');
            var del = row.querySelector('[data-del-sub]');
            chk.addEventListener('change', function () {
              subs[idx].done = chk.checked;
            });
            txt.addEventListener('input', function () {
              subs[idx].text = txt.value;
            });
            del.addEventListener('click', function () {
              subs.splice(idx, 1);
              renderSubs();
            });
          });
        }
        function addSub() {
          var v = newInput.value.trim();
          if (!v) return;
          subs.push({ id: 'st_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: v, done: false });
          newInput.value = '';
          renderSubs();
          newInput.focus();
        }
        card.querySelector('#etSubAdd').addEventListener('click', addSub);
        newInput.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            addSub();
          }
        });
        renderSubs();
        var noteEl = card.querySelector('#etNote');
        var noteLimit = D.bindCharLimit(noteEl, card.querySelector('#etNoteHint'), MAX_TODO_NOTE, { action: '保存' });

        card.querySelector('[data-act="cancel"]').addEventListener('click', close);
        card.querySelector('[data-act="save"]').addEventListener('click', async function () {
          var title = card.querySelector('#etTitle').value.trim();
          if (!title) {
            D.toast('请填写待办内容', 'warn');
            return;
          }
          var noteSt = noteLimit.check();
          if (!noteSt.ok) {
            D.toast('备注最多 ' + MAX_TODO_NOTE + ' 字，已超出 ' + noteSt.over + ' 字，请删减后再保存', 'warn', 3000);
            noteEl.focus();
            return;
          }
          var due = card.querySelector('#etDue').value || null;
          var repeat = card.querySelector('#etRepeat').value || 'none';
          if (repeat !== 'none' && !due) {
            D.toast('重复待办需要设置截止时间', 'warn');
            return;
          }
          var payload = {
            title: title,
            due: due,
            priority: Number(card.querySelector('#etPrio').value),
            repeat: repeat,
            note: noteEl.value.trim(),
            subtasks: subs
              .map(function (s) {
                return { id: s.id, text: String(s.text || '').trim(), done: !!s.done };
              })
              .filter(function (s) { return s.text; })
          };
          var r;
          if (isEdit) r = await window.ami.invoke('todos:update', Object.assign({ id: t.id }, payload));
          else r = await window.ami.invoke('todos:add', payload);
          if (r && r.ok) {
            D.toast(isEdit ? '已更新' : '已添加', 'ok');
            close();
          } else {
            D.toast((r && r.error) || '保存失败', 'warn');
          }
        });
      }
    });
  }

  function openSnoozeModal(t) {
    function tomorrow9() {
      var d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      return D.fmtDT(d);
    }
    var choices = [
      { label: '10 分钟后', until: D.afterMinutes(10) },
      { label: '30 分钟后', until: D.afterMinutes(30) },
      { label: '1 小时后', until: D.afterMinutes(60) },
      { label: '明天 09:00', until: tomorrow9() }
    ];
    D.showModal({
      title: '稍后提醒',
      bodyHtml:
        '<div class="modal-note">把「' +
        esc(t.title) +
        '」的提醒推迟到：</div>' +
        '<div class="snooze-opts">' +
        choices
          .map(function (c, i) {
            return '<button class="btn soft block snooze-opt" data-sidx="' + i + '">' + esc(c.label) + '</button>';
          })
          .join('') +
        '</div>',
      footerHtml: '<button class="btn ghost" data-act="cancel">取消</button>',
      onMount: function (card, close) {
        card.querySelector('[data-act="cancel"]').addEventListener('click', close);
        D.$$('.snooze-opt', card).forEach(function (b) {
          b.addEventListener('click', async function () {
            var c = choices[Number(b.getAttribute('data-sidx'))];
            if (!c) return;
            var r = await window.ami.invoke('reminders:snooze', { kind: 'todo', id: t.id, until: c.until });
            if (r && r.ok) {
              close();
              D.toast('已设为稍后提醒：' + c.label, 'ok', 1800);
            } else {
              D.toast((r && r.error) || '设置失败', 'warn');
            }
          });
        });
      }
    });
  }

  AMI.views.todo = {
    async render(el) {
      var all = (await window.ami.invoke('todos:list')) || [];
      var snoozed = (await window.ami.invoke('reminders:list')) || {};
      var now = new Date();
      var todayStart = D.startOf(now);
      var todayEnd = new Date(todayStart.getTime() + 86400000 - 1);

      var open = all.filter(function (t) { return !t.done; });
      var done = all
        .filter(function (t) { return t.done; })
        .sort(function (a, b) {
          return String(b.doneAt || '').localeCompare(String(a.doneAt || ''));
        });

      var byDue = function (a, b) {
        var da = a.due ? D.parseDT(a.due) : null;
        var db = b.due ? D.parseDT(b.due) : null;
        var va = da ? da.getTime() : Infinity;
        var vb = db ? db.getTime() : Infinity;
        if (va !== vb) return va - vb;
        return (a.priority || 2) - (b.priority || 2);
      };

      var overdue = open
        .filter(function (t) {
          var d = t.due ? D.parseDT(t.due) : null;
          return d && d.getTime() < now.getTime();
        })
        .sort(byDue);
      var today = open
        .filter(function (t) {
          var d = t.due ? D.parseDT(t.due) : null;
          return d && d.getTime() >= now.getTime() && d.getTime() <= todayEnd.getTime();
        })
        .sort(byDue);
      var later = open
        .filter(function (t) {
          var d = t.due ? D.parseDT(t.due) : null;
          return d && d.getTime() > todayEnd.getTime();
        })
        .sort(byDue);
      var noDue = open
        .filter(function (t) { return !t.due; })
        .sort(function (a, b) { return (a.priority || 2) - (b.priority || 2); });

      var blocks = '';
      function addGroup(label, list, accent) {
        if (!list.length) return;
        blocks +=
          '<div class="group-label"' +
          (accent ? ' style="color:var(--accent);"' : '') +
          '>' +
          esc(label) +
          ' ' +
          list.length +
          '</div>' +
          list
            .map(function (t) {
              return todoHtml(t, snoozed);
            })
            .join('');
      }
      addGroup('已逾期', overdue, true);
      addGroup('今天', today);
      addGroup('之后', later);
      addGroup('无日期', noDue);
      if (!blocks) {
        blocks =
          '<div class="empty"><div class="empty-icon">' +
          icon('check-square', 28) +
          '</div><div>待办清空了，干得漂亮</div><div class="empty-sub">想到什么事，随时记下来</div></div>';
      }

      var doneHtml = '';
      if (done.length) {
        doneHtml =
          '<div class="card list-card mt16"><div class="card-head" style="padding:8px 2px 0;"><h2 class="card-title">已完成 ' +
          done.length +
          '</h2></div>' +
          done
            .slice(0, 40)
            .map(function (t) {
              return todoHtml(t, snoozed);
            })
            .join('') +
          (done.length > 40 ? '<div class="empty" style="padding:8px 0;">仅显示最近 40 条</div>' : '') +
          '</div>';
      }

      el.innerHTML =
        '<div class="page">' +
        '<header class="page-head">' +
        '<div><div class="eyebrow">TO-DO · 待办</div><h1 class="page-title">待办</h1>' +
        '<div class="page-sub">未完成 ' +
        open.length +
        ' 项' +
        (overdue.length ? ' · 已逾期 ' + overdue.length + ' 项' : '') +
        ' · 已完成 ' +
        done.length +
        ' 项 · 支持重复待办、子任务与稍后提醒</div></div>' +
        '<div class="head-actions"><button class="btn primary" id="btnNewTodo">' +
        icon('plus', 16) +
        ' 新建待办</button></div>' +
        '</header>' +
        '<div class="todo-add-bar v11">' +
        '<input id="ntTitle" class="input" placeholder="快速添加：要做什么？" autocomplete="off" aria-describedby="ntTitleHint" />' +
        '<input id="ntDue" type="datetime-local" class="input" />' +
        '<select id="ntPrio" class="select">' +
        prioOptions(2) +
        '</select>' +
        '<select id="ntRepeat" class="select" title="重复">' +
        repeatOptions('none') +
        '</select>' +
        '<button class="btn jade" id="ntAdd">添加</button>' +
        '</div>' +
        '<div id="ntTitleHint" class="char-hint quick-hint" aria-live="polite"></div>' +
        '<div class="card list-card">' +
        blocks +
        '</div>' +
        doneHtml +
        '</div>';

      var ntTitle = D.$('#ntTitle', el);
      var ntHint = D.$('#ntTitleHint', el);
      var ntLimit = D.bindCharLimit(ntTitle, ntHint, MAX_TODO_TITLE, { action: '添加' });
      var ntDue = D.$('#ntDue', el);
      var ntPrio = D.$('#ntPrio', el);
      var ntRepeat = D.$('#ntRepeat', el);
      async function addTodo() {
        var title = ntTitle.value.trim();
        if (!title) {
          D.toast('先写要做的事', 'warn');
          ntTitle.focus();
          return;
        }
        var titleSt = ntLimit.check();
        if (!titleSt.ok) {
          D.toast('待办内容最多 ' + MAX_TODO_TITLE + ' 字，已超出 ' + titleSt.over + ' 字，请删减后再添加', 'warn', 3000);
          ntTitle.focus();
          return;
        }
        var repeat = ntRepeat ? ntRepeat.value : 'none';
        if (repeat !== 'none' && !ntDue.value) {
          D.toast('重复待办需要设置截止时间', 'warn');
          ntDue.focus();
          return;
        }
        var r = await window.ami.invoke('todos:add', {
          title: title,
          due: ntDue.value || null,
          priority: Number(ntPrio.value),
          repeat: repeat,
          source: '手动'
        });
        if (r && r.ok) {
          ntTitle.value = '';
          ntDue.value = '';
          ntPrio.value = '2';
          if (ntRepeat) ntRepeat.value = 'none';
          ntLimit.refresh();
          D.toast('已添加', 'ok', 1200);
          ntTitle.focus();
        } else {
          D.toast((r && r.error) || '添加失败', 'warn');
        }
      }
      D.$('#ntAdd', el).addEventListener('click', addTodo);
      ntTitle.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          addTodo();
        }
      });
      D.$('#btnNewTodo', el).addEventListener('click', function () {
        openTodoModal(null, el);
      });

      var byId = {};
      all.forEach(function (t) {
        byId[t.id] = t;
      });
      D.$$('.todo-row', el).forEach(function (row) {
        var id = row.getAttribute('data-id');
        var t = byId[id];
        if (!t) return;
        var check = row.querySelector('[data-act="toggle"]');
        if (check)
          check.addEventListener('click', async function () {
            var res = await window.ami.invoke('todos:update', { id: id, done: !t.done });
            if (res && res.ok && res.spawnedNext) {
              D.toast('已完成，下一次已生成（' + shortDT(res.spawnedNext.due) + '）', 'ok', 2400);
            }
          });
        var editBtn = row.querySelector('[data-act="edit"]');
        if (editBtn)
          editBtn.addEventListener('click', function () {
            openTodoModal(t, el);
          });
        var delBtn = row.querySelector('[data-act="del"]');
        if (delBtn)
          delBtn.addEventListener('click', async function () {
            var ok = await D.confirmBox({
              title: '删除待办',
              text: '确定删除「' + t.title + '」吗？删除后无法恢复。',
              danger: true,
              okText: '删除'
            });
            if (!ok) return;
            await window.ami.invoke('todos:remove', { id: id });
            D.toast('已删除', 'ok', 1200);
          });
        var snoozeBtn = row.querySelector('[data-act="snooze"]');
        if (snoozeBtn)
          snoozeBtn.addEventListener('click', function () {
            openSnoozeModal(t);
          });
        D.$$('.subtask-check', row).forEach(function (sb) {
          sb.addEventListener('click', async function () {
            var sid = sb.getAttribute('data-sid');
            var next = (t.subtasks || []).map(function (s) {
              return s.id === sid ? Object.assign({}, s, { done: !s.done }) : s;
            });
            await window.ami.invoke('todos:update', { id: id, subtasks: next });
          });
        });
      });
      D.bindNoteToggles(el);
    }
  };
})();