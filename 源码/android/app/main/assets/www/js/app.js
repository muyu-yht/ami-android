/* 阿秘 · 渲染层外壳（路由 / 状态 / 事件总线） */
(function () {
  var D = AMI.dom;

  var FALLBACK = {
    chat: ['chat', 'smart', 'fast'],
    fast: ['fast', 'chat', 'smart'],
    smart: ['smart', 'chat', 'fast']
  };

  var App = {
    state: { settings: null, providers: [], info: null },
    current: '',
    _goSeq: 0,
    _dcTimer: null,

    async init() {
      AMI.hydrateIcons(document);
      this.bindShell();
      try {
        this.state.info = await window.ami.invoke('app:info');
      } catch (e) {
        this.state.info = {};
      }
      await this.refreshBase();
      this.bindEvents();
      this.updateDate();
      setInterval(this.updateDate, 60000);
      await this.go('today');
    },

    async refreshBase() {
      try {
        var r = await Promise.all([window.ami.invoke('settings:get'), window.ami.invoke('providers:list')]);
        this.state.settings = r[0] || {};
        this.state.providers = r[1] || [];
      } catch (e) {
        console.error('refreshBase failed', e);
      }
      this.updateModelChip();
      try {
        if (window.AMI && AMI.avatar && AMI.avatar.refreshChrome) AMI.avatar.refreshChrome();
      } catch (e) {}
    },

    // ---------- 模型信息 ----------
    roleInfo(role) {
      var s = this.state.settings || {};
      var roles = s.modelRoles || {};
      var order = FALLBACK[role] || FALLBACK.chat;
      var providers = this.state.providers || [];
      for (var i = 0; i < order.length; i++) {
        var sel = roles[order[i]];
        if (!sel || !sel.providerId || !sel.model) continue;
        for (var j = 0; j < providers.length; j++) {
          if (providers[j].id === sel.providerId) {
            return {
              roleUsed: order[i],
              providerId: providers[j].id,
              providerName: providers[j].name,
              model: sel.model
            };
          }
        }
      }
      return null;
    },

    roleLabel(role) {
      var s = this.state.settings || {};
      var sel = s.modelRoles && s.modelRoles[role];
      if (!sel || !sel.providerId || !sel.model) return '未设置（自动回退）';
      var p = (this.state.providers || []).filter(function (x) {
        return x.id === sel.providerId;
      })[0];
      return (p ? p.name : '已删除的服务商') + ' · ' + sel.model;
    },

    modelLabel(role) {
      var info = this.roleInfo(role || 'chat');
      if (!info) return '未接入模型';
      var t = info.providerName + ' · ' + info.model;
      return t.length > 26 ? t.slice(0, 24) + '…' : t;
    },

    hasModel() {
      return !!this.roleInfo('chat');
    },

    updateModelChip() {
      var chip = document.getElementById('modelChip');
      var txt = document.getElementById('modelChipText');
      if (!chip || !txt) return;
      txt.textContent = this.modelLabel('chat');
      chip.classList.toggle('off', !this.hasModel());
    },

    updateDate() {
      var el = document.getElementById('tbDate');
      if (!el) return;
      var now = new Date();
      el.textContent = D.dateCN(now) + ' · ' + D.weekday(now);
    },

    // ---------- 路由 ----------
    async go(page, payload) {
      if (!AMI.views || !AMI.views[page]) page = 'today';
      var prev = this.current;
      this.current = page;
      D.$$('.nav-item').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-page') === page);
      });
      var view = document.getElementById('view');
      if (!view) return;
      view.classList.toggle('chat-mode', page === 'chat');
      if (page !== prev) view.scrollTop = 0;
      this._goSeq += 1;
      var seq = this._goSeq;
      try {
        await AMI.views[page].render(view, payload || null);
        if (payload && payload.id && seq === this._goSeq) this.focusEntity(page, payload.id);
      } catch (err) {
        console.error('render page failed:', page, err);
        if (seq === this._goSeq) {
          view.innerHTML =
            '<div class="page"><div class="empty" style="padding:60px 0;">页面加载出错了：' +
            D.esc(String((err && err.message) || err)) +
            '</div></div>';
        }
      }
    },

    // 从搜索结果跳到对应条目：高亮并滚动；文书/纪要直接打开；对话直接载入对应会话
    focusEntity(page, id) {
      var self = this;
      setTimeout(function () {
        if (page === 'chat') {
          if (AMI.views.chat && typeof AMI.views.chat.openById === 'function') AMI.views.chat.openById(id);
          return;
        }
        var row = document.querySelector('[data-id="' + String(id).replace(/"/g, '\\"') + '"]');
        if (!row) return;
        try {
          row.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch (e) {}
        row.classList.add('flash-focus');
        setTimeout(function () {
          row.classList.remove('flash-focus');
        }, 1900);
        if (page === 'write' || page === 'minutes') {
          var openBtn = row.querySelector('[data-act="open"]');
          if (openBtn) openBtn.click();
        }
      }, 80);
    },

    // ---------- 外壳事件 ----------
    bindShell() {
      var self = this;
      D.$$('.nav-item').forEach(function (b) {
        b.addEventListener('click', function () {
          var page = b.getAttribute('data-page');
          if (page) self.go(page);
        });
      });
      var chip = document.getElementById('modelChip');
      if (chip)
        chip.addEventListener('click', function () {
          self.go('settings');
        });
      var minBtn = document.getElementById('winMin');
      if (minBtn) minBtn.addEventListener('click', function () { window.ami.invoke('win:min'); });
      var maxBtn = document.getElementById('winMax');
      if (maxBtn)
        maxBtn.addEventListener('click', function () {
          window.ami.invoke('win:max');
        });
      var closeBtn = document.getElementById('winClose');
      if (closeBtn) closeBtn.addEventListener('click', function () { window.ami.invoke('win:close'); });
      var drag = D.$('.titlebar-drag');
      if (drag)
        drag.addEventListener('dblclick', function () {
          window.ami.invoke('win:max');
        });
      document.addEventListener('keydown', function (ev) {
        if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && String(ev.key || '').toLowerCase() === 'k') {
          ev.preventDefault();
          self.go('search', { focus: true });
        }
      });
    },

    bindEvents() {
      var self = this;
      window.ami.on('navigate', function (p) {
        if (p && p.page) self.go(p.page, p.quick ? { quick: p.quick } : null);
      });
      window.ami.on('data:changed', function (p) {
        self.onDataChanged(p && p.entity);
      });
      window.ami.on('win:state', function (p) {
        var btn = document.getElementById('winMax');
        if (btn) btn.innerHTML = AMI.icon(p && p.maximized ? 'restore' : 'max', 18);
        var minBtn = document.getElementById('winMin');
        if (minBtn && !minBtn.querySelector('svg')) minBtn.innerHTML = AMI.icon('min', 18);
        var closeBtn = document.getElementById('winClose');
        if (closeBtn && !closeBtn.querySelector('svg')) closeBtn.innerHTML = AMI.icon('x', 18);
      });
    },

    onDataChanged(entity) {
      var self = this;
      if (this._dcTimer) clearTimeout(this._dcTimer);
      this._dcTimer = setTimeout(async function () {
        self._dcTimer = null;
        var view = AMI.views[self.current];
        if (!view) return;
        if (typeof view.onDataChanged === 'function') {
          try {
            view.onDataChanged(entity);
          } catch (e) {
            console.error('onDataChanged failed:', e);
          }
          return;
        }
        if (entity === 'settings' || entity === 'providers') await self.refreshBase();
        if (self.current === 'chat') return;
        var el = document.getElementById('view');
        if (!el) return;
        var keepScroll = el.scrollTop;
        try {
          await view.render(el);
        } catch (e) {
          console.error('re-render failed:', e);
        }
        try {
          if (window.AMI && AMI.mobile && typeof AMI.mobile.afterRender === 'function') AMI.mobile.afterRender(self.current);
        } catch (e) {}
        // 数据变更重渲染同一页面时保留阅读位置，避免设置项/开关操作后跳回顶部
        try {
          if (self.current !== 'chat') el.scrollTop = keepScroll;
        } catch (e) {}
      }, 120);
    }
  };

  window.App = App;

  window.addEventListener('error', function (ev) {
    console.error('window error:', ev && ev.message);
  });
  window.addEventListener('unhandledrejection', function (ev) {
    console.error('unhandled rejection:', ev && ev.reason);
  });

  document.addEventListener('DOMContentLoaded', function () {
    App.init().catch(function (err) {
      console.error('init failed:', err);
      var view = document.getElementById('view');
      if (view) {
        view.innerHTML =
          '<div class="page"><div class="empty" style="padding:60px 0;">阿秘启动出错了：' + D.esc(String((err && err.message) || err)) + '</div></div>';
      }
    });
  });
})();