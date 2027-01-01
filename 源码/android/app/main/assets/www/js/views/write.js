/* 阿秘 · 文书助手（起草 / 润色 / 精简 / 扩写 / 译英文 / 草稿） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var TYPES = [
    ['email', '邮件'],
    ['notice', '通知'],
    ['report', '报告'],
    ['speech', '致辞'],
    ['summary', '工作总结'],
    ['leave', '请假条'],
    ['invite', '邀请函'],
    ['memo', '备忘录'],
    ['other', '其他']
  ];
  var TONES = ['正式得体', '简洁明快', '诚恳婉转', '热情有力', '庄重典雅'];
  var LENGTH_PRESETS = [
    { key: 'short', label: '简短（约 200 字）', chars: 200 },
    { key: 'medium', label: '适中（约 400 字）', chars: 400 },
    { key: 'long', label: '详细（约 800 字）', chars: 800 }
  ];
  var LENGTH_CUSTOM_KEY = 'custom';
  var LENGTH_CUSTOM_LABEL = '自定义（自行填写字数）';
  var LENGTH_CUSTOM_MIN = 100;
  var LENGTH_CUSTOM_MAX = 50000;
  var LENGTH_CUSTOM_DEFAULT = 800;
  var LENGTH_MAX_TOKENS_MIN = 2048;
  var LENGTH_MAX_TOKENS_MAX = 100000;

  var SYS =
    '你是一位资深的行政秘书与公文写作专家，擅长代笔各类公务与商务文书。' +
    '要求：格式规范、措辞得体、结构清晰、可直接使用；只输出文书正文本身，不要附加任何解释或说明；不要使用 markdown 标题、加粗或代码块。' +
    '若该文种惯例需要称呼、落款、日期等要素，请一并写出；不确定的具体信息（如姓名、电话、日期）用「【】」占位留给用户填写。';

  var state = {
    type: 'email',
    topic: '',
    to: '',
    tone: TONES[0],
    len: 'medium',
    customLen: String(LENGTH_CUSTOM_DEFAULT),
    points: '',
    result: '',
    docId: null,
    generating: false,
    ctrl: null,
    epoch: 0
  };

  var drafts = [];

  function findPreset(key) {
    for (var i = 0; i < LENGTH_PRESETS.length; i++) if (LENGTH_PRESETS[i].key === key) return LENGTH_PRESETS[i];
    return null;
  }

  function resolveLengthSpec() {
    if (state.len === LENGTH_CUSTOM_KEY) {
      var raw = String(state.customLen == null ? '' : state.customLen).trim();
      if (!/^\d+$/.test(raw)) {
        return { ok: false, error: raw ? '目标字数需为 100–50000 的整数' : '请输入 100–50000 的整数' };
      }
      var n = parseInt(raw, 10);
      if (n < LENGTH_CUSTOM_MIN || n > LENGTH_CUSTOM_MAX) {
        return { ok: false, error: '目标字数需为 100–50000 的整数' };
      }
      return { ok: true, key: LENGTH_CUSTOM_KEY, chars: n, promptText: '自定义（约 ' + n + ' 字）', hint: '约 ' + n + ' 字' };
    }
    var p = findPreset(state.len) || findPreset('medium');
    return { ok: true, key: p.key, chars: p.chars, promptText: p.label, hint: '' };
  }

  function calcMaxTokens(chars) {
    return Math.max(LENGTH_MAX_TOKENS_MIN, Math.min(LENGTH_MAX_TOKENS_MAX, Math.round(Number(chars || 0) * 2)));
  }

  function explainLengthError(msg) {
    var s = String(msg || '');
    if (/context[_ ]length|上下文/i.test(s)) return s;
    if (/max_tokens|max_completion_tokens|max_output_tokens|max output tokens|output (?:length|tokens?) (?:limit|exceed)|最大输出|输出上限/i.test(s)) {
      if (/目标字数|输出上限更高/.test(s)) return s;
      return s + '。请缩短「目标字数」或更换输出上限更高的模型';
    }
    return s;
  }

  function typeLabel(t) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i][0] === t) return TYPES[i][1];
    return '其他';
  }

  function q(sel) {
    var root = document.getElementById('view');
    return root ? D.$(sel, root) : null;
  }

  function setStatus(text) {
    var s = q('#wStatus');
    if (s) s.textContent = text;
  }

  function hasWorkspaceContent() {
    var ta = q('#wResult');
    return !!(
      String(state.topic || '').trim() ||
      String(state.to || '').trim() ||
      String(state.points || '').trim() ||
      String(state.result || '').trim() ||
      (ta && String(ta.value || '').trim()) ||
      state.docId ||
      state.generating
    );
  }

  function syncClearBtn() {
    var b = q('#wClear');
    if (b) b.disabled = !hasWorkspaceContent();
  }

  function setBusy(busy) {
    // 生成中「生成文书」变为「停止生成」，保持可点击，用户随时能停下来
    var b = q('#wGenerate');
    if (b) {
      b.disabled = false;
      b.textContent = busy ? '停止生成' : '生成文书';
    }
    // 工具按钮不禁用（禁用会静默吞掉点击），改为半透明提示，点击时给出原因
    D.$$('.result-tools button', document.getElementById('view')).forEach(function (x) {
      x.style.opacity = busy ? '0.5' : '1';
    });
  }

  function buildGenMessages(lenSpec) {
    var user =
      '文书类型：' +
      typeLabel(state.type) +
      '\n主题：' +
      state.topic +
      '\n对象：' +
      (state.to || '（未指定）') +
      '\n语气：' +
      state.tone +
      '\n篇幅：' +
      lenSpec.promptText +
      '\n要点：' +
      (state.points || '（未指定，请按文种惯例合理展开）') +
      '\n\n请直接写出文书正文。';
    return [
      { role: 'system', content: SYS },
      { role: 'user', content: user }
    ];
  }

  function buildEditMessages(kind, text) {
    var ask = '';
    if (kind === 'polish') ask = '请润色下面这篇文书：保持原意与文种格式，使措辞更得体、语句更通顺。只输出润色后的全文。';
    else if (kind === 'shorten') ask = '请精简下面这篇文书：保留关键信息与必要格式，删去冗余表述。只输出精简后的全文。';
    else if (kind === 'expand') ask = '请扩写下面这篇文书：补充必要的细节与表述，使其更充实得体，不改变原有立场与结论。只输出扩写后的全文。';
    else if (kind === 'translate') ask = '请把下面这篇文书翻译成英文：保持正式商务文书语气与原有格式。只输出译文。';
    return [
      { role: 'system', content: SYS },
      { role: 'user', content: ask + '\n\n' + text }
    ];
  }

  function renderDrafts() {
    var box = q('#draftList');
    if (!box) return;
    if (!drafts.length) {
      box.innerHTML = '<div class="empty" style="padding:14px 0;">还没有保存的草稿。生成后点「保存草稿」即可留档。</div>';
      return;
    }
    box.innerHTML = drafts
      .map(function (d) {
        return (
          '<div class="doc-row" data-id="' +
          d.id +
          '">' +
          '<span class="tag jade">' +
          esc(typeLabel(d.type)) +
          '</span>' +
          '<div class="doc-main"><div class="doc-title">' +
          esc(d.title || '未命名文书') +
          '</div><div class="doc-meta">' +
          esc(D.shortDate(new Date(d.updatedAt || d.createdAt || Date.now())) + ' ' + D.clock(new Date(d.updatedAt || d.createdAt || Date.now()))) +
          ' · ' +
          (String(d.content || '').length + ' 字') +
          '</div></div>' +
          '<button class="btn ghost sm" data-act="open">打开</button>' +
          '<button class="icon-btn danger" data-act="del" title="删除">' +
          icon('trash', 15) +
          '</button></div>'
        );
      })
      .join('');
    D.$$('.doc-row', box).forEach(function (row) {
      var id = row.getAttribute('data-id');
      var d = drafts.filter(function (x) {
        return x.id === id;
      })[0];
      var openBtn = row.querySelector('[data-act="open"]');
      if (openBtn)
        openBtn.addEventListener('click', function () {
          if (!d) return;
          state.docId = d.id;
          state.type = d.type || 'other';
          state.result = d.content || '';
          var ta = q('#wResult');
          if (ta) ta.value = state.result;
          var topic = q('#wTopic');
          if (topic) topic.value = d.title || '';
          state.topic = d.title || '';
          syncChips();
          syncClearBtn();
          setStatus('已打开草稿「' + (d.title || '未命名文书') + '」，修改后记得再点「保存草稿」');
        });
      var delBtn = row.querySelector('[data-act="del"]');
      if (delBtn)
        delBtn.addEventListener('click', async function () {
          if (!d) return;
          var ok = await D.confirmBox({ title: '删除草稿', text: '确定删除草稿「' + (d.title || '未命名文书') + '」吗？', danger: true, okText: '删除' });
          if (!ok) return;
          await window.ami.invoke('docs:remove', { id: id });
          if (state.docId === id) state.docId = null;
          await refreshDrafts();
          D.toast('已删除', 'ok', 1200);
        });
    });
  }

  async function refreshDrafts() {
    drafts = (await window.ami.invoke('docs:list')) || [];
    drafts.sort(function (a, b) {
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    renderDrafts();
  }

  function syncChips() {
    var wrap = q('#typeChips');
    if (!wrap) return;
    D.$$('.chip', wrap).forEach(function (c) {
      c.classList.toggle('active', c.getAttribute('data-type') === state.type);
    });
  }

  AMI.views.write = {
    onDataChanged: function (entity) {
      if (entity === 'docs') refreshDrafts();
    },
    async render(el) {
      var typeChips = TYPES.map(function (t) {
        return '<button class="chip' + (t[0] === state.type ? ' active' : '') + '" data-type="' + t[0] + '">' + t[1] + '</button>';
      }).join('');
      var toneOpts = TONES.map(function (t) {
        return '<option' + (t === state.tone ? ' selected' : '') + '>' + t + '</option>';
      }).join('');
      var lenOpts = LENGTH_PRESETS.map(function (p) {
          return '<option value="' + p.key + '"' + (p.key === state.len ? ' selected' : '') + '>' + p.label + '</option>';
        }).join('') +
        '<option value="' + LENGTH_CUSTOM_KEY + '"' + (state.len === LENGTH_CUSTOM_KEY ? ' selected' : '') + '>' + LENGTH_CUSTOM_LABEL + '</option>';

      el.innerHTML =
        '<div class="page">' +
        '<header class="page-head">' +
        '<div><div class="eyebrow">WRITING · 文书</div><h1 class="page-title">文书助手</h1>' +
        '<div class="page-sub">代你起草邮件、通知、报告与致辞；成稿后一键润色、精简、扩写或译成英文</div></div>' +
        '</header>' +
        '<div class="write-grid">' +
        '<section class="card">' +
        '<div class="field"><label>文书类型</label><div class="chip-row" id="typeChips">' + typeChips + '</div></div>' +
        '<div class="field"><label>主题</label><input id="wTopic" class="input" maxlength="120" placeholder="如：向合作方说明项目延期并致歉" value="' + esc(state.topic) + '" /></div>' +
        '<div class="two-col">' +
        '<div class="field"><label>对象</label><input id="wTo" class="input" maxlength="60" placeholder="如：示例客户 / 全体同事" value="' + esc(state.to) + '" /></div>' +
        '<div class="field"><label>语气</label><select id="wTone" class="select">' + toneOpts + '</select></div>' +
        '</div>' +
        '<div class="field"><label>要点（可选）</label><textarea id="wPoints" class="textarea" rows="4" maxlength="8000" placeholder="想说什么，几行字即可。如：原定 12 月 30 日交付，因芯片到货延迟需推迟到 1 月 8 日，表达歉意并说明补救措施">' + esc(state.points) + '</textarea>' +
        '<div class="import-bar" id="wImportBar">' +
        '<button class="btn ghost sm" id="wImportDoc" type="button" title="支持 Word / PDF / 文本" aria-label="导入 Word / PDF / 文本">' + icon('upload', 14) + '<span class="imp-long">导入 Word / PDF / 文本</span><span class="imp-short">导入文档</span></button>' +
        '<button class="btn ghost sm" id="wImportImg" type="button">' + icon('file-text', 14) + ' 识别图片</button>' +
        (typeof window.amiMobileCall === 'function'
          ? '<button class="btn ghost sm" id="wImportCam" type="button">' + icon('camera', 14) + ' 拍照识别</button>'
          : '') +
        '<span class="import-hint">提取的文字会追加到要点，可再修改</span>' +
        '</div></div>' +
        '<div class="field"><label for="wLen">篇幅</label><select id="wLen" class="select">' + lenOpts + '</select>' +
        '<div id="wLenCustomWrap" class="len-custom"' + (state.len === LENGTH_CUSTOM_KEY ? '' : ' hidden') + '>' +
        '<div class="len-custom-row"><span class="len-custom-prefix">目标字数</span><input id="wLenCustom" class="input" type="text" inputmode="numeric" autocomplete="off" placeholder="100–50000" aria-label="目标字数" value="' + esc(state.customLen) + '" /><span class="len-custom-unit">字</span></div>' +
        '<div id="wLenHint" class="char-hint" role="status" aria-live="polite"></div>' +
        '</div></div>' +
        '<div class="write-actions">' +
        '<button class="btn primary" id="wGenerate" type="button">生成文书</button>' +
        '<button class="btn ghost" id="wClear" type="button" title="清空主题、对象、要点与成稿，保留当前文书类型、语气和篇幅"' + (hasWorkspaceContent() ? '' : ' disabled') + '>清空重来</button>' +
        '</div>' +
        '</section>' +
        '<section class="card result-card">' +
        '<div class="result-head"><div class="card-title">成稿</div>' +
        '<div class="result-tools">' +
        '<button data-act="polish">润色</button><button data-act="shorten">精简</button><button data-act="expand">扩写</button><button data-act="translate">译英文</button><button data-act="mindmap">思维导图</button><button data-act="export">导出</button><button data-act="copy">复制</button><button data-act="save">保存草稿</button>' +
        '</div></div>' +
        '<textarea id="wResult" class="result-area" placeholder="成稿会出现在这里，也可以直接在这里手写修改…">' + esc(state.result) + '</textarea>' +
        '<div class="result-foot" id="wStatus"></div>' +
        '</section>' +
        '</div>' +
        '<section class="card"><div class="card-head"><h2 class="card-title">我的草稿</h2></div><div id="draftList"></div></section>' +
        '</div>';

      var chips = q('#typeChips');
      D.$$('.chip', chips).forEach(function (c) {
        c.addEventListener('click', function () {
          state.type = c.getAttribute('data-type');
          syncChips();
        });
      });

      q('#wTopic').addEventListener('input', function () {
        state.topic = this.value;
        syncClearBtn();
      });
      q('#wTo').addEventListener('input', function () {
        state.to = this.value;
        syncClearBtn();
      });
      q('#wPoints').addEventListener('input', function () {
        state.points = this.value;
        syncClearBtn();
      });
      q('#wTone').addEventListener('change', function () {
        state.tone = this.value;
      });
      var lenSel = q('#wLen');
      var lenWrap = q('#wLenCustomWrap');
      var lenInput = q('#wLenCustom');
      var lenHint = q('#wLenHint');
      function refreshLenUi() {
        var custom = state.len === LENGTH_CUSTOM_KEY;
        if (lenWrap) lenWrap.hidden = !custom;
        if (!lenInput || !lenHint) return;
        if (!custom) {
          lenInput.classList.remove('over-limit');
          lenInput.setAttribute('aria-invalid', 'false');
          return;
        }
        var spec = resolveLengthSpec();
        if (spec.ok) {
          lenHint.textContent = spec.hint;
          lenHint.classList.remove('over');
          lenInput.classList.remove('over-limit');
          lenInput.setAttribute('aria-invalid', 'false');
        } else {
          lenHint.textContent = spec.error;
          lenHint.classList.add('over');
          lenInput.classList.add('over-limit');
          lenInput.setAttribute('aria-invalid', 'true');
        }
      }
      if (lenSel)
        lenSel.addEventListener('change', function () {
          state.len = this.value;
          refreshLenUi();
        });
      if (lenInput)
        lenInput.addEventListener('input', function () {
          state.customLen = this.value;
          refreshLenUi();
        });
      refreshLenUi();

      var ta = q('#wResult');
      ta.addEventListener('input', function () {
        state.result = ta.value;
        syncClearBtn();
      });

      // v1.2.0 本地导入：Word / PDF / TXT / Markdown / 图片识别 → 追加到要点
      var importing = false;
      async function importToPoints(kind, presetPath) {
        if (importing) return;
        importing = true;
        var docBtn = q('#wImportDoc');
        var imgBtn = q('#wImportImg');
        var camBtn = q('#wImportCam');
        if (docBtn) docBtn.disabled = true;
        if (imgBtn) imgBtn.disabled = true;
        if (camBtn) camBtn.disabled = true;
        try {
          var filePath = presetPath ? String(presetPath) : '';
          if (!filePath) {
            var pick = await window.ami.invoke('files:pick', { kind: kind === 'image' ? 'image' : 'document' });
            if (!pick || !pick.ok) {
              if (pick && pick.error) D.toast(pick.error, 'warn', 3000);
              return;
            }
            filePath = pick.filePath;
          }
          setStatus(kind === 'image' ? '正在识别图片中的文字…' : '正在解析文档…');
          var r =
            kind === 'image'
              ? await window.ami.invoke('files:importImage', {
                  filePath: filePath,
                  prompt: '请提取图片中的文字，作为文书写作的参考要点'
                })
              : await window.ami.invoke('files:importDocument', { filePath: filePath });
          if (!r || !r.ok) {
            var msg = (r && r.error) || '导入失败';
            setStatus('导入失败：' + msg);
            D.toast(msg, 'warn', 3600);
            return;
          }
          var cur = String(state.points || '').trim();
          var block = '【导入：' + (r.title || '文档') + '】\n' + String(r.text || '').trim();
          var next = (cur ? cur + '\n\n' : '') + block;
          var clipped = next.length > 8000;
          if (clipped) next = next.slice(0, 8000);
          state.points = next;
          var pointsEl = q('#wPoints');
          if (pointsEl) pointsEl.value = next;
          syncClearBtn();
          var engineNote =
            String(r.engine || '').indexOf('mlkit-') === 0
              ? ' · 本机 OCR 离线' + (r.fallbackFrom === 'vision' ? '（视觉未成功，已自动兜底）' : '')
              : r.providerName
                ? ' · ' + r.providerName + (r.model ? ' ' + r.model : '')
                : '';
          setStatus(
            '已导入「' +
              (r.title || '文档') +
              '」（' +
              next.length +
              ' 字' +
              (clipped ? '，超出 8000 字已截断' : '') +
              engineNote +
              '）到要点，可继续修改后生成文书'
          );
          D.toast('已导入到要点', 'ok', 1800);
        } catch (e) {
          setStatus('导入失败：' + String((e && e.message) || e));
          D.toast('导入失败', 'warn', 3000);
        } finally {
          importing = false;
          if (docBtn) docBtn.disabled = false;
          if (imgBtn) imgBtn.disabled = false;
          if (camBtn) camBtn.disabled = false;
        }
      }
      async function captureToPoints() {
        if (importing) return;
        if (typeof window.amiMobileCall !== 'function') {
          D.toast('当前环境不支持调用相机', 'warn', 2400);
          return;
        }
        importing = true;
        var beforeStatus = '';
        var statusEl = q('#wStatus');
        if (statusEl) beforeStatus = statusEl.textContent || '';
        var docBtn = q('#wImportDoc');
        var imgBtn = q('#wImportImg');
        var camBtn = q('#wImportCam');
        if (docBtn) docBtn.disabled = true;
        if (imgBtn) imgBtn.disabled = true;
        if (camBtn) camBtn.disabled = true;
        try {
          setStatus('正在打开相机…');
          var cap = await window.amiMobileCall('capturePhoto', {}, 180000);
          if (!cap || !cap.ok) {
            if (cap && cap.error) {
              setStatus('拍照识别不可用：' + cap.error);
              D.toast(cap.error, 'warn', 3600);
            } else {
              setStatus(beforeStatus);
            }
            return;
          }
          setStatus('照片已拍摄，正在识别文字…');
          importing = false;
          if (docBtn) docBtn.disabled = false;
          if (imgBtn) imgBtn.disabled = false;
          if (camBtn) camBtn.disabled = false;
          await importToPoints('image', cap.filePath);
        } catch (e) {
          setStatus('拍照识别失败：' + String((e && e.message) || e));
          D.toast('拍照识别失败', 'warn', 3000);
        } finally {
          importing = false;
          if (docBtn) docBtn.disabled = false;
          if (imgBtn) imgBtn.disabled = false;
          if (camBtn) camBtn.disabled = false;
        }
      }
      var wImportDoc = q('#wImportDoc');
      var wImportImg = q('#wImportImg');
      var wImportCam = q('#wImportCam');
      if (wImportDoc) wImportDoc.addEventListener('click', function () { importToPoints('document'); });
      if (wImportImg) wImportImg.addEventListener('click', function () { importToPoints('image'); });
      if (wImportCam) wImportCam.addEventListener('click', function () { captureToPoints(); });
      AMI.views.write._importToPoints = importToPoints;

      q('#wClear').addEventListener('click', function () {
        // 只清空本次写作的文字内容；文书类型、语气、篇幅保留；已保存的草稿列表完全不动
        if (state.generating && state.ctrl) state.ctrl.cancel();
        state.epoch += 1; // 让仍在返回的旧流回调 / 收尾逻辑失效，避免把残留文字写回来
        state.generating = false;
        state.ctrl = null;
        state.topic = '';
        state.to = '';
        state.points = '';
        state.result = '';
        state.docId = null;
        var topicEl = q('#wTopic');
        var toEl = q('#wTo');
        var pointsEl = q('#wPoints');
        if (topicEl) topicEl.value = '';
        if (toEl) toEl.value = '';
        if (pointsEl) pointsEl.value = '';
        ta.value = '';
        ta.scrollTop = 0;
        setStatus('');
        setBusy(false);
        syncClearBtn();
        D.toast('已清空本次内容', 'ok', 1600);
        if (topicEl) topicEl.focus();
      });

      async function runStream(kind) {
        if (state.generating) {
          if (state.ctrl) state.ctrl.cancel();
          return;
        }
        var prev = ta.value;
        var messages;
        var lenSpec = null;
        if (kind === 'generate') {
          if (!state.topic.trim()) {
            D.toast('先写个主题，阿秘才知道要写什么', 'warn');
            q('#wTopic').focus();
            return;
          }
          lenSpec = resolveLengthSpec();
          if (!lenSpec.ok) {
            refreshLenUi();
            D.toast(lenSpec.error, 'warn', 3200);
            if (lenInput) lenInput.focus();
            return;
          }
          messages = buildGenMessages(lenSpec);
        } else {
          if (!prev.trim()) {
            D.toast('先有文稿，才能' + ({ polish: '润色', shorten: '精简', expand: '扩写', translate: '翻译' }[kind] || '处理'), 'warn');
            return;
          }
          messages = buildEditMessages(kind, prev);
        }
        var epoch = state.epoch;
        state.generating = true;
        setBusy(true);
        syncClearBtn();
        setStatus(kind === 'generate' ? '阿秘正在起草…' : '阿秘正在' + ({ polish: '润色', shorten: '精简', expand: '扩写', translate: '翻译' }[kind] || '处理') + '…');
        var t0 = Date.now();
        var acc = '';
        if (kind === 'generate') ta.value = '';
        var stream = AMI.startStream({
          role: 'smart',
          messages: messages,
          maxTokens: lenSpec ? calcMaxTokens(lenSpec.chars) : undefined,
          onDelta: function (d) {
            if (epoch !== state.epoch) return;
            acc += d;
            ta.value = acc;
            ta.scrollTop = ta.scrollHeight;
          }
        });
        state.ctrl = stream;
        var res = await stream.promise;
        if (epoch !== state.epoch) return; // 生成期间已点「清空重来」：放弃本次残留结果
        state.generating = false;
        state.ctrl = null;
        setBusy(false);
        if (res && res.ok) {
          var content = String(res.content || acc || '').trim();
          content = content.replace(/^```[a-zA-Z]*\n?/, '').replace(/\n?```$/, '').trim();
          ta.value = content;
          state.result = content;
          state.docId = null;
          setStatus('用时 ' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒 · 成稿可直接修改，满意就点「保存草稿」');
        } else {
          var err = explainLengthError((res && res.error) || '未知错误');
          if (err === '已取消' && acc) {
            state.result = acc;
            setStatus('已停止生成，保留了已写出的部分');
          } else {
            ta.value = prev;
            setStatus('没有生成成功：' + err);
            D.toast(err, 'warn', 3400);
          }
        }
        syncClearBtn();
      }

      q('#wGenerate').addEventListener('click', function () {
        runStream('generate');
      });
      D.$$('.result-tools button', el).forEach(function (b) {
        b.addEventListener('click', async function () {
          var act = b.getAttribute('data-act');
          if (act === 'copy') {
            var ok = await D.copyText(ta.value);
            D.toast(ok ? '已复制到剪贴板' : '复制失败，请手动全选复制', ok ? 'ok' : 'warn', 1600);
            return;
          }
          if (act === 'mindmap') {
            var mt = ta.value.trim();
            if (!mt) {
              D.toast('还没有成稿，无法生成思维导图', 'warn');
              return;
            }
            AMI.viz.openMindmap({ title: (state.topic || '').trim() || typeLabel(state.type) + '文书', text: mt });
            return;
          }
          if (act === 'export') {
            var et = ta.value.trim();
            if (!et) {
              D.toast('还没有成稿，无法导出', 'warn');
              return;
            }
            AMI.viz.openExportModal({ title: (state.topic || '').trim() || typeLabel(state.type) + '文书', content: et, mode: 'plain' });
            return;
          }
          if (act === 'save') {
            if (state.generating) {
              D.toast('阿秘还在写，等写完或先点「停止生成」再保存', 'warn', 2200);
              return;
            }
            var content = ta.value.trim();
            if (!content) {
              D.toast('文稿是空的，没什么可保存的', 'warn');
              return;
            }
            var title = (state.topic || '').trim() || typeLabel(state.type) + '文书';
            var r = await window.ami.invoke('docs:save', {
              id: state.docId || undefined,
              type: state.type,
              title: title,
              content: content
            });
            if (r && r.ok) {
              state.docId = r.item.id;
              state.result = content;
              D.toast('已保存到草稿', 'ok', 1600);
              await refreshDrafts();
            } else {
              D.toast((r && r.error) || '保存失败', 'warn');
            }
            return;
          }
          if (state.generating) {
            D.toast('阿秘还在写，等写完或先点「停止生成」再用', 'warn', 2200);
            return;
          }
          runStream(act);
        });
      });

      setBusy(state.generating);
      if (state.result) setStatus('上次的成稿已保留，可继续编辑或重新生成');
      await refreshDrafts();
    }
  };
})();