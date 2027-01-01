/* 阿秘 · 对话中枢（自然语言指令 → 自动建日程/待办/记忆；流式对话） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var state = {
    convo: null,
    list: [],
    streaming: false,
    streamCtrl: null,
    el: null,
    quote: null,
    editingIdx: -1
  };

  function anName() {
    var s = App.state.settings || {};
    return String(s.assistantName || '').trim() || '阿秘';
  }

  function isMobileLayout() {
    return !!(document.body && document.body.classList.contains('ami-mobile'));
  }

  function closeMsgActionMenus(except) {
    var openEls = document.querySelectorAll('#chatThread .msg.act-open');
    for (var i = 0; i < openEls.length; i++) {
      if (openEls[i] !== except) openEls[i].classList.remove('act-open');
    }
  }

  function welcomeHtml() {
    var s = App.state.settings || {};
    var who = s.userName ? '，' + esc(s.userName) : '';
    var an = esc(anName());
    var sugs = [
      '今天有什么安排？需要注意什么？',
      '帮我记一下：明天下午 3 点和示例客户开会',
      '写一封给合作方的延期交付致歉邮件',
      '把这句话润色得更正式：这个事我们做不了，下周再说',
      '帮我把今天要做的事按优先级排个序'
    ];
    var sealHtml = AMI.avatar && AMI.avatar.html ? AMI.avatar.html('div', 'seal wel-seal', s) : '<div class="seal wel-seal">秘</div>';
    return (
      '<div class="welcome">' + sealHtml + '<h2>你好' +
      who +
      '，我是' +
      an +
      '</h2>' +
      '<p>你的私人 AI 秘书。可以帮你记事、排日程、写文书、整纪要，也随时可以聊。<br/>直接说，我来办。</p>' +
      '<div class="sug-list">' +
      sugs
        .map(function (t) {
          return '<button class="sug" data-text="' + esc(t) + '">' + esc(t) + '</button>';
        })
        .join('') +
      '</div></div>'
    );
  }

  function oneLine(s, n) {
    var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n) + '…' : t;
  }

  // 发给模型时，把被引用的消息附在用户提问前面，帮助模型定位「上面那条」
  function llmContent(m) {
    if (m && m.quote && m.quote.content) {
      var who = m.quote.role === 'user' ? '用户本人' : anName() + '（你）此前';
      return '【引用' + who + '的消息】\n' + m.quote.content + '\n\n【用户的新问题】\n' + m.content;
    }
    return m.content;
  }

  function msgActionsHtml(m, idx, isLast) {
    var isMobileUi = isMobileLayout();
    if (!isMobileUi) {
      // 桌面端布局保持不变：所有动作按原顺序排在同一行
      var d = [];
      d.push('<button class="msg-act" data-act="copy" type="button">' + icon('copy', 13) + '<span>复制</span></button>');
      d.push('<button class="msg-act" data-act="quote" type="button">' + icon('message', 13) + '<span>引用</span></button>');
      if (m.role === 'assistant') {
        d.push('<button class="msg-act" data-act="mindmap" type="button">' + icon('network', 13) + '<span>导图</span></button>');
        if (D.hasTable(m.content)) d.push('<button class="msg-act" data-act="chart" type="button">' + icon('chart', 13) + '<span>图表</span></button>');
        d.push('<button class="msg-act" data-act="export" type="button">' + icon('download', 13) + '<span>导出</span></button>');
      }
      if (m.role === 'user') d.push('<button class="msg-act" data-act="edit" type="button">' + icon('edit', 13) + '<span>编辑</span></button>');
      if (m.role === 'assistant' && isLast && !m.local) d.push('<button class="msg-act" data-act="regen" type="button">' + icon('refresh', 13) + '<span>重新生成</span></button>');
      d.push('<button class="msg-act danger" data-act="del" type="button">' + icon('trash', 13) + '<span>删除</span></button>');
      return '<div class="msg-actions">' + d.join('') + '</div>';
    }

    // 手机端（v1.4.7）：常规动作固定一行、不换行不压缩；随消息变化的额外动作独立胶囊行，
    // 放在回答气泡下方、常规操作行上方（最后一条助手消息「重新生成」、含表格回答「图表」）。
    var regular = [];
    regular.push('<button class="msg-act" data-act="copy" type="button">' + icon('copy', 13) + '<span>复制</span></button>');
    regular.push('<button class="msg-act" data-act="quote" type="button">' + icon('message', 13) + '<span>引用</span></button>');
    if (m.role === 'assistant') {
      regular.push('<button class="msg-act" data-act="mindmap" type="button">' + icon('network', 13) + '<span>导图</span></button>');
      regular.push('<button class="msg-act" data-act="export" type="button">' + icon('download', 13) + '<span>导出</span></button>');
    }
    if (m.role === 'user') regular.push('<button class="msg-act" data-act="edit" type="button">' + icon('edit', 13) + '<span>编辑</span></button>');
    regular.push('<button class="msg-act danger" data-act="del" type="button">' + icon('trash', 13) + '<span>删除</span></button>');

    var extras = [];
    if (m.role === 'assistant') {
      if (isLast && !m.local) extras.push('<button class="msg-extra-btn extra-regen" data-act="regen" type="button">' + icon('refresh', 14) + '<span>重新生成</span></button>');
      if (D.hasTable(m.content)) extras.push('<button class="msg-extra-btn extra-chart" data-act="chart" type="button">' + icon('chart', 14) + '<span>图表</span></button>');
    }
    var extraHtml = extras.length ? '<div class="msg-extra-row">' + extras.join('') + '</div>' : '';
    return extraHtml + '<div class="msg-actions">' + regular.join('') + '</div>';
  }

  function msgHtml(m, idx, isLast, stampText) {
    var stampHtml = stampText ? '<div class="msg-stamp">' + esc(stampText) + '</div>' : '';
    var quoteHtml = '';
    if (m.quote && m.quote.content) {
      quoteHtml =
        '<div class="msg-quote"><span class="mq-label">引用 ' +
        (m.quote.role === 'user' ? '自己' : esc(anName())) +
        '</span><span class="mq-text">' +
        esc(oneLine(m.quote.content, 90)) +
        '</span></div>';
    }
    if (state.editingIdx === idx && m.role === 'user') {
      return (
        '<div class="msg user editing" data-idx="' + idx + '"><div class="bubble-wrap">' +
        stampHtml + quoteHtml +
        '<textarea class="msg-edit" id="msgEditInput" rows="2">' + esc(m.content) + '</textarea>' +
        '<div class="msg-edit-actions"><button class="btn ghost sm" data-edit="cancel" type="button">取消</button>' +
        '<button class="btn primary sm" data-edit="resend" type="button">保存并重发</button></div>' +
        '</div></div>'
      );
    }
    if (m.role === 'user') {
      return (
        '<div class="msg user" data-idx="' + idx + '"><div class="bubble-wrap">' +
        stampHtml + quoteHtml +
        '<div class="bubble">' + esc(m.content) + '</div>' + msgActionsHtml(m, idx, isLast) +
        '</div></div>'
      );
    }
    var avatarHtml = AMI.avatar && AMI.avatar.html ? AMI.avatar.html('div', 'avatar-seal', App.state.settings) : '<div class="avatar-seal">秘</div>';
    return (
      '<div class="msg assistant' + (m.error ? ' error' : '') + '" data-idx="' + idx + '">' +
      avatarHtml + '<div class="bubble-wrap">' +
      stampHtml + '<div class="bubble md">' + D.md(m.content) + '</div>' + msgActionsHtml(m, idx, isLast) +
      '</div></div>'
    );
  }

  function buildIntentReply(items) {
    var lines = ['已记下：'];
    items.forEach(function (it) {
      if (it.type === 'todo') {
        var due = it.due ? D.parseDT(it.due) : null;
        lines.push('- 待办：' + it.title + (due ? '（' + D.dayLabel(due) + ' ' + D.clock(due) + ' 截止）' : ''));
      } else if (it.type === 'schedule') {
        var st = D.parseDT(it.start);
        lines.push('- 日程：' + (st ? D.dayLabel(st) + ' ' + D.clock(st) + ' ' : '') + it.title);
      } else if (it.type === 'memory') {
        lines.push('- 记忆：' + it.text);
      }
    });
    lines.push('');
    lines.push('要修改或删掉，直接告诉我，或者到对应页面调整即可。');
    return lines.join('\n');
  }

  function buildCommandReply(res) {
    var lines = [];
    var created = (res && res.created) || [];
    var changed = (res && res.changed) || [];
    var deleted = (res && res.deleted) || [];
    if (created.length) {
      lines = lines.concat(buildIntentReply(created).replace(/\n\n要修改或删掉.*$/, '').split('\n'));
    }
    if (changed.length) {
      if (lines.length) lines.push('');
      lines.push('已更新：');
      changed.forEach(function (c) {
        var extra = '';
        if (c.action === '已完成') extra = '：已完成';
        else if (c.type === 'todo' && c.due) extra = '（截止 ' + String(c.due).replace('T', ' ') + '）';
        else if (c.type === 'schedule' && c.start) extra = '（开始 ' + String(c.start).replace('T', ' ') + '）';
        lines.push('- ' + c.typeLabel + '「' + c.title + '」' + extra);
        if (c.spawnedNext) {
          lines.push(
            '  - 已生成下一次：待办「' +
              c.spawnedNext.title +
              '」（截止 ' +
              String(c.spawnedNext.due || '').replace('T', ' ') +
              '）'
          );
        }
      });
    }
    if (deleted.length) {
      if (lines.length) lines.push('');
      lines.push('已删除：');
      deleted.forEach(function (d) {
        lines.push('- ' + d.typeLabel + '「' + d.title + '」');
      });
    }
    if (!lines.length) return '';
    lines.push('', '已同步到对应页面。');
    return lines.join('\n');
  }

  function pendingDeleteText(pending) {
    return (pending || [])
      .map(function (p) {
        return '· ' + p.typeLabel + '「' + p.title + '」';
      })
      .join('\n');
  }

  function el(sel) {
    return state.el ? D.$(sel, state.el) : null;
  }

  function scrollBottom(force) {
    var thread = el('#chatThread');
    if (!thread) return;
    var nearBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 140;
    if (force || nearBottom) thread.scrollTop = thread.scrollHeight;
  }

  function renderHead() {
    var t = el('#chatTitle');
    var m = el('#chatModel');
    if (t) t.textContent = state.convo && state.convo.title ? state.convo.title : '新对话';
    if (m) m.textContent = App.modelLabel('chat');
  }

  function fmtConvTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var pad = function (n) {
      return n < 10 ? '0' + n : '' + n;
    };
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    var today = D.startOf(now);
    var thatDay = D.startOf(d);
    var dayDiff = Math.round((today.getTime() - thatDay.getTime()) / 86400000);
    if (dayDiff === 0) return '今天 ' + hm;
    if (dayDiff === 1) return '昨天 ' + hm;
    if (d.getFullYear() === now.getFullYear()) return d.getMonth() + 1 + '月' + d.getDate() + '日 ' + hm;
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + hm;
  }

  // ---------- v1.5.0：消息发送时间戳（首条必显 / 跨天必显 / A 短间隔隐藏 / B 强制显示上限） ----------
  var MSG_STAMP_CFG_FALLBACK = { hideMin: 1, forceMin: 5 };

  function localDayKey(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
  }

  function fmtMsgStamp(ms) {
    var d = new Date(ms);
    if (isNaN(d.getTime())) return '';
    var pad = function (n) {
      return n < 10 ? '0' + n : '' + n;
    };
    var wk = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
    return (
      d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 星期' + wk + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
    );
  }

  function msgTimeCfg() {
    var s = (App.state && App.state.settings) || {};
    var hideMin = Number(s.msgTimeHideMin);
    var forceMin = Number(s.msgTimeForceMin);
    if (!isFinite(hideMin)) hideMin = MSG_STAMP_CFG_FALLBACK.hideMin;
    if (!isFinite(forceMin)) forceMin = MSG_STAMP_CFG_FALLBACK.forceMin;
    hideMin = Math.round(hideMin);
    forceMin = Math.round(forceMin);
    if (hideMin < 0 || hideMin > 10 || forceMin < 1 || forceMin > 60 || !(forceMin > hideMin)) {
      hideMin = MSG_STAMP_CFG_FALLBACK.hideMin;
      forceMin = MSG_STAMP_CFG_FALLBACK.forceMin;
    }
    return { show: !!s.msgTimeShow, hideMin: hideMin, forceMin: forceMin };
  }

  function msgTsMs(m) {
    if (!m) return NaN;
    var v = m.ts;
    if (v === undefined || v === null || v === '') return NaN;
    var ms = typeof v === 'number' ? v : new Date(v).getTime();
    return isFinite(ms) && ms > 0 ? ms : NaN;
  }

  function computeMsgStamps(messages) {
    var list = messages || [];
    var out = list.map(function () { return ''; });
    var cfg = msgTimeCfg();
    if (!cfg.show) return out;
    var aMs = cfg.hideMin * 60000;
    var bMs = cfg.forceMin * 60000;
    var prevMs = null; // 上一条有发送时间的消息
    var anchorMs = null; // 上一条已显示时间戳的发送时间
    for (var i = 0; i < list.length; i++) {
      var ms = msgTsMs(list[i]);
      if (isNaN(ms)) continue;
      var show = false;
      if (anchorMs === null) {
        // 每个对话首条消息必显
        show = true;
      } else {
        var dayChanged = prevMs !== null && localDayKey(ms) !== localDayKey(prevMs);
        var sinceAnchor = ms - anchorMs;
        var sincePrev = prevMs === null ? Infinity : ms - prevMs;
        if (dayChanged) {
          // 跨自然日后的第一条消息必显，不受 A/B 影响
          show = true;
        } else if (sinceAnchor > bMs) {
          // 距上一条已显示时间戳超过 B：强制显示（优先于 A 的隐藏条件）
          show = true;
        } else if (cfg.hideMin > 0 && sincePrev >= 0 && sincePrev <= aMs) {
          // 距上一条消息不超过 A：隐藏
          show = false;
        } else {
          show = true;
        }
      }
      if (show) {
        out[i] = fmtMsgStamp(ms);
        anchorMs = ms;
      }
      prevMs = ms;
    }
    return out;
  }

  var CONV_GROUPS = [
    { key: 'today', label: '今天' },
    { key: 'yesterday', label: '昨天' },
    { key: 'week', label: '近 7 天' },
    { key: 'earlier', label: '更早' }
  ];

  function convGroupKey(iso) {
    if (!iso) return 'earlier';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return 'earlier';
    var now = new Date();
    var dayDiff = Math.round((D.startOf(now).getTime() - D.startOf(d).getTime()) / 86400000);
    if (dayDiff <= 0) return 'today';
    if (dayDiff === 1) return 'yesterday';
    if (dayDiff <= 7) return 'week';
    return 'earlier';
  }

  function setSheetOpen(open) {
    var list = el('.chat-list');
    if (!list) return;
    list.classList.toggle('open', !!open);
    var btn = el('#chatListBtn');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function renderList() {
    var box = el('#chatItems');
    var countEl = el('#chatCount');
    var sheetCountEl = el('#chatSheetCount');
    var total = state.list.length;
    if (countEl) countEl.textContent = String(total);
    if (sheetCountEl) sheetCountEl.textContent = String(total);
    if (!box) return;
    if (!total) {
      box.innerHTML = '<div class="empty chat-empty" style="padding:16px 4px;">还没有对话</div>';
      return;
    }
    var grouped = { today: [], yesterday: [], week: [], earlier: [] };
    state.list.forEach(function (c) {
      grouped[convGroupKey(c.updatedAt)].push(c);
    });
    var html = '';
    CONV_GROUPS.forEach(function (g) {
      var items = grouped[g.key] || [];
      if (!items.length) return;
      html += '<div class="chat-group-label" data-group="' + g.key + '">' + esc(g.label) + '</div>';
      html += items
        .map(function (c) {
          var active = !!(state.convo && c.id === state.convo.id);
          var metaParts = [];
          if (typeof c.count === 'number') metaParts.push(c.count + ' 条消息');
          var t = fmtConvTime(c.updatedAt);
          if (t) metaParts.push(t);
          if (active) metaParts.push('当前');
          return (
            '<div class="chat-item' +
            (active ? ' active' : '') +
            '" data-id="' +
            esc(c.id) +
            '" role="button" tabindex="0"><span class="ci-main"><span class="ci-title">' +
            esc(c.title || '新对话') +
            '</span><span class="ci-meta">' +
            esc(metaParts.join(' · ')) +
            '</span></span><button class="ci-del" type="button" title="删除对话" aria-label="删除对话">' +
            icon('x', 13) +
            '</button></div>'
          );
        })
        .join('');
    });
    box.innerHTML = html;
    D.$$('.chat-item', box).forEach(function (item) {
      item.addEventListener('click', function (ev) {
        if (ev.target.closest('.ci-del')) return;
        openConvo(item.getAttribute('data-id'));
      });
    });
    D.$$('.ci-del', box).forEach(function (btn) {
      btn.addEventListener('click', async function (ev) {
        ev.stopPropagation();
        var item = btn.closest('.chat-item');
        var id = item && item.getAttribute('data-id');
        if (!id) return;
        var ok = await D.confirmBox({
          title: '删除对话',
          text: '删除后无法恢复，确定删除这条对话记录吗？',
          danger: true,
          okText: '删除'
        });
        if (!ok) return;
        if (state.streaming && state.convo && state.convo.id === id && state.streamCtrl) {
          state.streamCtrl.cancel();
        }
        await window.ami.invoke('chat:remove', { id: id });
        if (state.convo && state.convo.id === id) state.convo = null;
        state.list = (await window.ami.invoke('chat:list')) || [];
        renderList();
        renderHead();
        renderThread();
      });
    });
  }

  function renderThread(preserveScroll) {
    var thread = el('#chatThread');
    if (!thread) return;
    var c = state.convo;
    thread.classList.toggle('streaming', !!state.streaming);
    if (!c || !c.messages || !c.messages.length) {
      state.editingIdx = -1;
      thread.innerHTML = welcomeHtml();
      D.$$('.sug', thread).forEach(function (b) {
        b.addEventListener('click', function () {
          var input = el('#chatInput');
          if (!input) return;
          input.value = b.getAttribute('data-text') || '';
          autoGrow();
          input.focus();
        });
      });
      return;
    }
    var prevTop = thread.scrollTop;
    var last = c.messages.length - 1;
    var stamps = computeMsgStamps(c.messages);
    thread.innerHTML = c.messages
      .map(function (m, i) {
        return msgHtml(m, i, i === last, stamps[i]);
      })
      .join('');
    if (preserveScroll) thread.scrollTop = prevTop;
    else scrollBottom(true);

    // 编辑态：输入框自适应高度、Enter 重发、Esc 取消
    if (state.editingIdx >= 0) {
      var tae = D.$('#msgEditInput', thread);
      if (tae) {
        var grow = function () {
          tae.style.height = 'auto';
          tae.style.height = Math.min(200, Math.max(64, tae.scrollHeight)) + 'px';
        };
        tae.addEventListener('input', grow);
        tae.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
            ev.preventDefault();
            var b = thread.querySelector('[data-edit="resend"]');
            if (b) b.click();
          } else if (ev.key === 'Escape') {
            state.editingIdx = -1;
            renderThread(true);
          }
        });
        setTimeout(function () {
          try {
            tae.focus();
            grow();
          } catch (e) {}
        }, 0);
      }
    }
  }

  function setBusy(busy) {
    var btn = el('#chatSend');
    if (!btn) return;
    btn.textContent = busy ? '停止' : '发送';
    btn.classList.toggle('jade', !!busy);
    var thread = el('#chatThread');
    if (thread) thread.classList.toggle('streaming', !!busy);
  }

  function autoGrow() {
    var ta = el('#chatInput');
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(120, Math.max(42, ta.scrollHeight)) + 'px';
  }

  function ensureConvo() {
    if (!state.convo) {
      var now = new Date().toISOString();
      state.convo = { id: D.uid('c'), title: '新对话', messages: [], createdAt: now, updatedAt: now };
    }
  }

  async function saveConvo() {
    var convo = state.convo;
    if (!convo || !convo.messages || !convo.messages.length) return;
    var res = await window.ami.invoke('chat:save', convo);
    if (res && res.ok && res.meta) {
      state.list = [res.meta].concat(
        state.list.filter(function (x) {
          return x.id !== res.meta.id;
        })
      );
    }
  }

  async function openConvo(id) {
    setSheetOpen(false);
    if (state.streaming && state.streamCtrl) state.streamCtrl.cancel();
    state.editingIdx = -1;
    state.quote = null;
    renderQuoteBar();
    var c = null;
    try {
      c = await window.ami.invoke('chat:load', { id: id });
    } catch (e) {
      c = null;
    }
    state.convo = c || null;
    renderList();
    renderHead();
    renderThread();
  }

  function newChat() {
    setSheetOpen(false);
    if (state.streaming && state.streamCtrl) state.streamCtrl.cancel();
    state.convo = null;
    state.editingIdx = -1;
    state.quote = null;
    renderQuoteBar();
    renderList();
    renderHead();
    renderThread();
    var input = el('#chatInput');
    if (input) input.focus();
  }

  function renderQuoteBar() {
    var bar = el('#quoteBar');
    if (!bar) return;
    if (!state.quote || !state.quote.content) {
      bar.hidden = true;
      return;
    }
    var lab = el('#quoteLabel');
    var txt = el('#quoteText');
    if (lab) lab.textContent = '引用 ' + (state.quote.role === 'user' ? '我自己' : anName());
    if (txt) txt.textContent = oneLine(state.quote.content, 70);
    bar.hidden = false;
  }

  function clearQuote() {
    state.quote = null;
    renderQuoteBar();
  }

  async function sendText(text) {
    text = String(text || '').trim();
    if (!text) return;
    if (state.streaming) {
      D.toast('阿秘还在回答，请稍候…');
      return;
    }
    ensureConvo();
    var convo = state.convo;
    var userMsg = { role: 'user', content: text, ts: Date.now() };
    if (state.quote && state.quote.content) userMsg.quote = { role: state.quote.role, content: state.quote.content };
    state.quote = null;
    renderQuoteBar();
    convo.messages.push(userMsg);
    if (!convo.title || convo.title === '新对话') convo.title = text.slice(0, 20);
    await saveConvo();
    if (state.convo === convo) {
      renderList();
      renderHead();
      renderThread();
    }

    // 1) 指令解析：新建 + 受控修改；删除类操作必须二次确认后才执行
    var intent = null;
    try {
      intent = await window.ami.invoke('agent:intent', { text: text, mode: 'command' });
    } catch (e) {
      intent = null;
    }
    if (state.convo !== convo) return;

    if (intent && intent.ok && intent.pending && intent.pending.length) {
      var okDelete = await D.confirmBox({
        title: '确认删除',
        text: '你让我删除以下内容：\n' + pendingDeleteText(intent.pending) + '\n\n删除后无法恢复，确认执行吗？',
        danger: true,
        okText: '确认删除'
      });
      if (state.convo !== convo) return;
      if (!okDelete) {
        convo.messages.push({ role: 'assistant', content: '已取消删除，没有改动任何内容。', local: true, ts: Date.now() });
        await saveConvo();
        if (state.convo === convo) {
          renderList();
          renderHead();
          renderThread();
        }
        return;
      }
      var execRes = null;
      try {
        execRes = await window.ami.invoke('agent:executeOps', { ops: intent.pending });
      } catch (e) {
        execRes = { ok: false, error: String((e && e.message) || e) };
      }
      if (state.convo !== convo) return;
      if (execRes && execRes.ok && execRes.deleted) intent.deleted = execRes.deleted;
      else {
        convo.messages.push({
          role: 'assistant',
          content: '删除失败：' + ((execRes && execRes.error) || '未知错误'),
          error: true,
          local: true,
          ts: Date.now()
        });
        await saveConvo();
        if (state.convo === convo) {
          renderList();
          renderHead();
          renderThread();
        }
        return;
      }
    }

    if (
      intent &&
      intent.ok &&
      ((intent.created && intent.created.length) ||
        (intent.changed && intent.changed.length) ||
        (intent.deleted && intent.deleted.length))
    ) {
      var reply = buildCommandReply(intent);
      if (reply) {
        convo.messages.push({ role: 'assistant', content: reply, local: true, ts: Date.now() });
        await saveConvo();
        if (state.convo === convo) {
          renderList();
          renderHead();
          renderThread();
        }
        return;
      }
    }

    if (intent && intent.code === 'NO_PROVIDER') {
      convo.messages.push({
        role: 'assistant',
        content: '还没有接入模型：请先到「设置 → 模型接入」添加服务商，并把模型分配到「默认对话模型」。',
        error: true,
        local: true,
        ts: Date.now()
      });
      await saveConvo();
      if (state.convo === convo) renderThread();
      return;
    }

    // 2) 流式对话 + 3) 自动记忆
    await streamAssistant(convo);
  }

  async function streamAssistant(convo) {
    state.streaming = true;
    setBusy(true);
    var assistant = { role: 'assistant', content: '', ts: Date.now() };
    convo.messages.push(assistant);
    renderThread();
    var thread = el('#chatThread');
    var bubbles = thread ? thread.querySelectorAll('.msg.assistant .bubble') : [];
    var bubble = bubbles.length ? bubbles[bubbles.length - 1] : null;
    if (bubble) bubble.innerHTML = '<span class="typing-dots"></span>';

    var stream = AMI.startStream({
      role: 'chat',
      messages: convo.messages.slice(0, -1).map(function (m) {
        return { role: m.role, content: llmContent(m) };
      }),
      onDelta: function (d) {
        assistant.content += d;
        if (state.convo === convo && bubble) {
          bubble.innerHTML = D.md(assistant.content);
          scrollBottom(false);
        }
      }
    });
    state.streamCtrl = stream;
    var res = await stream.promise;
    state.streaming = false;
    state.streamCtrl = null;
    setBusy(false);

    if (res && res.ok) {
      if (!assistant.content && res.content) assistant.content = res.content;
      if (!assistant.content) assistant.content = '（模型返回了空内容）';
      assistant.ts = Date.now();
      if (state.convo === convo && bubble) bubble.innerHTML = D.md(assistant.content);
    } else {
      convo.messages.pop();
      var errText = (res && res.error) || '调用失败';
      var aborted = errText === '已取消' || (res && res.aborted && errText === '已取消');
      if (aborted && assistant.content) {
        convo.messages.push(assistant);
      } else {
        convo.messages.push({
          role: 'assistant',
          content: aborted ? '已停止生成。' : errText,
          error: !aborted,
          ts: Date.now()
        });
      }
    }
    await saveConvo();
    if (state.convo === convo) {
      renderList();
      renderHead();
      renderThread();
    }

    // 3) 自动记忆（静默）
    if (res && res.ok && App.state.settings && App.state.settings.autoMemory) {
      try {
        var recent = convo.messages.slice(-4).map(function (m) {
          return { role: m.role, content: m.content };
        });
        var mr = await window.ami.invoke('agent:extractMemories', { messages: recent });
        if (mr && mr.added && mr.added.length) {
          D.toast('阿秘记住了 ' + mr.added.length + ' 条新信息', 'ok', 2200);
        }
      } catch (e) {}
    }
  }

  // ---------- 消息操作：复制 / 引用 / 编辑重发 / 重新生成 / 删除 ----------
  async function doCopy(m) {
    var text = String(m.content || '');
    var ok = false;
    try {
      var r = await window.ami.invoke('clipboard:write', { text: text });
      ok = !!(r && r.ok);
    } catch (e) {
      ok = false;
    }
    if (!ok) ok = await D.copyText(text);
    if (ok) D.toast('已复制', 'ok', 1500);
    else D.toast('复制失败，请手动选中文字复制', 'warn', 2600);
  }

  function doQuote(m) {
    state.quote = { role: m.role, content: String(m.content || '').slice(0, 1500) };
    renderQuoteBar();
    var input = el('#chatInput');
    if (input) input.focus();
  }

  function startEdit(idx) {
    state.editingIdx = idx;
    renderThread(true);
  }

  async function editAndResend(idx, text) {
    var convo = state.convo;
    if (!convo || !convo.messages || !convo.messages[idx]) return;
    if (state.streaming) {
      D.toast('阿秘还在回答，请稍候…');
      return;
    }
    convo.messages = convo.messages.slice(0, idx);
    await sendText(text);
  }

  async function doRegen() {
    var convo = state.convo;
    if (!convo || !convo.messages || !convo.messages.length) return;
    if (state.streaming) {
      D.toast('阿秘还在回答，请稍候…');
      return;
    }
    var msgs = convo.messages;
    var u = -1;
    for (var i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        u = i;
        break;
      }
    }
    if (u < 0) {
      D.toast('没有可重新生成的提问', 'warn');
      return;
    }
    convo.messages = msgs.slice(0, u + 1);
    await saveConvo();
    if (state.convo === convo) {
      renderList();
      renderHead();
      renderThread();
    }
    await streamAssistant(convo);
  }

  async function doDelete(idx) {
    var convo = state.convo;
    if (!convo || !convo.messages || !convo.messages[idx]) return;
    if (state.streaming) {
      D.toast('阿秘还在回答，请稍候…');
      return;
    }
    var m = convo.messages[idx];
    var ok = await D.confirmBox({
      title: '删除这条消息',
      text: (m.role === 'user' ? '你发的' : '阿秘回的') + '这条消息删除后无法恢复，确定删除吗？',
      danger: true,
      okText: '删除'
    });
    if (!ok) return;
    convo.messages.splice(idx, 1);
    if (state.editingIdx === idx) state.editingIdx = -1;
    if (!convo.messages.length) {
      var id = convo.id;
      try {
        await window.ami.invoke('chat:remove', { id: id });
      } catch (e) {}
      state.convo = null;
      state.list = (await window.ami.invoke('chat:list')) || [];
      renderList();
      renderHead();
      renderThread();
      D.toast('已删除这条对话', 'ok', 1600);
      return;
    }
    await saveConvo();
    renderList();
    renderHead();
    renderThread(true);
    D.toast('已删除', 'ok', 1400);
  }

  async function onThreadClick(ev) {
    var t = ev.target;
    var actBtn = t && t.closest ? t.closest('.msg-act, .msg-extra-btn') : null;
    if (actBtn) {
      if (state.streaming) {
        D.toast('阿秘还在回答，请稍候…');
        return;
      }
      var msgEl = actBtn.closest('.msg');
      var idx = msgEl ? Number(msgEl.getAttribute('data-idx')) : -1;
      var m = state.convo && state.convo.messages ? state.convo.messages[idx] : null;
      if (!m) return;
      var act = actBtn.getAttribute('data-act');
      if (act === 'copy') await doCopy(m);
      else if (act === 'quote') doQuote(m);
      else if (act === 'mindmap') AMI.viz.openMindmap({ title: '对话要点', text: String(m.content || '') });
      else if (act === 'chart') AMI.viz.openChartFromMarkdown(String(m.content || ''), '对话表格');
      else if (act === 'export') AMI.viz.openExportModal({ title: '对话回复', content: String(m.content || ''), mode: 'markdown' });
      else if (act === 'edit') startEdit(idx);
      else if (act === 'regen') await doRegen();
      else if (act === 'del') await doDelete(idx);
      return;
    }
    var edBtn = t && t.closest ? t.closest('[data-edit]') : null;
    if (edBtn) {
      var edAct = edBtn.getAttribute('data-edit');
      if (edAct === 'cancel') {
        state.editingIdx = -1;
        renderThread(true);
      } else if (edAct === 'resend') {
        var ta = el('#msgEditInput');
        var text = ta ? ta.value.trim() : '';
        if (!text) {
          D.toast('内容不能为空', 'warn');
          return;
        }
        var eIdx = state.editingIdx;
        state.editingIdx = -1;
        if (state.streaming) {
          D.toast('阿秘还在回答，请稍候…');
          return;
        }
        await editAndResend(eIdx, text);
      }
      return;
    }
    if (!isMobileLayout()) return;
    if (t && t.closest && t.closest('a, button, textarea, input, select')) return;
    var msgNode = t && t.closest ? t.closest('.msg') : null;
    if (msgNode && msgNode.classList.contains('editing')) return;
    var wasOpen = !!(msgNode && msgNode.classList.contains('act-open'));
    closeMsgActionMenus(msgNode);
    if (msgNode && !wasOpen) msgNode.classList.add('act-open');
    else if (msgNode && wasOpen) msgNode.classList.remove('act-open');
  }

  function doSend() {
    var input = el('#chatInput');
    if (!input) return;
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    autoGrow();
    sendText(text);
  }

  AMI.views.chat = {
    // 对话页自己管理状态，避免流式期间被 data:changed 重渲染打断
    onDataChanged: function () {},
    async render(container) {
      state.el = container;
      container.innerHTML =
        '<div class="chat-page">' +
        '<aside class="chat-list">' +
        '<button class="btn ghost chat-list-toggle" id="chatListBtn" type="button" aria-haspopup="dialog" aria-expanded="false">' +
        icon('list', 15) +
        '<span>全部对话</span><span class="chat-count" id="chatCount">0</span></button>' +
        '<button class="btn ghost block" id="newChat" type="button">' +
        icon('plus', 15) +
        ' 新对话</button>' +
        '<div class="chat-sheet-mask" id="chatSheetMask"></div>' +
        '<div class="chat-sheet" id="chatSheet" role="dialog" aria-label="全部对话">' +
        '<div class="chat-sheet-head"><div class="chat-sheet-title">全部对话 <span class="chat-sheet-count" id="chatSheetCount">0</span></div>' +
        '<button class="chat-sheet-close" id="chatSheetClose" type="button" title="关闭" aria-label="关闭对话列表">' +
        icon('x', 18) +
        '</button></div>' +
        '<div class="chat-items" id="chatItems"></div>' +
        '</div>' +
        '</aside>' +
        '<section class="chat-main">' +
        '<header class="chat-head"><div class="chat-title" id="chatTitle">新对话</div><div class="chat-model" id="chatModel"></div></header>' +
        '<div class="chat-thread" id="chatThread"></div>' +
        '<footer class="chat-composer">' +
        '<div class="quote-bar" id="quoteBar" hidden>' +
        '<div class="qb-main"><span class="qb-label" id="quoteLabel">引用</span><span class="qb-text" id="quoteText"></span></div>' +
        '<button class="qb-close" id="quoteClose" type="button" title="取消引用">' +
        icon('x', 14) +
        '</button>' +
        '</div>' +
        '<div class="composer-row">' +
        '<textarea id="chatInput" rows="1" placeholder="给' + esc(anName()) + '发消息…（Enter 发送，Shift+Enter 换行）"></textarea>' +
        '<button class="btn primary send-btn" id="chatSend">发送</button>' +
        '</div>' +
        '</footer>' +
        '</section>' +
        '</div>';

      state.quote = null;
      state.editingIdx = -1;
      var quoteCloseBtn = el('#quoteClose');
      if (quoteCloseBtn) quoteCloseBtn.addEventListener('click', clearQuote);
      var threadEl = el('#chatThread');
      if (threadEl) threadEl.addEventListener('click', onThreadClick);
      renderQuoteBar();

      var newBtn = el('#newChat');
      if (newBtn) newBtn.addEventListener('click', newChat);
      var listBtn = el('#chatListBtn');
      if (listBtn)
        listBtn.addEventListener('click', function () {
          var list = el('.chat-list');
          setSheetOpen(!(list && list.classList.contains('open')));
        });
      var sheetCloseBtn = el('#chatSheetClose');
      if (sheetCloseBtn) sheetCloseBtn.addEventListener('click', function () { setSheetOpen(false); });
      var sheetMaskEl = el('#chatSheetMask');
      if (sheetMaskEl) sheetMaskEl.addEventListener('click', function () { setSheetOpen(false); });
      setSheetOpen(false);
      var sendBtn = el('#chatSend');
      if (sendBtn)
        sendBtn.addEventListener('click', function () {
          if (state.streaming) {
            if (state.streamCtrl) state.streamCtrl.cancel();
            return;
          }
          doSend();
        });
      var input = el('#chatInput');
      if (input) {
        input.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
            ev.preventDefault();
            doSend();
          }
        });
        input.addEventListener('input', autoGrow);
        input.focus();
      }

      state.list = (await window.ami.invoke('chat:list')) || [];
      if (!state.convo && state.list.length) {
        try {
          state.convo = await window.ami.invoke('chat:load', { id: state.list[0].id });
        } catch (e) {
          state.convo = null;
        }
      }
      setBusy(state.streaming);
      renderList();
      renderHead();
      renderThread();
    }
  };

  AMI.views.chat.openById = function (id) {
    if (!state.el || !id) return;
    openConvo(String(id));
  };
})();