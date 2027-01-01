/* 阿秘 Android · 移动端外壳：顶部栏、底部 4 Tab、工作台首页、返回栈、设置页适配 */
(function () {
  var D = AMI.dom;
  var icon = AMI.icon;
  if (document.body) document.body.classList.add('ami-mobile');

  var TOP = ['today', 'chat', 'search', 'workbench'];
  var TITLES = {
    today: '今日',
    chat: '对话',
    search: '问阿秘',
    workbench: '工作台',
    schedule: '日程',
    todo: '待办',
    write: '文书',
    minutes: '纪要',
    memory: '记忆',
    contacts: '联系人',
    stats: '统计',
    settings: '设置',
  };
  var TAB_OF = {
    today: 'today',
    schedule: 'today',
    todo: 'today',
    chat: 'chat',
    search: 'search',
    workbench: 'workbench',
    write: 'workbench',
    minutes: 'workbench',
    contacts: 'workbench',
    memory: 'workbench',
    stats: 'workbench',
    settings: 'workbench',
  };

  var stack = ['today'];
  var chrome = {};

  function buildChrome() {
    var main = document.querySelector('.main');
    var view = document.getElementById('view');
    if (main && !document.getElementById('mTop')) {
      var top = document.createElement('header');
      top.className = 'm-top';
      top.id = 'mTop';
      top.innerHTML =
        '<button class="m-top-btn" id="mBack" type="button" aria-label="返回" hidden>' +
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>' +
        '</button>' +
        '<div class="m-brand"><span class="m-seal" id="mSeal">秘</span><span class="m-title" id="mTitle">阿秘</span></div>' +
        '<div class="m-top-right">' +
        '<span class="m-chip off" id="mChip">未接入模型</span>' +
        '<button class="m-top-btn" id="mGear" type="button" aria-label="设置">' +
        icon('sliders', 20) +
        '</button>' +
        '</div>';
      main.insertBefore(top, view);
      try {
        if (AMI.avatar && AMI.avatar.refreshChrome) AMI.avatar.refreshChrome();
      } catch (e) {}
      var backBtn = document.getElementById('mBack');
      if (backBtn) backBtn.addEventListener('click', function () { window.amiMobile.handleBack(); });
      var gear = document.getElementById('mGear');
      if (gear) gear.addEventListener('click', function () { App.go('settings'); });
    }
    document.querySelectorAll('.m-tab').forEach(function (btn) {
      var ic = btn.querySelector('.m-tab-ico');
      if (ic && !ic.querySelector('svg')) ic.innerHTML = icon(btn.getAttribute('data-tab') === 'search' ? 'search' : btn.getAttribute('data-tab') === 'today' ? 'sun' : btn.getAttribute('data-tab') === 'chat' ? 'message' : 'grid', 21);
      btn.addEventListener('click', function () {
        App.go(btn.getAttribute('data-tab'));
      });
    });
    if (document.getElementById('mTabbar')) chrome.tabbar = document.getElementById('mTabbar');
  }

  function updateChrome(page) {
    var titleEl = document.getElementById('mTitle');
    if (titleEl) titleEl.textContent = TITLES[page] ? '阿秘 · ' + TITLES[page] : '阿秘';
    try {
      document.body.setAttribute('data-ami-page', page || '');
    } catch (e) {}
    var backBtn = document.getElementById('mBack');
    if (backBtn) backBtn.hidden = stack.length <= 1;
    var activeTab = TAB_OF[page] || '';
    document.querySelectorAll('.m-tab').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === activeTab);
    });
    var chip = document.getElementById('mChip');
    if (chip) {
      var label = App.modelLabel ? App.modelLabel('chat') : '未接入模型';
      chip.textContent = label;
      chip.classList.toggle('off', !App.hasModel || !App.hasModel());
    }
  }

  function goRaw(page, payload) {
    if (page === 'workbench') return renderWorkbench();
    return origGo(page, payload);
  }

  function renderWorkbench() {
    var view = document.getElementById('view');
    if (!view) return;
    App.current = 'workbench';
    view.classList.remove('chat-mode');
    view.scrollTop = 0;
    var s = App.state.settings || {};
    var an = D.esc(s.assistantName || '阿秘');
    var cards = [
      ['write', '文书起草', '公文、总结、通知等起草与润色', 'pen'],
      ['minutes', '会议纪要', '录音转写、文档导入与纪要整理', 'file-text'],
      ['contacts', '联系人', '联系人管理、会议邀请与写邮件', 'users'],
      ['memory', '记忆中心', '长期偏好、事实与重要日子', 'bookmark'],
      ['stats', '工作统计', '工作数据统计与周报月报', 'chart'],
      ['schedule', '日程', '安排与提醒', 'calendar'],
      ['todo', '待办', '待办清单与子任务', 'check-square'],
      ['settings', '设置', '模型接入、分档、备份与恢复', 'sliders'],
    ];
    view.innerHTML =
      '<div class="page m-workbench">' +
      '<header class="page-head"><div><div class="eyebrow">WORKBENCH · 工作台</div><h1 class="page-title">工作台</h1>' +
      '<div class="page-sub">随身秘书的全部工具都在这里，按需取用</div></div></header>' +
      '<div class="m-wb-grid">' +
      cards
        .map(function (c) {
          return (
            '<button class="m-wb-card" type="button" data-wb="' +
            c[0] +
            '"><span class="m-wb-ico">' +
            icon(c[3], 20) +
            '</span><span class="m-wb-name">' +
            c[1] +
            '</span><span class="m-wb-desc">' +
            c[2] +
            '</span></button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="m-wb-tip">' +
      D.esc(an) +
      ' 的 Android 手机版与 Windows 桌面版使用同一套数据格式：在设置 → 数据 → 备份与恢复里导出 JSON，即可在两端之间迁移。</div>' +
      '</div>';
    D.$$('[data-wb]', view).forEach(function (b) {
      b.addEventListener('click', function () {
        App.go(b.getAttribute('data-wb'));
      });
    });
    updateChrome('workbench');
  }

  // ---------- v1.4.7：设置 · 个性化 · 秘书头像 ----------
  function avatarSectionMarkup() {
    var presets = AMI.avatar && AMI.avatar.presets ? AMI.avatar.presets() : [];
    var opts = presets
      .map(function (p) {
        var face = AMI.avatar.html('span', 'avatar-opt-av', { assistantAvatar: p.id, assistantAvatarData: '' });
        return (
          '<button class="avatar-opt" type="button" data-av-preset="' +
          D.esc(p.id) +
          '" aria-pressed="false">' +
          face +
          '<span class="avatar-opt-name">' +
          D.esc(p.name) +
          '</span></button>'
        );
      })
      .join('');
    return (
      '<h2>个性化</h2>' +
      '<div class="sec-desc">秘书头像统一显示在对话消息、顶部栏和欢迎页。可选用预设，或从系统相册选一张照片；照片会自动居中裁成方形并压缩，只保存在本机，随导出备份迁移。</div>' +
      '<div class="card avatar-card">' +
      '<div class="avatar-head">' +
      '<span class="avatar-preview" id="mAvatarPreview" aria-hidden="true"></span>' +
      '<div class="avatar-head-main"><div class="avatar-head-name">秘书头像</div>' +
      '<div class="avatar-head-desc" id="mAvatarStatus">当前：朱红印章（默认）</div></div>' +
      '</div>' +
      '<div class="avatar-presets" id="mAvatarPresets" role="group" aria-label="预设头像">' +
      opts +
      '</div>' +
      '<div class="avatar-actions">' +
      '<button class="btn ghost avatar-act-btn" id="mAvatarPick" type="button">' +
      icon('camera', 16) +
      '<span>从相册选择</span></button>' +
      '<button class="btn ghost avatar-act-btn" id="mAvatarReset" type="button">' +
      icon('restore', 16) +
      '<span>恢复默认</span></button>' +
      '</div>' +
      '<div class="avatar-tip">选图使用系统照片选择器，不申请存储权限；支持 JPG / PNG / WebP / HEIC。图片损坏、格式不支持或超过 40 MB 时会提示并保留原头像。</div>' +
      '</div>'
    );
  }

  function refreshAvatarSection(sec) {
    if (!sec || !AMI.avatar) return;
    var s = App.state.settings || {};
    var res = AMI.avatar.resolve(s);
    var preview = sec.querySelector('#mAvatarPreview');
    if (preview) AMI.avatar.paint(preview, s);
    var status = sec.querySelector('#mAvatarStatus');
    if (status) {
      var note = '当前：' + res.name + (res.id === AMI.avatar.defaultId ? '（默认）' : '');
      if (res.id === 'custom') note += ' · 仅保存在本机';
      status.textContent = note;
    }
    Array.prototype.forEach.call(sec.querySelectorAll('[data-av-preset]'), function (btn) {
      var on = btn.getAttribute('data-av-preset') === res.id;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var resetBtn = sec.querySelector('#mAvatarReset');
    if (resetBtn) {
      var isDefault = s.assistantAvatar === AMI.avatar.defaultId && !s.assistantAvatarData && res.id === AMI.avatar.defaultId;
      resetBtn.disabled = !!isDefault;
    }
  }

  async function saveAvatarPatch(patch, okMsg) {
    var r = null;
    try {
      r = await window.ami.invoke('settings:set', patch || {});
    } catch (e) {
      r = { ok: false, error: String((e && e.message) || e) };
    }
    if (!r || r.ok === false) {
      D.toast('保存头像失败：' + ((r && r.error) || '未知错误'), 'warn', 2800);
      return false;
    }
    try {
      await App.refreshBase();
    } catch (e) {}
    try {
      if (AMI.avatar && AMI.avatar.refreshChrome) AMI.avatar.refreshChrome();
    } catch (e) {}
    refreshAvatarSection(document.querySelector('#mAvatarSec'));
    if (okMsg) D.toast(okMsg, 'ok', 1600);
    return true;
  }

  function chooseAvatarPreset(id) {
    if (!AMI.avatar) return;
    var s = App.state.settings || {};
    var pid = AMI.avatar.normalizeId(id);
    if (pid === 'custom') return;
    if (s.assistantAvatar === pid && !s.assistantAvatarData) {
      refreshAvatarSection(document.querySelector('#mAvatarSec'));
      return;
    }
    var name = pid;
    AMI.avatar.presets().forEach(function (p) {
      if (p.id === pid) name = p.name;
    });
    saveAvatarPatch({ assistantAvatar: pid, assistantAvatarData: '' }, '已切换为「' + name + '」');
  }

  function resetAssistantAvatar() {
    var s = App.state.settings || {};
    if (s.assistantAvatar === 'seal' && !s.assistantAvatarData) {
      D.toast('当前已是默认头像', 'ok', 1400);
      return;
    }
    saveAvatarPatch({ assistantAvatar: 'seal', assistantAvatarData: '' }, '已恢复默认头像');
  }

  async function pickAssistantAvatarFromGallery() {
    var btn = document.querySelector('#mAvatarPick');
    if (btn && btn.disabled) return;
    if (typeof window.amiMobileCall !== 'function') {
      D.toast('当前环境不支持系统相册选择', 'warn', 2400);
      return;
    }
    var origHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = icon('camera', 16) + '<span>正在打开相册…</span>';
    }
    var r = null;
    try {
      r = await window.amiMobileCall('pickAvatar', {}, 180000);
    } catch (e) {
      r = { ok: false, error: String((e && e.message) || e) };
    }
    if (btn && btn.isConnected) {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
    if (!r || r.canceled) return;
    if (!r.ok) {
      D.toast(String(r.error || '读取图片失败，请换一张试试'), 'warn', 3200);
      return;
    }
    if (!AMI.avatar.isValidCustomData(r.dataUrl)) {
      D.toast('图片数据无效或过大，已保留原头像', 'warn', 3200);
      return;
    }
    var ok = await saveAvatarPatch({ assistantAvatar: 'custom', assistantAvatarData: r.dataUrl }, '头像已更新');
    if (!ok) D.toast('保存头像失败，已保留原头像', 'warn', 3000);
  }

  function bindAvatarSection(sec) {
    if (!sec || sec.getAttribute('data-bound') === '1') return;
    sec.setAttribute('data-bound', '1');
    Array.prototype.forEach.call(sec.querySelectorAll('[data-av-preset]'), function (btn) {
      btn.addEventListener('click', function () {
        chooseAvatarPreset(btn.getAttribute('data-av-preset'));
      });
    });
    var pickBtn = sec.querySelector('#mAvatarPick');
    if (pickBtn) pickBtn.addEventListener('click', pickAssistantAvatarFromGallery);
    var resetBtn = sec.querySelector('#mAvatarReset');
    if (resetBtn) resetBtn.addEventListener('click', resetAssistantAvatar);
  }

  function ensureAvatarSection(page) {
    var sec = page.querySelector('#mAvatarSec');
    if (sec) return sec;
    sec = document.createElement('section');
    sec.className = 'settings-sec';
    sec.id = 'mAvatarSec';
    sec.innerHTML = avatarSectionMarkup();
    var anchor = null;
    Array.prototype.forEach.call(page.querySelectorAll('.settings-sec'), function (s) {
      var h2 = s.querySelector('h2');
      var t = h2 ? String(h2.textContent || '').trim() : '';
      if (!anchor && t === '数据') anchor = s;
    });
    if (!anchor) {
      Array.prototype.forEach.call(page.querySelectorAll('.settings-sec'), function (s) {
        var h2 = s.querySelector('h2');
        if (!anchor && h2 && String(h2.textContent || '').trim() === '关于') anchor = s;
      });
    }
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(sec, anchor);
    else page.appendChild(sec);
    bindAvatarSection(sec);
    return sec;
  }

  // ---------- v1.4.8：设置页半透明磨砂「目录」入口 + 底部目录面板 ----------
  // 规格：仅在设置页显示；首次进入先展示完整胶囊约 2 秒 → 收到右侧边常驻（本次应用会话内不再展开）；
  // 点按收边标签直接打开底部「设置目录」面板；面板打开时隐藏入口；点选区块平滑滚动并短暂高亮标题。
  var DIR_ITEMS = [
    { key: 'providers', label: '模型接入', icon: 'key' },
    { key: 'roles', label: '模型分档', icon: 'layers' },
    { key: 'semantic', label: '语义检索', icon: 'search' },
    { key: 'transcribe', label: '语音转文字', icon: 'mic' },
    { key: 'ocr', label: '本机 OCR', icon: 'scanText' },
    { key: 'general', label: '通用', icon: 'sliders' },
    { key: 'meeting', label: '腾讯会议', icon: 'camera' },
    { key: 'avatar', label: '个性化头像', icon: 'user' },
    { key: 'data', label: '数据', icon: 'database' },
    { key: 'notify', label: '通知与权限', icon: 'bell' },
    { key: 'about', label: '关于', icon: 'info' },
  ];
  var dirUi = {
    guideSeen: false,
    pageEl: null,
    btn: null,
    guideTimer: null,
    sheetMask: null,
    maskKeyHandler: null,
    hitTimer: null,
    hitEl: null,
    scrollToken: 0,
    scrollCancel: null,
  };

  function findDirSection(page, key) {
    if (!page) return null;
    var idMap = {
      roles: 'secModelRoles',
      semantic: 'secSemantic',
      transcribe: 'secTranscribe',
      ocr: 'secOcr',
      meeting: 'secTencentMeeting',
      avatar: 'mAvatarSec',
      notify: 'mNotifySec',
    };
    if (idMap[key]) {
      var byId = page.querySelector('#' + idMap[key]);
      if (byId) return byId;
    }
    var titleMap = {
      providers: '模型接入',
      roles: '模型分档',
      semantic: '语义检索',
      transcribe: '语音转文字',
      ocr: '本机 OCR 兜底',
      general: '通用',
      avatar: '个性化',
      data: '数据',
      notify: '手机端 · 通知、权限与隐私',
      about: '关于',
      meeting: '腾讯会议',
    };
    var want = titleMap[key] || '';
    var sections = page.querySelectorAll('.settings-sec');
    for (var i = 0; i < sections.length; i++) {
      var h2 = sections[i].querySelector('h2');
      if (h2 && String(h2.textContent || '').trim() === want) return sections[i];
    }
    return null;
  }

  function clearDirGuideTimer() {
    if (dirUi.guideTimer) {
      clearTimeout(dirUi.guideTimer);
      dirUi.guideTimer = null;
    }
  }

  function closeDirectorySheet(restoreBtn) {
    if (dirUi.maskKeyHandler) {
      try {
        document.removeEventListener('keydown', dirUi.maskKeyHandler, true);
      } catch (e) {}
      dirUi.maskKeyHandler = null;
    }
    if (dirUi.sheetMask && dirUi.sheetMask.parentNode) dirUi.sheetMask.parentNode.removeChild(dirUi.sheetMask);
    dirUi.sheetMask = null;
    if (dirUi.btn) {
      dirUi.btn.classList.remove('is-sheet-open');
      dirUi.btn.setAttribute('aria-expanded', 'false');
      if (restoreBtn && dirUi.btn.isConnected) {
        try {
          dirUi.btn.focus({ preventScroll: true });
        } catch (e) {}
      }
    }
  }

  function leaveSettingsDirectory() {
    clearDirGuideTimer();
    closeDirectorySheet(false);
    dirUi.scrollToken++;
    if (dirUi.scrollCancel) {
      try {
        dirUi.scrollCancel();
      } catch (e) {}
      dirUi.scrollCancel = null;
    }
    if (dirUi.hitTimer) {
      clearTimeout(dirUi.hitTimer);
      dirUi.hitTimer = null;
    }
    if (dirUi.hitEl) {
      try {
        dirUi.hitEl.classList.remove('m-dir-hit');
      } catch (e) {}
      dirUi.hitEl = null;
    }
    dirUi.btn = null;
    dirUi.pageEl = null;
  }

  function clearDirHighlight() {
    dirUi.scrollToken++;
    if (dirUi.scrollCancel) {
      try {
        dirUi.scrollCancel();
      } catch (e) {}
      dirUi.scrollCancel = null;
    }
    if (dirUi.hitTimer) {
      clearTimeout(dirUi.hitTimer);
      dirUi.hitTimer = null;
    }
    Array.prototype.forEach.call(document.querySelectorAll('.m-dir-hit'), function (h) {
      h.classList.remove('m-dir-hit');
    });
    dirUi.hitEl = null;
  }

  function flashDirHeading(heading) {
    if (!heading || !heading.isConnected) return;
    if (dirUi.hitTimer) {
      clearTimeout(dirUi.hitTimer);
      dirUi.hitTimer = null;
    }
    Array.prototype.forEach.call(document.querySelectorAll('.m-dir-hit'), function (h) {
      h.classList.remove('m-dir-hit');
    });
    try {
      void heading.offsetWidth;
    } catch (e) {}
    heading.classList.add('m-dir-hit');
    dirUi.hitEl = heading;
    dirUi.hitTimer = setTimeout(function () {
      if (dirUi.hitEl === heading) {
        try {
          heading.classList.remove('m-dir-hit');
        } catch (e) {}
        dirUi.hitEl = null;
      }
      dirUi.hitTimer = null;
    }, 2300);
  }

  function scrollSettingsTo(target) {
    var view = document.getElementById('view');
    if (!view) return;
    var reduce = false;
    try {
      reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {}
    var behavior = reduce ? 'auto' : 'smooth';
    clearDirHighlight();
    var token = dirUi.scrollToken;
    if (target === 'top') {
      view.scrollTo({ top: 0, behavior: behavior });
      return;
    }
    if (!target) return;
    var heading = target.querySelector('h2') || target;
    var doScroll = function () {
      var vr = view.getBoundingClientRect();
      var tr = target.getBoundingClientRect();
      var maxTop = Math.max(0, view.scrollHeight - view.clientHeight);
      var top = Math.max(0, Math.min(maxTop, view.scrollTop + (tr.top - vr.top) - 6));
      var startTop = view.scrollTop;
      view.scrollTo({ top: top, behavior: behavior });
      // 标题高亮等滚动到位后再播放：长距离平滑滚动时，若从点击瞬间就播放，动画会在到达前衰减完
      if (behavior === 'auto' || Math.abs(startTop - top) <= 1.5) {
        flashDirHeading(heading);
        return;
      }
      // 优先用 scrollend（滚动真正停止，含用户手势打断）；不支持的旧 WebView 用兜底定时器。
      var finished = false;
      var fallbackTimer = null;
      var cleanup = function () {
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        try {
          view.removeEventListener('scrollend', onEnd);
        } catch (e) {}
        if (dirUi.scrollCancel === cleanup) dirUi.scrollCancel = null;
      };
      var finish = function () {
        if (finished || token !== dirUi.scrollToken) return;
        finished = true;
        cleanup();
        flashDirHeading(heading);
      };
      var onEnd = function () {
        if (finished || token !== dirUi.scrollToken) return;
        // 连续快速跳转时可能收到上一段滚动取消产生的 scrollend，确认确实停在目标位置再高亮
        if (Math.abs(view.scrollTop - top) <= 2) finish();
      };
      dirUi.scrollCancel = cleanup;
      if ('onscrollend' in view) view.addEventListener('scrollend', onEnd);
      fallbackTimer = setTimeout(finish, 1800);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(doScroll);
    else doScroll();
  }

  function openDirectorySheet() {
    if (dirUi.sheetMask) return;
    var page = document.querySelector('.settings-page');
    if (!page || !dirUi.btn || !dirUi.btn.isConnected) return;
    closeDirectorySheet(false);
    var mask = document.createElement('div');
    mask.className = 'm-dir-mask';
    mask.id = 'mDirMask';
    var itemsHtml = DIR_ITEMS.map(function (it) {
      return (
        '<button type="button" class="m-dir-item" data-dir-key="' +
        it.key +
        '"><span class="m-dir-item-ico">' +
        icon(it.icon, 17) +
        '</span><span class="m-dir-item-label">' +
        it.label +
        '</span><span class="m-dir-item-arrow" aria-hidden="true">›</span></button>'
      );
    }).join('');
    mask.innerHTML =
      '<div class="m-dir-sheet" role="dialog" aria-modal="true" aria-labelledby="mDirTitle" tabindex="-1">' +
      '<div class="m-dir-grab" aria-hidden="true"></div>' +
      '<div class="m-dir-head"><div class="m-dir-title-wrap"><span class="m-dir-title-ico">' +
      icon('list', 20) +
      '</span><h2 class="m-dir-title" id="mDirTitle">设置目录</h2></div>' +
      '<button type="button" class="m-dir-top" id="mDirTop">↑ 回到顶部</button></div>' +
      '<div class="m-dir-sub">点任意区块，跳转到对应设置</div>' +
      '<div class="m-dir-grid">' +
      itemsHtml +
      '</div></div>';
    dirUi.sheetMask = mask;
    dirUi.btn.classList.add('is-sheet-open');
    dirUi.btn.setAttribute('aria-expanded', 'true');
    document.body.appendChild(mask);
    var prevFocus = document.activeElement;
    function close(restoreFocus) {
      closeDirectorySheet(false);
      if (restoreFocus && prevFocus && prevFocus.isConnected && prevFocus.focus) {
        try {
          prevFocus.focus({ preventScroll: true });
        } catch (e) {}
      }
    }
    mask.addEventListener('click', function (ev) {
      if (ev.target === mask) close(true);
    });
    var topBtn = mask.querySelector('#mDirTop');
    if (topBtn)
      topBtn.addEventListener('click', function () {
        close(false);
        scrollSettingsTo('top');
      });
    Array.prototype.forEach.call(mask.querySelectorAll('.m-dir-item'), function (b) {
      b.addEventListener('click', function () {
        var target = findDirSection(page, b.getAttribute('data-dir-key') || '');
        close(false);
        if (target) scrollSettingsTo(target);
      });
    });
    dirUi.maskKeyHandler = function (ev) {
      if (ev.key === 'Escape' && dirUi.sheetMask === mask) {
        ev.preventDefault();
        close(true);
      }
    };
    document.addEventListener('keydown', dirUi.maskKeyHandler, true);
    var sheet = mask.querySelector('.m-dir-sheet');
    try {
      sheet.focus({ preventScroll: true });
    } catch (e) {}
  }

  function ensureDirectoryEntry(page) {
    if (!page) return;
    page.classList.add('has-dir-entry');
    var existing = page.querySelector('#mDirEntry');
    if (existing && dirUi.pageEl === page && dirUi.btn === existing) return;
    // 页面重绘或首次装饰：清理上一轮计时器/面板，重建入口；已引导过则直接收边常驻
    clearDirGuideTimer();
    closeDirectorySheet(false);
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    dirUi.pageEl = page;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'mDirEntry';
    btn.className = 'm-dir-fab';
    btn.setAttribute('aria-label', '打开设置目录');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML =
      '<span class="m-dir-ico">' +
      icon('list', 18) +
      '</span><span class="m-dir-txt-h">目录</span><span class="m-dir-txt-v" aria-hidden="true"><span>目</span><span>录</span></span>';
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      openDirectorySheet();
    });
    page.appendChild(btn);
    dirUi.btn = btn;
    if (dirUi.guideSeen) {
      btn.classList.add('docked');
    } else {
      dirUi.guideSeen = true;
      dirUi.guideTimer = setTimeout(function () {
        dirUi.guideTimer = null;
        if (dirUi.btn === btn && btn.isConnected) btn.classList.add('docked');
      }, 2000);
    }
  }

  function decorateSettings() {
    var page = document.querySelector('.settings-page');
    if (!page) return;
    // v1.4.0：保留「本机 OCR 兜底」区块（Android 端已改为 ML Kit 中文离线 OCR）

    // 手机端不运行本机离线推理服务：隐藏「离线本地模型」整块
    Array.prototype.forEach.call(page.querySelectorAll('.sub-head'), function (h) {
      if (/离线本地模型/.test(h.textContent || '')) {
        h.style.display = 'none';
        var n = h.nextElementSibling;
        while (n && (n.classList.contains('offline-card') || n.classList.contains('local-grid'))) {
          n.style.display = 'none';
          n = n.nextElementSibling;
        }
      }
    });

    // 桌面专属的通用设置项隐藏
    Array.prototype.forEach.call(page.querySelectorAll('.setting-row'), function (row) {
      var nameEl = row.querySelector('.sr-name');
      var t = nameEl ? String(nameEl.textContent || '').trim() : '';
      if (t === '开机自启动' || t === '全局快捷键') row.style.display = 'none';
    });

    // 数据区：仅保留「备份与恢复」，其余桌面目录维护项隐藏并改写说明
    Array.prototype.forEach.call(page.querySelectorAll('.settings-sec'), function (sec) {
      var h2 = sec.querySelector('h2');
      if (!h2 || String(h2.textContent || '').trim() !== '数据') return;
      var desc = sec.querySelector('.sec-desc');
      if (desc) desc.textContent = '数据保存在应用私有目录，不参与系统自动备份；请使用下方「导出备份」迁移到另一台手机或电脑。';
      Array.prototype.forEach.call(sec.querySelectorAll('.setting-row'), function (row) {
        if (!row.querySelector('#btnExport') && !row.querySelector('#btnImport')) row.style.display = 'none';
      });
    });

    // 插入「个性化 · 秘书头像」区块到「数据」之前（v1.4.7；每次重渲染后保留/更新）
    var avatarSec = ensureAvatarSection(page);
    refreshAvatarSection(avatarSec);

    // 插入手机端「通知与权限」区块到「关于」之前（每次重渲染后重建）
    var old = page.querySelector('#mNotifySec');
    if (old) old.remove();
    var about = null;
    Array.prototype.forEach.call(page.querySelectorAll('.settings-sec'), function (sec) {
      var h2 = sec.querySelector('h2');
      if (h2 && String(h2.textContent || '').trim() === '关于') about = sec;
    });
    var msec = document.createElement('section');
    msec.className = 'settings-sec';
    msec.id = 'mNotifySec';
    msec.innerHTML =
      '<h2>手机端 · 通知、权限与隐私</h2>' +
      '<div class="sec-desc">阿秘在手机端通过系统通知提醒日程、待办到期、每日简报与会议行动项；后台提醒由系统闹钟触发，重新打开阿秘或修改日程/待办后会自动重排。</div>' +
      '<div class="card"><div class="setting-row"><div class="sr-main"><div class="sr-name">系统通知权限</div>' +
      '<div class="sr-desc" id="mNotifyDesc">正在检查通知权限…</div></div>' +
      '<div class="sr-ctl"><button class="btn primary sm" id="mNotifyPerm" type="button">' +
      icon('bell', 14) +
      ' 允许通知提醒</button></div></div>' +
      '<div class="setting-row"><div class="sr-main"><div class="sr-name">通知类别与后台限制</div>' +
      '<div class="sr-desc" id="mNotifyDiag">正在检查通知总开关、提醒类别、精确闹钟与电池优化状态…</div>' +
      '<div class="sr-desc">若提醒不准时，请在系统设置里把阿秘的「电池 / 耗电管理」设为不限制并允许自启动（ColorOS、HyperOS、OriginOS、MagicOS 等入口名称略有差异）；Android 13 及以上若曾拒绝通知，系统不再弹授权框，需用下方按钮手动开启。</div></div>' +
      '<div class="sr-ctl">' +
      '<button class="btn ghost sm" id="mNotifySettingsBtn" type="button">' +
      icon('bell', 14) +
      ' 打开通知设置</button>' +
      '<button class="btn ghost sm" id="mAppInfoBtn" type="button">' +
      icon('sliders', 14) +
      ' 打开应用信息（省电/自启动）</button>' +
      '</div></div>' +
      '<div class="setting-row"><div class="sr-main"><div class="sr-name">精确提醒（闹钟与提醒）</div>' +
      '<div class="sr-desc" id="mExactStatus">正在检查系统是否允许精确闹钟…</div></div>' +
      '<div class="sr-ctl"><button class="btn ghost sm" id="mExactBtn" type="button">' +
      icon('clock', 14) +
      ' 开启精确提醒</button></div></div>' +
      '<div class="setting-row"><div class="sr-main"><div class="sr-name">应用锁</div>' +
      '<div class="sr-desc" id="mAppLockStatus">正在检查系统锁屏…</div></div>' +
      '<div class="sr-ctl"><button class="btn ghost sm" id="mAppLockBtn" type="button">' +
      icon('lock', 14) +
      ' 开启应用锁</button></div></div>' +
      '<div class="setting-row"><div class="sr-main"><div class="sr-name">应用锁自动锁定宽限</div>' +
      '<div class="sr-desc">切到其他应用再回来时，在宽限时间内无需重新解锁；超过后需要验证。开启应用锁后，最近任务缩略图与截图会显示空白，这是防止内容泄露的系统保护。</div></div>' +
      '<div class="sr-ctl"><select id="mLockGraceSel" class="select">' +
      '<option value="0">立即锁定</option><option value="15">15 秒</option><option value="30">30 秒</option><option value="60">1 分钟</option><option value="300">5 分钟</option><option value="900">15 分钟</option><option value="1800">30 分钟</option>' +
      '</select></div></div>' +
      '<div class="setting-row"><div class="sr-main"><div class="sr-name">应用锁独立密码</div>' +
      '<div class="sr-desc" id="mAppPinStatus">未设置独立密码：解锁时优先使用指纹 / 人脸，失败或未录入时自动改用系统锁屏密码 / 图案。设置 4–8 位数字密码后，锁定页可直接输入阿秘密码解锁，作为备用方式。</div></div>' +
      '<div class="sr-ctl"><button class="btn ghost sm" id="mAppPinBtn" type="button">' + icon('lock', 14) + ' 设置独立密码</button></div></div>' +
      '<div class="setting-row"><div class="sr-main"><div class="sr-name">提醒「稍后」时长</div>' +
      '<div class="sr-desc">通知栏点「稍后」后多久再次提醒（默认 30 分钟）。</div></div>' +
      '<div class="sr-ctl"><select id="mSnoozeSel" class="select">' +
      '<option value="5">5 分钟</option><option value="10">10 分钟</option><option value="15">15 分钟</option><option value="30">30 分钟</option><option value="60">1 小时</option><option value="120">2 小时</option>' +
      '</select></div></div>' +
      '<div class="setting-row"><div class="sr-main"><div class="sr-name">诊断日志</div>' +
      '<div class="sr-desc">导出应用版本、机型、Android / WebView 版本与最近 120 条脱敏错误记录，便于真机排查；不包含聊天与待办正文、文件内容、手机号或 API Key。</div></div>' +
      '<div class="sr-ctl"><button class="btn ghost sm" id="mDiagExport" type="button">' +
      icon('file-text', 14) +
      ' 导出诊断日志</button></div></div></div>';
    if (about && about.parentNode) about.parentNode.insertBefore(msec, about);
    else page.appendChild(msec);
    var exactBtn = msec.querySelector('#mExactBtn');
    var exactStatus = msec.querySelector('#mExactStatus');
    var notifyBtn = msec.querySelector('#mNotifyPerm');
    var notifyDesc = msec.querySelector('#mNotifyDesc');
    var notifyDiag = msec.querySelector('#mNotifyDiag');
    var notifySettingsBtn = msec.querySelector('#mNotifySettingsBtn');
    var appInfoBtn = msec.querySelector('#mAppInfoBtn');
    var notifyState = { permissionGranted: false, notificationsEnabled: false, channelEnabled: false, exactAlarm: false, batteryUnrestricted: true };

    function refreshNotifyStatus() {
      if (typeof window.amiMobileCall !== 'function') return Promise.resolve();
      return window.amiMobileCall('notificationStatus', {}, 8000)
        .then(function (r) {
          if (!r || !r.ok) return;
          notifyState.permissionGranted = !!r.permissionGranted;
          notifyState.notificationsEnabled = !!r.notificationsEnabled;
          notifyState.channelEnabled = !!r.channelEnabled;
          notifyState.exactAlarm = !!r.exactAlarm;
          notifyState.batteryUnrestricted = !!r.batteryUnrestricted;
          var okAll = notifyState.permissionGranted && notifyState.notificationsEnabled && notifyState.channelEnabled;
          if (notifyDesc) {
            notifyDesc.textContent = okAll
              ? '已允许通知；若提醒仍不出现，请检查下方「提醒类别」与系统省电策略。'
              : !notifyState.permissionGranted
                ? '尚未允许通知：点右侧按钮申请；若系统不再弹出授权框，请点下方「打开通知设置」手动开启。'
                : '通知总开关或「日程与待办提醒」类别被关闭：请点下方「打开通知设置」重新开启。';
          }
          if (notifyBtn) {
            notifyBtn.innerHTML =
              icon(okAll ? 'check' : 'bell', 14) +
              (okAll ? ' 通知已开启' : notifyState.permissionGranted ? ' 重新检查通知' : ' 允许通知提醒');
            notifyBtn.disabled = false;
          }
          if (notifyDiag) {
            var bits = [
              notifyState.notificationsEnabled ? '通知总开关：开' : '通知总开关：关',
              notifyState.channelEnabled ? '提醒类别：可用' : '提醒类别：已关闭',
              notifyState.exactAlarm ? '精确提醒：已开启' : '精确提醒：未开启（可能延迟）',
              notifyState.batteryUnrestricted ? '电池优化：不受限制' : '电池优化：受限制（可能延后后台提醒）'
            ];
            var bad = !notifyState.notificationsEnabled || !notifyState.channelEnabled || !notifyState.exactAlarm || !notifyState.batteryUnrestricted;
            notifyDiag.textContent =
              bits.join(' · ') +
              (bad
                ? '。建议逐项检查：通知设置 → 开启通知总开关与「日程与待办提醒」类别；应用信息 → 电池 / 省电管理设为不限制，并允许自启动。'
                : '。当前各项状态正常。');
          }
          if (exactStatus) {
            exactStatus.textContent = notifyState.exactAlarm
              ? '已开启：日程、待办提醒会在设定时刻准点触发。'
              : '未开启：系统可能把提醒推迟几分钟到十几分钟。点右侧按钮，在系统页面打开「允许闹钟和提醒」。';
          }
          if (exactBtn) {
            exactBtn.innerHTML = icon(notifyState.exactAlarm ? 'check' : 'clock', 14) + (notifyState.exactAlarm ? ' 已开启精确提醒' : ' 开启精确提醒');
          }
        })
        .catch(function () {});
    }
    function openNotifySettings() {
      if (typeof window.amiMobileCall !== 'function') return;
      window.amiMobileCall('openNotificationSettings', {}, 8000)
        .then(function () {
          D.toast('请在系统页面开启通知总开关与「日程与待办提醒」类别，返回阿秘后自动刷新', 'ok', 3600);
        })
        .catch(function (e) {
          D.toast('打开系统通知设置失败：' + String((e && e.message) || e), 'warn', 3200);
        });
    }
    refreshNotifyStatus();
    window.__amiRefreshExact = refreshNotifyStatus;
    if (exactBtn) {
      exactBtn.addEventListener('click', function () {
        if (typeof window.amiMobileCall !== 'function') return;
        window.amiMobileCall('requestExactAlarm', {})
          .then(function () {
            D.toast('请在系统页面打开「允许闹钟和提醒」，返回阿秘后生效', 'ok', 3600);
            setTimeout(refreshNotifyStatus, 800);
          })
          .catch(function (e) {
            D.toast('打开系统设置失败：' + String((e && e.message) || e), 'warn', 3200);
          });
      });
    }
    if (notifyBtn) {
      notifyBtn.addEventListener('click', function () {
        if (typeof window.amiMobileCall !== 'function') return;
        if (notifyState.permissionGranted) {
          if (!notifyState.notificationsEnabled || !notifyState.channelEnabled) {
            openNotifySettings();
          } else {
            refreshNotifyStatus();
            D.toast('通知权限已开启，提醒类别可用', 'ok', 2000);
          }
          return;
        }
        notifyBtn.disabled = true;
        window.amiMobileCall('notificationPermission', {}, 180000)
          .then(function (r) {
            notifyBtn.disabled = false;
            var granted = !!(r && r.granted);
            if (granted) {
              D.toast('已开启通知权限', 'ok', 2400);
              refreshNotifyStatus();
            } else {
              D.toast('未获得通知权限：请点下方「打开通知设置」手动开启', 'warn', 3800);
              refreshNotifyStatus();
            }
          })
          .catch(function (e) {
            notifyBtn.disabled = false;
            D.toast('申请通知权限失败：' + String((e && e.message) || e), 'warn', 3200);
            refreshNotifyStatus();
          });
      });
    }
    if (notifySettingsBtn) {
      notifySettingsBtn.addEventListener('click', function () {
        openNotifySettings();
      });
    }
    if (appInfoBtn) {
      appInfoBtn.addEventListener('click', function () {
        if (typeof window.amiMobileCall !== 'function') return;
        window.amiMobileCall('openAppSettings', {}, 8000)
          .then(function () {
            D.toast('请在应用信息里找到「电池 / 省电管理」设为不限制，并允许自启动', 'ok', 3600);
          })
          .catch(function (e) {
            D.toast('打开应用信息失败：' + String((e && e.message) || e), 'warn', 3200);
          });
      });
    }

    // 应用锁：状态与开关（原生 Keyguard 系统身份验证）
    var lockBtn = msec.querySelector('#mAppLockBtn');
    var lockStatus = msec.querySelector('#mAppLockStatus');
    var lockGraceSel = msec.querySelector('#mLockGraceSel');
    var lockPinBtn = msec.querySelector('#mAppPinBtn');
    var lockPinStatus = msec.querySelector('#mAppPinStatus');
    var lockState = { enabled: false, secure: true, graceSeconds: 60, hasPin: false };
    function graceText(sec) {
      if (sec <= 0) return '立即锁定';
      if (sec < 60) return sec + ' 秒';
      if (sec % 60 === 0) return (sec / 60) + ' 分钟';
      return Math.floor(sec / 60) + ' 分 ' + (sec % 60) + ' 秒';
    }
    function refreshAppLock() {
      if (typeof window.amiMobileCall !== 'function') return;
      window.amiMobileCall('appLockStatus', {})
        .then(function (r) {
          lockState.enabled = !!(r && r.enabled);
          lockState.secure = !!(r && r.secure);
          lockState.graceSeconds = r && typeof r.graceSeconds === 'number' ? r.graceSeconds : 60;
          lockState.hasPin = !!(r && r.hasPin);
          if (lockStatus) {
            if (lockState.enabled) lockStatus.textContent = '已开启：离开阿秘超过 ' + graceText(lockState.graceSeconds) + ' 或重新打开时需要验证指纹 / 人脸或系统锁屏密码' + (lockState.hasPin ? '，也可使用阿秘密码解锁' : '') + '。多任务缩略图与截图会显示空白。';
            else if (!lockState.secure && !lockState.hasPin) lockStatus.textContent = '未开启：本机尚未设置锁屏密码、图案或指纹 / 人脸，设置后才能启用应用锁。';
            else lockStatus.textContent = '未开启：开启后重新进入阿秘或离开超过 ' + graceText(lockState.graceSeconds) + ' 需验证指纹 / 人脸或系统锁屏密码；多任务预览与截图将遮挡内容。';
          }
          if (lockGraceSel) {
            var gv = String(lockState.graceSeconds);
            var found = false;
            Array.prototype.forEach.call(lockGraceSel.options, function (o) { if (o.value === gv) found = true; });
            if (!found) {
              var opt = document.createElement('option');
              opt.value = gv; opt.textContent = graceText(lockState.graceSeconds);
              lockGraceSel.appendChild(opt);
            }
            lockGraceSel.value = gv;
          }
          if (lockPinBtn) {
            lockPinBtn.innerHTML = icon('lock', 14) + (lockState.hasPin ? ' 清除独立密码' : ' 设置独立密码');
            lockPinBtn.disabled = false;
          }
          if (lockPinStatus) {
            lockPinStatus.textContent = lockState.hasPin
              ? '已设置独立密码：锁定页可选择输入 4–8 位阿秘密码解锁，也可继续使用指纹 / 人脸或系统锁屏密码；密码仅以加盐哈希保存在本机。'
              : '未设置独立密码：解锁时优先使用指纹 / 人脸，失败或未录入时自动改用系统锁屏密码 / 图案。设置 4–8 位数字密码后，锁定页可直接输入阿秘密码解锁，作为备用方式。';
          }
          if (lockBtn) {
            lockBtn.innerHTML = icon('lock', 14) + (lockState.enabled ? ' 关闭应用锁' : ' 开启应用锁');
            lockBtn.disabled = false;
          }
        })
        .catch(function () {});
    }
    refreshAppLock();
    window.__amiRefreshAppLock = refreshAppLock;
    if (lockGraceSel) {
      lockGraceSel.addEventListener('change', function () {
        if (typeof window.amiMobileCall !== 'function') return;
        var sec = parseInt(lockGraceSel.value, 10) || 0;
        window.amiMobileCall('appLockGraceSet', { seconds: sec })
          .then(function (r) {
            D.toast('自动锁定宽限已设为' + graceText(r && typeof r.graceSeconds === 'number' ? r.graceSeconds : sec), 'ok', 2400);
            refreshAppLock();
          })
          .catch(function (e) {
            D.toast('设置失败：' + String((e && e.message) || e), 'warn', 3000);
            refreshAppLock();
          });
      });
    }
    if (lockPinBtn) {
      lockPinBtn.addEventListener('click', function () {
        if (typeof window.amiMobileCall !== 'function') return;
        if (lockState.hasPin) {
          if (!window.confirm('确定清除应用锁独立密码？清除后只能使用指纹 / 人脸或系统锁屏密码解锁。')) return;
          lockPinBtn.disabled = true;
          window.amiMobileCall('appLockPinSet', { pin: '' })
            .then(function (r) {
              if (r && r.ok) D.toast('已清除独立密码', 'ok', 2200);
              refreshAppLock();
            })
            .catch(function (e) {
              lockPinBtn.disabled = false;
              D.toast('清除失败：' + String((e && e.message) || e), 'warn', 3000);
            });
          return;
        }
        D.showModal({
          title: '设置应用锁独立密码',
          bodyHtml:
            '<div class="field"><label>新密码（4–8 位数字）</label><input id="mPinNew" class="input" type="password" inputmode="numeric" maxlength="8" placeholder="请输入 4–8 位数字" /></div>' +
            '<div class="field"><label>再次输入</label><input id="mPinAgain" class="input" type="password" inputmode="numeric" maxlength="8" placeholder="请再次输入" /></div>' +
            '<div class="share-tip">独立密码仅以加盐哈希保存在本机，不联网、不上传；忘记密码时可在设置页关闭应用锁后重新设置。</div>' +
            '<div class="share-actions"><button class="btn primary" id="mPinSave" type="button">保存密码</button></div>',
          onMount: function (card, close) {
            var save = card.querySelector('#mPinSave');
            save.addEventListener('click', function () {
              var p1 = String((card.querySelector('#mPinNew') || {}).value || '').trim();
              var p2 = String((card.querySelector('#mPinAgain') || {}).value || '').trim();
              if (!/^\d{4,8}$/.test(p1)) { D.toast('密码需为 4–8 位数字', 'warn', 2600); return; }
              if (p1 !== p2) { D.toast('两次输入的密码不一致', 'warn', 2600); return; }
              save.disabled = true;
              window.amiMobileCall('appLockPinSet', { pin: p1 })
                .then(function (r) {
                  if (r && r.ok) {
                    close();
                    D.toast('独立密码已设置', 'ok', 2200);
                    refreshAppLock();
                  } else {
                    save.disabled = false;
                    D.toast((r && r.error) || '设置独立密码失败', 'warn', 3000);
                  }
                })
                .catch(function (e) {
                  save.disabled = false;
                  D.toast('设置失败：' + String((e && e.message) || e), 'warn', 3000);
                });
            });
          },
        });
      });
    }
    var snoozeSel = msec.querySelector('#mSnoozeSel');
    if (snoozeSel && typeof window.amiMobileCall === 'function') {
      window.amiMobileCall('snoozeMinutesGet', {})
        .then(function (r) {
          var m = r && r.minutes ? Number(r.minutes) : 30;
          var found = false;
          Array.prototype.forEach.call(snoozeSel.options, function (o) { if (Number(o.value) === m) found = true; });
          if (!found) {
            var opt = document.createElement('option');
            opt.value = String(m); opt.textContent = m % 60 === 0 ? (m / 60) + ' 小时' : m + ' 分钟';
            snoozeSel.appendChild(opt);
          }
          snoozeSel.value = String(m);
        })
        .catch(function () {});
      snoozeSel.addEventListener('change', function () {
        var m = parseInt(snoozeSel.value, 10) || 30;
        window.amiMobileCall('snoozeMinutesSet', { minutes: m })
          .then(function (r) {
            var v = r && r.minutes ? Number(r.minutes) : m;
            D.toast('提醒稍后时长已设为 ' + (v % 60 === 0 ? (v / 60) + ' 小时' : v + ' 分钟'), 'ok', 2400);
          })
          .catch(function (e) {
            D.toast('设置失败：' + String((e && e.message) || e), 'warn', 3000);
          });
      });
    }
    if (lockBtn) {
      lockBtn.addEventListener('click', function () {
        if (typeof window.amiMobileCall !== 'function') return;
        var target = !lockState.enabled;
        lockBtn.disabled = true;
        window.amiMobileCall('appLockSet', { enabled: target }, 150000)
          .then(function (r) {
            lockBtn.disabled = false;
            if (r && r.ok && r.enabled === target) {
              D.toast(target ? '已开启应用锁，下次离开或重新打开时生效' : '已关闭应用锁', 'ok', 2600);
            } else if (r && r.canceled) {
              D.toast('已取消身份验证', 'warn', 2000);
            } else if (r && r.error) {
              D.toast(r.error, 'warn', 3600);
            }
            refreshAppLock();
          })
          .catch(function (e) {
            lockBtn.disabled = false;
            D.toast('应用锁操作失败：' + String((e && e.message) || e), 'warn', 3200);
            refreshAppLock();
          });
      });
    }

    // 脱敏诊断日志导出（本地生成，经系统保存框写入 .txt）
    var diagBtn = msec.querySelector('#mDiagExport');
    if (diagBtn) {
      diagBtn.addEventListener('click', async function () {
        if (typeof window.amiMobileCall !== 'function') {
          D.toast('当前环境不支持诊断日志导出', 'warn', 2400);
          return;
        }
        diagBtn.disabled = true;
        try {
          if (window.AmiDiag && window.AmiDiag.log) window.AmiDiag.log('settings/diag', 'export start');
          var nativeInfo = {};
          try {
            nativeInfo = (await window.amiMobileCall('diagnosticInfo', {}, 15000)) || {};
          } catch (e) {
            nativeInfo = { text: '（读取原生信息失败：' + String((e && e.message) || e) + '）', nativeLog: '' };
          }
          var jsLog = window.AmiDiag && window.AmiDiag.text ? window.AmiDiag.text() : '';
          var now = new Date();
          var pad = function (n) { return n < 10 ? '0' + n : String(n); };
          var stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '_' + pad(now.getHours()) + pad(now.getMinutes());
          var content =
            '阿秘诊断日志（已脱敏）\n生成时间：' + now.toLocaleString('zh-CN', { hour12: false }) + '\n\n' +
            '【设备与版本】\n' + (nativeInfo.text || '（无）') + '\n\n' +
            '【JS 错误记录（最近 120 条）】\n' + (jsLog || '（无）') + '\n\n' +
            '【原生事件记录（最近 200 行）】\n' + (nativeInfo.nativeLog || '（无）') + '\n';
          var r = await window.ami.invoke('file:saveData', {
            defaultName: '阿秘诊断日志_' + stamp,
            ext: 'txt',
            data: content,
            encoding: 'utf8',
          });
          if (r && r.ok) {
            D.toast('诊断日志已导出', 'ok', 2200);
          } else if (r && r.canceled) {
            D.toast('已取消导出', 'warn', 2000);
          } else {
            D.toast((r && r.error) || '导出诊断日志失败', 'warn', 3000);
          }
        } catch (e) {
          D.toast('导出诊断日志失败：' + String((e && e.message) || e), 'warn', 3200);
        } finally {
          diagBtn.disabled = false;
        }
      });
    }

    // 关于页版本信息已经是手机端文案（settings.js 的 Android 副本已改写）
    var aboutLine = page.querySelector('.about-line');
    if (aboutLine) {
      Array.prototype.forEach.call(page.querySelectorAll('.about-line'), function (l) {
        if (/Windows 桌面端/.test(l.textContent || '')) l.textContent = l.textContent.replace('Windows 桌面端', 'Android 手机端');
      });
    }

    // v1.4.8：设置页目录悬浮入口（半透明磨砂；首次完整胶囊约 2 秒后收至右侧边）
    ensureDirectoryEntry(page);
  }

  var settingsDecorating = false;
  var settingsDecorateTimer = null;
  // 只在「新渲染的设置页」上执行装饰；同一页节点已装饰过则跳过。
  // v1.4.10：通知/权限区块里的状态文案与按钮 innerHTML 会异步刷新，若不判断会反复重建 #mNotifySec 造成整块闪动。
  function isSettingsDecorated(page) {
    return !!(page && dirUi.pageEl === page && page.querySelector('#mNotifySec') && page.querySelector('#mDirEntry'));
  }
  function runDecorateSettings() {
    var page = document.querySelector('.settings-page');
    if (!page) return;
    if (isSettingsDecorated(page)) return;
    settingsDecorating = true;
    try { decorateSettings(); } catch (e) {}
    setTimeout(function () { settingsDecorating = false; }, 0);
  }
  // 供 App.onDataChanged 在同一轮同步补齐手机端设置页装饰，再恢复滚动位置：
  // 否则异步 MutationObserver 装饰会隐藏/插入区块触发浏览器滚动锚定，导致设置页跳离当前阅读位置。
  if (window.AMI) {
    AMI.mobile = AMI.mobile || {};
    AMI.mobile.afterRender = function (page) {
      if (page !== 'settings') return;
      if (settingsDecorateTimer) {
        clearTimeout(settingsDecorateTimer);
        settingsDecorateTimer = null;
      }
      runDecorateSettings();
    };
  }
  // 设置页整页重绘（data:changed / 重建索引等会替换 .settings-page）后才重新套用手机端裁剪；
  // 区块内部的文案、按钮、状态刷新不触发重装饰，避免画面闪动。
  (function observeSettings() {
    var viewEl = document.getElementById('view');
    if (!viewEl || typeof MutationObserver === 'undefined') return;
    var mo = new MutationObserver(function () {
      if (App.current !== 'settings' || settingsDecorating) return;
      var page = document.querySelector('.settings-page');
      if (!page || isSettingsDecorated(page)) return;
      if (settingsDecorateTimer) clearTimeout(settingsDecorateTimer);
      settingsDecorateTimer = setTimeout(function () {
        settingsDecorateTimer = null;
        if (App.current === 'settings' && !settingsDecorating) runDecorateSettings();
      }, 30);
    });
    mo.observe(viewEl, { childList: true, subtree: true });
  })();

  var origGo = App.go.bind(App);

  function replaceTextNodes(root, pairs) {
    if (!root) return;
    try {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var nodes = [];
      var n;
      while ((n = walker.nextNode())) nodes.push(n);
      nodes.forEach(function (node) {
        var t = node.nodeValue || '';
        var next = t;
        pairs.forEach(function (p) {
          next = next.split(p[0]).join(p[1]);
        });
        if (next !== t) node.nodeValue = next;
      });
    } catch (e) {}
  }

  function decoratePage(page) {
    var view = document.getElementById('view');
    if (!view) return;
    if (page === 'today') replaceTextNodes(view, [['用右侧「快速记录」', '用下方「快速记录」']]);
    else if (page === 'minutes') replaceTextNodes(view, [['把会议记录贴到左侧', '把会议记录贴到输入框']]);
    else if (page === 'settings') replaceTextNodes(view, [['称呼、快捷键、提醒与记忆开关', '称呼、提醒与记忆开关'], ['点右侧「重建索引」', '点「重建索引」']]);
    else if (page === 'stats') replaceTextNodes(view, [['一键导出 Word、PDF', '一键导出 Word / PDF']]);
    else if (page === 'schedule') replaceTextNodes(view, [['点右上角「新建日程」', '点上方「新建日程」']]);
    else if (page === 'chat') {
      var ta = view.querySelector('#chatInput');
      if (ta) {
        ta.placeholder = '给阿秘发消息…';
        // 手机端进入对话页不自动弹出键盘，避免遮挡首屏
        if (ta === document.activeElement) ta.blur();
      }
    }
  }

  function applyQuick(page, quick) {
    if (!quick) return;
    if (quick === 'new_todo' && page === 'todo') {
      setTimeout(function () {
        var b = document.querySelector('#btnNewTodo');
        if (b) b.click();
      }, 80);
    }
  }

  function consumePendingMinutesImport(page) {
    if (page !== 'minutes') return;
    var pending = window.__amiPendingMinutesImport;
    if (!pending) return;
    window.__amiPendingMinutesImport = null;
    setTimeout(function () {
      if (AMI.views && AMI.views.minutes && typeof AMI.views.minutes._importMinutes === 'function') {
        AMI.views.minutes._importMinutes(pending.kind, pending.filePath);
      }
    }, 200);
  }

  function leaveTransientOverlays(nextPage) {
    if (nextPage !== 'settings') leaveSettingsDirectory();
    if (nextPage !== 'schedule' && AMI.views && AMI.views.schedule && typeof AMI.views.schedule._closePicker === 'function') {
      try {
        AMI.views.schedule._closePicker();
      } catch (e) {}
    }
  }

  App.go = async function (page, payload) {
    if (page !== 'workbench' && (!AMI.views || !AMI.views[page])) page = 'today';
    leaveTransientOverlays(page);
    var prev = App.current;
    if (page === 'workbench') {
      stack = ['workbench'];
      await renderWorkbench();
      return;
    }
    if (TOP.indexOf(page) >= 0) {
      stack = [page];
    } else if (page !== prev) {
      if (stack.length === 0) stack = ['today'];
      stack.push(page);
    }
    updateChrome(page);
    try {
      await origGo(page, payload);
    } finally {
      decoratePage(page);
      if (page === 'settings') runDecorateSettings();
      updateChrome(page);
      consumePendingMinutesImport(page);
    }
    if (payload && payload.quick) applyQuick(page, payload.quick);
  };

  // 顶栏模型胶囊随 App.updateModelChip 一起刷新
  var origUpdateChip = App.updateModelChip.bind(App);
  App.updateModelChip = function () {
    origUpdateChip();
    var chip = document.getElementById('mChip');
    if (!chip) return;
    var label = App.modelLabel ? App.modelLabel('chat') : '未接入模型';
    chip.textContent = label;
    chip.classList.toggle('off', !App.hasModel || !App.hasModel());
  };

  async function goBackTo(target) {
    leaveTransientOverlays(target);
    if (target === 'workbench') {
      await renderWorkbench();
      return;
    }
    if (target === 'today' || target === 'chat' || target === 'search') {
      // 顶层页：直接渲染，栈保持 [target]
      stack = [target];
      updateChrome(target);
      try {
        await origGo(target);
      } finally {
        decoratePage(target);
        updateChrome(target);
      }
      return;
    }
    updateChrome(target);
    try {
      await origGo(target);
    } finally {
      decoratePage(target);
      if (target === 'settings') runDecorateSettings();
      updateChrome(target);
      consumePendingMinutesImport(target);
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && typeof window.__amiRefreshExact === 'function') {
      try { window.__amiRefreshExact(); } catch (e) {}
    }
    if (!document.hidden && typeof window.__amiRefreshAppLock === 'function') {
      try { window.__amiRefreshAppLock(); } catch (e) {}
    }
  });

  window.amiMobile = {
    handleBack: function () {
      // 0) 先关设置目录底部面板（v1.4.8）
      if (dirUi.sheetMask) {
        closeDirectorySheet(true);
        return true;
      }
      // 0.5) 再关日程日期选择弹层（v1.4.8）
      if (AMI.views && AMI.views.schedule && typeof AMI.views.schedule._closePicker === 'function') {
        try {
          if (AMI.views.schedule._closePicker()) return true;
        } catch (e) {}
      }
      // 1) 先关弹窗
      var modal = document.querySelector('#modal-root .modal-mask');
      if (modal) {
        var x = modal.querySelector('.modal-x');
        if (x) x.click();
        return true;
      }
      // 1.5) 再关对话列表底部弹层（v1.4.5）
      var chatSheet = document.querySelector('.chat-list.open');
      if (chatSheet) {
        var sClose = chatSheet.querySelector('#chatSheetClose');
        if (sClose) sClose.click();
        else chatSheet.classList.remove('open');
        return true;
      }
      // 2) 二级页返回上一级
      if (stack.length > 1) {
        stack.pop();
        var target = stack[stack.length - 1] || 'today';
        goBackTo(target);
        return true;
      }
      // 3) 顶层页：交还系统处理（退出到桌面）
      return false;
    },
  };

  // ---------- 系统分享接收（v1.4.0 文字/图片；v1.4.1 扩展文档/音频） ----------
  function formatBytes(n) {
    var v = Number(n || 0);
    if (!isFinite(v) || v <= 0) return '大小未知';
    if (v < 1024) return v + ' B';
    if (v < 1024 * 1024) return (v / 1024).toFixed(1) + ' KB';
    return (v / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function shareTypeLabel(mime, kind) {
    var m = String(mime || '').toLowerCase();
    if (m === 'application/pdf') return 'PDF 文档';
    if (m === 'application/msword' || m.indexOf('wordprocessingml') >= 0 || m.indexOf('wps-office') >= 0) return 'Word / WPS 文档';
    if (m.indexOf('audio/') === 0) return '音频';
    return kind === 'audio' ? '音频' : '';
  }

  async function openMinutesWithText(text, title, statusText) {
    await App.go('minutes');
    setTimeout(function () {
      var rawEl = document.getElementById('mRaw');
      if (!rawEl) {
        D.toast('打开纪要页失败', 'warn', 2400);
        return;
      }
      var cur = String(rawEl.value || '').trim();
      var next = (cur ? cur + '\n\n' : '') + String(text || '').trim();
      rawEl.value = next;
      try {
        rawEl.dispatchEvent(new Event('input', { bubbles: true }));
      } catch (e) {}
      var titleEl = document.getElementById('mTitle');
      if (titleEl && !String(titleEl.value || '').trim() && title) {
        titleEl.value = title;
        try {
          titleEl.dispatchEvent(new Event('input', { bubbles: true }));
        } catch (e) {}
      }
      var st = document.getElementById('mStatus');
      if (st) st.textContent = statusText || '已填入会议记录，核对后点「生成纪要」';
      D.toast('已填入会议记录', 'ok', 2200);
    }, 220);
  }

  function shareDocumentModal(payload) {
    var name = String(payload.name || '分享文档');
    var filePath = String(payload.filePath || '');
    var caption = String(payload.text || '').trim();
    if (!filePath) {
      D.toast('没有可接收的文档', 'warn', 2400);
      return;
    }
    var typeLabel = shareTypeLabel(payload.mime, 'document');
    D.showModal({
      title: '分享文档到阿秘',
      bodyHtml:
        '<div class="share-file-card"><div class="share-file-ico">' + icon('file-text', 22) + '</div>' +
        '<div class="share-file-meta"><div class="share-file-name">' + D.esc(name) + '</div>' +
        '<div class="share-file-sub">' + D.esc(formatBytes(payload.size)) + (typeLabel ? ' · ' + typeLabel : '') + '</div></div></div>' +
        (caption ? '<div class="share-preview" style="margin-top:10px;">' + D.esc(caption.length > 300 ? caption.slice(0, 300) + '…' : caption) + '</div>' : '') +
        '<div class="share-tip">支持 PDF / Word / WPS 文档，单文件不超过 25 MB；文档在本机解析，不会上传原文件。</div>' +
        '<div class="share-actions">' +
        '<button class="btn primary" data-doc-act="minutes" type="button">解析并填入纪要</button>' +
        '<button class="btn ghost" data-doc-act="doc" type="button">解析并保存为文书</button>' +
        '</div><div class="share-busy" id="shareDocBusy"></div>',
      onMount: function (card, close) {
        var statusEl = card.querySelector('#shareDocBusy');
        var btns = Array.prototype.slice.call(card.querySelectorAll('[data-doc-act]'));
        Array.prototype.forEach.call(btns, function (b) {
          b.addEventListener('click', async function () {
            var act = b.getAttribute('data-doc-act');
            btns.forEach(function (x) { x.disabled = true; });
            if (statusEl) statusEl.textContent = '正在解析文档（较大文件可能需要一会儿）…';
            try {
              var r = await window.ami.invoke('files:importDocument', { filePath: filePath });
              if (!r || !r.ok) {
                var msg = (r && r.error) || '文档解析失败';
                if (statusEl) statusEl.textContent = msg;
                D.toast(msg, 'warn', 3200);
                if (window.AmiDiag) window.AmiDiag.log('share/document', msg);
                btns.forEach(function (x) { x.disabled = false; });
                return;
              }
              var text = String(r.text || '').trim();
              if (!text) {
                var emptyMsg = '文档里没有可提取的文字（可能是扫描件）';
                if (statusEl) statusEl.textContent = emptyMsg;
                D.toast(emptyMsg, 'warn', 3200);
                btns.forEach(function (x) { x.disabled = false; });
                return;
              }
              var title = String(r.title || name.replace(/\.[^.]+$/, '') || '分享文档').slice(0, 60);
              if (act === 'doc') {
                var rd = await window.ami.invoke('docs:save', { type: 'other', title: title, content: text });
                if (!rd || rd.ok === false) {
                  var err = (rd && rd.error) || '保存文书失败';
                  if (statusEl) statusEl.textContent = err;
                  D.toast(err, 'warn', 3000);
                  btns.forEach(function (x) { x.disabled = false; });
                  return;
                }
                close();
                D.toast('已保存为文书（' + text.length + ' 字）', 'ok', 2600);
              } else {
                close();
                await openMinutesWithText(text, title, '文档导入完成：' + text.length + ' 字，已填入会议记录，核对后点「生成纪要」');
              }
            } catch (e) {
              var em = String((e && e.message) || e);
              if (statusEl) statusEl.textContent = em;
              D.toast('文档处理失败：' + em, 'warn', 3200);
              if (window.AmiDiag) window.AmiDiag.log('share/document', em);
              btns.forEach(function (x) { x.disabled = false; });
            }
          });
        });
      },
    });
  }

  function shareAudioModal(payload) {
    var name = String(payload.name || '分享音频');
    var filePath = String(payload.filePath || '');
    if (!filePath) {
      D.toast('没有可接收的音频', 'warn', 2400);
      return;
    }
    var typeLabel = shareTypeLabel(payload.mime, 'audio');
    D.showModal({
      title: '分享音频到阿秘',
      bodyHtml:
        '<div class="share-file-card"><div class="share-file-ico">' + icon('play', 22) + '</div>' +
        '<div class="share-file-meta"><div class="share-file-name">' + D.esc(name) + '</div>' +
        '<div class="share-file-sub">' + D.esc(formatBytes(payload.size)) + (typeLabel ? ' · ' + typeLabel : '') + '</div></div></div>' +
        '<div class="share-tip">支持 mp3 / m4a / wav / amr / 3gp / awb 等，单文件不超过 25 MB；转写会使用你在「设置 → 语音转文字」中配置的服务。</div>' +
        '<div class="share-actions">' +
        '<button class="btn primary" data-aud-act="minutes" type="button">转写并填入纪要</button>' +
        '</div><div class="share-busy" id="shareAudBusy"></div>',
      onMount: function (card, close) {
        var statusEl = card.querySelector('#shareAudBusy');
        var btn = card.querySelector('[data-aud-act="minutes"]');
        if (!btn) return;
        btn.addEventListener('click', async function () {
          btn.disabled = true;
          if (statusEl) statusEl.textContent = '正在转写录音，请稍候…';
          try {
            var r = await window.ami.invoke('files:transcribeAudio', { filePath: filePath, language: 'zh' });
            if (!r || !r.ok) {
              var msg = (r && r.error) || '音频转写失败';
              if (statusEl) statusEl.textContent = msg;
              D.toast(msg, 'warn', 3400);
              if (window.AmiDiag) window.AmiDiag.log('share/audio', msg);
              btn.disabled = false;
              return;
            }
            var text = String(r.text || '').trim();
            if (!text) {
              if (statusEl) statusEl.textContent = '没有转写到文字，请检查音频内容或转写服务设置';
              D.toast('没有转写到文字', 'warn', 3000);
              btn.disabled = false;
              return;
            }
            close();
            await openMinutesWithText(
              text,
              name.replace(/\.[^.]+$/, ''),
              '语音转写完成：' + text.length + ' 字，已填入会议记录，核对后点「生成纪要」'
            );
          } catch (e) {
            var em = String((e && e.message) || e);
            if (statusEl) statusEl.textContent = em;
            D.toast('音频转写失败：' + em, 'warn', 3200);
            if (window.AmiDiag) window.AmiDiag.log('share/audio', em);
            btn.disabled = false;
          }
        });
      },
    });
  }

  function shareDocumentsModal(payload) {
    var files = (payload.files || []).filter(function (f) { return f && f.filePath; });
    if (!files.length) {
      D.toast('没有可接收的文档', 'warn', 2400);
      return;
    }
    var errNote = Array.isArray(payload.errors) && payload.errors.length ? '<div class="share-tip">' + D.esc(payload.errors.join('；')) + '</div>' : '';
    var rows = files.map(function (f, i) {
      return '<div class="share-file-card" style="margin-top:8px;"><div class="share-file-ico">' + icon('file-text', 22) + '</div>' +
        '<div class="share-file-meta"><div class="share-file-name">' + (i + 1) + '. ' + D.esc(f.name || '分享文档') + '</div>' +
        '<div class="share-file-sub">' + D.esc(formatBytes(f.size)) + '</div></div></div>';
    }).join('');
    D.showModal({
      title: '分享 ' + files.length + ' 个文档到阿秘',
      bodyHtml:
        rows + errNote +
        '<div class="share-tip">将按顺序逐个解析，单个文件不超过 25 MB；文档在本机解析，不会上传原文件。</div>' +
        '<div class="share-actions">' +
        '<button class="btn primary" data-docs-act="minutes" type="button">全部解析并填入纪要</button>' +
        '<button class="btn ghost" data-docs-act="doc" type="button">全部保存为文书</button>' +
        '</div><div class="share-busy" id="shareDocsBusy"></div>',
      onMount: function (card, close) {
        var statusEl = card.querySelector('#shareDocsBusy');
        var btns = Array.prototype.slice.call(card.querySelectorAll('[data-docs-act]'));
        Array.prototype.forEach.call(btns, function (b) {
          b.addEventListener('click', async function () {
            var act = b.getAttribute('data-docs-act');
            btns.forEach(function (x) { x.disabled = true; });
            var done = 0;
            var combined = [];
            var titles = [];
            var failed = [];
            for (var i = 0; i < files.length; i++) {
              var f = files[i];
              if (statusEl) statusEl.textContent = '正在解析第 ' + (i + 1) + ' / ' + files.length + ' 个：' + (f.name || '');
              try {
                var r = await window.ami.invoke('files:importDocument', { filePath: f.filePath });
                if (!r || !r.ok) {
                  failed.push((f.name || ('第 ' + (i + 1) + ' 个')) + '：' + ((r && r.error) || '解析失败'));
                  continue;
                }
                var text = String(r.text || '').trim();
                if (!text) {
                  failed.push((f.name || ('第 ' + (i + 1) + ' 个')) + '：没有可提取的文字');
                  continue;
                }
                var title = String(r.title || (f.name || '分享文档').replace(/\.[^.]+$/, '') || '分享文档').slice(0, 60);
                if (act === 'doc') {
                  var rd = await window.ami.invoke('docs:save', { type: 'other', title: title, content: text });
                  if (!rd || rd.ok === false) {
                    failed.push(title + '：' + ((rd && rd.error) || '保存文书失败'));
                    continue;
                  }
                } else {
                  combined.push('【' + title + '】\n' + text);
                  titles.push(title);
                }
                done++;
              } catch (e) {
                failed.push((f.name || ('第 ' + (i + 1) + ' 个')) + '：' + String((e && e.message) || e));
              }
            }
            if (act === 'doc') {
              if (!done && statusEl) statusEl.textContent = '全部保存失败：' + failed.join('；');
              if (done > 0) {
                close();
                D.toast('已保存 ' + done + ' 篇文书' + (failed.length ? '，' + failed.length + ' 个失败' : ''), failed.length ? 'warn' : 'ok', 3200);
              } else {
                btns.forEach(function (x) { x.disabled = false; });
              }
              if (failed.length && window.AmiDiag) window.AmiDiag.log('share/documents', failed.join('；'));
            } else {
              if (done > 0) {
                close();
                await openMinutesWithText(combined.join('\n\n'), titles[0] || '分享文档', '已导入 ' + done + ' 份文档' + (failed.length ? '，' + failed.length + ' 份失败' : '') + '，共 ' + combined.join('').length + ' 字，核对后点「生成纪要」');
              } else {
                if (statusEl) statusEl.textContent = '全部解析失败：' + failed.join('；');
                D.toast('没有成功解析的文档', 'warn', 3000);
                btns.forEach(function (x) { x.disabled = false; });
              }
              if (failed.length && window.AmiDiag) window.AmiDiag.log('share/documents', failed.join('；'));
            }
          });
        });
      },
    });
  }

  function shareAudiosModal(payload) {
    var files = (payload.files || []).filter(function (f) { return f && f.filePath; });
    if (!files.length) {
      D.toast('没有可接收的音频', 'warn', 2400);
      return;
    }
    var errNote = Array.isArray(payload.errors) && payload.errors.length ? '<div class="share-tip">' + D.esc(payload.errors.join('；')) + '</div>' : '';
    var rows = files.map(function (f, i) {
      return '<div class="share-file-card" style="margin-top:8px;"><div class="share-file-ico">' + icon('play', 22) + '</div>' +
        '<div class="share-file-meta"><div class="share-file-name">' + (i + 1) + '. ' + D.esc(f.name || '分享音频') + '</div>' +
        '<div class="share-file-sub">' + D.esc(formatBytes(f.size)) + '</div></div></div>';
    }).join('');
    D.showModal({
      title: '分享 ' + files.length + ' 个音频到阿秘',
      bodyHtml:
        rows + errNote +
        '<div class="share-tip">将按顺序逐个转写，单个文件不超过 25 MB；转写会使用你在「设置 → 语音转文字」中配置的服务。</div>' +
        '<div class="share-actions"><button class="btn primary" data-auds-act="minutes" type="button">依次转写并填入纪要</button></div>' +
        '<div class="share-busy" id="shareAudsBusy"></div>',
      onMount: function (card, close) {
        var statusEl = card.querySelector('#shareAudsBusy');
        var btn = card.querySelector('[data-auds-act="minutes"]');
        if (!btn) return;
        btn.addEventListener('click', async function () {
          btn.disabled = true;
          var combined = [];
          var failed = [];
          for (var i = 0; i < files.length; i++) {
            var f = files[i];
            if (statusEl) statusEl.textContent = '正在转写第 ' + (i + 1) + ' / ' + files.length + ' 个：' + (f.name || '');
            try {
              var r = await window.ami.invoke('files:transcribeAudio', { filePath: f.filePath, language: 'zh' });
              var text = r && r.ok ? String(r.text || '').trim() : '';
              if (!text) {
                failed.push((f.name || ('第 ' + (i + 1) + ' 个')) + '：' + ((r && r.error) || '没有转写到文字'));
                continue;
              }
              combined.push('【' + String(f.name || ('音频 ' + (i + 1))).replace(/\.[^.]+$/, '') + '】\n' + text);
            } catch (e) {
              failed.push((f.name || ('第 ' + (i + 1) + ' 个')) + '：' + String((e && e.message) || e));
            }
          }
          if (combined.length) {
            close();
            await openMinutesWithText(
              combined.join('\n\n'),
              String(files[0].name || '分享音频').replace(/\.[^.]+$/, ''),
              '已转写 ' + combined.length + ' 个音频' + (failed.length ? '，' + failed.length + ' 个失败' : '') + '，核对后点「生成纪要」'
            );
          } else {
            if (statusEl) statusEl.textContent = '全部转写失败：' + failed.join('；');
            D.toast('没有成功转写的音频', 'warn', 3000);
            btn.disabled = false;
          }
          if (failed.length && window.AmiDiag) window.AmiDiag.log('share/audios', failed.join('；'));
        });
      },
    });
  }

  function prefillChat(text) {
    App.go('chat')
      .then(function () {
        setTimeout(function () {
          var ta = document.getElementById('chatInput');
          if (ta) {
            ta.value = text;
            try {
              ta.dispatchEvent(new Event('input', { bubbles: true }));
            } catch (e) {}
            ta.focus();
          }
          D.toast('已填入对话输入框，可编辑后发送', 'ok', 2200);
        }, 140);
      })
      .catch(function () {
        D.toast('打开对话页失败', 'warn', 2400);
      });
  }

  function shareTextModal(payload) {
    var text = String(payload.text || '');
    if (!text.trim()) {
      D.toast('没有可接收的文字', 'warn', 2400);
      return;
    }
    D.showModal({
      title: '分享到阿秘',
      bodyHtml:
        '<div class="share-preview">' +
        D.esc(text.length > 800 ? text.slice(0, 800) + '…' : text) +
        '</div>' +
        '<div class="share-tip">选择要把这段文字交给阿秘做什么</div>' +
        '<div class="share-actions">' +
        '<button class="btn primary" data-share="chat" type="button">发给阿秘</button>' +
        '<button class="btn ghost" data-share="todo" type="button">记为待办</button>' +
        '<button class="btn ghost" data-share="memory" type="button">存入记忆</button>' +
        '<button class="btn ghost" data-share="doc" type="button">保存为文书</button>' +
        '</div>',
      onMount: function (card, close) {
        Array.prototype.forEach.call(card.querySelectorAll('[data-share]'), function (b) {
          b.addEventListener('click', async function () {
            var act = b.getAttribute('data-share');
            try {
              if (act === 'chat') {
                close();
                prefillChat(text.slice(0, 8000));
                return;
              }
              b.disabled = true;
              if (act === 'todo') {
                var title = text.replace(/\s+/g, ' ').trim().slice(0, 120);
                var r = await window.ami.invoke('todos:add', { title: title, note: text.slice(0, 10000), source: '系统分享' });
                if (r && r.ok) {
                  D.toast('已记为待办', 'ok', 2200);
                  close();
                } else {
                  D.toast((r && r.error) || '添加待办失败', 'warn', 2600);
                }
              } else if (act === 'memory') {
                var rm = await window.ami.invoke('memories:add', { kind: 'fact', text: text.slice(0, 500) });
                if (rm && rm.ok !== false) {
                  D.toast('已存入记忆中心', 'ok', 2200);
                  close();
                } else {
                  D.toast((rm && rm.error) || '存入记忆失败', 'warn', 2600);
                }
              } else if (act === 'doc') {
                var firstLine = text.split(/\r?\n/).filter(function (l) { return l.trim(); })[0] || '分享内容';
                var rd = await window.ami.invoke('docs:save', { type: 'other', title: firstLine.trim().slice(0, 30), content: text });
                if (rd && rd.ok !== false) {
                  D.toast('已保存为文书', 'ok', 2200);
                  close();
                } else {
                  D.toast((rd && rd.error) || '保存文书失败', 'warn', 2600);
                }
              }
            } catch (e) {
              b.disabled = false;
              D.toast('操作失败：' + String((e && e.message) || e), 'warn', 3000);
            }
          });
        });
      },
    });
  }

  function showShareResult(title, text, errs, sourceName) {
    D.showModal({
      title: title,
      bodyHtml:
        '<div class="share-result">' +
        D.esc(text) +
        '</div>' +
        (errs && errs.length ? '<div class="share-tip warn">' + D.esc(errs.join('；')) + '</div>' : ''),
      footerHtml:
        '<button class="btn ghost" data-res="copy" type="button">复制文字</button>' +
        '<button class="btn ghost" data-res="doc" type="button">存入文书</button>' +
        '<button class="btn primary" data-res="chat" type="button">发给阿秘</button>',
      onMount: function (card, close) {
        var copyBtn = card.querySelector('[data-res="copy"]');
        var docBtn = card.querySelector('[data-res="doc"]');
        var chatBtn = card.querySelector('[data-res="chat"]');
        if (copyBtn)
          copyBtn.addEventListener('click', async function () {
            try {
              await window.ami.invoke('clipboard:write', { text: text });
              D.toast('已复制到剪贴板', 'ok', 2000);
            } catch (e) {
              D.toast('复制失败', 'warn', 2200);
            }
          });
        if (docBtn)
          docBtn.addEventListener('click', async function () {
            docBtn.disabled = true;
            try {
              var rd = await window.ami.invoke('docs:save', {
                type: 'other',
                title: (sourceName ? sourceName.replace(/\.[^.]+$/, '') + ' · 识别文字' : '识别文字').slice(0, 60),
                content: text,
              });
              if (rd && rd.ok !== false) {
                D.toast('已保存为文书', 'ok', 2200);
                close();
              } else {
                D.toast((rd && rd.error) || '保存文书失败', 'warn', 2400);
              }
            } catch (e) {
              D.toast('保存文书失败', 'warn', 2400);
            } finally {
              docBtn.disabled = false;
            }
          });
        if (chatBtn)
          chatBtn.addEventListener('click', function () {
            close();
            prefillChat(text.slice(0, 8000));
          });
      },
    });
  }

  function shareImagesModal(payload) {
    var images = Array.isArray(payload.images) ? payload.images : [];
    var errors = Array.isArray(payload.errors) ? payload.errors : [];
    var caption = String(payload.text || '').trim();
    if (!images.length) {
      if (caption) shareTextModal(payload);
      else D.toast(errors[0] || '没有可接收的图片', 'warn', 3000);
      return;
    }
    var names = images
      .map(function (im, i) {
        var nm = String((im && im.name) || '图片 ' + (i + 1));
        return '<li>' + D.esc(nm.length > 40 ? nm.slice(0, 38) + '…' : nm) + '</li>';
      })
      .join('');
    D.showModal({
      title: '分享图片到阿秘',
      bodyHtml:
        '<div class="share-tip">收到 ' + images.length + ' 张图片' + (caption ? '，附带文字 ' + caption.length + ' 字' : '') + '</div>' +
        '<ul class="share-img-list">' + names + '</ul>' +
        (caption ? '<div class="share-preview">' + D.esc(caption.length > 300 ? caption.slice(0, 300) + '…' : caption) + '</div>' : '') +
        (errors.length ? '<div class="share-tip warn">' + D.esc(errors.join('；')) + '</div>' : '') +
        '<div class="share-tip">本机 OCR 完全离线，不上传图片；视觉模型解读会消耗你配置的模型额度。</div>' +
        '<div class="share-actions">' +
        '<button class="btn primary" data-img-act="ocr" type="button">本机 OCR 提取文字</button>' +
        '<button class="btn ghost" data-img-act="vision" type="button">视觉模型解读</button>' +
        '</div>' +
        '<div class="share-busy" id="shareImgBusy"></div>',
      onMount: function (card, close) {
        var statusEl = card.querySelector('#shareImgBusy');
        var btns = Array.prototype.slice.call(card.querySelectorAll('[data-img-act]'));
        async function run(mode, label) {
          btns.forEach(function (b) { b.disabled = true; });
          if (statusEl) statusEl.textContent = '正在' + label + '（共 ' + images.length + ' 张）…';
          var parts = [];
          var errs = [];
          for (var i = 0; i < images.length; i++) {
            var im = images[i] || {};
            try {
              var prompt =
                mode === 'system'
                  ? '请完整提取图片中的文字，保留段落与列表层级'
                  : '请用中文解读这张图片：先完整转写其中可见文字，再简要说明画面内容' + (caption ? '。分享者附言：' + caption.slice(0, 300) : '');
              var r = await window.ami.invoke('files:importImage', { filePath: im.path, prompt: prompt, mode: mode });
              if (r && r.ok && String(r.text || '').trim()) {
                parts.push((images.length > 1 ? '【图片 ' + (i + 1) + '】\n' : '') + String(r.text).trim());
              } else {
                errs.push('图片 ' + (i + 1) + '：' + ((r && r.error) || '识别失败'));
              }
            } catch (e) {
              errs.push('图片 ' + (i + 1) + '：' + String((e && e.message) || e));
            }
            if (statusEl) statusEl.textContent = '已完成 ' + (i + 1) + ' / ' + images.length + ' 张…';
          }
          if (!parts.length) {
            btns.forEach(function (b) { b.disabled = false; });
            if (statusEl) statusEl.textContent = errs.join('；') || '没有识别到内容';
            D.toast('未能识别图片内容', 'warn', 2800);
            return;
          }
          close();
          var sourceName = images.length === 1 ? String(images[0].name || '识别文字') : '分享图片';
          showShareResult(label + '结果', parts.join('\n\n'), errs, sourceName);
        }
        Array.prototype.forEach.call(btns, function (b) {
          b.addEventListener('click', function () {
            var act = b.getAttribute('data-img-act');
            if (act === 'ocr') run('system', '本机 OCR 提取文字');
            else run('vision', '视觉模型解读');
          });
        });
      },
    });
  }

  function handleSharePayload(raw) {
    var payload = raw;
    if (typeof raw === 'string') {
      try {
        payload = JSON.parse(raw);
      } catch (e) {
        payload = null;
      }
    }
    if (!payload || typeof payload !== 'object') return;
    if (payload.kind === 'document' && payload.filePath) shareDocumentModal(payload);
    else if (payload.kind === 'audio' && payload.filePath) shareAudioModal(payload);
    else if (payload.kind === 'documents' && Array.isArray(payload.files) && payload.files.length) shareDocumentsModal(payload);
    else if (payload.kind === 'audios' && Array.isArray(payload.files) && payload.files.length) shareAudiosModal(payload);
    else if (payload.kind === 'images' && Array.isArray(payload.images) && payload.images.length) shareImagesModal(payload);
    else if (payload.text) shareTextModal(payload);
    else D.toast('没有可接收的分享内容', 'warn', 2400);
  }

  // Kotlin 在 onPageFinished 后调用；若脚本尚未就绪则先排队
  window.__amiNativeShare = function (raw) {
    if (window.AMI && AMI.dom && D && typeof D.showModal === 'function') handleSharePayload(raw);
    else window.__amiPendingShare = raw;
  };

  // 兼容极早期启动：DOM 就绪且 App.init 完成后消费排队分享
  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () {
      if (window.__amiPendingShare) {
        var raw = window.__amiPendingShare;
        window.__amiPendingShare = null;
        handleSharePayload(raw);
      }
    }, 600);
  });

  buildChrome();
})();
