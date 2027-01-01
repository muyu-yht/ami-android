/* 阿秘 · 全局搜索与本地资料问答（v1.1.0） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var TYPES = [
    ['', '全部'],
    ['todo', '待办'],
    ['schedule', '日程'],
    ['doc', '文书'],
    ['meeting', '纪要'],
    ['memory', '记忆'],
    ['chat', '对话']
  ];
  var TYPE_ICON = {
    todo: 'check-square',
    schedule: 'calendar',
    doc: 'pen',
    meeting: 'file-text',
    memory: 'bookmark',
    chat: 'message'
  };

  var state = {
    query: '',
    type: '',
    result: null,
    asking: false,
    answer: null,
    sources: [],
    askError: '',
    askQuestion: '',
    seq: 0
  };

  function escReg(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlight(text, terms) {
    var s = String(text == null ? '' : text);
    var ts = (terms || [])
      .filter(function (t) { return t && t.length >= 2; })
      .sort(function (a, b) { return b.length - a.length; })
      .slice(0, 12);
    if (!ts.length) return esc(s);
    var re;
    try {
      re = new RegExp('(' + ts.map(escReg).join('|') + ')', 'gi');
    } catch (e) {
      return esc(s);
    }
    var parts = s.split(re);
    return parts
      .map(function (p, i) {
        return i % 2 === 1 ? '<mark>' + esc(p) + '</mark>' : esc(p);
      })
      .join('');
  }

  function chipsHtml() {
    return TYPES.map(function (t) {
      return (
        '<button class="chip' + (state.type === t[0] ? ' active' : '') + '" data-stype="' + t[0] + '">' + t[1] + '</button>'
      );
    }).join('');
  }

  function resultHtml() {
    var r = state.result;
    if (!state.query) {
      var tips = ['会议', '交付', '发票', '客户', '邮件', '日程'];
      return (
        '<div class="card search-empty-card"><div class="empty" style="padding:34px 0;">' +
        '<div class="empty-icon">' +
        icon('search', 28) +
        '</div><div>在本机资料中统一查找</div>' +
        '<div class="empty-sub">日程、待办、文书、纪要、记忆与历史对话都能搜；也可以切到「对话」直接问阿秘</div>' +
        '<div class="search-sugs">' +
        tips
          .map(function (t) {
            return '<button class="sug" data-sug="' + esc(t) + '">' + esc(t) + '</button>';
          })
          .join('') +
        '</div></div></div>'
      );
    }
    if (!r || !r.ok) {
      return '<div class="card"><div class="empty" style="padding:34px 0;">搜索出错了：' + esc((r && r.error) || '未知错误') + '</div></div>';
    }
    if (!r.total) {
      return (
        '<div class="card"><div class="empty" style="padding:34px 0;"><div class="empty-icon">' +
        icon('search', 28) +
        '</div><div>没有找到与「' +
        esc(state.query) +
        '」相关的本地资料</div><div class="empty-sub">换个关键词试试，或点上方「问阿秘」让它基于本地资料回答</div>' +
        (r.semanticNote ? '<div class="search-sem-note">' + esc(r.semanticNote) + '</div>' : '') +
        '</div></div>'
      );
    }
    var activeType = '';
    for (var ti = 0; ti < TYPES.length; ti++) {
      if (TYPES[ti][0] === state.type) activeType = TYPES[ti][1];
    }
    var html =
      '<div class="search-summary">共找到 <b>' +
      r.total +
      '</b> 条结果' +
      (activeType ? ' · 范围：' + esc(activeType) : '') +
      (r.semanticUsed ? '<span class="sem-summary"> · 语义增强</span>' : '') +
      '</div>' +
      (r.semanticNote ? '<div class="search-sem-note">' + esc(r.semanticNote) + '</div>' : '');
    html += r.groups
      .map(function (g) {
        return (
          '<section class="search-group">' +
          '<div class="search-group-head"><span class="search-group-label">' +
          icon(TYPE_ICON[g.type] || 'file-text', 15) +
          ' ' +
          esc(g.label) +
          '</span><span class="search-group-count">' +
          g.count +
          ' 条</span></div>' +
          '<div class="card search-list">' +
          g.items
            .map(function (it) {
              return (
                '<div class="search-item" data-type="' +
                it.type +
                '" data-id="' +
                esc(it.id) +
                '" role="button" tabindex="0">' +
                '<div class="search-item-main"><div class="search-item-title">' +
                highlight(it.title || '未命名', r.terms) +
                (it.semantic ? ' <span class="tag jade sem-tag" title="按语义相似度命中">语义</span>' : '') +
                '</div><div class="search-item-snippet">' +
                highlight(it.snippet || '', r.terms) +
                '</div><div class="search-item-meta">' +
                esc(it.meta || '') +
                (it.date ? ' · ' + esc(it.date) : '') +
                (it.semantic && typeof it.semanticSim === 'number' ? ' · 相似度 ' + Math.round(it.semanticSim * 100) + '%' : '') +
                '</div></div>' +
                '<span class="search-item-go">' +
                icon('chevron', 16) +
                '</span></div>'
              );
            })
            .join('') +
          '</div></section>'
        );
      })
      .join('');
    return html;
  }

  function answerHtml() {
    if (!state.asking && !state.answer && !state.askError) return '';
    var head =
      '<section class="card ask-card">' +
      '<div class="ask-head"><div class="ask-title">' +
      icon('sparkles', 16) +
      ' <span>阿秘的回答</span></div>' +
      '<button class="icon-btn" id="askClose" title="关闭回答">' +
      icon('x', 15) +
      '</button></div>';
    if (state.asking) {
      return head + '<div class="ask-body ask-loading">阿秘正在翻本地资料…</div></section>';
    }
    if (state.askError) {
      return (
        head +
        '<div class="ask-body"><div class="ask-error">' +
        esc(state.askError) +
        '</div>' +
        (/未接入模型|NO_PROVIDER/.test(state.askError)
          ? '<button class="btn ghost sm" data-ask-go="settings">去设置里接入模型</button>'
          : '') +
        '</div></section>'
      );
    }
    var html = head + '<div class="ask-question">问：' + esc(state.askQuestion) + '</div>';
    html += '<div class="ask-body md">' + D.md(state.answer || '') + '</div>';
    if (state.sources && state.sources.length) {
      html +=
        '<div class="ask-sources"><div class="ask-sources-title">本地依据（点击可打开）</div>' +
        state.sources
          .map(function (s) {
            return (
              '<button class="ask-source" data-src-type="' +
              s.type +
              '" data-src-id="' +
              esc(s.id) +
              '" data-src-page="' +
              esc(s.page) +
              '"><span class="ask-src-idx">[' +
              s.index +
              ']</span><span class="ask-src-type">' +
              esc(s.typeLabel) +
              '</span><span class="ask-src-title">' +
              esc(s.title) +
              '</span></button>'
            );
          })
          .join('') +
        '</div>';
    } else if (!state.answer) {
      html += '<div class="ask-body muted">暂无回答</div>';
    }
    return html + '</section>';
  }

  function bindResultEvents(el) {
    D.$$('.search-item', el).forEach(function (item) {
      function open() {
        var page = item.getAttribute('data-type');
        var id = item.getAttribute('data-id');
        var map = { todo: 'todo', schedule: 'schedule', doc: 'write', meeting: 'minutes', memory: 'memory', chat: 'chat' };
        App.go(map[page] || 'today', { id: id });
      }
      item.addEventListener('click', open);
      item.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          open();
        }
      });
    });
    D.$$('[data-sug]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var inp = D.$('#gSearchInput', el);
        if (!inp) return;
        inp.value = b.getAttribute('data-sug') || '';
        state.query = inp.value.trim();
        runSearch(el);
      });
    });
  }

  function bindAnswerEvents(el) {
    var close = D.$('#askClose', el);
    if (close)
      close.addEventListener('click', function () {
        state.answer = null;
        state.sources = [];
        state.askError = '';
        state.asking = false;
        D.$('#gAskArea', el).innerHTML = '';
      });
    var goSettings = D.$('[data-ask-go="settings"]', el);
    if (goSettings) goSettings.addEventListener('click', function () { App.go('settings'); });
    D.$$('.ask-source', el).forEach(function (b) {
      b.addEventListener('click', function () {
        App.go(b.getAttribute('data-src-page') || 'today', { id: b.getAttribute('data-src-id') });
      });
    });
  }

  async function runSearch(el) {
    var inp = D.$('#gSearchInput', el);
    var q = (inp ? inp.value : state.query).trim();
    state.query = q;
    var seq = ++state.seq;
    if (!q) {
      state.result = null;
      D.$('#gResults', el).innerHTML = resultHtml();
      bindResultEvents(el);
      return;
    }
    var loading = D.$('#gResults', el);
    if (loading) loading.innerHTML = '<div class="card"><div class="empty" style="padding:26px 0;">正在搜索…</div></div>';
    var r;
    try {
      r = await window.ami.invoke('search:query', { query: q, type: state.type });
    } catch (e) {
      r = { ok: false, error: String((e && e.message) || e) };
    }
    if (seq !== state.seq) return;
    state.result = r;
    var box = D.$('#gResults', el);
    if (!box) return;
    box.innerHTML = resultHtml();
    bindResultEvents(el);
  }

  async function ask(el) {
    var inp = D.$('#gSearchInput', el);
    var q = (inp ? inp.value : '').trim();
    if (!q) {
      D.toast('先输入要问的问题', 'warn');
      if (inp) inp.focus();
      return;
    }
    state.query = q;
    state.askQuestion = q;
    state.asking = true;
    state.answer = null;
    state.sources = [];
    state.askError = '';
    var area = D.$('#gAskArea', el);
    if (area) area.innerHTML = answerHtml();
    var askBtn = D.$('#gAskBtn', el);
    if (askBtn) askBtn.disabled = true;
    await runSearch(el);
    var r;
    try {
      r = await window.ami.invoke('search:ask', { question: q });
    } catch (e) {
      r = { ok: false, error: String((e && e.message) || e) };
    }
    state.asking = false;
    if (askBtn) askBtn.disabled = false;
    if (r && r.ok) {
      state.answer = r.answer || '';
      state.sources = Array.isArray(r.sources) ? r.sources : [];
      state.askError = '';
    } else {
      state.answer = null;
      state.sources = (r && Array.isArray(r.sources) && r.sources) || [];
      state.askError =
        r && r.code === 'NO_PROVIDER'
          ? '未接入模型：请先到「设置 → 模型接入」添加服务商并分配模型，再让阿秘基于本地资料回答。'
          : (r && r.error) || '问答失败';
    }
    var area2 = D.$('#gAskArea', el);
    if (area2) {
      area2.innerHTML = answerHtml();
      bindAnswerEvents(el);
    }
  }

  AMI.views.search = {
    onDataChanged: function () {},
    async render(el, payload) {
      el.innerHTML =
        '<div class="page search-page">' +
        '<header class="page-head">' +
        '<div><div class="eyebrow">SEARCH · 搜索</div><h1 class="page-title">全局搜索</h1>' +
        '<div class="page-sub">统一检索本机的日程、待办、文书、纪要、记忆与对话；也可以让阿秘基于这些资料回答，并标注依据</div></div>' +
        '<div class="search-kbd"><kbd>Ctrl</kbd> + <kbd>K</kbd></div>' +
        '</header>' +
        '<section class="card search-hero">' +
        '<div class="search-box-row">' +
        '<span class="search-box-ico">' +
        icon('search', 19) +
        '</span>' +
        '<input id="gSearchInput" class="input search-input" placeholder="搜索本地资料，或直接输入问题…" autocomplete="off" value="' +
        esc(state.query) +
        '" />' +
        '<button class="btn primary" id="gSearchBtn">搜索</button>' +
        '<button class="btn jade" id="gAskBtn">' +
        icon('sparkles', 15) +
        ' 问阿秘</button>' +
        '</div>' +
        '<div class="chip-row search-types" id="gTypes">' +
        chipsHtml() +
        '</div>' +
        '</section>' +
        '<div id="gAskArea">' +
        answerHtml() +
        '</div>' +
        '<div id="gResults">' +
        resultHtml() +
        '</div>' +
        '</div>';

      bindResultEvents(el);
      bindAnswerEvents(el);

      var inp = D.$('#gSearchInput', el);
      var btn = D.$('#gSearchBtn', el);
      var askBtn = D.$('#gAskBtn', el);

      D.$$('[data-stype]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          state.type = b.getAttribute('data-stype') || '';
          D.$$('[data-stype]', el).forEach(function (x) {
            x.classList.toggle('active', x === b);
          });
          if (state.query) runSearch(el);
        });
      });
      if (btn) btn.addEventListener('click', function () { runSearch(el); });
      if (askBtn) askBtn.addEventListener('click', function () { ask(el); });
      if (inp) {
        inp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            runSearch(el);
          }
        });
      }
      var mobileUi = !!(document.body && document.body.classList.contains('ami-mobile'));
      if (!mobileUi) {
        if (payload && payload.focus && inp) {
          setTimeout(function () {
            try { inp.focus(); inp.select(); } catch (e) {}
          }, 0);
        } else if (inp && !state.query) {
          setTimeout(function () {
            try { inp.focus(); } catch (e) {}
          }, 0);
        }
      }
    }
  };
})();