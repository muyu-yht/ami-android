/* 阿秘 · 今日（今日简报 / 快速记录） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var lastQuick = null; // { items:[...] } 用于跨重渲染保留结果

  function dueTag(t) {
    if (!t.due) return '';
    var d = D.parseDT(t.due);
    if (!d) return '';
    var overdue = d.getTime() < Date.now();
    return '<span class="tag ' + (overdue ? 'accent' : '') + '">' + esc(D.dayLabel(d) + ' ' + D.clock(d)) + '</span>';
  }

  function todoHtml(t) {
    return (
      '<div class="todo-row" data-id="' +
      t.id +
      '">' +
      '<button class="todo-check" data-act="toggle" title="标记完成">' +
      icon('check', 13) +
      '</button>' +
      '<div class="todo-main"><div class="todo-title">' +
      esc(t.title) +
      '</div>' +
      (t.due || t.followUp
        ? '<div class="todo-meta">' +
          (t.followUp ? '<span class="tag gold">行动项跟进</span>' : '') +
          (t.meetingTitle ? '<span class="tag">' + esc(t.meetingTitle) + '</span>' : '') +
          (t.due ? dueTag(t) : '') +
          '</div>'
        : '') +
      '</div></div>'
    );
  }

  function schedHtml(o) {
    var st = D.parseDT(o.start),
      en = o.end ? D.parseDT(o.end) : null;
    var t1 = o.allDay ? '全天' : st ? D.clock(st) : '';
    var t2 = !o.allDay && en ? D.clock(en) : '';
    return (
      '<div class="sched-row">' +
      '<div class="time-col"><div class="t1">' +
      esc(t1) +
      '</div><div class="t2">' +
      esc(t2) +
      '</div></div>' +
      '<div class="sched-body"><div class="s-title">' +
      esc(o.title) +
      '</div>' +
      (o.note ? '<div class="s-note">' + esc(o.note) + '</div>' : '') +
      '</div></div>'
    );
  }

  function emptyHtml(iconName, text, sub) {
    return (
      '<div class="empty"><div class="empty-icon">' +
      icon(iconName, 26) +
      '</div><div>' +
      esc(text) +
      '</div>' +
      (sub ? '<div class="empty-sub">' + esc(sub) + '</div>' : '') +
      '</div>'
    );
  }

  function quickResultHtml() {
    if (!lastQuick) return '';
    if (lastQuick.code === 'NO_PROVIDER') {
      return '<div class="qr-empty">还没接入模型，暂时听不懂自然语言。请先到「设置 → 模型接入」添加服务商。</div>';
    }
    if (lastQuick.error) {
      return '<div class="qr-empty">没办成：' + esc(lastQuick.error) + '</div>';
    }
    if (!lastQuick.items || !lastQuick.items.length) {
      return '<div class="qr-empty">这句话里没有要记的日程或待办。想聊天请到「对话」。</div>';
    }
    return lastQuick.items
      .map(function (it) {
        var kind = it.type === 'todo' ? '待办' : it.type === 'schedule' ? '日程' : '记忆';
        var text = it.title || it.text || '';
        if (it.type === 'todo' && it.due) {
          var d = D.parseDT(it.due);
          if (d) text += '（' + D.dayLabel(d) + ' ' + D.clock(d) + '）';
        }
        if (it.type === 'schedule' && it.start) {
          var st = D.parseDT(it.start);
          if (st) text += '（' + D.dayLabel(st) + ' ' + D.clock(st) + '）';
        }
        return '<div class="qr-item"><span class="qr-kind">已记下 · ' + kind + '</span><span>' + esc(text) + '</span></div>';
      })
      .join('');
  }

  AMI.views.today = {
    async render(el) {
      var brief = await window.ami.invoke('brief:get');
      var s = App.state.settings || {};
      var now = new Date();
      var h = now.getHours();
      var greet = h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好';
      var name = s.userName ? '，' + esc(s.userName) : '';
      var an = esc(s.assistantName || '阿秘');
      var stats = brief.stats || { todayCount: 0, openCount: 0, overdueCount: 0, doneToday: 0 };

      var todaySchedules = brief.todaySchedules || [];
      var todayTodos = brief.todayTodos || [];
      var overdueTodos = brief.overdueTodos || [];
      var restTodos = brief.restTodos || [];
      var followUpTodos = brief.followUpTodos || [];
      var upcoming = brief.upcomingSchedules || [];
      var important = brief.importantDates || [];

      var followUpHtml = followUpTodos.length
        ? '<section class="card followup-card" id="todayFollowUp"><div class="card-head"><h2 class="card-title">行动项跟进 <span class="followup-count">' +
          followUpTodos.length +
          '</span></h2><button class="link-btn" data-go="todo">全部待办 ' +
          icon('chevron', 14) +
          '</button></div><div class="followup-hint">来自会议纪要、24 小时内到期或已逾期，完成后点左侧勾选</div>' +
          followUpTodos.slice(0, 5).map(todoHtml).join('') +
          '</section>'
        : '';

      var schedHtmlAll = todaySchedules.length
        ? todaySchedules.map(schedHtml).join('')
        : emptyHtml('calendar', '今天没有安排', '想记点什么，用右侧「快速记录」说一句话就行');

      var todoBlocks = '';
      if (overdueTodos.length) {
        todoBlocks +=
          '<div class="group-label" style="padding-top:8px;color:var(--accent);">已逾期 ' +
          overdueTodos.length +
          '</div>' +
          overdueTodos.slice(0, 4).map(todoHtml).join('');
      }
      if (todayTodos.length) {
        todoBlocks +=
          (overdueTodos.length ? '<div class="group-label">今天到期 ' + todayTodos.length + '</div>' : '') +
          todayTodos.map(todoHtml).join('');
      }
      if (restTodos.length) {
        todoBlocks +=
          '<div class="group-label">' + (todayTodos.length || overdueTodos.length ? '之后' : '未到期') + '</div>' +
          restTodos.map(todoHtml).join('');
      }
      if (!todoBlocks) {
        todoBlocks = emptyHtml('inbox', '没有待办事项', '阿秘会提醒你该做的事');
      }

      var upcomingHtml = upcoming.length
        ? upcoming
            .map(function (o) {
              var d = D.parseDT(o.start);
              return (
                '<div class="mini-item"><span class="mini-date">' +
                esc(d ? D.dayLabel(d) : '') +
                '</span><span class="mini-title">' +
                esc((o.allDay ? '全天 ' : (d ? D.clock(d) + ' ' : '')) + o.title) +
                '</span></div>'
              );
            })
            .join('')
        : emptyHtml('clock', '近 7 天暂无其他日程');

      var importantHtml = important.length
        ? important
            .map(function (m) {
              return (
                '<div class="mini-item"><span class="mini-date">' +
                esc(m.date || '') +
                '</span><span class="mini-title">' +
                esc(m.text) +
                '</span><span class="days-badge">' +
                (m.daysUntil === 0 ? '就是今天' : m.daysUntil + ' 天后') +
                '</span></div>'
              );
            })
            .join('')
        : emptyHtml('bookmark', '30 天内没有重要日子', '在「记忆」里添加生日、纪念日等日期');

      var noModel = !App.hasModel();

      el.innerHTML =
        '<div class="page today-page">' +
        '<header class="page-head">' +
        '<div>' +
        '<div class="eyebrow">TODAY · 今日</div>' +
        '<h1 class="page-title">' +
        greet +
        name +
        '</h1>' +
        '<div class="page-sub" id="todaySub">我是' +
        an +
        ' · 今天由我替你盯着日程、待办和重要日子</div>' +
        '</div>' +
        '<div class="head-actions">' +
        '<button class="btn ghost" id="btnSay">' +
        icon('message', 16) +
        ' 和' +
        an +
        '说话</button>' +
        '<button class="btn primary" data-go="todo">' +
        icon('plus', 16) +
        ' 新建待办</button>' +
        '</div>' +
        '</header>' +
        (noModel
          ? '<div class="today-banner"><span>还没接入模型？点这里用免费模型开始——注册后只需粘贴 API Key，接口地址、模型和三档分配阿秘都替你准备好。</span><button class="link-btn" data-go="settings">用免费模型开始 →</button></div>'
          : '') +
        '<div class="stat-row">' +
        '<div class="stat-card"><div class="stat-num">' +
        stats.todayCount +
        '</div><div class="stat-label">今日日程</div></div>' +
        '<div class="stat-card"><div class="stat-num">' +
        stats.openCount +
        '</div><div class="stat-label">待办未完成</div></div>' +
        '<div class="stat-card' +
        (stats.overdueCount ? ' warn' : '') +
        '"><div class="stat-num">' +
        stats.overdueCount +
        '</div><div class="stat-label">已逾期</div></div>' +
        '<div class="stat-card"><div class="stat-num">' +
        stats.doneToday +
        '</div><div class="stat-label">今日已完成</div></div>' +
        '</div>' +
        '<div class="today-grid">' +
        '<div class="col-main">' +
        '<section class="card"><div class="card-head"><h2 class="card-title">今日日程</h2><button class="link-btn" data-go="schedule">全部日程 ' +
        icon('chevron', 14) +
        '</button></div>' +
        schedHtmlAll +
        '</section>' +
        followUpHtml +
        '<section class="card"><div class="card-head"><h2 class="card-title">待办</h2><button class="link-btn" data-go="todo">全部待办 ' +
        icon('chevron', 14) +
        '</button></div>' +
        todoBlocks +
        '</section>' +
        '</div>' +
        '<div class="col-side">' +
        '<section class="card quick-card">' +
        '<h2 class="card-title">快速记录</h2>' +
        '<p class="hint">用一句话告诉我。例如「明天下午 3 点和示例客户开会」「后天提醒我交季度报告」「记住：我喜欢简短直接的汇报」</p>' +
        '<div class="quick-row"><input id="quickInput" class="input" placeholder="说人话，' + an + '来记…" autocomplete="off" /><button class="btn primary" id="quickBtn">记下</button></div>' +
        '<div id="quickResult" class="quick-result">' +
        quickResultHtml() +
        '</div>' +
        '</section>' +
        '<section class="card"><div class="card-head"><h2 class="card-title">即将到来</h2></div>' +
        upcomingHtml +
        '</section>' +
        '<section class="card"><div class="card-head"><h2 class="card-title">重要日子</h2><button class="link-btn" data-go="memory">记忆 ' +
        icon('chevron', 14) +
        '</button></div>' +
        importantHtml +
        '</section>' +
        '</div>' +
        '</div>' +
        '</div>';

      D.$$('[data-go]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          App.go(b.getAttribute('data-go'));
        });
      });
      var btnSay = D.$('#btnSay', el);
      if (btnSay) btnSay.addEventListener('click', function () { App.go('chat'); });

      D.$$('.todo-check', el).forEach(function (btn) {
        btn.addEventListener('click', async function () {
          var row = btn.closest('.todo-row');
          var id = row && row.getAttribute('data-id');
          if (!id) return;
          var res = await window.ami.invoke('todos:update', { id: id, done: true });
          if (res && res.ok) D.toast('已完成', 'ok', 1400);
        });
      });

      var qInput = D.$('#quickInput', el);
      var qBtn = D.$('#quickBtn', el);
      var qRes = D.$('#quickResult', el);
      var running = false;

      async function runQuick() {
        var text = qInput.value.trim();
        if (!text || running) return;
        running = true;
        qBtn.disabled = true;
        qBtn.textContent = '…';
        qRes.innerHTML = '<div class="qr-empty">阿秘正在理解…</div>';
        var r;
        try {
          r = await window.ami.invoke('agent:intent', { text: text });
        } catch (e) {
          r = { ok: false, error: String((e && e.message) || e) };
        }
        running = false;
        qBtn.disabled = false;
        qBtn.textContent = '记下';
        if (r && r.ok && r.created && r.created.length) {
          lastQuick = { items: r.created };
          qInput.value = '';
        } else if (r && r.code === 'NO_PROVIDER') {
          lastQuick = { code: 'NO_PROVIDER' };
        } else if (r && r.error) {
          lastQuick = { error: r.error };
        } else if (r && r.ok) {
          lastQuick = { items: [] };
        }
        var html = quickResultHtml();
        qRes.innerHTML = html;
        // 若触发 data:changed 导致整页重渲染，重渲染时也会读取 lastQuick
      }

      if (qBtn) qBtn.addEventListener('click', runQuick);
      if (qInput)
        qInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            runQuick();
          }
        });
    }
  };
})();