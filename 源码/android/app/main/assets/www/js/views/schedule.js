/* 阿秘 · 日程（列表 / 周视图 / 月视图 / 冲突提示 / 稍后提醒；v1.1.0） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var REPEAT_LABEL = { none: '', daily: '每天', weekly: '每周', monthly: '每月', yearly: '每年' };
  var WEEK_SHORT = ['一', '二', '三', '四', '五', '六', '日'];
  var MAX_SCHEDULE_NOTE = 10000;

  var mode = 'list';
  var anchor = new Date();
  var selectedDay = D.dateKey(new Date());

  function remindLabel(v) {
    if (v === -1) return '不提醒';
    if (v === 0) return '准点提醒';
    return v > 0 ? '提前 ' + v + ' 分钟' : '';
  }

  function dateVal(d) {
    return D.dateKey(d);
  }

  function startOfWeek(d) {
    var s = D.startOf(d);
    var wd = s.getDay();
    s.setDate(s.getDate() + (wd === 0 ? -6 : 1 - wd));
    return s;
  }

  function addDays(d, n) {
    var x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }

  function tomorrow9() {
    var d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return D.fmtDT(d);
  }

  function snoozeLabel(sn) {
    if (!sn || !sn.until) return '';
    var d = D.parseDT(sn.until);
    if (!d) return '';
    var today = D.dateKey(new Date());
    return '稍后提醒 ' + (D.dateKey(d) === today ? D.clock(d) : D.shortDate(d) + ' ' + D.clock(d));
  }

  function openScheduleModal(src) {
    var s = App.state.settings || {};
    var isEdit = !!(src && src.id);
    var st = src ? D.parseDT(src.start) : null;
    var en = src && src.end ? D.parseDT(src.end) : null;
    var defaultRemind = typeof s.remindBefore === 'number' ? s.remindBefore : 15;
    var remind = src && typeof src.remindBefore === 'number' ? src.remindBefore : defaultRemind;
    var repeat = (src && src.repeat) || 'none';

    var remindOpts = [
      [-1, '不提醒'],
      [0, '准点提醒'],
      [5, '提前 5 分钟'],
      [15, '提前 15 分钟'],
      [30, '提前 30 分钟'],
      [60, '提前 1 小时']
    ]
      .map(function (o) {
        return '<option value="' + o[0] + '"' + (Number(o[0]) === Number(remind) ? ' selected' : '') + '>' + o[1] + '</option>';
      })
      .join('');

    var repeatOpts = [
      ['none', '不重复'],
      ['daily', '每天'],
      ['weekly', '每周'],
      ['monthly', '每月'],
      ['yearly', '每年']
    ]
      .map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === repeat ? ' selected' : '') + '>' + o[1] + '</option>';
      })
      .join('');

    var bodyHtml =
      '<div class="field"><label>日程标题</label><input id="fTitle" class="input" maxlength="120" placeholder="如：和示例客户开会" value="' +
      esc(src ? src.title : '') +
      '" /></div>' +
      '<div class="two-col">' +
      '<div class="field"><label>日期</label><input id="fDate" type="date" class="input" value="' +
      dateVal(st || new Date()) +
      '" /></div>' +
      '<div class="field"><label>重复</label><select id="fRepeat" class="select">' +
      repeatOpts +
      '</select></div>' +
      '</div>' +
      '<div class="field"><label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input id="fAllDay" type="checkbox" ' +
      (src && src.allDay ? 'checked' : '') +
      ' style="width:15px;height:15px;accent-color:var(--jade);" /> 全天</label></div>' +
      '<div class="two-col">' +
      '<div class="field"><label>开始时间</label><input id="fTime" type="time" class="input" value="' +
      (src && !src.allDay && st ? D.clock(st) : '09:00') +
      '" /></div>' +
      '<div class="field"><label>结束时间（可选）</label><input id="fEnd" type="time" class="input" value="' +
      (en ? D.clock(en) : '') +
      '" /></div>' +
      '</div>' +
      '<div class="field"><label>提醒</label><select id="fRemind" class="select">' +
      remindOpts +
      '</select></div>' +
      '<div class="field"><label>备注（可选）</label><textarea id="fNote" class="textarea" rows="2" placeholder="地点、要带的东西…">' +
      esc(src ? src.note || '' : '') +
      '</textarea><div id="fNoteHint" class="f-hint char-hint" aria-live="polite"></div></div>';

    D.showModal({
      title: isEdit ? '编辑日程' : '新建日程',
      bodyHtml: bodyHtml,
      footerHtml: '<button class="btn ghost" data-act="cancel">取消</button><button class="btn primary" data-act="save">保存</button>',
      onMount: function (card, close) {
        var allDay = card.querySelector('#fAllDay');
        var timeEl = card.querySelector('#fTime');
        var endEl = card.querySelector('#fEnd');
        function syncAllDay() {
          timeEl.disabled = allDay.checked;
          endEl.disabled = allDay.checked;
          timeEl.style.opacity = allDay.checked ? '0.45' : '1';
          endEl.style.opacity = allDay.checked ? '0.45' : '1';
        }
        allDay.addEventListener('change', syncAllDay);
        syncAllDay();
        var noteEl = card.querySelector('#fNote');
        var noteLimit = D.bindCharLimit(noteEl, card.querySelector('#fNoteHint'), MAX_SCHEDULE_NOTE, { action: '保存' });

        card.querySelector('[data-act="cancel"]').addEventListener('click', close);
        card.querySelector('[data-act="save"]').addEventListener('click', async function () {
          var title = card.querySelector('#fTitle').value.trim();
          if (!title) {
            D.toast('请填写日程标题', 'warn');
            return;
          }
          var date = card.querySelector('#fDate').value;
          if (!date) {
            D.toast('请选择日期', 'warn');
            return;
          }
          var noteSt = noteLimit.check();
          if (!noteSt.ok) {
            D.toast('备注最多 ' + MAX_SCHEDULE_NOTE + ' 字，已超出 ' + noteSt.over + ' 字，请删减后再保存', 'warn', 3000);
            noteEl.focus();
            return;
          }
          var payload = {
            title: title,
            allDay: allDay.checked,
            repeat: card.querySelector('#fRepeat').value,
            remindBefore: Number(card.querySelector('#fRemind').value),
            note: noteEl.value.trim()
          };
          if (allDay.checked) {
            payload.start = date + 'T00:00';
            payload.end = null;
          } else {
            var t1 = timeEl.value || '09:00';
            var t2 = endEl.value;
            if (t2 && t2 <= t1) {
              D.toast('结束时间要晚于开始时间', 'warn');
              return;
            }
            payload.start = date + 'T' + t1;
            payload.end = t2 ? date + 'T' + t2 : null;
          }
          var r;
          if (isEdit) r = await window.ami.invoke('schedules:update', Object.assign({ id: src.id }, payload));
          else r = await window.ami.invoke('schedules:add', payload);
          if (r && r.ok) {
            D.toast(isEdit ? '日程已更新' : '日程已添加', 'ok');
            close();
          } else {
            D.toast((r && r.error) || '保存失败', 'warn');
          }
        });
      }
    });
  }

  function openSnoozeModal(o) {
    var src = o.src;
    var choices = [
      { label: '10 分钟后', until: D.afterMinutes(10) },
      { label: '30 分钟后', until: D.afterMinutes(30) },
      { label: '1 小时后', until: D.afterMinutes(60) },
      { label: '明天 09:00', until: tomorrow9() }
    ];
    D.showModal({
      title: '日程稍后提醒',
      bodyHtml:
        '<div class="modal-note">把「' +
        esc(src.title) +
        '」（' +
        esc(src.allDay ? '全天' : D.clock(o.start)) +
        '）的提醒推迟到：</div>' +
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
            var r = await window.ami.invoke('reminders:snooze', {
              kind: 'schedule',
              id: src.id,
              occKey: o.occKey,
              until: c.until
            });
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

  function occurrenceHtml(o, conflictMap, snoozedMap) {
    var src = o.src;
    var t1 = src.allDay ? '全天' : D.clock(o.start);
    var t2 = !src.allDay && o.end ? D.clock(o.end) : '';
    var tags = '';
    if (src.repeat && src.repeat !== 'none' && REPEAT_LABEL[src.repeat]) {
      tags += '<span class="tag jade">' + REPEAT_LABEL[src.repeat] + '</span>';
    }
    var rl = typeof src.remindBefore === 'number' ? remindLabel(src.remindBefore) : '';
    if (rl) tags += '<span class="tag">' + esc(rl) + '</span>';
    var sn = snoozedMap && snoozedMap['schedule|' + o.occKey];
    var snLabel = snoozeLabel(sn);
    if (snLabel) tags += '<span class="tag gold">' + esc(snLabel) + '</span>';
    var clashTitles = conflictMap && conflictMap[o.occKey];
    if (clashTitles && clashTitles.length) {
      tags += '<span class="tag accent">冲突：' + esc(clashTitles.join('、')) + '</span>';
    }
    return (
      '<div class="sched-row' +
      (clashTitles && clashTitles.length ? ' has-conflict' : '') +
      '" data-id="' +
      src.id +
      '" data-occ-key="' +
      esc(o.occKey) +
      '">' +
      '<div class="time-col"><div class="t1">' +
      esc(t1) +
      '</div><div class="t2">' +
      esc(t2) +
      '</div></div>' +
      '<div class="sched-body"><div class="s-title">' +
      esc(src.title) +
      '</div>' +
      (tags ? '<div class="todo-meta" style="margin-top:5px;">' + tags + '</div>' : '') +
      (src.note
        ? '<div class="s-note-wrap"><div class="s-note s-note-clamp">' +
          esc(src.note) +
          '</div><button class="s-note-toggle" type="button" data-act="note-toggle" aria-expanded="false" hidden>展开全部</button></div>'
        : '') +
      '</div>' +
      '<div class="row-actions">' +
      (!src.allDay
        ? '<button class="icon-btn sched-act" data-act="snooze" title="稍后提醒" aria-label="稍后提醒">' +
          icon('clock', 15) +
          '<span class="ra-txt">稍后</span></button>'
        : '') +
      '<button class="icon-btn sched-act" data-act="edit" title="编辑" aria-label="编辑">' +
      icon('edit', 15) +
      '<span class="ra-txt">编辑</span></button>' +
      '<button class="icon-btn sched-act danger" data-act="del" title="删除" aria-label="删除">' +
      icon('trash', 15) +
      '<span class="ra-txt">删除</span></button>' +
      '</div></div>'
    );
  }

  function conflictBannerHtml(conf) {
    if (!conf.pairs.length) return '';
    var seen = {};
    var lines = [];
    for (var i = 0; i < conf.pairs.length && lines.length < 3; i++) {
      var p = conf.pairs[i];
      var key = p.a.start.getTime() + '|' + p.b.start.getTime() + '|' + p.a.src.id + '|' + p.b.src.id;
      if (seen[key]) continue;
      seen[key] = 1;
      var day = D.dayLabel(p.a.start);
      lines.push(
        esc(day + ' ' + D.clock(p.a.start) + '：' + p.a.src.title + ' 与 ' + p.b.src.title + ' 时间冲突')
      );
    }
    return (
      '<div class="conflict-banner">' +
      icon('alert', 16) +
      '<div><b>发现 ' +
      conf.pairs.length +
      ' 处时间冲突</b>' +
      (lines.length ? '<div class="conflict-lines">' + lines.join('<br/>') + '</div>' : '') +
      '</div></div>'
    );
  }

  function weekRange() {
    var ws = startOfWeek(anchor);
    return { start: ws, end: addDays(ws, 6) };
  }

  function weekShortLabel(d) {
    return '周' + WEEK_SHORT[(d.getDay() + 6) % 7];
  }

  function sortOcc(list) {
    return list.slice().sort(function (a, b) {
      var aa = !!(a.src && a.src.allDay);
      var bb = !!(b.src && b.src.allDay);
      if (aa !== bb) return aa ? -1 : 1;
      return a.start.getTime() - b.start.getTime();
    });
  }

  function monthRange() {
    var ms = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    var gs = startOfWeek(ms);
    var me = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    var ge = addDays(gs, 41);
    return { monthStart: ms, monthEnd: me, gridStart: gs, gridEnd: ge };
  }

  function monthLabel(d) {
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月';
  }

  // ---------- v1.4.8：日程日期选择器（范围文字可点 → 底部日历弹层，任意日期快速跳转） ----------
  var datePicker = null;
  var renderSeq = 0;

  function closeDatePicker(restoreFocus) {
    if (!datePicker) return false;
    var prev = datePicker.prevFocus;
    try {
      if (datePicker.keyHandler) document.removeEventListener('keydown', datePicker.keyHandler, true);
    } catch (e) {}
    if (datePicker.mask && datePicker.mask.parentNode) datePicker.mask.parentNode.removeChild(datePicker.mask);
    datePicker = null;
    if (restoreFocus && prev && prev.focus && document.contains(prev)) {
      try {
        prev.focus({ preventScroll: true });
      } catch (e) {
        try {
          prev.focus();
        } catch (e2) {}
      }
    }
    return true;
  }

  // 水平滑动识别：左滑 → next(+1)，右滑 → prev(-1)；竖向滚动不触发
  function bindSwipe(el, onSwipe) {
    if (!el) return;
    var sx = 0,
      sy = 0,
      st = 0,
      active = false;
    el.addEventListener(
      'touchstart',
      function (ev) {
        if (!ev.touches || ev.touches.length !== 1) {
          active = false;
          return;
        }
        var t = ev.touches[0];
        sx = t.clientX;
        sy = t.clientY;
        st = Date.now();
        active = true;
      },
      { passive: true }
    );
    el.addEventListener(
      'touchend',
      function (ev) {
        if (!active) return;
        active = false;
        var t = ev.changedTouches && ev.changedTouches[0];
        if (!t) return;
        var dx = t.clientX - sx,
          dy = t.clientY - sy,
          dt = Date.now() - st;
        if (dt > 900) return;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
        onSwipe(dx < 0 ? 1 : -1);
      },
      { passive: true }
    );
    el.addEventListener(
      'touchcancel',
      function () {
        active = false;
      },
      { passive: true }
    );
  }

  function pickerShift(dir) {
    var p = datePicker;
    if (!p) return;
    if (p.view === 'months') {
      p.year += dir;
    } else {
      var d = new Date(p.year, p.month + dir, 1);
      p.year = d.getFullYear();
      p.month = d.getMonth();
    }
    renderPicker();
  }

  function renderPicker() {
    var p = datePicker;
    if (!p) return;
    var content = p.mask.querySelector('#schedPickerContent');
    var ym = p.mask.querySelector('#schedPickerYM');
    if (!content || !ym) return;
    var today = new Date();
    var todayKey = dateVal(today);
    var isMonths = p.view === 'months';
    ym.innerHTML =
      esc(isMonths ? p.year + '年' : p.year + '年' + (p.month + 1) + '月') +
      '<span class="sched-pk-caret" aria-hidden="true">▾</span>';
    ym.setAttribute('aria-expanded', isMonths ? 'true' : 'false');
    ym.setAttribute(
      'aria-label',
      isMonths ? p.year + '年，点按返回日历' : p.year + '年' + (p.month + 1) + '月，点按选择年份和月份'
    );
    var prevBtn = p.mask.querySelector('[data-pk-nav="-1"]');
    var nextBtn = p.mask.querySelector('[data-pk-nav="1"]');
    if (prevBtn) prevBtn.setAttribute('aria-label', isMonths ? '上一年' : '上一个月');
    if (nextBtn) nextBtn.setAttribute('aria-label', isMonths ? '下一年' : '下一个月');

    var html = '';
    if (isMonths) {
      var selD = D.parseDT(p.selected);
      var selY = selD ? selD.getFullYear() : -1;
      var selM = selD ? selD.getMonth() : -1;
      html += '<div class="sched-pk-months" role="group" aria-label="' + esc(p.year + '年 月份') + '">';
      for (var mi = 0; mi < 12; mi++) {
        var isCur = p.year === today.getFullYear() && mi === today.getMonth();
        var isSel = p.year === selY && mi === selM;
        html +=
          '<button type="button" class="sched-pk-month' +
          (isCur ? ' today' : '') +
          (isSel ? ' selected' : '') +
          '" data-pk-month="' +
          mi +
          '"' +
          (isSel ? ' aria-pressed="true"' : '') +
          '><span class="sched-pk-month-num">' +
          (mi + 1) +
          '月</span>' +
          (isCur ? '<span class="sched-pk-month-tag">本月</span>' : '') +
          '</button>';
      }
      html += '</div>';
    } else {
      var gridStart = startOfWeek(new Date(p.year, p.month, 1));
      var occ = D.expandSchedules(p.items, gridStart, addDays(gridStart, 42));
      var evSet = {};
      occ.forEach(function (o) {
        evSet[dateVal(o.start)] = true;
      });
      html +=
        '<div class="sched-pk-wd-row">' +
        WEEK_SHORT.map(function (w) {
          return '<span class="sched-pk-wd">' + w + '</span>';
        }).join('') +
        '</div>';
      html += '<div class="sched-pk-grid" role="group" aria-label="' + esc(p.year + '年' + (p.month + 1) + '月 日历') + '">';
      for (var gi = 0; gi < 42; gi++) {
        var day = addDays(gridStart, gi);
        var dk = dateVal(day);
        var inMonth = day.getMonth() === p.month;
        var hasEv = !!evSet[dk];
        var cls =
          'sched-pk-day' +
          (inMonth ? '' : ' outside') +
          (dk === todayKey ? ' today' : '') +
          (dk === p.selected ? ' selected' : '') +
          (hasEv ? ' has-ev' : '');
        var label =
          (day.getFullYear() !== p.year ? day.getFullYear() + '年' : '') +
          (day.getMonth() + 1) +
          '月' +
          day.getDate() +
          '日' +
          (hasEv ? '，有日程' : '') +
          (dk === todayKey ? '，今天' : '');
        html +=
          '<button type="button" class="' +
          cls +
          '" data-pk-day="' +
          dk +
          '"' +
          (dk === p.selected ? ' aria-pressed="true"' : '') +
          (dk === todayKey ? ' aria-current="date"' : '') +
          ' aria-label="' +
          esc(label) +
          '"><span class="sched-pk-num">' +
          day.getDate() +
          '</span><span class="sched-pk-dot" aria-hidden="true"></span></button>';
      }
      html += '</div>';
    }
    content.innerHTML = html;
    content.scrollTop = 0;
  }

  function openDatePicker(el, items) {
    closeDatePicker(false);
    var now = new Date();
    var todayKey = dateVal(now);
    var base = D.parseDT(selectedDay) || D.parseDT(todayKey) || now;
    var mask = document.createElement('div');
    mask.className = 'sched-picker-mask';
    mask.id = 'schedPickerMask';
    mask.innerHTML =
      '<div class="sched-picker-sheet" role="dialog" aria-modal="true" aria-labelledby="schedPickerYM" tabindex="-1">' +
      '<div class="sched-pk-grab" aria-hidden="true"></div>' +
      '<div class="sched-pk-head">' +
      '<button type="button" class="sched-pk-nav" data-pk-nav="-1" aria-label="上一个月">‹</button>' +
      '<button type="button" class="sched-pk-ym" id="schedPickerYM" aria-haspopup="true" aria-expanded="false"></button>' +
      '<button type="button" class="sched-pk-nav" data-pk-nav="1" aria-label="下一个月">›</button>' +
      '<button type="button" class="sched-pk-close" id="schedPickerClose" aria-label="关闭日期选择">×</button>' +
      '</div>' +
      '<div class="sched-pk-content" id="schedPickerContent"></div>' +
      '<div class="sched-pk-foot">' +
      '<span class="sched-pk-legend"><i aria-hidden="true"></i>有日程</span>' +
      '<button type="button" class="sched-pk-today" id="schedPickerToday">回到今天</button>' +
      '</div>' +
      '</div>';
    var sheet = mask.querySelector('.sched-picker-sheet');
    var prevFocus = document.activeElement;
    datePicker = {
      mask: mask,
      year: base.getFullYear(),
      month: base.getMonth(),
      view: 'days',
      items: items || [],
      selected: selectedDay || todayKey,
      ignoreClickUntil: 0,
      prevFocus: prevFocus,
      keyHandler: null,
    };

    function pick(dk) {
      if (!datePicker) return;
      var picked = D.parseDT(dk) || new Date();
      closeDatePicker(false);
      anchor = picked;
      selectedDay = dk;
      AMI.views.schedule.render(el);
    }

    mask.addEventListener('click', function (ev) {
      if (ev.target === mask) closeDatePicker(true);
    });
    mask.querySelector('#schedPickerClose').addEventListener('click', function () {
      closeDatePicker(true);
    });
    mask.querySelector('#schedPickerYM').addEventListener('click', function () {
      var p = datePicker;
      if (!p) return;
      p.view = p.view === 'months' ? 'days' : 'months';
      renderPicker();
    });
    Array.prototype.forEach.call(mask.querySelectorAll('[data-pk-nav]'), function (b) {
      b.addEventListener('click', function () {
        pickerShift(parseInt(b.getAttribute('data-pk-nav'), 10) || 0);
      });
    });
    mask.querySelector('#schedPickerToday').addEventListener('click', function () {
      pick(todayKey);
    });

    var content = mask.querySelector('#schedPickerContent');
    content.addEventListener('click', function (ev) {
      var p = datePicker;
      if (!p) return;
      if (Date.now() < p.ignoreClickUntil) return;
      var t = ev.target;
      var dayBtn = t && t.closest ? t.closest('[data-pk-day]') : null;
      if (dayBtn) {
        pick(dayBtn.getAttribute('data-pk-day'));
        return;
      }
      var monBtn = t && t.closest ? t.closest('[data-pk-month]') : null;
      if (monBtn) {
        p.month = parseInt(monBtn.getAttribute('data-pk-month'), 10) || 0;
        p.view = 'days';
        renderPicker();
      }
    });
    // 日期弹层内左右滑切月（仅日历网格态；年份月份网格态不拦截）
    bindSwipe(content, function (dir) {
      var p = datePicker;
      if (!p || p.view !== 'days') return;
      p.ignoreClickUntil = Date.now() + 350;
      var d = new Date(p.year, p.month + dir, 1);
      p.year = d.getFullYear();
      p.month = d.getMonth();
      renderPicker();
    });

    datePicker.keyHandler = function (ev) {
      if (ev.key === 'Escape' && datePicker) {
        ev.preventDefault();
        closeDatePicker(true);
      }
    };
    document.addEventListener('keydown', datePicker.keyHandler, true);

    document.body.appendChild(mask);
    renderPicker();
    try {
      sheet.focus({ preventScroll: true });
    } catch (e) {}
  }

  AMI.views.schedule = {
    async render(el) {
      var seq = ++renderSeq;
      closeDatePicker(false);
      var items = (await window.ami.invoke('schedules:list')) || [];
      var snoozed = (await window.ami.invoke('reminders:list')) || {};
      if (seq !== renderSeq) return;
      var todayKey = dateVal(new Date());

      var viewStart, viewEnd, occ, rangeLabel, subCountText;
      if (mode === 'week') {
        var wr = weekRange();
        viewStart = wr.start;
        viewEnd = new Date(addDays(wr.end, 1).getTime() - 1);
        occ = D.expandSchedules(items, wr.start, addDays(wr.end, 1));
        rangeLabel = (wr.start.getMonth() + 1) + '月' + wr.start.getDate() + '日 - ' + (wr.end.getMonth() + 1) + '月' + wr.end.getDate() + '日';
        subCountText = '本周共 ' + occ.length + ' 个安排';
      } else if (mode === 'month') {
        var mr = monthRange();
        viewStart = mr.gridStart;
        viewEnd = new Date(addDays(mr.gridEnd, 1).getTime() - 1);
        occ = D.expandSchedules(items, mr.gridStart, addDays(mr.gridEnd, 1));
        rangeLabel = monthLabel(mr.monthStart);
        subCountText = '本月网格内共 ' + occ.length + ' 个安排';
      } else {
        viewStart = D.startOf(new Date());
        viewEnd = new Date(viewStart.getTime() + 60 * 86400000);
        occ = D.expandSchedules(items, viewStart, viewEnd);
        subCountText = '今天起 60 天内共 ' + occ.length + ' 个安排 · 到点会通过系统通知提醒你';
      }
      var conf = D.findConflicts(occ);
      var byId = {};
      items.forEach(function (x) { byId[x.id] = x; });

      var bodyHtml = '';
      if (mode === 'list') {
        var groups = [];
        var map = {};
        occ.forEach(function (o) {
          var key = dateVal(o.start);
          if (!map[key]) {
            map[key] = { label: D.dayLabel(o.start), items: [] };
            groups.push(map[key]);
          }
          map[key].items.push(o);
        });
        bodyHtml = groups.length
          ? groups
              .map(function (g) {
                return (
                  '<div class="group-label">' +
                  esc(g.label) +
                  ' · ' +
                  g.items.length +
                  ' 项</div>' +
                  g.items
                    .map(function (o) {
                      return occurrenceHtml(o, conf.byKey, snoozed);
                    })
                    .join('')
                );
              })
              .join('')
          : '<div class="empty"><div class="empty-icon">' +
            icon('calendar', 28) +
            '</div><div>还没有日程</div><div class="empty-sub">在上方说一句话，或者点右上角「新建日程」</div></div>';
      } else if (mode === 'week') {
        var ws = weekRange().start;
        var weekEnd = addDays(ws, 7);
        var selDate = D.parseDT(selectedDay);
        if (!selDate || selDate < ws || selDate >= weekEnd) {
          var todayDate = D.startOf(new Date());
          selDate = todayDate >= ws && todayDate < weekEnd ? todayDate : ws;
          selectedDay = dateVal(selDate);
        }
        var strip = '';
        for (var wi = 0; wi < 7; wi++) {
          var wday = addDays(ws, wi);
          var wdk = dateVal(wday);
          var wlist = sortOcc(occ.filter(function (o) { return dateVal(o.start) === wdk; }));
          strip +=
            '<button type="button" class="week-day' +
            (wdk === todayKey ? ' today' : '') +
            (wdk === selectedDay ? ' selected' : '') +
            (wlist.length ? ' has-ev' : '') +
            '" data-day="' +
            wdk +
            '" aria-pressed="' +
            (wdk === selectedDay ? 'true' : 'false') +
            '" aria-label="' +
            esc((wday.getMonth() + 1) + '月' + wday.getDate() + '日 ' + weekShortLabel(wday) + '，' + wlist.length + ' 项') +
            '"><span class="week-day-wd">' +
            weekShortLabel(wday) +
            '</span><span class="week-day-date">' +
            (wday.getMonth() + 1) +
            '/' +
            wday.getDate() +
            '</span><span class="week-day-count">' +
            (wlist.length ? wlist.length + ' 项' : '—') +
            '</span></button>';
        }
        var selDayOcc = sortOcc(occ.filter(function (o) { return dateVal(o.start) === selectedDay; }));
        var selLabel =
          (selectedDay === todayKey ? '今天 · ' : '') +
          (selDate.getMonth() + 1) +
          '月' +
          selDate.getDate() +
          '日 ' +
          weekShortLabel(selDate) +
          ' · ' +
          selDayOcc.length +
          ' 项';
        bodyHtml =
          '<div class="card week-agenda-card">' +
          '<div class="week-strip" role="tablist" aria-label="选择星期">' +
          strip +
          '</div>' +
          '<div class="week-agenda-panel">' +
          '<div class="group-label week-panel-label">' +
          esc(selLabel) +
          '</div>' +
          (selDayOcc.length
            ? selDayOcc.map(function (o) { return occurrenceHtml(o, conf.byKey, snoozed); }).join('')
            : '<div class="empty" style="padding:18px 0;">这一天没有安排</div>') +
          '</div></div>';
      } else {
        var mr2 = monthRange();
        var weekdays = WEEK_SHORT.map(function (w, idx) {
          return '<div class="month-wd">周' + w + '</div>';
        }).join('');
        var cells = '';
        for (var j = 0; j < 42; j++) {
          var day2 = addDays(mr2.gridStart, j);
          var dk2 = dateVal(day2);
          var inMonth = day2.getMonth() === mr2.monthStart.getMonth();
          var dayOcc = occ
            .filter(function (o) { return dateVal(o.start) === dk2; })
            .sort(function (a, b) { return a.start.getTime() - b.start.getTime(); });
          var dayHasConflict = dayOcc.some(function (o) {
            return !!(conf.byKey[o.occKey] && conf.byKey[o.occKey].length);
          });
          var chips = dayOcc
            .slice(0, 3)
            .map(function (o) {
              var hasClash = !!(conf.byKey[o.occKey] && conf.byKey[o.occKey].length);
              return (
                '<div class="month-event' +
                (hasClash ? ' conflict' : '') +
                '" data-id="' +
                o.src.id +
                '" title="' +
                esc(o.src.title) +
                '"><span>' +
                esc(o.src.allDay ? '全天' : D.clock(o.start)) +
                '</span> ' +
                esc(o.src.title) +
                '</div>'
              );
            })
            .join('');
          cells +=
            '<div class="month-cell' +
            (inMonth ? '' : ' outside') +
            (dk2 === todayKey ? ' today' : '') +
            (dk2 === selectedDay ? ' selected' : '') +
            (dayHasConflict ? ' has-conflict' : '') +
            '" data-day="' +
            dk2 +
            '">' +
            '<div class="month-day-num">' +
            day2.getDate() +
            '</div>' +
            '<div class="month-events">' +
            chips +
            (dayOcc.length > 3 ? '<div class="month-more">+' + (dayOcc.length - 3) + ' 项</div>' : '') +
            '</div></div>';
        }
        var selected = D.parseDT(selectedDay) || new Date();
        var selOcc = occ
          .filter(function (o) { return dateVal(o.start) === selectedDay; })
          .sort(function (a, b) { return a.start.getTime() - b.start.getTime(); });
        var panel =
          '<div class="month-day-panel"><div class="group-label">' +
          (selected.getMonth() + 1) +
          '月' +
          selected.getDate() +
          '日 · ' +
          D.weekday(selected) +
          ' · ' +
          selOcc.length +
          ' 项</div>' +
          (selOcc.length
            ? selOcc
                .map(function (o) {
                  return occurrenceHtml(o, conf.byKey, snoozed);
                })
                .join('')
            : '<div class="empty" style="padding:18px 0;">这一天没有安排</div>') +
          '</div>';
        bodyHtml = '<div class="card month-card"><div class="month-wd-row">' + weekdays + '</div><div class="month-grid">' + cells + '</div></div>' + panel;
      }

      var navHtml =
        mode === 'list'
          ? ''
          : '<div class="sched-nav"><button type="button" class="btn ghost sm" data-nav="prev" aria-label="' +
            (mode === 'week' ? '上一周' : '上一个月') +
            '">‹</button><button type="button" class="btn ghost sm" data-nav="today">今天</button><button type="button" class="btn ghost sm" data-nav="next" aria-label="' +
            (mode === 'week' ? '下一周' : '下一个月') +
            '">›</button><button type="button" class="sched-range-btn" id="schedRangeBtn" aria-haspopup="dialog" aria-expanded="false" title="选择日期" aria-label="' +
            esc(rangeLabel) +
            '，点按选择日期"><span>' +
            esc(rangeLabel) +
            '</span><span class="sched-range-caret" aria-hidden="true">▾</span></button></div>';

      el.innerHTML =
        '<div class="page">' +
        '<header class="page-head">' +
        '<div><div class="eyebrow">SCHEDULE · 日程</div><h1 class="page-title">日程</h1>' +
        '<div class="page-sub">' +
        esc(subCountText) +
        '</div></div>' +
        '<div class="head-actions"><button class="btn primary" id="btnNewSched">' +
        icon('plus', 16) +
        ' 新建日程</button></div>' +
        '</header>' +
        '<div class="quick-bar">' +
        '<span class="qb-label">一句话添加</span>' +
        '<input id="sqInput" class="input" placeholder="例如：明天下午 3 点在 3 号会议室和客户过方案，提前半小时提醒我" autocomplete="off" />' +
        '<button class="btn jade sm" id="sqBtn">' +
        icon('sparkles', 14) +
        ' 阿秘来记</button>' +
        '</div>' +
        '<div class="sched-toolbar">' +
        '<div class="seg" id="schedMode">' +
        '<button class="seg-btn' + (mode === 'list' ? ' active' : '') + '" data-mode="list">' + icon('list', 14) + ' 列表</button>' +
        '<button class="seg-btn' + (mode === 'week' ? ' active' : '') + '" data-mode="week">' + icon('grid', 14) + ' 周</button>' +
        '<button class="seg-btn' + (mode === 'month' ? ' active' : '') + '" data-mode="month">' + icon('calendar', 14) + ' 月</button>' +
        '</div>' +
        navHtml +
        '</div>' +
        (conf.pairs.length ? conflictBannerHtml(conf) : '') +
        (mode === 'list' ? '<div class="card list-card">' + bodyHtml + '</div>' : bodyHtml) +
        '</div>';

      // 模式 / 导航
      function stepMonth(dir) {
        if (mode !== 'month') return;
        var m = new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1);
        anchor = m;
        var now = new Date();
        selectedDay = now.getFullYear() === m.getFullYear() && now.getMonth() === m.getMonth() ? dateVal(now) : dateVal(m);
        AMI.views.schedule.render(el);
      }
      D.$$('#schedMode [data-mode]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          mode = b.getAttribute('data-mode') || 'list';
          anchor = new Date();
          selectedDay = dateVal(new Date());
          AMI.views.schedule.render(el);
        });
      });
      D.$$('[data-nav]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          var act = b.getAttribute('data-nav');
          if (act === 'today') {
            anchor = new Date();
            selectedDay = dateVal(new Date());
          } else {
            var dir = act === 'prev' ? -1 : 1;
            if (mode === 'week') {
              var oldWs = startOfWeek(anchor);
              var sd = D.parseDT(selectedDay);
              var offset = sd ? Math.round((D.startOf(sd).getTime() - oldWs.getTime()) / 86400000) : 0;
              if (offset < 0 || offset > 6) offset = 0;
              anchor = addDays(anchor, 7 * dir);
              selectedDay = dateVal(addDays(startOfWeek(anchor), offset));
            } else if (mode === 'month') {
              stepMonth(dir);
              return;
            }
          }
          AMI.views.schedule.render(el);
        });
      });
      var rangeBtn = D.$('#schedRangeBtn', el);
      if (rangeBtn)
        rangeBtn.addEventListener('click', function () {
          openDatePicker(el, items);
        });

      // 月视图：点格子切换选中日；点事件直接编辑；左右滑切月（v1.4.8）
      if (mode === 'month') {
        D.$$('.month-cell', el).forEach(function (cell) {
          cell.addEventListener('click', function () {
            selectedDay = cell.getAttribute('data-day') || selectedDay;
            AMI.views.schedule.render(el);
          });
        });
        D.$$('.month-event', el).forEach(function (ch) {
          ch.addEventListener('click', function (ev) {
            ev.stopPropagation();
            var src = byId[ch.getAttribute('data-id')];
            if (src) openScheduleModal(src);
          });
        });
        var mgrid = D.$('.month-grid', el);
        if (mgrid)
          bindSwipe(mgrid, function (dir) {
            stepMonth(dir);
          });
      }
      if (mode === 'week') {
        D.$$('.week-day', el).forEach(function (b) {
          b.addEventListener('click', function () {
            selectedDay = b.getAttribute('data-day') || selectedDay;
            AMI.views.schedule.render(el);
          });
        });
      }

      var btnNew = D.$('#btnNewSched', el);
      if (btnNew)
        btnNew.addEventListener('click', function () {
          openScheduleModal(null);
        });

      var todayStr = dateVal(new Date());
      D.$$('.sched-row', el).forEach(function (row) {
        var id = row.getAttribute('data-id');
        var src = byId[id];
        var occKey = row.getAttribute('data-occ-key') || '';
        var editBtn = row.querySelector('[data-act="edit"]');
        var delBtn = row.querySelector('[data-act="del"]');
        var snoozeBtn = row.querySelector('[data-act="snooze"]');
        if (editBtn)
          editBtn.addEventListener('click', function () {
            if (src) openScheduleModal(src);
          });
        if (snoozeBtn)
          snoozeBtn.addEventListener('click', function () {
            var occStart = D.parseDT(occKey.split('|')[1]);
            if (!src || !occStart) return;
            var fake = { src: src, occKey: occKey, start: occStart, end: src.end ? D.parseDT(src.end) : null };
            openSnoozeModal(fake);
          });
        if (delBtn)
          delBtn.addEventListener('click', async function () {
            if (!src) return;
            var ok = await D.confirmBox({
              title: '删除日程',
              text:
                (src.repeat && src.repeat !== 'none' ? '这是一条重复日程，删除后所有重复都会取消。' : '删除后无法恢复。') +
                '确定删除「' +
                src.title +
                '」吗？',
              danger: true,
              okText: '删除'
            });
            if (!ok) return;
            await window.ami.invoke('schedules:remove', { id: src.id });
            D.toast('已删除', 'ok');
          });
      });

      // 长备注默认折叠为 3 行，确实溢出时才显示「展开全部」（与待办共用同一套折叠交互）
      D.bindNoteToggles(el);

      var qInput = D.$('#sqInput', el);
      var qBtn = D.$('#sqBtn', el);
      var running = false;
      async function runQuick() {
        var text = qInput.value.trim();
        if (!text || running) return;
        running = true;
        qBtn.disabled = true;
        var r;
        try {
          r = await window.ami.invoke('agent:intent', { text: text });
        } catch (e) {
          r = { ok: false, error: String((e && e.message) || e) };
        }
        running = false;
        qBtn.disabled = false;
        if (r && r.code === 'NO_PROVIDER') {
          D.toast('还没接入模型，请先到「设置 → 模型接入」添加服务商', 'warn', 3000);
          return;
        }
        if (r && r.error) {
          D.toast('没办成：' + r.error, 'warn', 3000);
          return;
        }
        if (r && r.ok && r.created && r.created.length) {
          var scheds = r.created.filter(function (x) {
            return x.type === 'schedule';
          });
          var others = r.created.length - scheds.length;
          if (scheds.length) {
            qInput.value = '';
            D.toast('已添加日程：' + scheds[0].title + (others ? '（另有 ' + others + ' 项已记到待办/记忆）' : ''), 'ok', 2600);
          } else {
            qInput.value = '';
            D.toast('已记下 ' + r.created.length + ' 项（非日程，已存到待办/记忆）', 'ok', 2600);
          }
        } else {
          D.toast('没有识别到要记的日程，换个说法试试（比如带上时间和事情）', '', 2800);
        }
      }
      if (qBtn) qBtn.addEventListener('click', runQuick);
      if (qInput)
        qInput.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            runQuick();
          }
        });
    },
    _closePicker: function () {
      return closeDatePicker(false);
    },
  };
})();