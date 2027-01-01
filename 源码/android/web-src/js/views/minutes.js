/* 阿秘 · 会议纪要（记录 → 摘要/议题/决议/行动项 → 一键转待办） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  // 与后端 vendor-lib/limits.js 的 TEXT_LIMITS.meetingRaw 保持一致
  var MAX_MEETING_RAW = 100000;

  var SYS =
    '你是顶级秘书，擅长把零散的会议记录整理成结构化纪要。' +
    '只输出严格 JSON，不要 markdown 代码块、不要任何解释。格式：' +
    '{"summary":"3 到 5 句会议摘要","topics":[{"topic":"议题名称","points":["讨论要点"]}],"decisions":["明确达成的决议"],"actions":[{"title":"具体行动事项","owner":"负责人（没有就空字符串）","due":"YYYY-MM-DD 或 null"}]}' +
    '要求：忠实于原始记录，不编造未提及的信息；行动项尽量具体、可执行；某一类没有就输出空数组。';

  function todayStr() {
    var n = new Date();
    return n.getFullYear() + '-' + D.pad2(n.getMonth() + 1) + '-' + D.pad2(n.getDate());
  }

  var state = {
    title: '',
    date: todayStr(),
    attendees: '',
    raw: '',
    result: null,
    meetingId: null,
    generating: false,
    ctrl: null
  };

  var history = [];

  // v1.4.1 应用内录音状态（原生 MediaRecorder 低码率 M4A，90 分钟自动停止）
  var recState = { active: false, starting: false, busy: false, startedAt: 0, elapsedMs: 0 };
  var recTimer = null;
  var recTickBusy = false;
  var activeImportMinutes = null;

  function fmtRecTime(ms) {
    var sec = Math.max(0, Math.floor(Number(ms || 0) / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s));
  }

  function clearRecTimer() {
    if (recTimer) {
      clearInterval(recTimer);
      recTimer = null;
    }
  }

  function updateRecUi() {
    var btn = document.getElementById('mRecord');
    var st = document.getElementById('mRecStatus');
    if (!btn) return;
    btn.disabled = !!(recState.starting || recState.busy);
    if (recState.starting) {
      btn.innerHTML = icon('play', 14) + ' 正在申请麦克风权限…';
      if (st) st.textContent = '首次使用需要允许麦克风权限';
      return;
    }
    if (recState.active) {
      btn.classList.add('recording');
      btn.innerHTML = icon('stop', 14) + ' 停止并转写 · ' + fmtRecTime(recState.elapsedMs);
      if (st) st.textContent = '正在录音 ' + fmtRecTime(recState.elapsedMs) + ' / 90:00 · 切后台或锁屏会继续录制，通知栏可停止，录音只保存在本机';
    } else {
      btn.classList.remove('recording');
      if (recState.busy) {
        btn.innerHTML = icon('play', 14) + ' 正在处理录音…';
      } else {
        btn.innerHTML = icon('play', 14) + ' 开始录音';
      }
      if (st && !recState.busy) st.textContent = '录音仅存本机；最长 90 分钟，低码率约 20 MB 以内；切后台或锁屏会继续录制，停止后自动转写';
    }
  }

  async function finishRecording(result, auto) {
    recState.active = false;
    recState.busy = true;
    recState.elapsedMs = 0;
    clearRecTimer();
    updateRecUi();
    var st = document.getElementById('mRecStatus');
    var sizeMb = (Number((result && result.size) || 0) / (1024 * 1024)).toFixed(1);
    var durTxt = fmtRecTime(result && result.durationMs);
    if (st) {
      st.textContent =
        (auto ? '已到 90 分钟上限，录音已自动停止（' : '录音完成（') +
        durTxt + ' · ' + sizeMb + ' MB），正在转写并填入会议记录…';
    }
    try {
      if (typeof activeImportMinutes === 'function' && result && result.filePath) {
        await activeImportMinutes('audio', result.filePath);
      } else {
        D.toast('录音已保存，但当前无法自动转写', 'warn', 3000);
      }
    } finally {
      recState.busy = false;
      updateRecUi();
    }
  }

  async function startRecordingUi() {
    if (recState.active || recState.busy || recState.starting) return;
    if (typeof window.amiMobileCall !== 'function') {
      D.toast('当前环境不支持应用内录音', 'warn', 2600);
      return;
    }
    recState.starting = true;
    updateRecUi();
    try {
      var r = await window.amiMobileCall('startRecording', {}, 120000);
      recState.starting = false;
      if (!r || !r.ok) {
        if (r && r.recording) {
          await restoreRecState();
        } else {
          D.toast((r && r.error) || '无法开始录音', 'warn', 3600);
          updateRecUi();
        }
        return;
      }
      recState.active = true;
      recState.startedAt = Date.now();
      recState.elapsedMs = 0;
      if (!recTimer) recTimer = setInterval(tickRecording, 500);
      updateRecUi();
      if (r && r.notifyDenied) {
        D.toast('录音已开始，但未开启通知权限：通知栏不会显示「停止并转写」，可在「设置」中开启通知', 'warn', 4200);
      } else {
        D.toast('开始录音，最长 90 分钟', 'ok', 1600);
      }
    } catch (e) {
      recState.starting = false;
      D.toast('录音失败：' + String((e && e.message) || e), 'warn', 3200);
      updateRecUi();
    }
  }

  async function stopRecordingUi() {
    if (!recState.active || recState.busy) return;
    recState.busy = true;
    updateRecUi();
    try {
      var r = await window.amiMobileCall('stopRecording', {}, 30000);
      recState.busy = false;
      if (!r || !r.ok) {
        recState.active = false;
        clearRecTimer();
        updateRecUi();
        D.toast((r && r.error) || '停止录音失败', 'warn', 3400);
        return;
      }
      await finishRecording(r, false);
    } catch (e) {
      recState.busy = false;
      recState.active = false;
      clearRecTimer();
      updateRecUi();
      D.toast('停止录音失败：' + String((e && e.message) || e), 'warn', 3400);
    }
  }

  async function tickRecording() {
    if (recTickBusy || !recState.active) return;
    recTickBusy = true;
    try {
      var r = await window.amiMobileCall('recordingStatus', {}, 5000);
      if (!r || !r.recording) {
        recState.active = false;
        clearRecTimer();
        updateRecUi();
        if (r && r.autoStopped && r.result && r.result.ok) {
          try {
            var consumed = await window.amiMobileCall('stopRecording', {}, 15000);
            var picked = consumed && consumed.ok ? consumed : r.result;
            await finishRecording(picked, !!(picked && picked.autoStopped));
          } catch (e) {}
        } else if (r && r.error) {
          D.toast(String(r.error), 'warn', 3200);
        }
        return;
      }
      recState.elapsedMs = Number(r.elapsedMs || 0);
      recState.startedAt = Date.now() - recState.elapsedMs;
      updateRecUi();
    } catch (e) {
    } finally {
      recTickBusy = false;
    }
  }

  async function restoreRecState() {
    if (typeof window.amiMobileCall !== 'function') return;
    if (recState.busy) return; // 防止页面重渲染重复消费同一份录音结果
    try {
      var r = await window.amiMobileCall('recordingStatus', {}, 5000);
      if (r && r.recording) {
        recState.active = true;
        recState.elapsedMs = Number(r.elapsedMs || 0);
        recState.startedAt = Date.now() - recState.elapsedMs;
        if (!recTimer) recTimer = setInterval(tickRecording, 500);
      } else if (r && r.autoStopped && r.result && r.result.ok) {
        recState.active = false;
        recState.busy = true;
        var rst = document.getElementById('mRecStatus');
        if (rst) rst.textContent = '录音已停止，正在处理并转写…';
        updateRecUi();
        setTimeout(async function () {
          try {
            var consumed = await window.amiMobileCall('stopRecording', {}, 15000);
            recState.busy = false;
            var picked = consumed && consumed.ok ? consumed : r.result;
            await finishRecording(picked, !!(picked && picked.autoStopped));
          } catch (e) {
            recState.busy = false;
            updateRecUi();
          }
        }, 80);
      }
      updateRecUi();
    } catch (e) {
      updateRecUi();
    }
  }

  function q(sel) {
    var root = document.getElementById('view');
    return root ? D.$(sel, root) : null;
  }

  function normDue(v) {
    var s = String(v == null ? '' : v).trim();
    var m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (!m) return '';
    return m[1] + '-' + D.pad2(m[2]) + '-' + D.pad2(m[3]);
  }

  function normalizeResult(obj) {
    obj = obj && typeof obj === 'object' ? obj : {};
    var r = { summary: String(obj.summary || '').trim(), topics: [], decisions: [], actions: [] };
    if (Array.isArray(obj.topics)) {
      r.topics = obj.topics
        .map(function (t) {
          if (typeof t === 'string') return { topic: t, points: [] };
          return {
            topic: String((t && (t.topic || t.title || t.name)) || '').trim(),
            points: Array.isArray(t && t.points) ? t.points.map(function (p) { return String(p); }) : []
          };
        })
        .filter(function (t) {
          return t.topic || t.points.length;
        });
    }
    if (Array.isArray(obj.decisions)) {
      r.decisions = obj.decisions
        .map(function (d) {
          return typeof d === 'string' ? d : String((d && (d.text || d.title)) || '');
        })
        .filter(function (s) {
          return String(s).trim();
        });
    }
    if (Array.isArray(obj.actions)) {
      r.actions = obj.actions
        .map(function (a) {
          if (typeof a === 'string') return { title: a.trim(), owner: '', due: '' };
          return {
            title: String((a && (a.title || a.task || a.name)) || '').trim(),
            owner: String((a && a.owner) || '').trim(),
            due: normDue(a && a.due)
          };
        })
        .filter(function (a) {
          return a.title;
        });
    }
    return r;
  }

  /** 把结构化纪要拼成 Markdown（用于思维导图 / 导出 Word、PDF 等） */
  function toMarkdown(r) {
    if (!r) return '';
    var title = (state.title || '').trim() || '未命名会议';
    var cell = function (s) {
      return String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ').trim() || '—';
    };
    var lines = ['# ' + title + ' · 会议纪要', ''];
    var meta = [];
    if (state.date) meta.push('日期：' + state.date);
    if (state.attendees) meta.push('参会人：' + state.attendees);
    if (meta.length) {
      lines.push('> ' + meta.join(' · '));
      lines.push('');
    }
    lines.push('## 摘要');
    lines.push(r.summary || '（无）');
    lines.push('');
    if (r.topics && r.topics.length) {
      lines.push('## 议题');
      r.topics.forEach(function (t) {
        lines.push('### ' + (t.topic || '议题'));
        (t.points || []).forEach(function (p) {
          lines.push('- ' + p);
        });
        lines.push('');
      });
    }
    if (r.decisions && r.decisions.length) {
      lines.push('## 决议');
      r.decisions.forEach(function (d, i) {
        lines.push(i + 1 + '. ' + d);
      });
      lines.push('');
    }
    if (r.actions && r.actions.length) {
      lines.push('## 行动项');
      lines.push('| 事项 | 负责人 | 截止时间 |');
      lines.push('| --- | --- | --- |');
      r.actions.forEach(function (a) {
        lines.push('| ' + cell(a.title) + ' | ' + cell(a.owner) + ' | ' + cell(a.due) + ' |');
      });
      lines.push('');
    }
    return lines.join('\n');
  }

  function plainText(r) {
    var lines = ['【摘要】', r.summary || '（无）', ''];
    if (r.topics.length) {
      lines.push('【议题】');
      r.topics.forEach(function (t) {
        lines.push('· ' + t.topic);
        t.points.forEach(function (p) {
          lines.push('  - ' + p);
        });
      });
      lines.push('');
    }
    if (r.decisions.length) {
      lines.push('【决议】');
      r.decisions.forEach(function (d, i) {
        lines.push(i + 1 + '. ' + d);
      });
      lines.push('');
    }
    if (r.actions.length) {
      lines.push('【行动项】');
      r.actions.forEach(function (a) {
        lines.push('- ' + a.title + (a.owner ? '（' + a.owner + '）' : '') + (a.due ? ' 截止 ' + a.due : ''));
      });
    }
    return lines.join('\n');
  }

  function resultHtml() {
    var r = state.result;
    if (!r) {
      return (
        '<div class="empty" style="padding:56px 0;"><div class="empty-icon">' +
        icon('file-text', 30) +
        '</div><div>还没有纪要</div><div class="empty-sub">把会议记录贴到左侧，点「生成纪要」<br/>阿秘会整理出摘要、议题、决议与行动项</div></div>'
      );
    }
    var html = '';
    html +=
      '<div class="min-section"><div class="min-label">摘要</div><div class="min-summary">' +
      esc(r.summary || '（未生成摘要）') +
      '</div></div>';

    if (r.topics.length) {
      html +=
        '<div class="min-section"><div class="min-label">议题</div>' +
        r.topics
          .map(function (t) {
            return (
              '<div class="min-topic"><div class="min-topic-name">' +
              esc(t.topic || '议题') +
              '</div>' +
              (t.points.length ? '<ul>' + t.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
              '</div>'
            );
          })
          .join('') +
        '</div>';
    }
    if (r.decisions.length) {
      html +=
        '<div class="min-section"><div class="min-label">决议</div><ol class="min-decisions">' +
        r.decisions.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') +
        '</ol></div>';
    }
    html += '<div class="min-section"><div class="min-label">行动项' + (r.actions.length ? ' · ' + r.actions.length : '') + '</div>';
    if (r.actions.length) {
      html +=
        r.actions
          .map(function (a) {
            var meta = [a.owner, a.due].filter(Boolean).join(' · ');
            return (
              '<div class="action-row"><span class="a-title">' +
              esc(a.title) +
              '</span>' +
              (meta ? '<span class="a-meta">' + esc(meta) + '</span>' : '') +
              '</div>'
            );
          })
          .join('') + '<button class="btn soft sm mt8" id="toTodosBtn">' + icon('check-square', 14) + ' 全部转为待办</button>';
    } else {
      html += '<div class="muted" style="font-size:13px;">记录中没有提取到明确的行动项</div>';
    }
    html += '</div>';
    return html;
  }

  function bindResult() {
    var box = q('#minResultBox');
    if (!box) return;
    var btn = D.$('#toTodosBtn', box);
    if (btn)
      btn.addEventListener('click', async function () {
        if (!state.result || !state.result.actions.length) return;
        btn.disabled = true;
        var r = await window.ami.invoke('meetings:actionsToTodos', {
          actions: state.result.actions,
          meetingTitle: state.title || '未命名会议',
          meetingId: state.meetingId || ''
        });
        btn.disabled = false;
        if (r && r.ok) {
          D.toast('已创建 ' + r.created.length + ' 条待办', 'ok', 2000);
          btn.textContent = '已转为待办（' + r.created.length + '）';
          btn.disabled = true;
        } else {
          D.toast('转换失败', 'warn');
        }
      });
  }

  function renderResult() {
    var box = q('#minResultBox');
    if (!box) return;
    box.innerHTML = resultHtml();
    bindResult();
    var saveBtn = q('#saveMeetingBtn');
    var copyBtn = q('#copyMeetingBtn');
    var mmBtn = q('#mindmapMeetingBtn');
    var expBtn = q('#exportMeetingBtn');
    if (saveBtn) saveBtn.disabled = !state.result && !state.raw.trim();
    if (copyBtn) copyBtn.disabled = !state.result;
    if (mmBtn) mmBtn.disabled = !state.result;
    if (expBtn) expBtn.disabled = !state.result;
  }

  function renderHistory() {
    var box = q('#meetHistory');
    if (!box) return;
    if (!history.length) {
      box.innerHTML = '<div class="empty" style="padding:14px 0;">还没有保存过纪要。整理完点「保存纪要」即可留档。</div>';
      return;
    }
    box.innerHTML = history
      .map(function (m) {
        return (
          '<div class="doc-row" data-id="' +
          m.id +
          '">' +
          '<span class="tag gold">' +
          esc(m.date || '') +
          '</span>' +
          '<div class="doc-main"><div class="doc-title">' +
          esc(m.title || '未命名会议') +
          '</div><div class="doc-meta">' +
          esc(m.attendees || (m.result && m.result.actions ? '行动项 ' + m.result.actions.length + ' 条' : '未记录参会人')) +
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
      var m = history.filter(function (x) { return x.id === id; })[0];
      var openBtn = row.querySelector('[data-act="open"]');
      if (openBtn)
        openBtn.addEventListener('click', function () {
          if (!m) return;
          state.meetingId = m.id;
          state.title = m.title || '';
          state.date = m.date || todayStr();
          state.attendees = m.attendees || '';
          state.raw = m.raw || '';
          state.result = m.result || null;
          AMI.views.minutes.render(document.getElementById('view'));
        });
      var delBtn = row.querySelector('[data-act="del"]');
      if (delBtn)
        delBtn.addEventListener('click', async function () {
          if (!m) return;
          var ok = await D.confirmBox({ title: '删除纪要', text: '确定删除「' + (m.title || '未命名会议') + '」的纪要吗？', danger: true, okText: '删除' });
          if (!ok) return;
          await window.ami.invoke('meetings:remove', { id: id });
          if (state.meetingId === id) state.meetingId = null;
          await refreshHistory();
          D.toast('已删除', 'ok', 1200);
        });
    });
  }

  async function refreshHistory() {
    history = (await window.ami.invoke('meetings:list')) || [];
    history.sort(function (a, b) {
      return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
    renderHistory();
  }

  AMI.views.minutes = {
    onDataChanged: function (entity) {
      if (entity === 'meetings') refreshHistory();
    },
    async render(el) {
      el.innerHTML =
        '<div class="page">' +
        '<header class="page-head">' +
        '<div><div class="eyebrow">MINUTES · 纪要</div><h1 class="page-title">会议纪要</h1>' +
        '<div class="page-sub">贴上会议记录或速记，阿秘整理出摘要、议题、决议与行动项，行动项可一键转入待办</div></div>' +
        '</header>' +
        '<div class="minutes-layout">' +
        '<section class="card">' +
        '<div class="field"><label>会议主题</label><input id="mTitle" class="input" maxlength="120" placeholder="如：12 月产品周会" value="' + esc(state.title) + '" /></div>' +
        '<div class="two-col">' +
        '<div class="field"><label>日期</label><input id="mDate" type="date" class="input" value="' + esc(state.date) + '" /></div>' +
        '<div class="field"><label>参会人（可选）</label><input id="mAtt" class="input" maxlength="200" placeholder="如：示例联系人、同事、我" value="' + esc(state.attendees) + '" /></div>' +
        '</div>' +
        '<div class="field"><label>会议记录</label><textarea id="mRaw" class="textarea" rows="10" aria-describedby="mRawHint" placeholder="把会议记录、聊天记录或你的速记贴在这里，越完整纪要越准…">' + esc(state.raw) + '</textarea>' +
        '<div id="mRawHint" class="char-hint" role="status" aria-live="polite"></div>' +
        '<div class="import-bar" id="mImportBar">' +
        '<button class="btn ghost sm" id="mImportDoc" type="button" title="支持 Word / PDF / 文本" aria-label="导入 Word / PDF / 文本">' + icon('upload', 14) + '<span class="imp-long">导入 Word / PDF / 文本</span><span class="imp-short">导入文档</span></button>' +
        '<button class="btn ghost sm" id="mImportImg" type="button">' + icon('file-text', 14) + ' 识别图片</button>' +
        (typeof window.amiMobileCall === 'function'
          ? '<button class="btn ghost sm" id="mImportCam" type="button">' + icon('camera', 14) + ' 拍照识别</button>'
          : '') +
        '<button class="btn ghost sm" id="mImportAudio" type="button">' + icon('play', 14) + ' 导入录音</button>' +
        '<button class="btn ghost sm rec-btn" id="mRecord" type="button">' + icon('play', 14) + ' 开始录音</button>' +
        '<div class="m-rec-status" id="mRecStatus">录音仅存本机；最长 90 分钟，低码率约 20 MB 以内，停止后自动转写</div>' +
        '<span class="import-hint">支持会议录音转文字；可拍照识别或从相册选图，图片优先走视觉模型、失败时本机离线 OCR 兜底</span>' +
        '</div></div>' +
        '<div class="head-actions" style="justify-content:flex-start;">' +
        '<button class="btn primary" id="mGenerate">' + icon('sparkles', 15) + ' 生成纪要</button>' +
        '<button class="btn ghost" id="mClear">清空重来</button>' +
        '</div>' +
        '<div class="result-foot mt8" id="mStatus"></div>' +
        '</section>' +
        '<section class="card">' +
        '<div class="card-head"><h2 class="card-title">整理结果</h2>' +
        '<div class="result-tools"><button id="mindmapMeetingBtn" type="button">思维导图</button><button id="exportMeetingBtn" type="button">导出</button><button id="saveMeetingBtn" type="button">保存纪要</button><button id="copyMeetingBtn" type="button">复制全文</button></div></div>' +
        '<div id="minResultBox"></div>' +
        '</section>' +
        '</div>' +
        '<section class="card"><div class="card-head"><h2 class="card-title">历史纪要</h2></div><div id="meetHistory"></div></section>' +
        '</div>';

      var titleEl = q('#mTitle');
      var dateEl = q('#mDate');
      var attEl = q('#mAtt');
      var rawEl = q('#mRaw');
      titleEl.addEventListener('input', function () { state.title = this.value; });
      dateEl.addEventListener('change', function () { state.date = this.value || todayStr(); });
      attEl.addEventListener('input', function () { state.attendees = this.value; });
      rawEl.addEventListener('input', function () {
        state.raw = this.value;
        syncSaveBtn();
      });
      var rawLimit = D.bindCharLimit(rawEl, q('#mRawHint'), MAX_MEETING_RAW, { action: '保存' });
      function syncSaveBtn() {
        var b = q('#saveMeetingBtn');
        if (b) b.disabled = !state.result && !rawEl.value.trim();
      }

      var statusEl = q('#mStatus');
      function setStatus(t) {
        if (statusEl) statusEl.textContent = t || '';
      }

      var genBtn = q('#mGenerate');
      function setBusy(busy) {
        // 整理中按钮变为「停止整理」且保持可点，用户随时能中止
        genBtn.disabled = false;
        genBtn.textContent = busy ? '停止整理' : '生成纪要';
      }

      // v1.2.0 本地导入：文档 / 图片 / 录音 → 追加到会议记录
      var importing = false;
      async function importMinutes(kind, presetPath) {
        if (importing) return;
        importing = true;
        var btns = ['#mImportDoc', '#mImportImg', '#mImportCam', '#mImportAudio'].map(function (s) { return q(s); }).filter(Boolean);
        btns.forEach(function (b) { b.disabled = true; });
        try {
          var filePath = presetPath ? String(presetPath) : '';
          if (!filePath) {
            var pick = await window.ami.invoke('files:pick', { kind: kind });
            if (!pick || !pick.ok) {
              if (pick && pick.error) D.toast(pick.error, 'warn', 3000);
              return;
            }
            filePath = pick.filePath;
          }
          setStatus(
            kind === 'audio'
              ? '正在转写录音（较长音频可能需要一会儿）…'
              : kind === 'image'
                ? '正在识别图片中的文字…'
                : '正在解析文档…'
          );
          var r;
          if (kind === 'audio') r = await window.ami.invoke('files:transcribeAudio', { filePath: filePath, language: 'zh' });
          else if (kind === 'image')
            r = await window.ami.invoke('files:importImage', {
              filePath: filePath,
              prompt: '请完整提取图片中的会议记录、白板或聊天截图里的文字，保留层级结构'
            });
          else r = await window.ami.invoke('files:importDocument', { filePath: filePath });
          if (!r || !r.ok) {
            var msg = (r && r.error) || '导入失败';
            setStatus('导入失败：' + msg);
            D.toast(msg, 'warn', 3800);
            return;
          }
          var cur = String(rawEl.value || '').trim();
          var text = String(r.text || '').trim();
          var next = (cur ? cur + '\n\n' : '') + text;
          rawEl.value = next;
          state.raw = next;
          syncSaveBtn();
          var impLimit = rawLimit.refresh();
          if (!String(state.title || '').trim() && r.title) {
            state.title = r.title;
            if (titleEl) titleEl.value = r.title;
          }
          var label = kind === 'audio' ? '语音转写完成' : kind === 'image' ? '图片识别完成' : '文档导入完成';
          var engineNote =
            String(r.engine || '').indexOf('mlkit-') === 0
              ? '本机 OCR · 离线' + (r.fallbackFrom === 'vision' ? '（视觉未成功，已自动兜底）' : '')
              : r.providerName
                ? r.providerName + (r.model ? ' · ' + r.model : '')
                : '';
          setStatus(
            label +
              '：' +
              text.length +
              ' 字' +
              (engineNote ? '（' + engineNote + '）' : '') +
              (impLimit && impLimit.over ? '；已超出上限 ' + impLimit.over + ' 字，请删减' : '') +
              '，已填入会议记录，核对后点「生成纪要」'
          );
          D.toast(label, 'ok', 2000);
        } catch (e) {
          var em = String((e && e.message) || e);
          setStatus('导入失败：' + em);
          D.toast('导入失败', 'warn', 3000);
        } finally {
          importing = false;
          btns.forEach(function (b) { b.disabled = false; });
        }
      }
      async function captureMinutesImage() {
        if (importing) return;
        if (typeof window.amiMobileCall !== 'function') {
          D.toast('当前环境不支持调用相机', 'warn', 2400);
          return;
        }
        importing = true;
        var beforeStatus = statusEl ? statusEl.textContent : '';
        var btns = ['#mImportDoc', '#mImportImg', '#mImportCam', '#mImportAudio'].map(function (s) { return q(s); }).filter(Boolean);
        btns.forEach(function (b) { b.disabled = true; });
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
          btns.forEach(function (b) { b.disabled = false; });
          await importMinutes('image', cap.filePath);
        } catch (e) {
          setStatus('拍照识别失败：' + String((e && e.message) || e));
          D.toast('拍照识别失败', 'warn', 3000);
        } finally {
          importing = false;
          btns.forEach(function (b) { b.disabled = false; });
        }
      }
      var mDocBtn = q('#mImportDoc');
      var mImgBtn = q('#mImportImg');
      var mCamBtn = q('#mImportCam');
      var mAudioBtn = q('#mImportAudio');
      if (mDocBtn) mDocBtn.addEventListener('click', function () { importMinutes('document'); });
      if (mImgBtn) mImgBtn.addEventListener('click', function () { importMinutes('image'); });
      if (mCamBtn) mCamBtn.addEventListener('click', function () { captureMinutesImage(); });
      if (mAudioBtn) mAudioBtn.addEventListener('click', function () { importMinutes('audio'); });
      AMI.views.minutes._importMinutes = importMinutes;
      activeImportMinutes = importMinutes;

      var mRecBtn = q('#mRecord');
      if (mRecBtn) {
        mRecBtn.addEventListener('click', function () {
          if (recState.active) stopRecordingUi();
          else startRecordingUi();
        });
      }
      AMI.views.minutes._rec = {
        start: startRecordingUi,
        stop: stopRecordingUi,
        state: recState,
      };
      restoreRecState();

      q('#mClear').addEventListener('click', function () {
        if (state.generating && state.ctrl) state.ctrl.cancel();
        state.title = '';
        state.date = todayStr();
        state.attendees = '';
        state.raw = '';
        state.result = null;
        state.meetingId = null;
        AMI.views.minutes.render(document.getElementById('view'));
      });

      genBtn.addEventListener('click', async function () {
        if (state.generating) {
          if (state.ctrl) state.ctrl.cancel();
          return;
        }
        var raw = rawEl.value.trim();
        state.raw = raw;
        if (!raw) {
          D.toast('先把会议记录贴进来', 'warn');
          rawEl.focus();
          return;
        }
        var rawCheck = rawLimit.check();
        if (!rawCheck.ok) {
          D.toast('会议记录最多 ' + MAX_MEETING_RAW + ' 字，已超出 ' + rawCheck.over + ' 字，请删减后再生成', 'warn', 3200);
          rawEl.focus();
          return;
        }
        state.generating = true;
        setBusy(true);
        setStatus('阿秘正在整理纪要…');
        var t0 = Date.now();
        var acc = '';
        var user =
          '会议主题：' +
          (state.title.trim() || '（未命名）') +
          '\n日期：' +
          state.date +
          '\n参会人：' +
          (state.attendees.trim() || '（未指定）') +
          '\n会议记录：\n' +
          raw;
        var stream = AMI.startStream({
          role: 'smart',
          messages: [
            { role: 'system', content: SYS },
            { role: 'user', content: user }
          ],
          onDelta: function (d) {
            acc += d;
            setStatus('阿秘正在整理纪要… 已写 ' + acc.length + ' 字');
          }
        });
        state.ctrl = stream;
        var res = await stream.promise;
        state.generating = false;
        state.ctrl = null;
        setBusy(false);
        if (!res || !res.ok) {
          var err = (res && res.error) || '未知错误';
          setStatus('没有整理成功：' + err);
          D.toast(err, 'warn', 3400);
          return;
        }
        var text = String(res.content || acc || '');
        var obj = D.extractJson(text);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
          state.result = normalizeResult(obj);
        } else {
          state.result = normalizeResult({ summary: text.trim() });
          D.toast('整理结果格式不太规范，已尽量保留内容', 'warn', 2600);
        }
        state.meetingId = state.meetingId || null;
        renderResult();
        setStatus('用时 ' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒 · 核对无误后点「保存纪要」');
      });

      var saveBtn = q('#saveMeetingBtn');
      saveBtn.addEventListener('click', async function () {
        if (!state.result && !rawEl.value.trim()) {
          D.toast('还没有可保存的内容', 'warn');
          return;
        }
        var saveCheck = rawLimit.check();
        if (!saveCheck.ok) {
          D.toast('会议记录最多 ' + MAX_MEETING_RAW + ' 字，已超出 ' + saveCheck.over + ' 字，请删减后再保存', 'warn', 3200);
          rawEl.focus();
          return;
        }
        var r = await window.ami.invoke('meetings:save', {
          id: state.meetingId || undefined,
          title: state.title.trim() || '未命名会议',
          date: state.date,
          attendees: state.attendees.trim(),
          raw: rawEl.value,
          result: state.result
        });
        if (r && r.ok) {
          state.meetingId = r.item.id;
          D.toast('纪要已保存', 'ok', 1600);
          await refreshHistory();
        } else {
          D.toast((r && r.error) || '保存失败', 'warn');
        }
      });

      q('#copyMeetingBtn').addEventListener('click', async function () {
        if (!state.result) return;
        var ok = await D.copyText(plainText(state.result));
        D.toast(ok ? '已复制到剪贴板' : '复制失败，请手动选择复制', ok ? 'ok' : 'warn', 1600);
      });

      q('#mindmapMeetingBtn').addEventListener('click', function () {
        if (!state.result) {
          D.toast('先生成纪要，再转思维导图', 'warn');
          return;
        }
        AMI.viz.openMindmap({ title: (state.title || '').trim() || '会议纪要', text: toMarkdown(state.result) });
      });

      q('#exportMeetingBtn').addEventListener('click', function () {
        if (!state.result) {
          D.toast('先生成纪要，再导出', 'warn');
          return;
        }
        var md = toMarkdown(state.result);
        var heading = (state.title || '').trim() || '未命名会议';
        AMI.viz.openExportModal({ title: heading + ' · 会议纪要', content: md, mode: 'markdown' });
      });

      renderResult();
      await refreshHistory();
    }
  };
})();