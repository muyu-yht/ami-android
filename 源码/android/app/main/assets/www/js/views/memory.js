/* 阿秘 · 记忆中心（偏好 / 事实 / 联系人 / 重要日期；v1.1.0 支持编辑、置顶、过期与合并重复） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var KINDS = [
    ['preference', '偏好'],
    ['fact', '事实'],
    ['contact', '联系人'],
    ['date', '重要日期']
  ];
  var MAX_MEMORY_TEXT = 500;

  var filter = 'all';

  function todayKey() {
    var t = new Date();
    return t.getFullYear() + '-' + D.pad2(t.getMonth() + 1) + '-' + D.pad2(t.getDate());
  }

  function isExpired(m) {
    var exp = String((m && m.expiresAt) || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(exp)) return false;
    return exp < todayKey();
  }

  function daysUntil(dateStr) {
    var s = String(dateStr || '').trim();
    var today = D.startOf(new Date());
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    var d;
    if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
    else if ((m = s.match(/^(\d{1,2})-(\d{1,2})$/))) {
      var mm = +m[1],
        dd = +m[2];
      d = new Date(today.getFullYear(), mm - 1, dd);
      if (d.getTime() < today.getTime()) d = new Date(today.getFullYear() + 1, mm - 1, dd);
    } else return null;
    return Math.round((D.startOf(d).getTime() - today.getTime()) / 86400000);
  }

  function cardHtml(m) {
    var expired = isExpired(m);
    var badge = '';
    if (m.kind === 'date' && m.date && !expired) {
      var n = daysUntil(m.date);
      if (n != null) badge = '<span class="tag accent">' + (n === 0 ? '就是今天' : n + ' 天后') + '</span>';
    }
    var tags = [];
    if (m.pinned) tags.push('<span class="tag gold">置顶</span>');
    tags.push('<span class="tag ' + D.kindClass(m.kind) + '">' + D.kindLabel(m.kind) + '</span>');
    if (m.date) tags.push('<span class="tag">' + esc(m.date) + '</span>');
    if (m.expiresAt) {
      tags.push(
        '<span class="tag' + (expired ? ' accent' : '') + '">' + (expired ? '已于 ' + esc(m.expiresAt) + ' 过期' : '有效至 ' + esc(m.expiresAt)) + '</span>'
      );
    }
    if (m.source === 'chat') tags.push('<span class="tag">对话自动</span>');
    if (badge) tags.push(badge);
    return (
      '<div class="mem-card' +
      (m.pinned ? ' pinned' : '') +
      (expired ? ' expired' : '') +
      '" data-id="' +
      m.id +
      '">' +
      '<div class="mem-main"><div class="mem-text">' +
      esc(m.text) +
      '</div><div class="mem-foot">' +
      tags.join('') +
      '</div></div>' +
      '<div class="mem-actions">' +
      '<button class="icon-btn' +
      (m.pinned ? ' pinned-on' : '') +
      '" data-act="pin" title="' +
      (m.pinned ? '取消置顶' : '置顶') +
      '">' +
      icon('pin', 15) +
      '</button>' +
      '<button class="icon-btn" data-act="edit" title="编辑">' +
      icon('edit', 15) +
      '</button>' +
      '<button class="icon-btn danger" data-act="del" title="删除">' +
      icon('trash', 15) +
      '</button></div></div>'
    );
  }

  function kindOptions(cur) {
    return KINDS.map(function (k) {
      return '<option value="' + k[0] + '"' + (cur === k[0] ? ' selected' : '') + '>' + k[1] + '</option>';
    }).join('');
  }

  function openEditModal(m, el) {
    var bodyHtml =
      '<div class="field"><label>分类</label><select id="emKind" class="select">' +
      kindOptions(m.kind) +
      '</select></div>' +
      '<div class="field"><label>记忆内容</label><textarea id="emText" class="textarea" rows="3">' +
      esc(m.text) +
      '</textarea><div id="emTextHint" class="f-hint char-hint" aria-live="polite"></div></div>' +
      '<div class="two-col">' +
      '<div class="field" id="emDateWrap"><label>日期（MM-DD 或 YYYY-MM-DD）</label><input id="emDate" class="input" value="' +
      esc(m.date || '') +
      '" placeholder="如 06-15" /></div>' +
      '<div class="field"><label>有效期至（可选，留空为长期）</label><input id="emExpire" type="date" class="input" value="' +
      esc(m.expiresAt || '') +
      '" /></div>' +
      '</div>' +
      '<div class="field"><label style="display:flex;align-items:center;gap:8px;cursor:pointer;"><input id="emPinned" type="checkbox" ' +
      (m.pinned ? 'checked' : '') +
      ' style="width:15px;height:15px;accent-color:var(--jade);" /> 置顶这条记忆</label></div>';

    D.showModal({
      title: '编辑记忆',
      bodyHtml: bodyHtml,
      footerHtml: '<button class="btn ghost" data-act="cancel">取消</button><button class="btn primary" data-act="save">保存</button>',
      onMount: function (card, close) {
        var kindEl = card.querySelector('#emKind');
        var dateWrap = card.querySelector('#emDateWrap');
        var textEl = card.querySelector('#emText');
        var textLimit = D.bindCharLimit(textEl, card.querySelector('#emTextHint'), MAX_MEMORY_TEXT, { action: '保存' });
        function syncKind() {
          dateWrap.style.display = kindEl.value === 'date' ? '' : 'none';
        }
        kindEl.addEventListener('change', syncKind);
        syncKind();
        card.querySelector('[data-act="cancel"]').addEventListener('click', close);
        card.querySelector('[data-act="save"]').addEventListener('click', async function () {
          var text = textEl.value.trim();
          if (!text) {
            D.toast('记忆内容不能为空', 'warn');
            return;
          }
          var textSt = textLimit.check();
          if (!textSt.ok) {
            D.toast('记忆内容最多 ' + MAX_MEMORY_TEXT + ' 字，已超出 ' + textSt.over + ' 字，请删减后再保存', 'warn', 3000);
            textEl.focus();
            return;
          }
          var kind = kindEl.value;
          var date = kind === 'date' ? card.querySelector('#emDate').value.trim() : '';
          if (kind === 'date' && date && !/^\d{1,2}-\d{1,2}$|^\d{4}-\d{1,2}-\d{1,2}$/.test(date)) {
            D.toast('日期格式请写 MM-DD 或 YYYY-MM-DD', 'warn');
            return;
          }
          var r = await window.ami.invoke('memories:update', {
            id: m.id,
            kind: kind,
            text: text,
            date: date,
            expiresAt: card.querySelector('#emExpire').value || null,
            pinned: card.querySelector('#emPinned').checked
          });
          if (r && r.ok) {
            D.toast('已保存', 'ok', 1400);
            close();
          } else {
            D.toast((r && r.error) || '保存失败', 'warn');
          }
        });
      }
    });
  }

  async function openDedupModal(el) {
    var r = await window.ami.invoke('memories:findDuplicates');
    if (!r || !r.ok) {
      D.toast((r && r.error) || '检查重复失败', 'warn');
      return;
    }
    var groups = r.groups || [];
    if (!groups.length) {
      D.toast('没有发现重复或近似重复的记忆', 'ok', 2200);
      return;
    }
    var bodyHtml =
      '<div class="modal-note">发现 <b>' +
      groups.length +
      '</b> 组重复/近似重复记忆。合并会保留一条（置顶优先、内容更长优先）并删除其余重复项，可在合并前先确认。</div>' +
      groups
        .map(function (g, idx) {
          return (
            '<div class="dedup-group" data-gidx="' +
            idx +
            '">' +
            '<div class="dedup-group-head"><span class="tag ' +
            D.kindClass(g.kind) +
            '">' +
            D.kindLabel(g.kind) +
            '</span><span class="dedup-count">' +
            g.items.length +
            ' 条重复</span></div>' +
            '<div class="dedup-items">' +
            g.items
              .map(function (it) {
                return (
                  '<div class="dedup-item' +
                  (it.id === g.keepId ? ' keep' : '') +
                  '"><span>' +
                  esc(it.text) +
                  '</span>' +
                  (it.id === g.keepId ? '<span class="tag jade">保留</span>' : '<span class="tag">并入</span>') +
                  '</div>'
                );
              })
              .join('') +
            '</div>' +
            '<div class="dedup-merged">合并结果：' +
            esc(g.mergedText) +
            '</div>' +
            '<div class="dedup-actions"><button class="btn ghost sm" data-act="merge-one" data-gidx="' +
            idx +
            '">合并这组</button></div>' +
            '</div>'
          );
        })
        .join('');
    D.showModal({
      title: '整理重复记忆',
      wide: true,
      bodyHtml: bodyHtml,
      footerHtml:
        '<button class="btn ghost" data-act="cancel">关闭</button><button class="btn primary" data-act="merge-all">全部合并（' +
        groups.length +
        ' 组）</button>',
      onMount: function (card, close) {
        card.querySelector('[data-act="cancel"]').addEventListener('click', close);
        D.$$('[data-act="merge-one"]', card).forEach(function (btn) {
          btn.addEventListener('click', async function () {
            var g = groups[Number(btn.getAttribute('data-gidx'))];
            if (!g) return;
            var res = await window.ami.invoke('memories:merge', { keepId: g.keepId, removeIds: g.removeIds });
            if (res && res.ok) {
              close();
              D.toast('已合并 ' + (res.removed || 0) + ' 条重复记忆', 'ok', 1800);
            } else {
              D.toast((res && res.error) || '合并失败', 'warn');
            }
          });
        });
        card.querySelector('[data-act="merge-all"]').addEventListener('click', async function () {
          var merged = 0;
          var removed = 0;
          for (var i = 0; i < groups.length; i++) {
            var g = groups[i];
            var res = await window.ami.invoke('memories:merge', { keepId: g.keepId, removeIds: g.removeIds });
            if (res && res.ok) {
              merged += 1;
              removed += res.removed || 0;
            }
          }
          close();
          if (merged) D.toast('已合并 ' + merged + ' 组，共移除 ' + removed + ' 条重复记忆', 'ok', 2200);
          else D.toast('没有可合并的记忆', 'warn');
        });
      }
    });
  }

  AMI.views.memory = {
    async render(el) {
      var all = (await window.ami.invoke('memories:list')) || [];
      var active = all.filter(function (m) { return !isExpired(m); });
      var expiredList = all.filter(isExpired);
      var counts = { all: active.length, preference: 0, fact: 0, contact: 0, date: 0, expired: expiredList.length };
      active.forEach(function (m) {
        if (counts[m.kind] == null) counts[m.kind] = 0;
        counts[m.kind] += 1;
      });
      var list;
      if (filter === 'expired') list = expiredList.slice();
      else if (filter === 'all') list = active.slice();
      else list = active.filter(function (m) { return m.kind === filter; });
      list.sort(function (a, b) {
        if (!!b.pinned !== !!a.pinned) return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
        return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
      });

      var tabs =
        '<button class="chip' + (filter === 'all' ? ' active' : '') + '" data-filter="all">全部 ' + counts.all + '</button>' +
        KINDS.map(function (k) {
          return '<button class="chip' + (filter === k[0] ? ' active' : '') + '" data-filter="' + k[0] + '">' + k[1] + ' ' + (counts[k[0]] || 0) + '</button>';
        }).join('') +
        '<button class="chip' + (filter === 'expired' ? ' active' : '') + '" data-filter="expired">已过期 ' + counts.expired + '</button>';

      var cards;
      if (!list.length) {
        var emptyText =
          filter === 'expired'
            ? '没有已过期的记忆'
            : filter === 'all'
            ? '还没有记忆'
            : '这个分类下还没有内容';
        cards =
          '<div class="card"><div class="empty" style="padding:42px 0;"><div class="empty-icon">' +
          icon('bookmark', 28) +
          '</div><div>' +
          emptyText +
          '</div><div class="empty-sub">在「对话」里多聊几句，阿秘会自动记住值得长期记住的信息；也可以在上方手动添加</div></div></div>';
      } else {
        cards = '<div class="mem-grid">' + list.map(cardHtml).join('') + '</div>';
      }

      el.innerHTML =
        '<div class="page">' +
        '<header class="page-head">' +
        '<div><div class="eyebrow">MEMORY · 记忆</div><h1 class="page-title">记忆中心</h1>' +
        '<div class="page-sub">有效 ' +
        active.length +
        ' 条 · 已过期 ' +
        expiredList.length +
        ' 条 · 阿秘会在对话中优先参考置顶与相关记忆；过期记忆不再参与回答</div></div>' +
        '<div class="head-actions"><button class="btn ghost" id="memDedup">' +
        icon('merge', 15) +
        ' 整理重复</button></div>' +
        '</header>' +
        '<div class="quick-bar mem-quick">' +
        '<select id="memKind" class="select">' + kindOptions('fact') + '</select>' +
        '<input id="memText" class="input" placeholder="如：示例客户是重点客户负责人 / 用户喜欢先看结论的汇报" autocomplete="off" aria-describedby="memTextHint" />' +
        '<input id="memDate" class="input" placeholder="MM-DD" style="display:none;" />' +
        '<span class="qb-label">有效期至</span>' +
        '<input id="memExpire" type="date" class="input" title="有效期至（可选，留空为长期）" />' +
        '<button class="btn jade sm" id="memAdd">' + icon('plus', 14) + ' 添加</button>' +
        '</div>' +
        '<div id="memTextHint" class="char-hint mem-hint" aria-live="polite"></div>' +
        '<div class="chip-row" style="margin-bottom:14px;">' + tabs + '</div>' +
        cards +
        '</div>';

      D.$$('[data-filter]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          filter = b.getAttribute('data-filter');
          AMI.views.memory.render(el);
        });
      });

      var dedupBtn = D.$('#memDedup', el);
      if (dedupBtn)
        dedupBtn.addEventListener('click', function () {
          openDedupModal(el);
        });

      var kindEl = D.$('#memKind', el);
      var textEl = D.$('#memText', el);
      var memLimit = D.bindCharLimit(textEl, D.$('#memTextHint', el), MAX_MEMORY_TEXT, { action: '添加' });
      var dateEl = D.$('#memDate', el);
      var expireEl = D.$('#memExpire', el);

      function syncKind() {
        var isDate = kindEl.value === 'date';
        dateEl.style.display = isDate ? 'block' : 'none';
        textEl.placeholder =
          kindEl.value === 'preference'
            ? '如：用户喜欢先看结论、再看细节的汇报方式'
            : kindEl.value === 'contact'
            ? '如：示例联系人 · 示例公司采购负责人 · 喜欢喝乌龙茶'
            : kindEl.value === 'date'
            ? '如：示例联系人生日 / 项目上线纪念日'
            : '如：用户习惯上午处理重要邮件，重要汇报先看结论再看细节';
      }
      kindEl.addEventListener('change', syncKind);
      syncKind();

      async function addMemory() {
        var text = textEl.value.trim();
        if (!text) {
          D.toast('先写记忆内容', 'warn');
          textEl.focus();
          return;
        }
        var memSt = memLimit.check();
        if (!memSt.ok) {
          D.toast('记忆内容最多 ' + MAX_MEMORY_TEXT + ' 字，已超出 ' + memSt.over + ' 字，请删减后再添加', 'warn', 3000);
          textEl.focus();
          return;
        }
        var kind = kindEl.value;
        var date = kind === 'date' ? dateEl.value.trim() : '';
        if (kind === 'date' && date && !/^\d{1,2}-\d{1,2}$|^\d{4}-\d{1,2}-\d{1,2}$/.test(date)) {
          D.toast('日期格式请写 MM-DD，如 08-12', 'warn');
          return;
        }
        var r = await window.ami.invoke('memories:add', {
          kind: kind,
          text: text,
          date: date,
          expiresAt: expireEl.value || null
        });
        if (r && r.ok) {
          D.toast('已记下', 'ok', 1400);
        } else {
          D.toast((r && r.error) || '添加失败', 'warn');
        }
      }
      D.$('#memAdd', el).addEventListener('click', addMemory);
      textEl.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          addMemory();
        }
      });
      dateEl.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          addMemory();
        }
      });

      D.$$('.mem-card', el).forEach(function (card) {
        var id = card.getAttribute('data-id');
        var m = all.filter(function (x) { return x.id === id; })[0];
        if (!m) return;
        var pinBtn = card.querySelector('[data-act="pin"]');
        if (pinBtn)
          pinBtn.addEventListener('click', async function () {
            var r = await window.ami.invoke('memories:update', { id: id, pinned: !m.pinned });
            if (r && r.ok) D.toast(m.pinned ? '已取消置顶' : '已置顶', 'ok', 1300);
            else D.toast((r && r.error) || '操作失败', 'warn');
          });
        var editBtn = card.querySelector('[data-act="edit"]');
        if (editBtn)
          editBtn.addEventListener('click', function () {
            openEditModal(m, el);
          });
        var delBtn = card.querySelector('[data-act="del"]');
        if (delBtn)
          delBtn.addEventListener('click', async function () {
            var ok = await D.confirmBox({ title: '删除记忆', text: '确定忘掉「' + m.text + '」吗？', danger: true, okText: '删除' });
            if (!ok) return;
            await window.ami.invoke('memories:remove', { id: id });
            D.toast('已忘掉', 'ok', 1200);
          });
      });
    }
  };
})();