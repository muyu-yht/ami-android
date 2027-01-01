/* 阿秘 · 渲染层小工具（DOM / 时间 / 弹窗 / Markdown） */
(function () {
  window.AMI = window.AMI || {};
  var D = {};
  AMI.dom = D;

  // ---------- 基础 ----------
  D.$ = function (sel, root) {
    return (root || document).querySelector(sel);
  };
  D.$$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  D.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  D.pad2 = function (n) {
    return String(n).padStart(2, '0');
  };

  D.uid = function (prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };

  D.debounce = function (fn, ms) {
    var t = null;
    return function () {
      var args = arguments;
      var self = this;
      clearTimeout(t);
      t = setTimeout(function () {
        fn.apply(self, args);
      }, ms || 200);
    };
  };

  // ---------- 时间 ----------
  D.parseDT = function (s) {
    if (!s) return null;
    var m = String(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/);
    if (!m) {
      var d = new Date(s);
      return isNaN(d.getTime()) ? null : d;
    }
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), 0, 0);
  };

  D.clock = function (dt) {
    if (!dt) return '';
    return D.pad2(dt.getHours()) + ':' + D.pad2(dt.getMinutes());
  };

  D.startOf = function (date) {
    var d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  var WEEKS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  D.WEEKS = WEEKS;

  D.weekday = function (date) {
    return WEEKS[new Date(date).getDay()];
  };

  D.dateCN = function (date) {
    var d = new Date(date);
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  };

  D.dayDiff = function (date) {
    var a = D.startOf(date).getTime();
    var b = D.startOf(new Date()).getTime();
    return Math.round((a - b) / 86400000);
  };

  /** 相对日标签：今天 / 明天 / 后天 / 昨天 / 12月31日 周四 */
  D.dayLabel = function (date) {
    if (!date) return '';
    var diff = D.dayDiff(date);
    if (diff === 0) return '今天';
    if (diff === 1) return '明天';
    if (diff === 2) return '后天';
    if (diff === -1) return '昨天';
    if (diff === -2) return '前天';
    var s = date.getMonth() + 1 + '月' + date.getDate() + '日 ' + WEEKS[date.getDay()];
    return s;
  };

  D.shortDate = function (date) {
    if (!date) return '';
    return date.getMonth() + 1 + '月' + date.getDate() + '日';
  };

  D.dateKey = function (date) {
    if (!date) return '';
    var d = new Date(date);
    return d.getFullYear() + '-' + D.pad2(d.getMonth() + 1) + '-' + D.pad2(d.getDate());
  };

  /** 本地 datetime-local 字符串：YYYY-MM-DDTHH:mm（与主进程 timeutil.fmtDT 对齐） */
  D.fmtDT = function (date) {
    if (!date) return '';
    var d = new Date(date);
    return D.dateKey(d) + 'T' + D.pad2(d.getHours()) + ':' + D.pad2(d.getMinutes());
  };

  /** 当前时间往后 N 分钟（四舍五入到分钟） */
  D.afterMinutes = function (mins) {
    var d = new Date(Date.now() + (Number(mins) || 0) * 60000);
    d.setSeconds(0, 0);
    return D.fmtDT(d);
  };

  /** 展开日程（与主进程 timeutil.expandSchedules 保持同一行为，供列表/周/月视图用） */
  D.expandSchedules = function (items, fromDate, toDate) {
    var out = [];
    var from = fromDate ? new Date(fromDate) : D.startOf(new Date());
    var to = toDate ? new Date(toDate) : new Date(from.getTime() + 60 * 86400000);
    (items || []).forEach(function (it) {
      var s = D.parseDT(it.start);
      if (!s) return;
      var e = it.end ? D.parseDT(it.end) : null;
      var dur = e ? Math.max(0, e.getTime() - s.getTime()) : 0;
      var rep = it.repeat || 'none';
      if (rep === 'none' || !rep) {
        if (s.getTime() <= to.getTime() && (e || s).getTime() >= from.getTime() - 12 * 3600000) {
          out.push({ src: it, start: s, end: e, occKey: it.id + '|' + D.fmtDT(s) });
        }
        return;
      }
      var cur = new Date(s.getTime());
      var guard = 0;
      if (cur.getTime() >= from.getTime()) {
        // 起点在区间内：从起点开始
      } else if (rep === 'daily') {
        var dayN = Math.floor((from.getTime() - cur.getTime()) / 86400000);
        cur = new Date(cur.getTime() + dayN * 86400000);
      } else if (rep === 'weekdays') {
        while (cur.getTime() < from.getTime() - 86400000 && guard++ < 4000) cur = new Date(cur.getTime() + 86400000);
      } else if (rep === 'weekly') {
        while (cur.getTime() < from.getTime() - 86400000 && guard++ < 4000) cur = new Date(cur.getTime() + 7 * 86400000);
      } else if (rep === 'monthly') {
        var origDay = s.getDate();
        while (cur.getTime() < from.getTime() - 86400000 && guard++ < 800) {
          var nm = cur.getMonth() + 1;
          var ny = cur.getFullYear() + Math.floor(nm / 12);
          nm = nm % 12;
          var nd = new Date(ny, nm, 1, s.getHours(), s.getMinutes());
          var lastDay = new Date(ny, nm + 1, 0).getDate();
          nd.setDate(Math.min(origDay, lastDay));
          cur = nd;
        }
      } else if (rep === 'yearly') {
        while (cur.getTime() < from.getTime() - 86400000 && guard++ < 80) cur = new Date(cur.getFullYear() + 1, cur.getMonth(), cur.getDate(), cur.getHours(), cur.getMinutes());
      }
      while (cur.getTime() <= to.getTime() && guard++ < 5000) {
        if (rep === 'weekdays') {
          var wd = cur.getDay();
          if (wd === 0 || wd === 6) {
            cur = new Date(cur.getTime() + 86400000);
            continue;
          }
        }
        out.push({ src: it, start: new Date(cur.getTime()), end: dur ? new Date(cur.getTime() + dur) : null, occKey: it.id + '|' + D.fmtDT(cur) });
        if (rep === 'daily' || rep === 'weekdays') cur = new Date(cur.getTime() + 86400000);
        else if (rep === 'weekly') cur = new Date(cur.getTime() + 7 * 86400000);
        else if (rep === 'monthly') {
          var day0 = cur.getDate();
          var base = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, cur.getHours(), cur.getMinutes());
          var ld = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
          base.setDate(Math.min(day0, ld));
          cur = base;
        } else if (rep === 'yearly') cur = new Date(cur.getFullYear() + 1, cur.getMonth(), cur.getDate(), cur.getHours(), cur.getMinutes());
        else break;
      }
    });
    out.sort(function (a, b) {
      return a.start.getTime() - b.start.getTime();
    });
    return out;
  };

  /** 找出同一天内的时间冲突（全天日程不参与；无结束时间的日程仅在开始时间相同时视为冲突） */
  D.findConflicts = function (list) {
    var arr = (list || []).map(function (o) {
      var key = o.occKey || (o.src && o.src.id ? o.src.id + '|' + D.fmtDT(o.start) : D.fmtDT(o.start));
      return { o: o, key: key, day: D.dateKey(o.start) };
    });
    var pairs = [];
    var byKey = {};
    for (var i = 0; i < arr.length; i++) {
      for (var j = i + 1; j < arr.length; j++) {
        var a = arr[i], b = arr[j];
        if (a.day !== b.day) continue;
        if (a.o.src && a.o.src.allDay) continue;
        if (b.o.src && b.o.src.allDay) continue;
        var as = a.o.start.getTime(), bs = b.o.start.getTime();
        var ae = a.o.end ? a.o.end.getTime() : as;
        var be = b.o.end ? b.o.end.getTime() : bs;
        var hit = a.o.end && b.o.end ? as < be && bs < ae : as === bs;
        if (!hit) continue;
        pairs.push({ a: a.o, b: b.o, aKey: a.key, bKey: b.key });
        byKey[a.key] = byKey[a.key] || [];
        byKey[b.key] = byKey[b.key] || [];
        if (byKey[a.key].indexOf(b.o.src.title) < 0) byKey[a.key].push(b.o.src.title);
        if (byKey[b.key].indexOf(a.o.src.title) < 0) byKey[b.key].push(a.o.src.title);
      }
    }
    return { pairs: pairs, byKey: byKey };
  };

  // ---------- Markdown（轻量、安全） ----------
  var MD_TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/;

  function splitMdRow(line) {
    var t = String(line || '').trim();
    if (t.charAt(0) === '|') t = t.slice(1);
    if (t.charAt(t.length - 1) === '|') t = t.slice(0, -1);
    return t.split('|').map(function (c) {
      return c.trim();
    });
  }

  /** 文本里是否包含 GFM 表格（供「转图表」按钮判断） */
  D.hasTable = function (src) {
    var lines = String(src == null ? '' : src).split('\n');
    for (var i = 0; i + 1 < lines.length; i++) {
      if (lines[i].indexOf('|') >= 0 && MD_TABLE_SEP.test(lines[i + 1])) return true;
    }
    return false;
  };

  D.md = function (src) {
    var blocks = [];
    var s = String(src == null ? '' : src);
    s = s.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, function (m, code) {
      blocks.push(code);
      return '\u0000B' + (blocks.length - 1) + '\u0000';
    });
    s = D.esc(s);
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    var lines = s.split('\n');
    var html = '';
    var list = null;
    var closeList = function () {
      if (list) {
        html += '</' + list + '>';
        list = null;
      }
    };
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) {
        closeList();
        continue;
      }
      var m;
      // GFM 表格：表头行 + 分隔行（| --- | --- |）+ 若干数据行
      if (line.indexOf('|') >= 0 && i + 1 < lines.length && MD_TABLE_SEP.test(lines[i + 1])) {
        closeList();
        var head = splitMdRow(line);
        var aligns = splitMdRow(lines[i + 1]).map(function (c) {
          var l = c.charAt(0) === ':';
          var r = c.charAt(c.length - 1) === ':';
          return l && r ? 'center' : r ? 'right' : 'left';
        });
        var bodyRows = [];
        var j = i + 2;
        while (j < lines.length && lines[j].trim() && lines[j].indexOf('|') >= 0) {
          bodyRows.push(splitMdRow(lines[j]));
          j++;
        }
        var cols = head.length;
        var tHtml = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
        for (var c0 = 0; c0 < cols; c0++) {
          tHtml += '<th' + (aligns[c0] ? ' style="text-align:' + aligns[c0] + '"' : '') + '>' + (head[c0] || '') + '</th>';
        }
        tHtml += '</tr></thead><tbody>';
        bodyRows.forEach(function (row) {
          tHtml += '<tr>';
          for (var c1 = 0; c1 < cols; c1++) {
            tHtml += '<td' + (aligns[c1] ? ' style="text-align:' + aligns[c1] + '"' : '') + '>' + (row[c1] != null ? row[c1] : '') + '</td>';
          }
          tHtml += '</tr>';
        });
        tHtml += '</tbody></table></div>';
        html += tHtml;
        i = j - 1;
        continue;
      }
      if ((m = line.match(/^&gt;\s?(.*)$/))) {
        // 引用块：合并连续的 “>” 行
        closeList();
        var quoteLines = [m[1]];
        while (i + 1 < lines.length && /^&gt;\s?/.test(lines[i + 1].trim())) {
          i++;
          quoteLines.push(lines[i].trim().replace(/^&gt;\s?/, ''));
        }
        html += '<blockquote>' + quoteLines.join('<br>') + '</blockquote>';
        continue;
      }
      if ((m = line.match(/^[-•·*]\s+(.*)$/))) {
        if (list !== 'ul') {
          closeList();
          html += '<ul>';
          list = 'ul';
        }
        html += '<li>' + m[1] + '</li>';
        continue;
      }
      if ((m = line.match(/^\d+[.、)]\s+(.*)$/))) {
        if (list !== 'ol') {
          closeList();
          html += '<ol>';
          list = 'ol';
        }
        html += '<li>' + m[1] + '</li>';
        continue;
      }
      closeList();
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
        html += '<div class="md-h md-h' + m[1].length + '">' + m[2] + '</div>';
        continue;
      }
      html += '<p>' + line + '</p>';
    }
    closeList();
    html = html.replace(/\u0000B(\d+)\u0000/g, function (_, idx) {
      return '<pre><code>' + D.esc(blocks[+idx]) + '</code></pre>';
    });
    return html;
  };

  // ---------- JSON 提取（模型输出容错） ----------
  D.extractJson = function (text) {
    if (!text) return null;
    var s = String(text).trim();
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    try {
      return JSON.parse(s);
    } catch (e) {}
    var start = s.indexOf('{');
    var end = s.lastIndexOf('}');
    if (start >= 0 && end > start) {
      var slice = s.slice(start, end + 1);
      try {
        return JSON.parse(slice);
      } catch (e2) {}
    }
    return null;
  };

  // ---------- Toast ----------
  D.toast = function (msg, type, ms) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = String(msg == null ? '' : msg);
    root.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .2s';
      el.style.opacity = '0';
      setTimeout(function () {
        el.remove();
      }, 220);
    }, ms || 2600);
  };

  // ---------- 模态框 ----------
  D.showModal = function (opts) {
    opts = opts || {};
    var mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML =
      '<div class="modal-card' + (opts.wide ? ' modal-wide' : '') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><div class="modal-title">' +
      D.esc(opts.title || '') +
      '</div><button class="icon-btn modal-x" title="关闭">' +
      AMI.icon('x', 18) +
      '</button></div>' +
      '<div class="modal-body">' +
      (opts.bodyHtml || '') +
      '</div>' +
      (opts.footerHtml ? '<div class="modal-foot">' + opts.footerHtml + '</div>' : '') +
      '</div>';

    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      mask.remove();
      if (typeof opts.onClose === 'function') opts.onClose();
    }
    function onKey(ev) {
      if (ev.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);
    mask.addEventListener('mousedown', function (ev) {
      if (ev.target === mask) close();
    });
    mask.querySelector('.modal-x').addEventListener('click', close);
    document.getElementById('modal-root').appendChild(mask);
    var card = mask.querySelector('.modal-card');
    if (typeof opts.onMount === 'function') opts.onMount(card, close);
    return { el: card, close: close };
  };

  D.confirmBox = function (opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var settled = false;
      function done(v) {
        if (settled) return;
        settled = true;
        resolve(v);
      }
      var m = D.showModal({
        title: opts.title || '请确认',
        bodyHtml:
          '<div style="font-size:13.5px;line-height:1.75;color:var(--ink-2);padding-bottom:6px;white-space:pre-line;">' +
          D.esc(opts.text || '') +
          '</div>',
        footerHtml:
          '<button class="btn ghost" data-act="cancel">' +
          D.esc(opts.cancelText || '取消') +
          '</button><button class="btn ' +
          (opts.danger ? 'danger' : 'primary') +
          '" data-act="ok">' +
          D.esc(opts.okText || '确定') +
          '</button>',
        onClose: function () {
          done(false);
        },
        onMount: function (card, close) {
          card.querySelector('[data-act="cancel"]').addEventListener('click', function () {
            close();
          });
          card.querySelector('[data-act="ok"]').addEventListener('click', function () {
            done(true);
            close();
          });
        }
      });
      void m;
    });
  };

  // ---------- 复制 ----------
  D.copyText = function (text) {
    return new Promise(function (resolve) {
      var s = String(text == null ? '' : text);
      var fallback = function () {
        try {
          var ta = document.createElement('textarea');
          ta.value = s;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          var ok = document.execCommand('copy');
          ta.remove();
          if (ok) return resolve(true);
        } catch (e) {}
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(s).then(
            function () {
              resolve(true);
            },
            function () {
              resolve(false);
            }
          );
        } else resolve(false);
      };
      // v1.7.0：Android WebView 的 execCommand('copy') 可能只返回 true 而不写入系统剪贴板；
      // 优先走原生剪贴板，保证复制会议号/链接后其它 App 能真正粘贴到。
      try {
        if (window.ami && typeof window.ami.invoke === 'function') {
          window.ami.invoke('clipboard:write', { text: s }).then(
            function (r) {
              if (r && r.ok) return resolve(true);
              fallback();
            },
            function () {
              fallback();
            }
          );
          return;
        }
      } catch (e) {}
      fallback();
    });
  };

  // ---------- 其他 ----------
  // 实时字数提示 + 超限校验（UTF-16 长度，与后端 slice 口径一致）；超限时阻止提交并提示，不再静默截断。
  D.bindCharLimit = function (input, hint, max, opts) {
    opts = opts || {};
    var action = opts.action || '提交';
    if (!input || !hint) {
      return {
        check: function () { return { ok: true, len: 0, max: max, over: 0 }; },
        refresh: function () {}
      };
    }
    function measure() {
      var len = String(input.value || '').length;
      var over = Math.max(0, len - max);
      if (over > 0) {
        hint.textContent = '已输入 ' + len + ' / ' + max + ' 字，超出 ' + over + ' 字，请删减后再' + action;
      } else {
        hint.textContent = '已输入 ' + len + ' / ' + max + ' 字';
      }
      hint.classList.toggle('over', over > 0);
      input.classList.toggle('over-limit', over > 0);
      input.setAttribute('aria-invalid', over > 0 ? 'true' : 'false');
      return { ok: over === 0, len: len, max: max, over: over };
    }
    input.addEventListener('input', measure);
    measure();
    return { check: measure, refresh: measure };
  };

  // 长备注默认折叠为 3 行，确实溢出时才显示「展开全部 / 收起」（日程与待办共用）
  D.bindNoteToggles = function (root) {
    D.$$('.s-note-toggle', root || document).forEach(function (btn) {
      var wrap = btn.parentNode;
      var note = wrap ? wrap.querySelector('.s-note') : null;
      if (!note || btn.getAttribute('data-note-bound')) return;
      btn.setAttribute('data-note-bound', '1');
      if (note.scrollHeight > note.clientHeight + 2) btn.hidden = false;
      btn.addEventListener('click', function () {
        var expanded = note.classList.toggle('expanded');
        btn.textContent = expanded ? '收起' : '展开全部';
        btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      });
    });
  };

  D.kindLabel = function (kind) {
    var map = { preference: '偏好', fact: '事实', contact: '联系人', date: '重要日期' };
    return map[kind] || '其它';
  };

  D.kindClass = function (kind) {
    var map = { preference: 'jade', fact: '', contact: 'gold', date: 'accent' };
    return map[kind] || '';
  };
})();