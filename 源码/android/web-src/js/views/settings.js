/* 阿秘 · 设置（模型接入中心 / 模型分档 / 通用 / 数据 / 关于） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var ROLE_DEFS = [
    { key: 'chat', name: '默认对话模型', desc: '日常对话、随时问答；也是其它角色的回退候选' },
    { key: 'fast', name: '轻量模型', desc: '自然语言指令解析与记忆提取，调用频繁，建议选便宜快速的小模型' },
    { key: 'smart', name: '高质量模型', desc: '文书起草、会议纪要等考验文字功底的写作任务' }
  ];

  // 离线模型：挑选默认模型时排除向量 / 语音 / 视觉等非对话模型
  var NON_CHAT_RE = /(embed|rerank|whisper|tts|asr|ocr|audio|speech|image|video|vision|-vl|vl-|omni|guard|moderation|transcrib)/i;
  var FREE_HINT_RE = /(free|flash|lite|speed|tiny|economy)/i;
  var CHAT_HINT_RE = /(instruct|chat|flash|qwen|deepseek|glm|gpt|claude|gemini|kimi|doubao|llama|mistral|gemma)/i;
  var SMALL_HINT_RE = /(mini|lite|small|flash|tiny|air|20b|4b|7b|8b)/i;
  // 语义检索：从服务商模型清单中识别向量 / 嵌入模型（排除重排模型）
  var SEM_EMBED_RE = /(embed|bge|m3e|(^|[-_/])e5($|[-_/])|gte|nomic|jina|voyage|bce)/i;
  var SEM_NON_EMBED_RE = /(rerank|cross-encoder)/i;

  function tmFmtTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (
      d.getFullYear() +
      '年' +
      (d.getMonth() + 1) +
      '月' +
      d.getDate() +
      '日 ' +
      D.pad2(d.getHours()) +
      ':' +
      D.pad2(d.getMinutes())
    );
  }

  // 根据服务商模型清单生成「嵌入模型」下拉选项；当前模型不在清单里时进入自定义模式
  function semModelOptions(provider, currentModel) {
    var models = provider && Array.isArray(provider.models) ? provider.models.filter(Boolean) : [];
    var vec = [];
    var other = [];
    models.forEach(function (m) {
      if (SEM_EMBED_RE.test(m) && !SEM_NON_EMBED_RE.test(m)) vec.push(m);
      else other.push(m);
    });
    var cur = String(currentModel || '').trim();
    var inList = cur && models.indexOf(cur) >= 0;
    var isCustom = !!cur && !inList;
    var html = '';
    if (!vec.length && !other.length) {
      html += '<option value="">未选择嵌入模型</option>';
    } else {
      html += '<option value="">未选择嵌入模型</option>';
      if (vec.length) {
        html += '<optgroup label="向量模型（推荐）">';
        html += vec
          .map(function (m) {
            return '<option value="' + esc(m) + '"' + (m === cur ? ' selected' : '') + '>' + esc(m) + '</option>';
          })
          .join('');
        html += '</optgroup>';
      }
      if (other.length) {
        html += '<optgroup label="' + (vec.length ? '其他模型（可能不支持 /embeddings）' : '服务商模型清单（未识别到嵌入类模型）') + '">';
        html += other
          .map(function (m) {
            return '<option value="' + esc(m) + '"' + (m === cur ? ' selected' : '') + '>' + esc(m) + '</option>';
          })
          .join('');
        html += '</optgroup>';
      }
    }
    html += '<option value="__custom__"' + (isCustom ? ' selected' : '') + '>自定义模型名…</option>';
    return { html: html, isCustom: isCustom, models: models, vec: vec };
  }

  function uniq(list) {
    var out = [];
    (list || []).forEach(function (x) {
      if (x && out.indexOf(x) < 0) out.push(x);
    });
    return out;
  }

  function fmtSize(n) {
    n = Number(n) || 0;
    if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    if (n >= 1024) return Math.round(n / 1024) + ' KB';
    return n + ' B';
  }

  // 为「只粘贴了 Key」的用户挑一个最合适的默认模型
  function pickChatModel(preset, models) {
    if (!models || !models.length) return null;
    var fm = (preset && preset.freeModels) || [];
    for (var i = 0; i < fm.length; i++) {
      if (models.indexOf(fm[i]) >= 0) return fm[i];
    }
    var cand = models.filter(function (m) {
      return !NON_CHAT_RE.test(m);
    });
    if (!cand.length) cand = models;
    if (preset && (preset.group === 'free' || preset.group === 'local')) {
      var freeHit = cand.filter(function (m) {
        return FREE_HINT_RE.test(m);
      })[0];
      if (freeHit) return freeHit;
    }
    var chatHit = cand.filter(function (m) {
      return CHAT_HINT_RE.test(m);
    })[0];
    return chatHit || cand[0];
  }

  function pickFastModel(preset, models, fallback) {
    if (!models || !models.length) return fallback;
    var fm = (preset && preset.freeModels) || [];
    for (var i = 0; i < fm.length; i++) {
      if (models.indexOf(fm[i]) >= 0 && SMALL_HINT_RE.test(fm[i])) return fm[i];
    }
    var hit = models.filter(function (m) {
      return !NON_CHAT_RE.test(m) && SMALL_HINT_RE.test(m);
    })[0];
    return hit || fallback;
  }

  // 把空着的模型档位自动填上（只填空位，不覆盖用户已做的选择）
  async function fillEmptyRoles(preset, providerId, models, roles) {
    if (!models || !models.length) return 0;
    roles = roles || {};
    var chatPick = pickChatModel(preset, models);
    if (!chatPick) return 0;
    var fastPick = pickFastModel(preset, models, chatPick);
    var patch = {};
    var count = 0;
    ROLE_DEFS.forEach(function (r) {
      var cur = roles[r.key];
      if (cur && cur.providerId && cur.model) return;
      patch[r.key] = { providerId: providerId, model: r.key === 'fast' ? fastPick : chatPick };
      count += 1;
    });
    if (count) {
      await window.ami.invoke('settings:set', { modelRoles: patch });
      await App.refreshBase();
    }
    return count;
  }

  // ---------- v1.0.6 模型能力画像 · 智能分配 ----------
  var CAP_DIM_SHORT = [
    ['writing', '写作'],
    ['following', '遵循'],
    ['reasoning', '推理'],
    ['longContext', '长文'],
    ['tool', '工具'],
    ['speed', '速度'],
    ['cost', '成本']
  ];
  var CAP_CONF = { high: '高', medium: '中', low: '低' };

  function roleSummaryText() {
    return (
      '当前分档：' +
      ROLE_DEFS.map(function (r) {
        return r.name.replace('模型', '') + ' = ' + App.roleLabel(r.key);
      }).join(' · ')
    );
  }

  function fmtMetaTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    function p2(n) {
      return String(n).padStart(2, '0');
    }
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }

  function capMetaHtml(info) {
    if (!info || info.ok === false) {
      return '<div class="cap-meta-line">能力画像：读取状态未知' + (info && info.error ? '（' + esc(info.error) + '）' : '') + '</div>';
    }
    var parts = [];
    parts.push('能力画像快照：<b>' + esc(info.snapshotAsOf || '—') + '</b>');
    parts.push('内置 ' + esc(String(info.builtinProfiles || 0)) + ' 条');
    if (info.activeSource === 'remote') {
      var extra = [];
      if (info.remoteSourceName) extra.push('来源 ' + esc(info.remoteSourceName));
      var at = fmtMetaTime(info.remoteFetchedAt);
      if (at) extra.push('更新于 ' + esc(at));
      parts.push('当前使用 远端缓存 ' + esc(String(info.remoteProfiles || 0)) + ' 条' + (extra.length ? '（' + extra.join('，') + '）' : ''));
    } else {
      parts.push('当前使用内置快照');
      if (info.remoteFileExists && info.remoteLoaded && info.remoteAsOf && !info.remoteApplied) {
        parts.push('远端缓存 ' + esc(info.remoteAsOf) + ' 较旧，已忽略');
      }
    }
    var html = '<div class="cap-meta-line">' + parts.join(' <span class="cap-dot">·</span> ');
    if (info.overrideFileExists) {
      if (info.overrideError) html += ' <span class="cap-dot">·</span> <span class="cap-meta-nowrap">本地覆盖表解析失败（已忽略）：' + esc(info.overrideError) + '</span>';
      else html += ' <span class="cap-meta-nowrap"><span class="cap-dot">·</span> 本地覆盖已加载：' + esc(String(info.overrideProfiles || 0)) + ' 条自定义画像 / ' + esc(String(info.overrideOverrides || 0)) + ' 条调整</span>';
    } else {
      html += ' <span class="cap-meta-nowrap"><span class="cap-dot">·</span> 尚未生成本地覆盖表 <code>model-profiles.local.json</code></span>';
    }
    html += '</div>';
    if (info.remoteFileExists && !info.remoteLoaded && info.remoteError) {
      html += '<div class="cap-meta-line cap-meta-warn">远端缓存解析失败（已忽略，继续使用内置快照）：' + esc(info.remoteError) + '</div>';
    }
    html += '<div class="cap-meta-line">更新源：GitHub raw 优先 · jsDelivr 备用（点「检查更新」联网获取，校验通过并确认后才写入；本地覆盖表始终保留）</div>';
    html += '<div class="cap-meta-actions">';
    html += '<button class="btn ghost sm cap-update-btn" id="btnCapCheck" type="button">' + icon('refresh', 13) + ' 检查更新</button>';
    if (!info.overrideFileExists) {
      html += '<button class="link-btn" id="btnCapTemplate" type="button">生成本地覆盖表模板</button>';
    }
    html += '<span class="cap-meta-note">画像按公开榜单 / 官方文档启发式整理（1–5 级），非官方评分；可在本地覆盖表中增改任意模型的分数。</span>';
    html += '</div>';
    return html;
  }

  function capFlagTags(item) {
    var tags = [];
    var conf = item.confidence || 'low';
    tags.push(
      '<span class="tag ' +
        (conf === 'high' ? 'jade' : conf === 'medium' ? 'gold' : 'accent') +
        '">置信度 ' +
        esc(item.confidenceLabel || CAP_CONF[conf] || '低') +
        '</span>'
    );
    if (item.flags && item.flags.verified) tags.push('<span class="tag jade">已测试通过</span>');
    if (item.freeNote) tags.push('<span class="tag ' + (item.flags && item.flags.free ? 'jade' : 'gold') + '">' + esc(item.freeNote) + '</span>');
    if (item.matchedBy === 'unknown') tags.push('<span class="tag accent">未收录 · 保守推断</span>');
    if (item.matchedBy === 'local-heuristic') tags.push('<span class="tag gold">本机参数估算</span>');
    if (item.matchedBy === 'remote') tags.push('<span class="tag jade">远端快照画像</span>');
    if (item.overridden || item.matchedBy === 'override') tags.push('<span class="tag gold">本地覆盖画像</span>');
    return tags.join('');
  }

  function capDetailHtml(role, item, isAuto) {
    if (isAuto || !item) {
      return (
        '<div class="cap-auto-note">' +
        (role === 'chat' ? '未选择默认对话模型。' : '不单独设置：该档位自动回退到默认对话模型，不额外指定模型。') +
        '</div>'
      );
    }
    var cap = item.cap || {};
    var dims = CAP_DIM_SHORT.map(function (d) {
      return '<span class="cap-dim"><i>' + d[1] + '</i><b>' + Number(cap[d[0]] || 0).toFixed(1) + '</b></span>';
    }).join('');
    var srcs = (item.sources || [])
      .slice(0, 3)
      .map(function (u) {
        var shown = String(u).replace(/^https?:\/\//i, '').replace(/\/$/, '');
        if (shown.length > 44) shown = shown.slice(0, 41) + '…';
        return '<button class="cap-url" type="button" data-url="' + esc(u) + '" title="' + esc(u) + '">' + esc(shown) + ' ↗</button>';
      })
      .join('');
    return (
      '<div class="cap-pick-head">' +
      '<div class="cap-pick-name">' + esc(item.providerName || '') + ' · ' + esc(item.model || '') + '</div>' +
      '<div class="cap-pick-tags">' + capFlagTags(item) + '</div>' +
      '</div>' +
      '<div class="cap-score-row"><span class="cap-score">匹配度 ' + esc(String(item.score)) + '</span>' +
      '<span class="cap-vendor">画像：' + esc(item.label || item.model || '') + (item.vendor ? ' · ' + esc(item.vendor) : '') + '</span></div>' +
      '<div class="cap-dims">' + dims + '</div>' +
      '<div class="cap-reason">' + esc(item.reason || '') + '</div>' +
      '<div class="cap-basis"><span class="cap-k">依据</span>' + esc(item.basis || '暂无说明') + '</div>' +
      '<div class="cap-src"><span class="cap-k">来源</span>' + esc(item.sourceNote || '未注明') + ' · 快照 ' + esc(item.asOf || '—') +
      (srcs ? '<span class="cap-urls">' + srcs + '</span>' : '') + '</div>'
    );
  }

  function capRoleCardHtml(roleDef, rec) {
    rec = rec || {};
    var role = roleDef.key;
    var ranked = rec.ranked || [];
    var opts = '';
    if (role !== 'chat') {
      opts += '<option value="__auto__"' + (rec.unset ? ' selected' : '') + '>不单独设置（自动回退到默认对话）</option>';
    }
    ranked.forEach(function (it) {
      var marks = [];
      if (it.flags && it.flags.free) marks.push('免费');
      if (it.flags && it.flags.verified) marks.push('已测');
      if (it.confidence === 'low') marks.push('低置信');
      var txt = it.providerName + ' · ' + it.model + '（' + it.score + '分' + (marks.length ? ' · ' + marks.join('/') : '') + '）';
      opts += '<option value="' + esc(it.key) + '"' + (!rec.unset && it.key === rec.key ? ' selected' : '') + '>' + esc(txt) + '</option>';
    });
    var disabled = ranked.length === 0 && role !== 'chat' && rec.unset;
    var curMap = {};
    ranked.forEach(function (it) {
      curMap[it.key] = it;
    });
    var initialDetail = rec.unset ? capDetailHtml(role, null, true) : capDetailHtml(role, curMap[rec.key] || ranked[0] || null, false);
    return (
      '<div class="cap-role-card" data-cap-card="' + role + '">' +
      '<div class="cap-role-head">' +
      '<div class="cap-role-info"><div class="cap-role-name">' + esc(roleDef.name) + '</div><div class="cap-role-desc">' + esc(roleDef.desc) + '</div></div>' +
      '<select class="select cap-role-select" data-cap-role="' + role + '"' + (disabled ? ' disabled' : '') + '>' + opts + '</select>' +
      '</div>' +
      '<div class="cap-role-detail" data-cap-detail="' + role + '">' + initialDetail + '</div>' +
      '</div>'
    );
  }

  function showCapPreviewModal(plan, el) {
    var maps = {};
    ROLE_DEFS.forEach(function (rd) {
      var rec = (plan.roles && plan.roles[rd.key]) || {};
      var m = {};
      (rec.ranked || []).forEach(function (it) {
        m[it.key] = it;
      });
      maps[rd.key] = m;
    });
    var state = {};
    ROLE_DEFS.forEach(function (rd) {
      var rec = (plan.roles && plan.roles[rd.key]) || {};
      state[rd.key] = rec.unset ? '__auto__' : rec.key || '';
    });

    var meta = plan.meta || {};
    var overrideNote = meta.overrideLoaded
      ? ' · 本地覆盖已加载 ' + (meta.overrideProfiles || 0) + ' 条画像 / ' + (meta.overrideOverrides || 0) + ' 条调整'
      : '';
    var activeSourceNote =
      meta.activeSource === 'remote'
        ? '（远端缓存' + (meta.remoteSourceName ? ' · ' + esc(meta.remoteSourceName) : '') + '）'
        : '（内置）';
    var intro =
      '<div class="cap-intro">基于能力画像快照 <b>' +
      esc(meta.asOf || '—') +
      '</b>' +
      activeSourceNote +
      esc(overrideNote) +
      '；当前已接入 ' +
      '<b>' +
      esc(String(meta.candidateCount || 0)) +
      '</b> 个可对话模型，按三档任务权重匹配。画像为公开榜单 / 官方资料的启发式整理，不是官方评分；每条都标注了依据、来源与快照日期。' +
      '<br/>点「应用分配」才会替换当前三档选择；取消不会改动任何配置。</div>';
    var msgHtml = plan.message
      ? '<div class="cap-plan-msg">' + icon('sparkles', 13) + '<span>' + esc(plan.message) + '</span></div>'
      : '';
    var warnHtml = (plan.warnings || [])
      .map(function (w) {
        return '<div class="cap-warn">' + esc(w) + '</div>';
      })
      .join('');
    var cards = ROLE_DEFS.map(function (rd) {
      return capRoleCardHtml(rd, (plan.roles && plan.roles[rd.key]) || {});
    }).join('');

    D.showModal({
      wide: true,
      title: '智能分配 · 预览确认',
      bodyHtml: '<div class="cap-modal" id="capAssignBody">' + intro + msgHtml + warnHtml + cards + '</div>',
      footerHtml:
        '<span class="cap-foot-note">应用后可在本页继续手动微调</span>' +
        '<button class="btn ghost" type="button" data-act="cancel">取消</button>' +
        '<button class="btn primary" type="button" data-act="apply">' +
        icon('check', 14) +
        ' 应用分配</button>',
      onMount: function (card, close) {
        var modal = D.$('#capAssignBody', card);
        D.$$('select[data-cap-role]', modal).forEach(function (sel) {
          sel.addEventListener('change', function () {
            var role = sel.getAttribute('data-cap-role');
            state[role] = sel.value;
            var box = modal.querySelector('[data-cap-detail="' + role + '"]');
            if (!box) return;
            if (sel.value === '__auto__') box.innerHTML = capDetailHtml(role, null, true);
            else box.innerHTML = capDetailHtml(role, maps[role][sel.value] || null, false);
          });
        });
        modal.addEventListener('click', function (ev) {
          var t = ev.target && ev.target.closest ? ev.target.closest('.cap-url') : null;
          if (!t) return;
          var url = t.getAttribute('data-url') || '';
          if (/^https?:\/\//i.test(url)) window.ami.invoke('shell:open', { url: url });
        });
        card.querySelector('[data-act="cancel"]').addEventListener('click', close);
        var applyBtn = card.querySelector('[data-act="apply"]');
        applyBtn.addEventListener('click', async function () {
          applyBtn.disabled = true;
          applyBtn.textContent = '正在应用…';
          var patch = {};
          ROLE_DEFS.forEach(function (rd) {
            var v = state[rd.key];
            if (!v || v === '__auto__') {
              if (rd.key !== 'chat') patch[rd.key] = null;
            } else {
              var idx = v.indexOf('::');
              if (idx > 0) patch[rd.key] = { providerId: v.slice(0, idx), model: v.slice(idx + 2) };
            }
          });
          var r;
          try {
            r = await window.ami.invoke('settings:set', { modelRoles: patch });
          } catch (e) {
            r = { ok: false, error: String((e && e.message) || e) };
          }
          if (!r || r.ok === false) {
            applyBtn.disabled = false;
            applyBtn.innerHTML = icon('check', 14) + ' 应用分配';
            D.toast('应用失败：' + ((r && r.error) || '未知错误'), 'warn', 3200);
            return;
          }
          try {
            await App.refreshBase();
          } catch (e) {}
          // 同步本页分档下拉与摘要，不整页重绘、不跳滚动位置
          D.$$('select[data-role]', el).forEach(function (s) {
            var role = s.getAttribute('data-role');
            var cur = (App.state.settings && App.state.settings.modelRoles && App.state.settings.modelRoles[role]) || null;
            s.value = cur && cur.providerId && cur.model ? cur.providerId + '::' + cur.model : '';
          });
          var sum = D.$('#roleSummary', el);
          if (sum) sum.textContent = roleSummaryText();
          close();
          D.toast('已应用智能分配', 'ok', 2200);
        });
      }
    });
  }

  async function openSmartAssign(el) {
    var btn = D.$('#btnSmartAssign', el);
    if (btn) btn.disabled = true;
    var plan;
    try {
      plan = await window.ami.invoke('modelcap:plan');
    } catch (e) {
      plan = { ok: false, message: String((e && e.message) || e) };
    }
    if (btn) btn.disabled = false;
    if (!plan || plan.ok === false) {
      D.toast('智能分配失败：' + ((plan && plan.message) || '未知错误'), 'warn', 3600);
      return;
    }
    if (plan.status === 'none') {
      // 无可用模型：只提示，不弹空框
      D.toast(plan.message || '还没有可分配的对话模型，请先接入服务商', 'warn', 3800);
      return;
    }
    showCapPreviewModal(plan, el);
  }

  // ---------- v1.0.7 能力画像快照 · 一键检查更新 ----------
  function capDiffPillsHtml(diff) {
    diff = diff || {};
    var items = [
      { k: '新增', n: Number(diff.added) || 0, cls: Number(diff.added) > 0 ? 'jade' : '' },
      { k: '更新', n: Number(diff.changed) || 0, cls: Number(diff.changed) > 0 ? 'gold' : '' },
      { k: '移除', n: Number(diff.removed) || 0, cls: Number(diff.removed) > 0 ? 'accent' : '' }
    ];
    return (
      '<div class="cap-upd-diff">' +
      items
        .map(function (it) {
          return '<span class="cap-upd-pill ' + it.cls + '"><i>' + it.k + '</i><b>' + it.n + '</b></span>';
        })
        .join('') +
      '<span class="cap-upd-unchanged">未变化 ' + esc(String(Number(diff.unchanged) || 0)) + ' 条</span></div>'
    );
  }

  function capDiffListHtml(diff) {
    diff = diff || {};
    var rows = [
      { label: '新增', key: 'added', labels: diff.addedLabels || [], total: Number(diff.added) || 0, cls: 'jade' },
      { label: '更新', key: 'changed', labels: diff.changedLabels || [], total: Number(diff.changed) || 0, cls: 'gold' },
      { label: '移除', key: 'removed', labels: diff.removedLabels || [], total: Number(diff.removed) || 0, cls: 'accent' }
    ].filter(function (r) {
      return r.labels.length > 0;
    });
    if (!rows.length) return '';
    return (
      '<div class="cap-upd-list">' +
      rows
        .map(function (r) {
          var more = r.total > r.labels.length ? ' 等 ' + r.total + ' 条' : '';
          return (
            '<div class="cap-upd-list-row"><span class="cap-upd-list-k ' +
            r.cls +
            '">' +
            r.label +
            '</span><span class="cap-upd-list-v">' +
            esc(r.labels.join('、')) +
            esc(more) +
            '</span></div>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function showProfileUpdateModal(res, el) {
    if (!res || res.ok === false) {
      var failRows = ((res && res.attempts) || [])
        .map(function (a) {
          return (
            '<div class="cap-upd-attempt"><span>' +
            esc(a.name || '更新源') +
            '</span><b class="fail">' +
            esc(a.error || '请求失败') +
            '</b></div>'
          );
        })
        .join('');
      if (!failRows) {
        failRows = '<div class="cap-upd-attempt"><span>更新源</span><b class="fail">' + esc((res && res.error) || '未知错误') + '</b></div>';
      }
      D.showModal({
        title: '能力画像快照 · 更新检查',
        bodyHtml:
          '<div class="cap-upd" id="capUpdateBody">' +
          '<div class="cap-upd-status warn">' +
          icon('alert', 14) +
          ' 无法获取有效的能力画像快照</div>' +
          '<div class="cap-upd-attempts">' +
          failRows +
          '</div>' +
          '<div class="cap-upd-note">未改动当前快照或任何本地文件，请检查网络后重试。</div>' +
          '</div>',
        footerHtml: '<span class="cap-foot-note">现有快照保持不变</span><button class="btn primary" type="button" data-act="close">知道了</button>',
        onMount: function (card, close) {
          var b = card.querySelector('[data-act="close"]');
          if (b) b.addEventListener('click', close);
        }
      });
      return;
    }

    var active = res.active || {};
    var sourceName = (res.source && res.source.name) || '更新源';
    var activeDesc = active.source === 'remote' ? '远端缓存' : '内置快照';
    var body = '';
    var footer = '';

    if (res.status === 'available') {
      var latestTitle = res.sameDateRevision ? '发现同日修订快照' : '发现新能力画像快照';
      var firstFail = res.failedAttempts && res.failedAttempts[0];
      var fallbackNote = res.fallbackUsed
        ? '<div class="cap-warn cap-upd-fallback">' +
          esc((firstFail && firstFail.name) || '主更新源') +
          ' 本次不可用（' +
          esc((firstFail && firstFail.error) || '请求失败') +
          '），已自动切换到 ' +
          esc(sourceName) +
          ' 校验。</div>'
        : '';
      body =
        '<div class="cap-upd" id="capUpdateBody">' +
        '<div class="cap-upd-head"><div><div class="cap-upd-eyebrow">' +
        icon('sparkles', 13) +
        ' ' +
        latestTitle +
        '</div><div class="cap-upd-sub">校验通过 · 来源 ' +
        esc(sourceName) +
        '</div></div></div>' +
        '<div class="cap-upd-grid">' +
        '<div class="cap-upd-side"><span class="cap-upd-k">当前使用</span><b>' +
        esc(active.asOf || '—') +
        '</b><span>' +
        esc(activeDesc) +
        ' · ' +
        esc(String(active.profileCount || 0)) +
        ' 条</span></div>' +
        '<div class="cap-upd-arrow">→</div>' +
        '<div class="cap-upd-side new"><span class="cap-upd-k">远端最新</span><b>' +
        esc(res.asOf || '—') +
        '</b><span>' +
        esc(sourceName) +
        ' · ' +
        esc(String(res.profileCount || 0)) +
        ' 条</span></div>' +
        '</div>' +
        capDiffPillsHtml(res.diff) +
        capDiffListHtml(res.diff) +
        fallbackNote +
        '<div class="cap-upd-note">只替换能力画像快照（写入 <code>model-profiles.remote.json</code>）；不会改动模型分档、API Key 或本地覆盖表。本地覆盖表 <code>model-profiles.local.json</code> 继续优先生效。</div>' +
        '<div class="cap-upd-error" id="capUpdateError" hidden></div>' +
        '</div>';
      footer =
        '<span class="cap-foot-note">确认前不会修改本地文件</span>' +
        '<button class="btn ghost" type="button" data-act="cancel">暂不更新</button>' +
        '<button class="btn primary" type="button" data-act="apply">' +
        icon('download', 14) +
        ' 立即更新</button>';
    } else if (res.status === 'up_to_date') {
      body =
        '<div class="cap-upd" id="capUpdateBody">' +
        '<div class="cap-upd-status ok">' +
        icon('check', 14) +
        ' 当前已是最新能力画像快照</div>' +
        '<div class="cap-upd-grid single"><div class="cap-upd-side"><span class="cap-upd-k">当前快照</span><b>' +
        esc(active.asOf || res.asOf || '—') +
        '</b><span>' +
        esc(activeDesc) +
        ' · ' +
        esc(String(active.profileCount || res.profileCount || 0)) +
        ' 条</span></div></div>' +
        '<div class="cap-upd-note">已从 ' +
        esc(sourceName) +
        ' 校验通过，与当前生效快照一致，未写入任何文件。</div>' +
        '</div>';
      footer = '<span class="cap-foot-note">无需更新</span><button class="btn primary" type="button" data-act="close">知道了</button>';
    } else {
      body =
        '<div class="cap-upd" id="capUpdateBody">' +
        '<div class="cap-upd-status warn">' +
        icon('alert', 14) +
        ' 远端快照早于当前使用版本，已忽略</div>' +
        '<div class="cap-upd-note">远端最新快照日期为 <b>' +
        esc(res.asOf || '—') +
        '</b>，当前使用的快照日期为 <b>' +
        esc(active.asOf || '—') +
        '</b>。为避免降级，本次不会覆盖现有快照，也未修改任何文件。</div>' +
        '</div>';
      footer = '<span class="cap-foot-note">未修改任何文件</span><button class="btn primary" type="button" data-act="close">知道了</button>';
    }

    D.showModal({
      title: '能力画像快照 · 更新检查',
      bodyHtml: body,
      footerHtml: footer,
      onMount: function (card, close) {
        var closeBtn = card.querySelector('[data-act="close"]');
        if (closeBtn) closeBtn.addEventListener('click', close);
        var cancelBtn = card.querySelector('[data-act="cancel"]');
        if (cancelBtn) cancelBtn.addEventListener('click', close);
        var applyBtn = card.querySelector('[data-act="apply"]');
        if (!applyBtn) return;
        applyBtn.addEventListener('click', async function () {
          applyBtn.disabled = true;
          applyBtn.textContent = '正在更新…';
          var errBox = card.querySelector('#capUpdateError');
          if (errBox) {
            errBox.hidden = true;
            errBox.textContent = '';
          }
          var r;
          try {
            r = await window.ami.invoke('modelcap:applyUpdate');
          } catch (e) {
            r = { ok: false, error: String((e && e.message) || e) };
          }
          if (!r || !r.ok) {
            applyBtn.disabled = false;
            applyBtn.innerHTML = icon('download', 14) + ' 立即更新';
            var msg = (r && r.error) || '未知错误';
            if (errBox) {
              errBox.hidden = false;
              errBox.textContent = '更新失败：' + msg + '（现有快照保持不变）';
            } else {
              D.toast('更新失败：' + msg, 'warn', 3600);
            }
            return;
          }
          var ap = r.applied || {};
          close();
          try {
            await refreshCapMeta(el);
          } catch (e) {}
          D.toast('已更新能力画像快照 · ' + (ap.asOf || '') + '（' + (ap.profileCount || 0) + ' 条）', 'ok', 3200);
        });
      }
    });
  }

  async function refreshCapMeta(el) {
    var info = await window.ami.invoke('modelcap:info');
    var box = D.$('#capMeta', el);
    if (box) {
      box.innerHTML = capMetaHtml(info);
      bindCapMetaActions(el);
    }
    return info;
  }

  async function openProfileUpdateCheck(el) {
    var btn = D.$('#btnCapCheck', el);
    if (btn) {
      btn.disabled = true;
      btn.textContent = '正在检查…';
    }
    var r;
    try {
      r = await window.ami.invoke('modelcap:checkUpdate');
    } catch (e) {
      r = { ok: false, error: String((e && e.message) || e) };
    }
    btn = D.$('#btnCapCheck', el);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = icon('refresh', 13) + ' 检查更新';
    }
    showProfileUpdateModal(r || { ok: false, error: '检查更新未返回结果' }, el);
  }

  function bindCapMetaActions(el) {
    var checkBtn = D.$('#btnCapCheck', el);
    if (checkBtn)
      checkBtn.onclick = function () {
        openProfileUpdateCheck(el);
      };
    var tplBtn = D.$('#btnCapTemplate', el);
    if (tplBtn)
      tplBtn.onclick = async function () {
        tplBtn.disabled = true;
        var r;
        try {
          r = await window.ami.invoke('modelcap:ensureOverride');
        } catch (e) {
          r = { ok: false, error: String((e && e.message) || e) };
        }
        if (!r || !r.ok) {
          tplBtn.disabled = false;
          D.toast('生成覆盖表模板失败：' + ((r && r.error) || '未知错误'), 'warn', 3200);
          return;
        }
        D.toast('已生成 model-profiles.local.json：改完保存后重新点「智能分配」生效', 'ok', 3400);
        try {
          await refreshCapMeta(el);
        } catch (e) {}
      };
  }

  function providerCardHtml(p, preset) {
    var lastTest = '';
    if (p.lastTest && p.lastTest.at) {
      var at = new Date(p.lastTest.at);
      var time = isNaN(at.getTime()) ? '' : D.shortDate(at) + ' ' + D.clock(at);
      lastTest =
        '<div class="provider-test ' +
        (p.lastTest.ok ? 'ok' : 'fail') +
        '">' +
        (p.lastTest.ok ? '✓ 连接正常' : '✗ ' + esc(p.lastTest.message || '连接失败')) +
        (time ? ' · ' + esc(time) : '') +
        '</div>';
    }
    var models =
      p.models && p.models.length
        ? '模型 ' +
          p.models.length +
          ' 个：' +
          esc(p.models.slice(0, 4).join('、')) +
          (p.models.length > 4 ? ' 等' : '')
        : '尚未填写模型清单（点「编辑」可拉取或手动填写）';
    var groupTag = '';
    if (preset && preset.group === 'free') groupTag = '<span class="tag jade">免费档</span>';
    else if (preset && preset.group === 'local') groupTag = '<span class="tag gold">本机离线</span>';
    return (
      '<div class="provider-card" data-id="' +
      p.id +
      '">' +
      '<div class="provider-main">' +
      '<div class="provider-name">' +
      esc(p.name) +
      groupTag +
      '<span class="tag">' +
      (p.protocol === 'anthropic' ? 'Anthropic 原生' : 'OpenAI 兼容') +
      '</span>' +
      (p.hasKey ? '<span class="tag jade">Key 已保存</span>' : '<span class="tag accent">缺 Key</span>') +
      (p.lastTest && p.lastTest.ok ? '' : '<span class="tag gold">未验证</span>') +
      '</div>' +
      '<div class="provider-url">' +
      esc(p.baseUrl) +
      '</div>' +
      '<div class="provider-models">' +
      models +
      '</div>' +
      lastTest +
      '</div>' +
      '<div class="provider-actions">' +
      '<button class="btn ghost sm" data-act="test">测试连接</button>' +
      '<button class="btn ghost sm" data-act="edit">编辑</button>' +
      '<button class="btn danger sm" data-act="remove">删除</button>' +
      '</div>' +
      '</div>'
    );
  }

  function openProviderModal(preset, existing) {
    var isEdit = !!existing;
    var group = preset && preset.group;
    var isFree = group === 'free';
    var isLocal = group === 'local';
    var proto = existing ? existing.protocol : preset ? preset.protocol : 'openai';
    var baseUrl = existing ? existing.baseUrl : preset ? preset.baseUrl : '';
    var name = existing ? existing.name : preset ? (preset.id === 'custom' ? '' : preset.name) : '';
    var models =
      existing && existing.models
        ? existing.models.join(', ')
        : preset && preset.freeModels && preset.freeModels.length
        ? preset.freeModels.join(', ')
        : '';
    var hint = (preset && preset.hint) || '';
    var docs = (preset && preset.docs) || '';
    var signup = (preset && preset.signup) || '';
    var download = (preset && preset.download) || '';
    var library = (preset && preset.library) || '';

    // ---------- 顶部引导 ----------
    var noteHtml = '';
    if (!isEdit && isFree) {
      noteHtml =
        '<div class="modal-note free-guide">' +
        '<div class="fg-title">免费模型 · 三步起步，只剩「粘贴 Key」这一步</div>' +
        '<ol class="fg-steps">' +
        '<li>点下面「去官网注册并获取 Key」，注册登录后复制 API Key</li>' +
        '<li>粘贴到下方 API Key 输入框（接口地址与模型已替你填好）</li>' +
        '<li>直接点「保存」：阿秘先测一次连接，通过后自动拉取模型、分配三档模型</li>' +
        '</ol>' +
        '<div class="fg-links">' +
        (signup
          ? '<button class="btn primary sm" id="pvSignup" type="button">去官网注册并获取 Key ↗</button>'
          : '') +
        (docs && docs !== signup
          ? '<button class="link-btn" id="pvDocs" type="button">免费说明 / 文档 ↗</button>'
          : '') +
        '</div>' +
        (preset.freeNote
          ? '<div class="fg-note">当前免费项：' + esc(preset.freeNote) + '（政策以官网控制台实时为准）</div>'
          : '') +
        '</div>';
    } else if (!isEdit && isLocal) {
      noteHtml =
        '<div class="modal-note local-guide">' +
        '<div class="fg-title">离线本地模型 · 本机服务，不用联网也不用真实 Key</div>' +
        '<div>已替你填好本机地址与占位 Key（local）。请先确认电脑上已启动对应引擎并下载了模型；保存时会自动拉取本机模型清单并分好档。</div>' +
        '<div class="fg-links">' +
        (download
          ? '<button class="btn ghost sm" id="pvDownload" type="button">下载 ' +
            esc(preset.name.replace(/（本机）/, '')) +
            ' ↗</button>'
          : '') +
        (library && library !== download
          ? '<button class="link-btn" id="pvLibrary" type="button">模型库 / 下载地址 ↗</button>'
          : '') +
        '</div>' +
        '</div>';
    } else if (hint || docs || download) {
      noteHtml =
        '<div class="modal-note">' +
        esc(hint) +
        (docs && docs !== download
          ? ' <button class="link-btn" id="pvDocs" type="button" style="padding:0 2px;">去官网获取 Key ↗</button>'
          : '') +
        (download
          ? ' <button class="link-btn" id="pvDownload" type="button" style="padding:0 2px;">下载地址 ↗</button>'
          : '') +
        '</div>';
    }

    var keyPlaceholder = isEdit
      ? '已保存，留空则保持不变'
      : isLocal
      ? '本机服务无需真实 Key，已填占位 local'
      : '粘贴你的 API Key（只保存在本机）';
    var keyPrefill = !isEdit && isLocal ? 'local' : '';

    var bodyHtml =
      noteHtml +
      '<div class="field"><label>名称</label><input id="pvName" class="input" maxlength="40" placeholder="给这个服务商起个名字" value="' +
      esc(name) +
      '" /></div>' +
      '<div class="two-col">' +
      '<div class="field"><label>接口协议</label><select id="pvProtocol" class="select">' +
      '<option value="openai"' +
      (proto !== 'anthropic' ? ' selected' : '') +
      '>OpenAI 兼容</option>' +
      '<option value="anthropic"' +
      (proto === 'anthropic' ? ' selected' : '') +
      '>Anthropic 原生（Claude）</option>' +
      '</select></div>' +
      '<div class="field"><label>Base URL</label><input id="pvBase" class="input" placeholder="https://…/v1" value="' +
      esc(baseUrl) +
      '" /></div>' +
      '</div>' +
      '<div class="field"><label>API Key</label><input id="pvKey" type="password" class="input" autocomplete="off" placeholder="' +
      esc(keyPlaceholder) +
      '" value="' +
      esc(keyPrefill) +
      '" /></div>' +
      '<div class="field"><label>模型清单</label>' +
      '<div style="display:flex;gap:8px;">' +
      '<input id="pvModels" class="input" placeholder="多个模型用逗号分隔，如 deepseek-chat, deepseek-reasoner" value="' +
      esc(models) +
      '" />' +
      '<button class="btn ghost" id="pvPull" type="button" style="flex-shrink:0;">' +
      icon('refresh', 14) +
      ' 拉取</button>' +
      '</div>' +
      '<div class="f-hint" id="pvStatus">' +
      (isFree
        ? '免费模型已预填；点「保存」会先测试连接，通过后自动拉取模型并分档；也可以先点「拉取」看看你账号可用的全部模型'
        : isLocal
        ? '点「保存」会先测试本机服务，通过后自动拉取已下载的模型并分档；也可以先点「拉取」'
        : '点「拉取」可从服务商获取可用模型；也可以手动填写模型名。保存前会自动测试一次连接') +
      '</div>' +
      '</div>' +
      '<div class="pv-test" id="pvTest" hidden></div>';

    D.showModal({
      title: isEdit ? '编辑服务商 · ' + existing.name : '添加模型服务商' + (preset ? ' · ' + preset.name : ''),
      bodyHtml: bodyHtml,
      footerHtml:
        '<button class="btn ghost" data-act="cancel">取消</button><button class="btn primary" data-act="save">' +
        (isEdit ? '保存' : isFree || isLocal ? '保存并自动配好' : '保存') +
        '</button>',
      onMount: function (card, close) {
        var nameEl = card.querySelector('#pvName');
        var protoEl = card.querySelector('#pvProtocol');
        var baseEl = card.querySelector('#pvBase');
        var keyEl = card.querySelector('#pvKey');
        var modelsEl = card.querySelector('#pvModels');
        var statusEl = card.querySelector('#pvStatus');
        var pullBtn = card.querySelector('#pvPull');
        var saveBtn = card.querySelector('[data-act="save"]');

        function openLink(url) {
          if (url) window.ami.invoke('shell:open', { url: url });
        }
        var docsBtn = card.querySelector('#pvDocs');
        if (docsBtn && docs) docsBtn.addEventListener('click', function () { openLink(docs); });
        var signupBtn = card.querySelector('#pvSignup');
        if (signupBtn && signup) signupBtn.addEventListener('click', function () { openLink(signup); });
        var dlBtn = card.querySelector('#pvDownload');
        if (dlBtn && download) dlBtn.addEventListener('click', function () { openLink(download); });
        var libBtn = card.querySelector('#pvLibrary');
        if (libBtn && library) libBtn.addEventListener('click', function () { openLink(library); });

        function buildPullPayload() {
          var baseV = baseEl.value.trim();
          var keyV = keyEl.value.trim();
          return isEdit
            ? { id: existing.id, apiKey: keyV || undefined, protocol: protoEl.value, baseUrl: baseV }
            : { protocol: protoEl.value, baseUrl: baseV, apiKey: keyV };
        }

        async function pullModels() {
          try {
            var r = await window.ami.invoke('providers:models', buildPullPayload());
            return r && r.ok && Array.isArray(r.models) ? r : { ok: false, error: (r && r.error) || '未知错误' };
          } catch (e) {
            return { ok: false, error: String((e && e.message) || e) };
          }
        }

        pullBtn.addEventListener('click', async function () {
          var baseV = baseEl.value.trim();
          var keyV = keyEl.value.trim();
          if (!baseV) {
            D.toast('先填写 Base URL', 'warn');
            return;
          }
          if (!keyV && !isEdit && !isLocal) {
            D.toast('先填写 API Key，才能向服务商拉取模型', 'warn');
            return;
          }
          pullBtn.disabled = true;
          statusEl.textContent = '正在向服务商获取模型列表…';
          var r = await pullModels();
          pullBtn.disabled = false;
          if (r && r.ok && Array.isArray(r.models)) {
            var list = r.models.slice(0, 80);
            if (list.length) modelsEl.value = list.join(', ');
            statusEl.textContent =
              '已获取 ' +
              r.models.length +
              ' 个模型' +
              (r.models.length > 80 ? '，清单只填入前 80 个，其余可手动补充' : '') +
              (r.models.length === 0 ? '（服务商未返回模型，请手动填写模型名）' : '');
          } else {
            statusEl.textContent = '获取失败：' + ((r && r.error) || '未知错误') + '（也可手动填写模型名）';
          }
        });

        card.querySelector('[data-act="cancel"]').addEventListener('click', close);

        var testBox = card.querySelector('#pvTest');
        var defaultSaveText = isEdit ? '保存' : isFree || isLocal ? '保存并自动配好' : '保存';
        var saving = false;
        var lastFailMessage = '';

        function setSaveBtn(text, disabled) {
          saveBtn.textContent = text;
          saveBtn.disabled = !!disabled;
        }

        function setTestLine(kind, html) {
          if (!testBox) return;
          if (!kind) {
            testBox.hidden = true;
            testBox.className = 'pv-test';
            testBox.innerHTML = '';
            return;
          }
          testBox.hidden = false;
          testBox.className = 'pv-test ' + kind;
          testBox.innerHTML = html;
        }

        function clearTestLine() {
          if (testBox && !testBox.hidden && (testBox.classList.contains('fail') || testBox.classList.contains('pending'))) {
            setTestLine(null);
          }
        }
        [baseEl, keyEl, modelsEl].forEach(function (n) {
          if (n) n.addEventListener('input', clearTestLine);
        });
        if (protoEl) protoEl.addEventListener('change', clearTestLine);

        function formModels() {
          return String(modelsEl.value || '')
            .split(/[\n,，]/)
            .map(function (s) { return s.trim(); })
            .filter(Boolean);
        }

        function showTestFail(tr) {
          var msg = (tr && tr.message) || '连接测试未通过';
          lastFailMessage = msg;
          if (tr && tr.kind === 'config') {
            setTestLine(
              'fail',
              '<div class="pv-t-title">✗ 连接测试未通过</div><div class="pv-t-msg">' + esc(msg) + '</div>' +
                '<div class="pv-t-hint">这是配置类错误（Key 无效、地址错误或服务返回 4xx），必须改对并通过测试才能保存。</div>'
            );
          } else {
            setTestLine(
              'fail',
              '<div class="pv-t-title">✗ 连接测试未通过</div><div class="pv-t-msg">' + esc(msg) + '</div>' +
                '<div class="pv-t-hint">可能是网络、限流、服务端异常或本机引擎未启动。可以先保存为「未验证」，之后在卡片上点「测试连接」复测。' +
                '<button class="btn ghost sm" id="pvForceSave" type="button">仍然保存（未验证）</button></div>'
            );
            var fb = card.querySelector('#pvForceSave');
            if (fb) fb.addEventListener('click', function () { saveFlow({ force: true }); });
          }
          D.toast('连接测试未通过，未保存', 'warn', 2600);
        }

        saveBtn.addEventListener('click', function () { saveFlow({}); });

        async function saveFlow(opts) {
          opts = opts || {};
          var force = !!opts.force;
          if (saving) return;

          var nameV = nameEl.value.trim();
          var baseV = baseEl.value.trim();
          var keyV = keyEl.value.trim();
          if (!nameV) { D.toast('请填写名称', 'warn'); nameEl.focus(); return; }
          if (!baseV) { D.toast('请填写 Base URL', 'warn'); baseEl.focus(); return; }
          if (!keyV && !isEdit) { D.toast('请填写 API Key', 'warn'); keyEl.focus(); return; }
          var protoV = protoEl.value;

          // 先测后存：新增必测；编辑时改了协议 / 地址 / Key，或上次尚未通过测试也要测；只改名称、模型清单可跳过
          var needsTest =
            !force &&
            (!isEdit || protoV !== existing.protocol || baseV !== existing.baseUrl || !!keyV || !(existing.lastTest && existing.lastTest.ok));

          saving = true;
          var tested = null;
          if (needsTest) {
            setSaveBtn('正在测试连接…', true);
            setTestLine('pending', '正在测试连接：验证接口地址与 API Key 是否可用…');
            try {
              tested = await window.ami.invoke('providers:testDraft', {
                id: isEdit ? existing.id : undefined,
                protocol: protoV,
                baseUrl: baseV,
                apiKey: keyV || undefined,
                models: formModels().join(', ')
              });
            } catch (e) {
              tested = { ok: false, kind: 'transient', message: String((e && e.message) || e) };
            }
            if (!(tested && tested.ok)) {
              saving = false;
              setSaveBtn(defaultSaveText, false);
              showTestFail(tested || { kind: 'transient', message: '连接测试未通过' });
              return;
            }
          }

          // 测试通过：把测试拿到的模型清单合并进表单（免费档 / 本机 / 表单为空时全量合并，手填的清单保留）
          setSaveBtn('正在保存…', true);
          var nowIso = new Date().toISOString();
          var fm = (preset && preset.freeModels) || [];
          var pulled = tested && Array.isArray(tested.models) && tested.models.length ? tested.models.slice(0, 80) : [];
          var typed = formModels();
          var saveList;
          if (isFree || isLocal || !typed.length) {
            saveList = uniq(fm.concat(pulled.length ? pulled : typed));
          } else {
            saveList = typed;
          }
          var modelsStr = saveList.join(', ');
          if (modelsStr) modelsEl.value = modelsStr;

          var payload = {
            name: nameV,
            protocol: protoV,
            baseUrl: baseV,
            models: modelsStr,
            apiKey: keyV || undefined
          };
          if (tested) payload.lastTest = { ok: true, at: nowIso, message: tested.message || '' };
          else if (force) payload.lastTest = { ok: false, at: nowIso, message: lastFailMessage || '未验证' };

          var r;
          try {
            if (isEdit) r = await window.ami.invoke('providers:update', Object.assign({ id: existing.id }, payload));
            else r = await window.ami.invoke('providers:add', Object.assign({ presetId: preset ? preset.id : null }, payload));
          } catch (e) {
            r = { ok: false, error: String((e && e.message) || e) };
          }
          saving = false;
          setSaveBtn(defaultSaveText, false);
          if (!(r && r.ok)) {
            D.toast((r && r.error) || '保存失败', 'warn', 3000);
            return;
          }
          var saved = r.provider;
          close();
          await App.refreshBase();

          // 自动把空着的档位配好（只填空位，不覆盖已有选择）；「仍然保存（未验证）」不自动分档
          var assigned = 0;
          if (!force && saved && saved.id) {
            var st = (await window.ami.invoke('settings:get')) || {};
            assigned = await fillEmptyRoles(preset, saved.id, saved.models || [], st.modelRoles || {});
            await App.refreshBase();
          }
          var msg;
          if (force) msg = '已保存（未验证）：连接恢复后可在卡片上点「测试连接」复测';
          else if (isEdit) msg = (tested ? '连接正常，' : '') + '已保存' + (assigned ? '并自动配好 ' + assigned + ' 档模型' : '');
          else if (assigned) msg = '连接正常，已接入并自动配好模型档位（' + assigned + ' 档）';
          else msg = '连接正常，已添加服务商，可在下方分配模型档位';
          D.toast(msg, force ? 'warn' : 'ok', force ? 3200 : 2800);
        }
      }
    });
  }

  function roleSelectHtml(role, s, providers) {
    var cur = (s.modelRoles && s.modelRoles[role]) || null;
    var curVal = cur && cur.providerId && cur.model ? cur.providerId + '::' + cur.model : '';
    var hasCurOpt = false;
    var opts = '<option value="">未设置（自动回退）</option>';
    providers.forEach(function (p) {
      if (!p.models || !p.models.length) return;
      opts += '<optgroup label="' + esc(p.name) + '">';
      p.models.forEach(function (m) {
        var v = p.id + '::' + m;
        if (v === curVal) hasCurOpt = true;
        opts += '<option value="' + esc(v) + '"' + (v === curVal ? ' selected' : '') + '>' + esc(m) + '</option>';
      });
      opts += '</optgroup>';
    });
    if (curVal && !hasCurOpt) {
      opts += '<optgroup label="当前选择"><option value="' + esc(curVal) + '" selected>' + esc(cur.model) + '（已失效的服务商）</option></optgroup>';
    }
    return '<select class="select" data-role="' + role + '">' + opts + '</select>';
  }

  AMI.views.settings = {
    async render(el, payload) {
      await App.refreshBase();
      var s = App.state.settings || {};
      var providers = App.state.providers || [];
      var info = App.state.info || {};
      var P = info.presets || {};
      var freePresets = P.free || [];
      var otherPresets = P.other || [];
      var localPresets = P.local || [];
      var offline = P.offline || { intro: '', steps: [], links: [] };

      function tagGroup(list, group) {
        return list.map(function (p) {
          var o = {};
          for (var k in p) o[k] = p[k];
          o.group = group;
          return o;
        });
      }
      var allPresets = tagGroup(freePresets, 'free').concat(tagGroup(otherPresets, 'other'), tagGroup(localPresets, 'local'));
      function findPreset(id) {
        return allPresets.filter(function (x) { return x.id === id; })[0] || null;
      }
      var roles = s.modelRoles || {};
      var capInfo = null;
      try {
        capInfo = await window.ami.invoke('modelcap:info');
      } catch (e) {
        capInfo = null;
      }
      // v1.3.0：语义检索状态与 Windows 系统 OCR 探测
      var semStatus = null;
      try {
        semStatus = await window.ami.invoke('semantic:status');
      } catch (e) {
        semStatus = null;
      }
      var ocrStat = null;
      try {
        ocrStat = await window.ami.invoke('ocr:status');
      } catch (e) {
        ocrStat = null;
      }
      // v1.6.0：腾讯会议接入状态（只取配置状态，不涉及 Token）
      var tmSt = null;
      try {
        tmSt = await window.ami.invoke('tencentMeeting:status');
      } catch (e) {
        tmSt = null;
      }

      // ---------- 预设卡片 ----------
      var freeCards = freePresets
        .map(function (p) {
          return (
            '<button class="preset-card free" data-preset="' +
            esc(p.id) +
            '" data-group="free" type="button"><div class="p-top"><span class="p-name">' +
            esc(p.name) +
            '</span><span class="p-badge free">免费</span></div><div class="p-hint">' +
            esc(p.hint || p.baseUrl || '') +
            '</div>' +
            (p.freeNote
              ? '<div class="p-free">' + icon('check', 11) + '<span>' + esc(p.freeNote) + '</span></div>'
              : '') +
            '</button>'
          );
        })
        .join('');

      var otherCards = otherPresets
        .map(function (p) {
          return (
            '<button class="preset-card' +
            (p.common ? ' common' : ' extra') +
            '" data-preset="' +
            esc(p.id) +
            '" data-group="other" data-common="' +
            (p.common ? '1' : '0') +
            '" data-search="' +
            esc((p.name + ' ' + (p.hint || '') + ' ' + (p.id || '')).toLowerCase()) +
            '" type="button"><div class="p-top"><span class="p-name">' +
            esc(p.name) +
            '</span></div><div class="p-hint">' +
            esc(p.hint || p.baseUrl || '') +
            '</div></button>'
          );
        })
        .join('');
      var otherCommonCount = otherPresets.filter(function (p) { return !!p.common; }).length;
      var otherExtraCount = Math.max(0, otherPresets.length - otherCommonCount);

      var localCards = localPresets
        .map(function (p) {
          return (
            '<button class="preset-card local" data-preset="' +
            esc(p.id) +
            '" data-group="local" type="button"><div class="p-top"><span class="p-name">' +
            esc(p.name) +
            '</span><span class="p-badge local">离线</span></div><div class="p-hint">' +
            esc(p.hint || '') +
            '</div><div class="p-base">' +
            esc(p.baseUrl) +
            '</div></button>'
          );
        })
        .join('');

      var providerListHtml = providers.length
        ? providers
            .map(function (p) {
              return providerCardHtml(p, findPreset(p.presetId));
            })
            .join('')
        : '<div class="empty" style="padding:14px 0 8px;">还没有接入服务商<br/><span class="empty-sub">从上面「免费模型」里任选一家，粘贴 API Key 即可，其余阿秘替你配好</span></div>';

      // ---------- 离线区块 ----------
      var offlineSteps = (offline.steps || [])
        .map(function (t) {
          return '<li>' + esc(t) + '</li>';
        })
        .join('');
      var offlineLinks = (offline.links || [])
        .map(function (l) {
          return (
            '<button class="offline-link" data-url="' +
            esc(l.url) +
            '" type="button"><span class="ol-name">' +
            esc(l.name) +
            ' ↗</span><span class="ol-desc">' +
            esc(l.desc || '') +
            '</span></button>'
          );
        })
        .join('');

      var hasUsableModel = providers.some(function (p) {
        return p.models && p.models.length;
      });

      // v1.2.0 语音转文字配置：只列出 OpenAI 兼容协议服务商（需支持 /audio/transcriptions）
      var transCfg = s.transcribe || {};
      var transProviders = providers.filter(function (p) { return p.protocol !== 'anthropic'; });
      var transProviderOpts =
        '<option value="">自动（用解析 / 对话的 OpenAI 兼容服务商）</option>' +
        transProviders
          .map(function (p) {
            return '<option value="' + esc(p.id) + '"' + (transCfg.providerId === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
          })
          .join('');
      var transModel = transCfg.model || 'whisper-1';

      // v1.3.0 语义检索配置与索引状态（仅 OpenAI 兼容 /embeddings 服务商）
      var semCfg = s.semantic || {};
      var semProviders = providers.filter(function (p) { return p.protocol !== 'anthropic'; });
      var semProviderOpts =
        '<option value="">未启用（只用关键词检索）</option>' +
        semProviders
          .map(function (p) {
            return '<option value="' + esc(p.id) + '"' + (semCfg.providerId === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
          })
          .join('');
      var semModelVal = semCfg.model || '';
      var semProvider = semProviders.filter(function (p) { return p.id === semCfg.providerId; })[0] || null;
      var semModelUi = semModelOptions(semProvider, semModelVal);
      var semHasProvider = !!semProvider;
      var semModelOpts = semHasProvider
        ? semModelUi.html
        : '<option value="">请先选择嵌入服务商</option><option value="__custom__" disabled>自定义模型名…</option>';
      var semIndex = (semStatus && semStatus.index) || { exists: false, updatedAt: '', records: 0, chunks: 0, dims: 0, modelKeyMatches: false };
      var semCanUse = !!(semStatus && semStatus.enabled);
      var semTime = semIndex.updatedAt ? semIndex.updatedAt.slice(0, 16).replace('T', ' ') : '';
      var semIndexText;
      if (!semCfg.providerId || !semCfg.model) {
        semIndexText = '未启用：不配置时，搜索与「问阿秘」保持纯关键词检索。选择服务商并选择嵌入模型、再点「重建索引」后才开始生成向量索引。';
      } else if (!semStatus || !semStatus.enabled) {
        semIndexText = '当前选择的服务商不可用（可能已删除或不是 OpenAI 兼容协议），语义检索不会生效；请重新选择。';
      } else if (!semIndex.exists) {
        semIndexText = '索引尚未建立：已配置「' + (semStatus.providerName || '') + ' · ' + semCfg.model + '」。首次使用请点右侧「重建索引」，完成后搜索与「问阿秘」会自动切换为关键词 + 语义混合检索。';
      } else if (!semIndex.modelKeyMatches) {
        semIndexText = '已有索引（' + semIndex.records + ' 条 / ' + semIndex.chunks + ' 段，更新于 ' + esc(semTime) + '），但与当前选择的模型不一致；请点「重建索引」更新。';
      } else {
        semIndexText = '索引就绪：' + semIndex.records + ' 条资料 / ' + semIndex.chunks + ' 个文本块（向量维度 ' + semIndex.dims + '，更新于 ' + esc(semTime) + '）。搜索与「问阿秘」将自动使用关键词 + 语义混合检索。';
      }
      var semIndexTag = semIndex.exists && semIndex.modelKeyMatches ? '<span class="tag jade">已就绪</span>' : semIndex.exists ? '<span class="tag gold">需重建</span>' : '<span class="tag">未建立</span>';

      // v1.3.0 Windows 系统 OCR 状态与图片识别策略；v1.9.0 ML Kit 多语言离线 OCR（含语言选择）
      var ocrCfg = s.ocr || {};
      var ocrModeVal = ['auto', 'vision', 'system'].includes(ocrCfg.mode) ? ocrCfg.mode : 'auto';
      var ocrLangVal = ['auto', 'zh', 'ja', 'ko', 'deva'].includes(ocrCfg.lang) ? ocrCfg.lang : 'auto';
      var ocrModeOpts = [
        ['auto', '自动（视觉优先，失败兜底）'],
        ['vision', '仅对话模型视觉'],
        ['system', '仅本机离线 OCR']
      ]
        .map(function (o) {
          return '<option value="' + o[0] + '"' + (ocrModeVal === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        })
        .join('');
      var ocrLangOpts = [
        ['auto', '自动（多语言自动判断）'],
        ['zh', '简体中文（含英文 / 数字）'],
        ['ja', '日语（含英文 / 数字）'],
        ['ko', '韩语（含英文 / 数字）'],
        ['deva', '天城文 / 印地语（含英文 / 数字）']
      ]
        .map(function (o) {
          return '<option value="' + o[0] + '"' + (ocrLangVal === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        })
        .join('');
      var ocrAvailable = !!(ocrStat && ocrStat.available);
      var ocrDisplayLangs = (ocrStat && ocrStat.displayLangs) || '简体中文 / 英文 / 日语 / 韩语 / 天城文';
      var ocrStatusText = !ocrStat
        ? '尚未检测到本机 OCR 状态'
        : ocrAvailable
          ? '可用（' + ocrDisplayLangs + ' · 离线）'
          : '不可用：' + (ocrStat.error || '本机 OCR 暂不可用') + '。';
      var ocrStatusTag = ocrAvailable ? '<span class="tag jade">可用</span>' : '<span class="tag">不可用</span>';

      var roleRows = ROLE_DEFS.map(function (r) {
        return (
          '<div class="role-row"><div class="role-name">' +
          r.name +
          '</div><div class="role-desc">' +
          r.desc +
          '</div>' +
          roleSelectHtml(r.key, s, providers) +
          '</div>'
        );
      }).join('');

      var remindVal = typeof s.remindBefore === 'number' ? s.remindBefore : 15;
      var remindOpts = [
        [-1, '不提醒'],
        [0, '准点提醒'],
        [5, '提前 5 分钟'],
        [15, '提前 15 分钟'],
        [30, '提前 30 分钟'],
        [60, '提前 1 小时']
      ]
        .map(function (o) {
          return '<option value="' + o[0] + '"' + (Number(o[0]) === Number(remindVal) ? ' selected' : '') + '>' + o[1] + '</option>';
        })
        .join('');

      // v1.5.0：消息发送时间戳设置（默认关闭；A/B 阈值 B 必须大于 A）
      var msgTimeShow = !!s.msgTimeShow;
      var msgHideVal = Number(s.msgTimeHideMin);
      var msgForceVal = Number(s.msgTimeForceMin);
      if (!isFinite(msgHideVal) || Math.round(msgHideVal) < 0 || Math.round(msgHideVal) > 10) msgHideVal = 1;
      if (!isFinite(msgForceVal) || Math.round(msgForceVal) < 1 || Math.round(msgForceVal) > 60) msgForceVal = 5;
      msgHideVal = Math.round(msgHideVal);
      msgForceVal = Math.round(msgForceVal);
      if (!(msgForceVal > msgHideVal)) {
        msgHideVal = 1;
        msgForceVal = 5;
      }
      var msgHideOpts = '';
      for (var mh = 0; mh <= 10; mh++) {
        msgHideOpts +=
          '<option value="' + mh + '"' + (mh === msgHideVal ? ' selected' : '') + '>' +
          (mh === 0 ? '0 分钟（不隐藏）' : mh + ' 分钟') + '</option>';
      }
      var msgForceOpts = '';
      for (var mf = 1; mf <= 60; mf++) {
        msgForceOpts +=
          '<option value="' + mf + '"' + (mf === msgForceVal ? ' selected' : '') + '>' + mf + ' 分钟</option>';
      }

      // v1.6.0：腾讯会议状态文案
      var tmView = tmSt || { configured: false, broken: false, savedAt: null, lastTest: null };
      var tmCfgInit = !!tmView.configured;
      var tmBrokenInit = !!tmView.broken;
      // v1.7.0：个人会议号（推荐；非密钥，直接存在设置里）
      var tmPersonalInitRaw = String(s.tencentPersonalMeeting || '');
      var tmPersonalInit = /^\d{10}$/.test(tmPersonalInitRaw) ? tmPersonalInitRaw : '';
      function tmFmtPersonal(code) {
        var c = String(code || '');
        return /^\d{10}$/.test(c) ? c.slice(0, 3) + ' ' + c.slice(3, 6) + ' ' + c.slice(6) : c;
      }
      var tmLastInit = tmView.lastTest || null;
      var tmPillInit = tmCfgInit ? '已配置' : tmBrokenInit ? '需重新填写' : '未配置';
      var tmPillClsInit = tmCfgInit ? 'ok' : tmBrokenInit ? 'warn' : '';
      var tmLastTextInit = '尚未测试';
      var tmLastClsInit = '';
      if (tmLastInit && tmLastInit.message) {
        var tmWhenInit = tmFmtTime(tmLastInit.at);
        tmLastTextInit = (tmWhenInit ? tmWhenInit + ' · ' : '') + tmLastInit.message;
        tmLastClsInit = tmLastInit.ok ? 'ok' : 'err';
      } else if (tmCfgInit && tmView.savedAt) {
        tmLastTextInit = tmFmtTime(tmView.savedAt) + ' 已保存';
      }

      el.innerHTML =
        '<div class="page settings-page">' +
        '<header class="page-head"><div><div class="eyebrow">SETTINGS · 设置</div><h1 class="page-title">设置</h1>' +
        '<div class="page-sub">模型接入中心、模型分档与通用偏好都在这里</div></div></header>' +

        // ---------- 1 模型接入 ----------
        '<section class="settings-sec">' +
        '<h2>模型接入</h2>' +
        '<div class="sec-desc">没有 API Key？从下面「免费模型」里任选一家：注册后只需把 Key 粘贴进来，接口地址、模型清单、三档分配阿秘全部替你准备好。API Key 只保存在本机，使用系统加密（Android Keystore）存储。</div>' +

        '<div class="sub-head"><h3 class="sub-title">免费模型 · 快速起步</h3><span class="sub-note">带「免费」标记 · 免费政策以各家控制台实时为准</span></div>' +
        '<div class="preset-grid free-grid">' + freeCards + '</div>' +

        '<div class="sub-head"><h3 class="sub-title">其他服务商</h3><span class="sub-note">共 ' + otherPresets.length + ' 家 · 常用 ' + otherCommonCount + ' 家默认展示 · 自备 Key</span></div>' +
        '<div class="other-tools">' +
        '<input id="otherSearch" class="input other-search" type="search" placeholder="搜索服务商（如：Kimi、百川、Mistral、Cerebras）" />' +
        '<button class="btn ghost sm" id="otherToggle" type="button">展开全部（另 ' + otherExtraCount + ' 家）</button>' +
        '</div>' +
        '<div class="preset-grid other-grid collapsed" id="otherGrid">' + otherCards + '</div>' +

        '<div class="sub-head"><h3 class="sub-title">已接入的服务商</h3><span class="sub-note" id="providerCount">共 ' + providers.length + ' 个</span></div>' +
        '<div id="providerList">' + providerListHtml + '</div>' +

        '<div class="sub-head"><h3 class="sub-title">离线本地模型</h3><span class="sub-note">不内置模型 · 按需自装 · 断网可用</span></div>' +
        '<div class="offline-card">' +
        '<div class="offline-intro">' + esc(offline.intro || '') + '</div>' +
        '<ol class="offline-steps">' + offlineSteps + '</ol>' +
        '<div class="offline-actions">' +
        '<button class="btn ghost sm" id="btnProbeLocal" type="button">' + icon('refresh', 14) + ' 检测本机离线服务</button>' +
        '<span class="f-hint" id="probeStatus">自动探测本机 Ollama（11434）/ LM Studio（1234）/ llama.cpp（8080）</span>' +
        '</div>' +
        '<div class="preset-grid local-grid">' + localCards + '</div>' +
        '<div class="offline-links-title">离线引擎与模型下载地址（点开在浏览器打开）</div>' +
        '<div class="offline-links">' + offlineLinks + '</div>' +
        '</div>' +
        '</section>' +

        // ---------- 2 模型分档 ----------
        '<section class="settings-sec" id="secModelRoles">' +
        '<div class="sec-head-row">' +
        '<div class="sec-head-main"><h2>模型分档</h2>' +
        '<div class="sec-desc">把不同任务交给不同模型：对话要稳、解析要快、写作要好。未设置的档位会自动回退到其它已设置的角色。点「智能分配」会按各模型的能力画像推荐三档人选，先预览、确认后才应用。</div></div>' +
        '<button class="btn primary sm cap-smart-btn" id="btnSmartAssign" type="button">' + icon('sparkles', 14) + ' 智能分配</button>' +
        '</div>' +
        '<div class="card">' +
        roleRows +
        '</div>' +
        (hasUsableModel
          ? ''
          : '<div class="modal-note mt12">还没有可分配的模型：请先在上面添加服务商，并在表单里拉取或填写模型清单。</div>') +
        '<div class="sec-desc mt8" id="roleSummary">' +
        esc(roleSummaryText()) +
        '</div>' +
        '<div class="cap-meta" id="capMeta">' + capMetaHtml(capInfo) + '</div>' +
        '</section>' +

        // ---------- 2.4 语义检索（v1.3.0） ----------
        '<section class="settings-sec" id="secSemantic">' +
        '<h2>语义检索</h2>' +
        '<div class="sec-desc">开启后，搜索与「问阿秘」会在关键词之外按「意思相近」再找一遍：例如搜「交期推迟」也能找到写「到货延迟、交付顺延」的资料。仅支持 OpenAI 兼容协议的 /embeddings 接口（云端服务商或本机 Ollama / LM Studio 均可）；索引保存在本机数据目录，属于可重建缓存，不进备份。开启云端嵌入时，只有切块后的文本会发给所选服务商，不发送原始文件。</div>' +
        '<div class="card">' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">嵌入服务商</div><div class="sr-desc">选择支持 /embeddings 的 OpenAI 兼容服务商；选「未启用」即只用关键词检索</div></div>' +
        '<div class="sr-ctl"><select id="setSemProvider" class="select">' + semProviderOpts + '</select></div></div>' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">嵌入模型</div><div class="sr-desc">从当前服务商的模型清单中选择（向量模型优先）；清单里没有向量模型时，选「自定义模型名…」手动填写</div></div>' +
        '<div class="sr-ctl sem-model-ctl"><select id="setSemModel" class="select"' + (semHasProvider ? '' : ' disabled') + '>' + semModelOpts + '</select>' +
        '<input id="setSemModelCustom" class="input" maxlength="80" placeholder="如 text-embedding-3-small / bge-m3" value="' + esc(semModelUi.isCustom ? semModelVal : '') + '" style="' + (semModelUi.isCustom ? '' : 'display:none;') + '" /></div></div>' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">本地索引 ' + semIndexTag + '</div><div class="sr-desc" id="semIndexText">' + semIndexText + '</div><div class="sr-desc" id="semProgress"></div></div>' +
        '<div class="sr-ctl sr-ctl-wrap"><button class="btn ghost sm" id="btnSemRebuild" type="button"' + (semCanUse ? '' : ' disabled') + '>' + icon('refresh', 14) + ' 重建索引</button><button class="btn ghost sm" id="btnSemClear" type="button"' + (semIndex.exists ? '' : ' disabled') + '>清除索引</button></div></div>' +
        '</div>' +
        '</section>' +

        // ---------- 2.5 语音转文字（v1.2.0） ----------
        '<section class="settings-sec" id="secTranscribe">' +
        '<h2>语音转文字</h2>' +
        '<div class="sec-desc">会议录音转纪要时使用。需要 OpenAI 兼容协议且支持 /audio/transcriptions 接口的服务商（如 OpenAI 的 whisper-1、gpt-4o-transcribe，或兼容 Whisper 的服务）。不指定时自动回退到「解析」或「对话」的 OpenAI 兼容服务商 + 默认模型 whisper-1。</div>' +
        '<div class="card">' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">转写服务商</div><div class="sr-desc">选择负责语音转写的服务商；没有可用服务商时请先在上方接入</div></div>' +
        '<div class="sr-ctl"><select id="setTransProvider" class="select">' + transProviderOpts + '</select></div></div>' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">转写模型</div><div class="sr-desc">填写服务商支持的语音转写模型名，如 whisper-1、gpt-4o-transcribe</div></div>' +
        '<div class="sr-ctl"><input id="setTransModel" class="input" maxlength="60" placeholder="whisper-1" value="' + esc(transModel) + '" /></div></div>' +
        '</div>' +
        '</section>' +

        // ---------- 2.6 本机 OCR 兜底（Android v1.4.0 初版；v1.9.0 ML Kit 多语言离线） ----------
        '<section class="settings-sec" id="secOcr">' +
        '<h2>本机 OCR 兜底</h2>' +
        '<div class="sec-desc">导入图片时优先用当前对话模型的视觉能力；当模型不支持视觉、未接入模型或调用失败时，可自动改用本机离线多语言 OCR（ML Kit，支持简体中文、英文、日语、韩语、天城文 / 印地语等，完全离线、不上传图片）。清晰截图 / 照片里的印刷文字较稳，复杂表格与模糊图片仍建议用支持视觉的模型。</div>' +
        '<div class="card">' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">本机 OCR 状态 ' + ocrStatusTag + '</div><div class="sr-desc" id="ocrStatusText">' + esc(ocrStatusText) + '</div></div>' +
        '<div class="sr-ctl"><span class="f-hint">ML Kit 多语言 · 离线本机</span></div></div>' +
        '<div class="setting-row" id="rowOcrLang"><div class="sr-main"><div class="sr-name">识别语言</div><div class="sr-desc">默认自动判断文字类型；明确知道图片语言时可指定语言以加快识别。英文与数字已内置于各语言模型，无需单独选择</div></div>' +
        '<div class="sr-ctl"><select id="setOcrLang" class="select">' + ocrLangOpts + '</select></div></div>' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">图片识别策略</div><div class="sr-desc">决定导入图片时走哪条识别链路；失败都会给出明确原因，不会静默吞掉</div></div>' +
        '<div class="sr-ctl"><select id="setOcrMode" class="select">' + ocrModeOpts + '</select></div></div>' +
        '</div>' +
        '</section>' +

        // ---------- 3 通用 ----------
        '<section class="settings-sec">' +
        '<h2>通用</h2>' +
        '<div class="sec-desc">称呼、快捷键、提醒与记忆开关</div>' +
        '<div class="card">' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">我的称呼</div><div class="sr-desc">阿秘在问候和对话里怎么称呼你</div></div>' +
        '<div class="sr-ctl"><input id="setUserName" class="input" maxlength="20" placeholder="如：张先生 / 老板" value="' + esc(s.userName || '') + '" /></div></div>' +

        '<div class="setting-row"><div class="sr-main"><div class="sr-name">它的名字（我怎么叫它）</div><div class="sr-desc">你平时怎么称呼它：会用于今日问候、对话欢迎语、引用标签和系统提示词；留空恢复「阿秘」，最多 12 个字。应用名与通知仍叫阿秘</div></div>' +
        '<div class="sr-ctl"><input id="setAssistantName" class="input" maxlength="12" placeholder="阿秘" value="' + esc(s.assistantName || '阿秘') + '" /></div></div>' +

        '<div class="setting-row"><div class="sr-main"><div class="sr-name">开机自启动</div><div class="sr-desc">登录 Windows 后自动在系统托盘启动（安装版生效）</div></div>' +
        '<div class="sr-ctl"><label class="switch"><input id="setAutoLaunch" type="checkbox"' + (s.autoLaunch ? ' checked' : '') + ' /><span class="slider"></span></label></div></div>' +

        '<div class="setting-row"><div class="sr-main"><div class="sr-name">全局快捷键</div><div class="sr-desc">在任何界面按一下即可呼出 / 收起阿秘，如 CommandOrControl+Shift+Space</div></div>' +
        '<div class="sr-ctl"><input id="setShortcut" class="input" placeholder="CommandOrControl+Shift+Space" value="' + esc(s.shortcut || '') + '" /></div></div>' +

        '<div class="setting-row"><div class="sr-main"><div class="sr-name">默认提前提醒</div><div class="sr-desc">新建日程时默认提前多久提醒</div></div>' +
        '<div class="sr-ctl"><select id="setRemind" class="select">' + remindOpts + '</select></div></div>' +

        '<div class="setting-row"><div class="sr-main"><div class="sr-name">每日简报时间</div><div class="sr-desc">每天到点推送一条今日概要通知</div></div>' +
        '<div class="sr-ctl"><input id="setBriefTime" type="time" class="input short" value="' + esc(s.briefTime || '08:30') + '" /></div></div>' +

        '<div class="setting-row"><div class="sr-main"><div class="sr-name">自动记忆</div><div class="sr-desc">对话结束后，让轻量模型自动提炼值得长期记住的信息</div></div>' +
        '<div class="sr-ctl"><label class="switch"><input id="setAutoMemory" type="checkbox"' + (s.autoMemory ? ' checked' : '') + ' /><span class="slider"></span></label></div></div>' +

        '<div class="setting-row" id="rowMsgTimeShow"><div class="sr-main"><div class="sr-name">显示消息发送时间</div><div class="sr-desc">开启后，在每条消息气泡上方用小号浅色字体显示该条消息的发送时间，格式如「2027年1月1日 星期五 01:47:35」（24 小时制、本地时区），按发送时刻静态显示、不逐秒跳动。默认关闭，切换后立即生效；关闭时全部隐藏、不占高度。</div></div>' +
        '<div class="sr-ctl"><label class="switch"><input id="setMsgTimeShow" type="checkbox"' + (msgTimeShow ? ' checked' : '') + ' /><span class="slider"></span></label></div></div>' +

        '<div class="setting-row" id="rowMsgTimeHide"' + (msgTimeShow ? '' : ' hidden') + '><div class="sr-main"><div class="sr-name">短间隔隐藏阈值（A）</div><div class="sr-desc">与「上一条消息」的发送时间比较：不超过这个时间就隐藏，避免连续短消息重复显示时间。范围 0–10 分钟；设为 0 表示不隐藏（每条都显示）。</div></div>' +
        '<div class="sr-ctl"><select id="setMsgTimeHide" class="select">' + msgHideOpts + '</select></div></div>' +

        '<div class="setting-row" id="rowMsgTimeForce"' + (msgTimeShow ? '' : ' hidden') + '><div class="sr-main"><div class="sr-name">强制显示上限（B）</div><div class="sr-desc">与「上一条已显示的时间戳」比较：超过这个时间就强制显示一条，避免连续短消息很久看不到时间。范围 1–60 分钟；必须大于 A，不满足时会提示并阻止保存（不会自动改动数值）。</div></div>' +
        '<div class="sr-ctl"><select id="setMsgTimeForce" class="select">' + msgForceOpts + '</select></div></div>' +

        '<div class="msg-time-note" id="msgTimeRuleNote"' + (msgTimeShow ? '' : ' hidden') + '>' +
        '<div class="msg-time-note-t">显示规则</div>' +
        '<div>① <b>固定必显</b>：每个对话的第一条消息、跨自然日后的第一条消息，始终显示发送时间，不受 A / B 影响。</div>' +
        '<div>② <b>短间隔隐藏</b>：与上一条消息比，间隔不超过 A 分钟（含恰好 A 分钟）时先隐藏；A 设为 0 时不隐藏。</div>' +
        '<div>③ <b>超时强显</b>：与上一条已显示的时间戳比，间隔超过 B 分钟（恰好 B 分钟不算）时强制显示，且优先于 ② 的隐藏条件。</div>' +
        '<div>④ <b>其余情况</b>：正常显示。每次显示后，都会用这条消息的时间刷新「上一条已显示的时间戳」；删除消息或重新渲染后按当前剩余消息重新计算。</div>' +
        '<div class="msg-time-error" id="msgTimeError" hidden></div>' +
        '</div>' +
        '</div>' +
        '</section>' +

        // ---------- 3.5 腾讯会议（v1.7.0：个人会议号 + Token 自动预约） ----------
        '<section class="settings-sec" id="secTencentMeeting">' +
        '<h2>腾讯会议</h2>' +
        '<div class="sec-desc">在联系人的「会议邀请」里使用腾讯会议。推荐填写个人会议号：一键填入固定会议号与链接，不消耗调用额度，也不需要 Token；需要自动新建会议时，再配置 Token。</div>' +
        '<div class="card tm-personal-card">' +
        '<div class="tm-sub-head"><span class="tm-sub-title">我的个人会议号</span><span class="tag jade">推荐</span></div>' +
        '<div class="sr-desc">在腾讯会议 App「头像 → 个人会议室」可查看 10 位个人会议号与固定会议链接。可直接粘贴「#腾讯会议：123-456-7890」这样的内容，会自动提取。保存后随设置进入备份（不含任何 Token）；在腾讯会议 App 发起会议时请勾选「使用个人会议号」。</div>' +
        '<div class="tm-personal-ctl">' +
        '<input id="tmPersonalInput" class="input" maxlength="40" inputmode="numeric" autocomplete="off" placeholder="如 123-456-7890" value="' +
        esc(tmPersonalInit ? tmFmtPersonal(tmPersonalInit) : '') +
        '" />' +
        '<div class="tm-personal-actions">' +
        '<button class="btn primary sm" id="btnTmPersonalSave" type="button">' +
        icon('check', 14) +
        ' 保存会议号</button>' +
        '<button class="btn ghost sm" id="btnTmPersonalClear" type="button"' +
        (tmPersonalInit ? '' : ' disabled') +
        '>清除</button>' +
        '</div>' +
        '</div>' +
        '<div class="tm-personal-preview" id="tmPersonalPreview">' +
        (tmPersonalInit ? '固定入会链接：https://meeting.tencent.com/p/' + tmPersonalInit : '尚未填写个人会议号。') +
        '</div>' +
        '<div class="tm-msg" id="tmPersonalMsg" hidden></div>' +
        '</div>' +
        '<div class="tm-sub-head tm-sub-head-token"><span class="tm-sub-title">腾讯会议 Token</span><span class="tm-sub-note">可选 · 自动新建会议</span></div>' +
        '<div class="card tm-card">' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name tm-status-line"><span>连接状态</span><span class="tm-pill ' +
        tmPillClsInit +
        '" id="tmPill">' +
        tmPillInit +
        '</span></div>' +
        '<div class="sr-desc">Token 只保存在本机，使用 Android Keystore 加密；不进普通备份、不写入日志、不会回显，换机或重装后需重新填写。</div>' +
        '<div class="tm-last-test ' +
        tmLastClsInit +
        '" id="tmLastTest">' +
        esc(tmLastTextInit) +
        '</div></div>' +
        '<div class="sr-ctl tm-token-ctl"><input id="tmTokenInput" type="password" class="input" maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' +
        (tmCfgInit ? '留空不修改；粘贴新 Token 可替换' : '粘贴腾讯会议 Token') +
        '" /></div></div>' +
        '<div class="tm-actions">' +
        '<button class="btn primary sm" id="btnTmSave" type="button">' +
        icon('check', 14) +
        ' 测试并保存</button>' +
        '<button class="btn ghost sm" id="btnTmTest" type="button">' +
        icon('refresh', 14) +
        ' 测试连接</button>' +
        '<button class="btn ghost sm" id="btnTmHelp" type="button">获取 Token ↗</button>' +
        '<button class="btn ghost sm tm-danger" id="btnTmClear" type="button"' +
        (tmCfgInit ? '' : ' disabled') +
        '>清除 Token</button>' +
        '</div>' +
        '<div class="tm-msg" id="tmMsg" hidden></div>' +
        '</div>' +
        '<div class="tm-help-box"><b>使用说明</b><ol>' +
        '<li><b>日常推荐（不占额度）：</b>填好个人会议号后，在「会议邀请」地点下方点「我的腾讯会议」，自动填入 腾讯会议｜会议号｜入会链接，并进入邀请文案、.ics 和日程。<b>在腾讯会议 App 发起时请勾选「使用个人会议号」</b>，固定会议号和链接才对应同一间会议室；修改主题、时间或说明只改邀请文案，无需更新会议。</li>' +
        '<li><b>可选 · 自动新建：</b>点「获取 Token ↗」打开腾讯会议官方 AI Skill 页面，登录后复制个人 Token，回到这里粘贴并点「测试并保存」。之后在会议邀请里点「自动新建腾讯会议」，自动生成新会议号与入会链接。免费版 MCP 调用 10 次/天、单账号每月最多创建 10 场（以官方页面为准）；「测试连接」也会调用一次只读接口。</li>' +
        '<li><b>已手动在腾讯会议开会：</b>在腾讯会议里点「邀请 → 复制邀请信息」，回到阿秘会议邀请点「从剪贴板识别」，会提取会议号和官方入会链接并填入；无需 Token，也不占额度。</li>' +
        '<li><b>修改已自动创建的会议：</b>改主题、时间或说明后点「更新腾讯会议」（消耗 1 次调用）；点「改回手动填写」只移除本地卡片，不会取消腾讯会议里已创建的会议；「重新创建」会新建一场并替换当前会议号和链接，旧会议需在腾讯会议 App 取消。</li>' +
        '</ol></div>' +
        '<div class="tm-quota">额度与安全：Token 只保存在本机，使用 Android Keystore 加密，不进普通备份、不写日志、不回显；个人会议号只用于生成固定入会链接，随 settings.json 进入导出备份。Token 等同账号凭证，若怀疑泄露请到官方页面重置后回来更新。</div>' +
        '</section>' +

        // ---------- 4 数据 ----------
        '<section class="settings-sec">' +
        '<h2>数据</h2>' +
        '<div class="sec-desc">所有数据以 JSON 文件保存在本机，可随时导出备份或迁移到另一台电脑</div>' +
        '<div class="card">' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">数据目录 <span class="tag ' + (info.dataDirIsCustom ? 'jade' : '') + '" id="dataDirTag">' + (info.dataDirIsCustom ? '自定义' : '默认') + '</span></div><div class="sr-desc data-path">' +
        esc(info.dataDir || '') +
        '</div><div class="sr-desc" id="dataDirNote">' +
        (info.dataDirIsCustom ? '自定义目录。更改时只复制业务数据（设置、服务商、日程、待办、文书、纪要、记忆、联系人、对话）并逐文件校验，通过后自动重启；原目录里的数据会保留作回退副本、不再更新（可用下方「清理旧备份」清理）；运行缓存（runtime）留在各目录自己的 runtime 里，不随迁移复制。' : '默认目录。可改到其它磁盘或文件夹：只复制业务数据（设置、服务商、日程、待办、文书、纪要、记忆、联系人、对话）并逐文件校验，通过后自动重启；旧数据整理成「旧数据备份-时间戳」作回退副本，不会自动删除（可用下方「清理旧备份」清理）；运行缓存（runtime）不随迁移复制。') +
        '</div></div><div class="sr-ctl sr-ctl-wrap"><button class="btn ghost sm" id="btnOpenDir" type="button">' +
        icon('folder', 14) +
        ' 打开目录</button><button class="btn ghost sm" id="btnChangeDir" type="button">' +
        icon('edit', 14) +
        ' 更改目录…</button>' +
        (info.dataDirIsCustom
          ? '<button class="btn ghost sm" id="btnResetDir" type="button">' + icon('restore', 14) + ' 恢复默认</button>'
          : '') +
        '</div></div>' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">清理旧数据</div><div class="sr-desc" id="cleanDataNote">旧备份 =「旧数据备份-*」与旧自定义目录回退副本；旧缓存 = 运行缓存 runtime 与旧版留在默认目录的运行残留。只清理这两类，不动当前正在使用的数据和 API Key；清理旧缓存后会自动重启阿秘。</div></div>' +
        '<div class="sr-ctl sr-ctl-wrap"><button class="btn ghost sm" id="btnCleanBackups" type="button">' +
        icon('trash', 14) +
        ' 清理旧备份</button><button class="btn ghost sm" id="btnCleanCache" type="button">' +
        icon('refresh', 14) +
        ' 清理旧缓存</button></div></div>' +
        '<div class="setting-row"><div class="sr-main"><div class="sr-name">备份与恢复</div><div class="sr-desc">导出包含设置、服务商、日程、待办、文书、纪要、记忆、联系人、对话与聊天正文的完整备份</div></div>' +
        '<div class="sr-ctl"><button class="btn ghost sm" id="btnExport">' +
        icon('download', 14) +
        ' 导出备份</button><button class="btn ghost sm" id="btnImport">' +
        icon('upload', 14) +
        ' 导入备份</button></div></div>' +
        '</div>' +
        '</section>' +

        // ---------- 5 关于 ----------
        '<section class="settings-sec">' +
        '<h2>关于</h2>' +
        '<div class="card about-card">' +
        '<div class="seal about-seal">秘</div>' +
        '<div class="about-name">阿秘 v' + esc(info.version || '1.0.3') + '</div>' +
        '<div class="about-line">你的私人 AI 秘书 · Android 手机端</div>' +
        '<div class="about-line">你叫它：' + esc(s.assistantName || '阿秘') + ((s.assistantName || '阿秘') !== '阿秘' ? '（应用名仍为阿秘）' : '') + '</div>' +
        '<div class="about-line">署名：yht制作</div>' +
        '<div class="about-line">数据本地保存 · API Key 经系统加密 · 支持接入多家大模型</div>' +
        '</div>' +
        '</section>' +

        '</div>';

      // ---------- 绑定：预设卡片 ----------
      D.$$('.preset-card', el).forEach(function (card) {
        card.addEventListener('click', function () {
          var pid = card.getAttribute('data-preset');
          openProviderModal(findPreset(pid), null);
        });
      });

      // ---------- 绑定：其他服务商搜索 / 展开折叠 ----------
      var otherGrid = D.$('#otherGrid', el);
      var otherSearchEl = D.$('#otherSearch', el);
      var otherToggleBtn = D.$('#otherToggle', el);
      var otherExpanded = false;
      function applyOtherFilter() {
        if (!otherGrid || !otherSearchEl || !otherToggleBtn) return;
        var q = (otherSearchEl.value || '').trim().toLowerCase();
        var shown = 0;
        D.$$('.preset-card', otherGrid).forEach(function (c) {
          if (q) {
            var hit = (c.getAttribute('data-search') || '').indexOf(q) >= 0;
            c.style.display = hit ? '' : 'none';
            if (hit) shown++;
          } else {
            c.style.display = '';
          }
        });
        otherGrid.classList.toggle('collapsed', !q && !otherExpanded);
        if (q) {
          otherToggleBtn.disabled = true;
          otherToggleBtn.textContent = '找到 ' + shown + ' 家';
        } else {
          otherToggleBtn.disabled = false;
          otherToggleBtn.textContent = otherExpanded
            ? '收起（只看常用 ' + otherCommonCount + ' 家）'
            : '展开全部（另 ' + otherExtraCount + ' 家）';
        }
      }
      if (otherSearchEl) otherSearchEl.addEventListener('input', applyOtherFilter);
      if (otherToggleBtn)
        otherToggleBtn.addEventListener('click', function () {
          otherExpanded = !otherExpanded;
          applyOtherFilter();
        });

      // ---------- 绑定：离线下载链接 ----------
      D.$$('.offline-link', el).forEach(function (b) {
        b.addEventListener('click', function () {
          var url = b.getAttribute('data-url');
          if (url) window.ami.invoke('shell:open', { url: url });
        });
      });

      // ---------- 绑定：检测本机离线服务 ----------
      var probeBtn = D.$('#btnProbeLocal', el);
      var probeStatus = D.$('#probeStatus', el);
      if (probeBtn && probeStatus) {
        probeBtn.addEventListener('click', async function () {
          probeBtn.disabled = true;
          probeStatus.textContent = '正在探测本机 11434 / 1234 / 8080 端口…';
          var r;
          try {
            r = await window.ami.invoke('providers:probeLocal');
          } catch (e) {
            r = { results: [] };
          }
          var results = (r && r.results) || [];
          var running = results.filter(function (x) { return x.running; });
          if (!running.length) {
            probeBtn.disabled = false;
            probeStatus.textContent = '未检测到本机离线服务：按上面三步装好引擎并启动后再点一次';
            D.toast('未检测到本机离线服务', 'warn', 2600);
            return;
          }
          var withModels = running.filter(function (x) { return x.models && x.models.length; });
          if (!withModels.length) {
            probeBtn.disabled = false;
            probeStatus.textContent =
              '检测到 ' + running.map(function (x) { return x.name; }).join('、') + '，但还没有下载模型：先拉取一个模型再回来检测';
            D.toast('检测到引擎，但还没有模型', 'warn', 3000);
            return;
          }
          var item = withModels[0];
          var preset = findPreset(item.id) || { id: item.id, name: item.name, group: 'local' };
          var normBase = function (u) { return String(u || '').replace(/\/+$/, ''); };
          var existing = (App.state.providers || []).filter(function (p) {
            return normBase(p.baseUrl) === normBase(item.baseUrl);
          })[0];
          if (existing) {
            await window.ami.invoke('providers:update', {
              id: existing.id,
              models: item.models.join(', '),
              lastTest: { ok: true, at: new Date().toISOString(), message: '本机服务探测通过（' + item.name + '）' }
            });
            await App.refreshBase();
            probeBtn.disabled = false;
            probeStatus.textContent = '已找到 ' + item.name + '，模型清单已更新（' + item.models.length + ' 个）';
            D.toast('已更新 ' + item.name + ' 的模型清单', 'ok', 2400);
            return;
          }
          var add = await window.ami.invoke('providers:add', {
            name: preset.name,
            presetId: preset.id,
            protocol: 'openai',
            baseUrl: item.baseUrl,
            apiKey: 'local',
            models: item.models.join(', '),
            lastTest: { ok: true, at: new Date().toISOString(), message: '本机服务探测通过（' + item.name + '）' }
          });
          probeBtn.disabled = false;
          if (!(add && add.ok)) {
            probeStatus.textContent = '接入失败：' + ((add && add.error) || '未知错误');
            D.toast('接入本机服务失败', 'warn', 2600);
            return;
          }
          await App.refreshBase();
          var st = (await window.ami.invoke('settings:get')) || {};
          var assigned = await fillEmptyRoles(preset, add.provider.id, item.models, st.modelRoles || {});
          await App.refreshBase();
          D.toast('已接入 ' + item.name + (assigned ? '，并自动配好 ' + assigned + ' 档模型' : ''), 'ok', 2800);
        });
      }

      // ---------- 绑定：服务商卡片 ----------
      D.$$('.provider-card', el).forEach(function (card) {
        var id = card.getAttribute('data-id');
        var p = providers.filter(function (x) {
          return x.id === id;
        })[0];
        if (!p) return;
        var testBtn = card.querySelector('[data-act="test"]');
        if (testBtn)
          testBtn.addEventListener('click', async function () {
            testBtn.disabled = true;
            testBtn.textContent = '测试中…';
            var r;
            try {
              r = await window.ami.invoke('providers:test', { id: id });
            } catch (e) {
              r = { ok: false, message: String((e && e.message) || e) };
            }
            if (r && r.ok) D.toast(p.name + ' 连接正常', 'ok', 2200);
            else D.toast(p.name + ' 连接失败：' + ((r && r.message) || '未知错误'), 'warn', 3800);
          });
        var editBtn = card.querySelector('[data-act="edit"]');
        if (editBtn)
          editBtn.addEventListener('click', function () {
            openProviderModal(findPreset(p.presetId), p);
          });
        var delBtn = card.querySelector('[data-act="remove"]');
        if (delBtn)
          delBtn.addEventListener('click', async function () {
            var ok = await D.confirmBox({
              title: '删除服务商',
              text: '删除「' + p.name + '」后，分配给它的模型档位也会被清空。确定删除吗？',
              danger: true,
              okText: '删除'
            });
            if (!ok) return;
            await window.ami.invoke('providers:remove', { id: id });
            D.toast('已删除', 'ok', 1400);
          });
      });

      // ---------- 绑定：模型分档 ----------
      var smartBtn = D.$('#btnSmartAssign', el);
      if (smartBtn)
        smartBtn.addEventListener('click', function () {
          openSmartAssign(el);
        });
      bindCapMetaActions(el);
      D.$$('select[data-role]', el).forEach(function (sel) {
        sel.addEventListener('change', async function () {
          var role = sel.getAttribute('data-role');
          var v = sel.value;
          var patch = {};
          if (!v) patch[role] = null;
          else {
            var idx = v.indexOf('::');
            patch[role] = { providerId: v.slice(0, idx), model: v.slice(idx + 2) };
          }
          await window.ami.invoke('settings:set', { modelRoles: patch });
          try {
            await App.refreshBase();
          } catch (e) {}
          var sum = D.$('#roleSummary', el);
          if (sum) sum.textContent = roleSummaryText();
          D.toast('已保存', 'ok', 1400);
        });
      });

      // ---------- 绑定：通用 ----------
      var nameEl = D.$('#setUserName', el);
      nameEl.addEventListener('change', async function () {
        await window.ami.invoke('settings:set', { userName: nameEl.value.trim() });
        D.toast('已保存', 'ok', 1200);
      });
      var anEl = D.$('#setAssistantName', el);
      if (anEl)
        anEl.addEventListener('change', async function () {
          var v = (anEl.value || '').trim().slice(0, 12) || '阿秘';
          anEl.value = v;
          var r = await window.ami.invoke('settings:set', { assistantName: v });
          if (r && r.ok === false) {
            D.toast('保存失败：' + (r.error || '未知错误'), 'warn', 2600);
            return;
          }
          try {
            await App.refreshBase();
          } catch (e) {}
          D.toast(v === '阿秘' ? '已恢复称呼「阿秘」' : '已保存，以后就叫它「' + v + '」', 'ok', 1800);
        });
      var launchEl = D.$('#setAutoLaunch', el);
      launchEl.addEventListener('change', async function () {
        await window.ami.invoke('settings:set', { autoLaunch: launchEl.checked });
        D.toast('已保存', 'ok', 1200);
      });
      var scEl = D.$('#setShortcut', el);
      scEl.addEventListener('change', async function () {
        var v = scEl.value.trim();
        if (!v) {
          D.toast('快捷键不能为空', 'warn');
          scEl.value = (App.state.settings && App.state.settings.shortcut) || '';
          return;
        }
        var r = await window.ami.invoke('settings:set', { shortcut: v });
        if (r && r.shortcutOk === false) {
          D.toast('这个快捷键可能已被其他程序占用，未能生效，请换一个', 'warn', 3600);
        } else {
          D.toast('快捷键已生效', 'ok', 1500);
        }
      });
      var remindEl = D.$('#setRemind', el);
      remindEl.addEventListener('change', async function () {
        await window.ami.invoke('settings:set', { remindBefore: Number(remindEl.value) });
        D.toast('已保存', 'ok', 1200);
      });
      var btEl = D.$('#setBriefTime', el);
      btEl.addEventListener('change', async function () {
        if (!btEl.value) return;
        await window.ami.invoke('settings:set', { briefTime: btEl.value });
        D.toast('已保存', 'ok', 1200);
      });
      var memEl = D.$('#setAutoMemory', el);
      memEl.addEventListener('change', async function () {
        await window.ami.invoke('settings:set', { autoMemory: memEl.checked });
        D.toast('已保存', 'ok', 1200);
      });

      // ---------- 绑定：消息发送时间戳（v1.5.0） ----------
      var msgShowEl = D.$('#setMsgTimeShow', el);
      var msgHideEl = D.$('#setMsgTimeHide', el);
      var msgForceEl = D.$('#setMsgTimeForce', el);
      var msgErrEl = D.$('#msgTimeError', el);
      function toggleMsgTimeUi(on) {
        ['#rowMsgTimeHide', '#rowMsgTimeForce', '#msgTimeRuleNote'].forEach(function (sel) {
          var node = D.$(sel, el);
          if (node) node.hidden = !on;
        });
        if (msgErrEl) {
          msgErrEl.hidden = true;
          msgErrEl.textContent = '';
        }
      }
      function setMsgTimeError(text) {
        if (msgErrEl) {
          msgErrEl.textContent = text || '';
          msgErrEl.hidden = !text;
        }
        if (text) D.toast(text, 'warn', 3600);
      }
      async function saveMsgTimeParams() {
        if (!msgHideEl || !msgForceEl) return;
        var a = Number(msgHideEl.value);
        var b = Number(msgForceEl.value);
        var err = '';
        if (!isFinite(a) || Math.round(a) !== a || a < 0 || a > 10) {
          err = '无法保存：短间隔隐藏阈值（A）需为 0–10 的整数分钟。';
        } else if (!isFinite(b) || Math.round(b) !== b || b < 1 || b > 60) {
          err = '无法保存：强制显示上限（B）需为 1–60 的整数分钟。';
        } else if (!(b > a)) {
          err = '无法保存：强制显示上限（B = ' + b + ' 分钟）必须大于短间隔隐藏阈值（A = ' + a + ' 分钟），请调整后再试。';
        }
        if (err) {
          setMsgTimeError(err);
          return;
        }
        setMsgTimeError('');
        var r = null;
        try {
          r = await window.ami.invoke('settings:set', { msgTimeHideMin: a, msgTimeForceMin: b });
        } catch (e) {
          r = { ok: false, error: String((e && e.message) || e) };
        }
        if (!r || r.ok === false) {
          setMsgTimeError('保存失败：' + ((r && r.error) || '未知错误'));
          return;
        }
        try {
          await App.refreshBase();
        } catch (e) {}
        var aText = a === 0 ? '短间隔隐藏已关闭' : '距上一条消息 ≤ ' + a + ' 分钟时隐藏';
        D.toast('已保存：' + aText + '，距上一条已显示时间戳 > ' + b + ' 分钟强制显示', 'ok', 2800);
      }
      if (msgShowEl)
        msgShowEl.addEventListener('change', async function () {
          var on = !!msgShowEl.checked;
          var r = null;
          try {
            r = await window.ami.invoke('settings:set', { msgTimeShow: on });
          } catch (e) {
            r = { ok: false, error: String((e && e.message) || e) };
          }
          if (!r || r.ok === false) {
            msgShowEl.checked = !on;
            D.toast('保存失败：' + ((r && r.error) || '未知错误'), 'warn', 3000);
            return;
          }
          toggleMsgTimeUi(on);
          try {
            await App.refreshBase();
          } catch (e) {}
          D.toast(on ? '已开启消息发送时间，按下方规则显示' : '已关闭消息发送时间，时间戳全部隐藏', 'ok', 2200);
        });
      if (msgHideEl) msgHideEl.addEventListener('change', saveMsgTimeParams);
      if (msgForceEl) msgForceEl.addEventListener('change', saveMsgTimeParams);

      // ---------- 绑定：腾讯会议（v1.6.0） ----------
      var tmInput = D.$('#tmTokenInput', el);
      var tmSaveBtn = D.$('#btnTmSave', el);
      var tmTestBtn = D.$('#btnTmTest', el);
      var tmHelpBtn = D.$('#btnTmHelp', el);
      var tmClearBtn = D.$('#btnTmClear', el);
      var tmMsgEl = D.$('#tmMsg', el);
      var tmPillEl = D.$('#tmPill', el);
      var tmLastEl = D.$('#tmLastTest', el);
      var tmCfg = tmCfgInit;
      var tmBroken = tmBrokenInit;
      var tmBusy = false;

      function tmSyncButtons() {
        if (tmInput) tmInput.disabled = tmBusy;
        if (tmSaveBtn) tmSaveBtn.disabled = tmBusy;
        if (tmTestBtn) tmTestBtn.disabled = tmBusy;
        if (tmClearBtn) tmClearBtn.disabled = tmBusy || !tmCfg;
      }

      function tmSetMsg(text, kind) {
        if (!tmMsgEl) return;
        tmMsgEl.textContent = text || '';
        tmMsgEl.className = 'tm-msg' + (kind ? ' ' + kind : '');
        tmMsgEl.hidden = !text;
      }

      function tmApplyState(r) {
        if (!r) return;
        if (typeof r.configured === 'boolean') tmCfg = r.configured;
        if (typeof r.broken === 'boolean') tmBroken = r.broken;
        if (tmPillEl) {
          tmPillEl.textContent = tmCfg ? '已配置' : tmBroken ? '需重新填写' : '未配置';
          tmPillEl.className = 'tm-pill ' + (tmCfg ? 'ok' : tmBroken ? 'warn' : '');
        }
        if (tmInput) tmInput.placeholder = tmCfg ? '留空不修改；粘贴新 Token 可替换' : '粘贴腾讯会议 Token';
        if (tmLastEl) {
          var lt = r.lastTest || null;
          if (lt && lt.message) {
            var when = tmFmtTime(lt.at);
            tmLastEl.textContent = (when ? when + ' · ' : '') + lt.message;
            tmLastEl.className = 'tm-last-test ' + (lt.ok ? 'ok' : 'err');
          } else if (tmCfg && r.savedAt) {
            tmLastEl.textContent = tmFmtTime(r.savedAt) + ' 已保存';
            tmLastEl.className = 'tm-last-test';
          } else {
            tmLastEl.textContent = '尚未测试';
            tmLastEl.className = 'tm-last-test';
          }
        }
        tmSyncButtons();
      }

      async function tmRun(btn, busyHtml, fn) {
        if (tmBusy) return;
        tmBusy = true;
        tmSyncButtons();
        var oldHtml = btn ? btn.innerHTML : '';
        if (btn) btn.innerHTML = busyHtml;
        try {
          await fn();
        } finally {
          tmBusy = false;
          if (btn && btn.isConnected) btn.innerHTML = oldHtml;
          tmSyncButtons();
        }
      }

      if (tmSaveBtn)
        tmSaveBtn.addEventListener('click', async function () {
          if (tmBusy) return;
          var token = tmInput ? String(tmInput.value || '').trim() : '';
          if (!token) {
            tmSetMsg('请先粘贴腾讯会议 Token，再点「测试并保存」。', 'err');
            D.toast('请先粘贴 Token', 'warn', 2200);
            if (tmInput) tmInput.focus();
            return;
          }
          await tmRun(tmSaveBtn, '测试并保存中…', async function () {
            tmSetMsg('正在连接腾讯会议测试 Token，请稍候…', 'info');
            var r;
            try {
              r = await window.ami.invoke('tencentMeeting:saveToken', { token: token });
            } catch (e) {
              r = { ok: false, error: String((e && e.message) || e) };
            }
            tmApplyState(r);
            if (r && r.ok) {
              if (tmInput) tmInput.value = '';
              tmSetMsg('连接正常，Token 已用系统加密保存。现在可以在联系人的「会议邀请」里点「自动新建腾讯会议」。', 'ok');
              D.toast('腾讯会议已接入', 'ok', 2400);
            } else {
              var msg = (r && r.error) || '保存失败';
              tmSetMsg('保存失败：' + msg, 'err');
              D.toast('保存失败：' + msg, 'warn', 3600);
            }
          });
        });

      if (tmTestBtn)
        tmTestBtn.addEventListener('click', async function () {
          if (tmBusy) return;
          var entered = tmInput ? String(tmInput.value || '').trim() : '';
          await tmRun(tmTestBtn, '测试中…', async function () {
            tmSetMsg('正在连接腾讯会议，请稍候…', 'info');
            var r;
            try {
              r = await window.ami.invoke('tencentMeeting:test', entered ? { token: entered } : {});
            } catch (e) {
              r = { ok: false, error: String((e && e.message) || e) };
            }
            tmApplyState(r);
            if (r && r.ok) {
              tmSetMsg(
                entered
                  ? '连接正常（测试的是输入框里的 Token，尚未保存；需要时点「测试并保存」）。'
                  : '连接正常，已保存的 Token 可用。',
                'ok'
              );
              D.toast('连接正常', 'ok', 1800);
            } else {
              tmSetMsg('连接失败：' + ((r && r.error) || '未知错误'), 'err');
              D.toast('连接失败', 'warn', 3000);
            }
          });
        });

      if (tmHelpBtn)
        tmHelpBtn.addEventListener('click', function () {
          window.ami.invoke('shell:open', { url: 'https://meeting.tencent.com/ai-skill' });
        });

      if (tmClearBtn)
        tmClearBtn.addEventListener('click', async function () {
          if (tmBusy || !tmCfg) return;
          var ok = await D.confirmBox({
            title: '清除腾讯会议 Token',
            text: '清除后阿秘无法自动新建腾讯会议；会议邀请里仍可用个人会议号、剪贴板识别或手动填写。确定清除吗？',
            danger: true,
            okText: '清除'
          });
          if (!ok) return;
          await tmRun(tmClearBtn, '清除中…', async function () {
            var r;
            try {
              r = await window.ami.invoke('tencentMeeting:clear');
            } catch (e) {
              r = { ok: false, error: String((e && e.message) || e) };
            }
            tmApplyState(r);
            if (r && r.ok) {
              if (tmInput) tmInput.value = '';
              tmSetMsg('已清除本机保存的腾讯会议 Token。', 'ok');
              D.toast('已清除 Token', 'ok', 1800);
            } else {
              tmSetMsg('清除失败：' + ((r && r.error) || '未知错误'), 'err');
              D.toast('清除失败', 'warn', 3000);
            }
          });
        });

      if (tmInput)
        tmInput.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            if (tmSaveBtn && !tmSaveBtn.disabled) tmSaveBtn.click();
          }
        });
      tmSyncButtons();

      // ---------- 绑定：腾讯会议个人会议号（v1.7.0） ----------
      var tmPersonalInput = D.$('#tmPersonalInput', el);
      var tmPersonalSaveBtn = D.$('#btnTmPersonalSave', el);
      var tmPersonalClearBtn = D.$('#btnTmPersonalClear', el);
      var tmPersonalPreviewEl = D.$('#tmPersonalPreview', el);
      var tmPersonalMsgEl = D.$('#tmPersonalMsg', el);
      var tmPersonalBusy = false;
      var tmPersonalCodeSaved = tmPersonalInit;

      function tmPersonalSync() {
        if (tmPersonalInput) tmPersonalInput.disabled = tmPersonalBusy;
        if (tmPersonalSaveBtn) tmPersonalSaveBtn.disabled = tmPersonalBusy;
        if (tmPersonalClearBtn) tmPersonalClearBtn.disabled = tmPersonalBusy || !tmPersonalCodeSaved;
      }

      function tmPersonalSetMsg(text, kind) {
        if (!tmPersonalMsgEl) return;
        tmPersonalMsgEl.textContent = text || '';
        tmPersonalMsgEl.className = 'tm-msg' + (kind ? ' ' + kind : '');
        tmPersonalMsgEl.hidden = !text;
      }

      function tmPersonalRenderPreview(code) {
        if (!tmPersonalPreviewEl) return;
        tmPersonalPreviewEl.textContent = code ? '固定入会链接：https://meeting.tencent.com/p/' + code : '尚未填写个人会议号。';
      }

      async function tmPersonalSave(clear) {
        if (tmPersonalBusy) return;
        var raw = clear ? '' : String(tmPersonalInput ? tmPersonalInput.value : '').trim();
        if (!clear && !raw) {
          tmPersonalSetMsg('请先填写 10 位个人会议号，再点「保存会议号」。', 'err');
          D.toast('请先填写个人会议号', 'warn', 2200);
          if (tmPersonalInput) tmPersonalInput.focus();
          return;
        }
        tmPersonalBusy = true;
        tmPersonalSync();
        tmPersonalSetMsg(clear ? '正在清除个人会议号…' : '正在保存个人会议号…', 'info');
        var r = null;
        try {
          r = await window.ami.invoke('settings:set', { tencentPersonalMeeting: raw });
        } catch (e) {
          r = { ok: false, error: String((e && e.message) || e) };
        }
        tmPersonalBusy = false;
        if (!r || r.ok === false) {
          var msg = (r && r.error) || '未知错误';
          tmPersonalSetMsg('保存失败：' + msg, 'err');
          D.toast('保存失败：' + msg, 'warn', 3400);
          tmPersonalSync();
          return;
        }
        var saved = String((r.settings && r.settings.tencentPersonalMeeting) || '');
        if (!/^\d{10}$/.test(saved)) saved = '';
        tmPersonalCodeSaved = saved;
        if (tmPersonalInput) tmPersonalInput.value = saved ? tmFmtPersonal(saved) : '';
        tmPersonalRenderPreview(saved);
        tmPersonalSetMsg(clear ? '已清除个人会议号，会议邀请里不再显示「我的腾讯会议」。' : '已保存个人会议号；会议邀请里可直接点「我的腾讯会议」一键填入。', 'ok');
        tmPersonalSync();
        try {
          await App.refreshBase();
        } catch (e) {}
        D.toast(clear ? '已清除个人会议号' : '个人会议号已保存', 'ok', 2200);
      }

      if (tmPersonalSaveBtn) tmPersonalSaveBtn.addEventListener('click', function () { tmPersonalSave(false); });
      if (tmPersonalClearBtn) tmPersonalClearBtn.addEventListener('click', function () { tmPersonalSave(true); });
      if (tmPersonalInput)
        tmPersonalInput.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            if (tmPersonalSaveBtn && !tmPersonalSaveBtn.disabled) tmPersonalSaveBtn.click();
          }
        });
      tmPersonalSync();

      // ---------- 绑定：语义检索（v1.3.0） ----------
      var semProvEl = D.$('#setSemProvider', el);
      if (semProvEl)
        semProvEl.addEventListener('change', async function () {
          var v = semProvEl.value || '';
          // 切换服务商时清空原嵌入模型，避免沿用上一家的模型名
          await window.ami.invoke('settings:set', { semantic: { providerId: v, model: '' } });
          D.toast(v ? '已保存嵌入服务商；请选择嵌入模型并重建索引' : '已关闭语义检索（只用关键词检索）', 'ok', 1800);
        });
      var semModelEl = D.$('#setSemModel', el);
      var semModelCustom = D.$('#setSemModelCustom', el);
      async function saveSemModel(v) {
        await window.ami.invoke('settings:set', { semantic: { model: v } });
        D.toast(v ? '已保存嵌入模型；如更换了模型请重建索引' : '已清空嵌入模型，语义检索不会启用', 'ok', 1900);
      }
      if (semModelEl)
        semModelEl.addEventListener('change', async function () {
          if ((semModelEl.value || '') === '__custom__') {
            if (semModelCustom) {
              if (!semModelCustom.value.trim() && semCfg.model) semModelCustom.value = semCfg.model;
              semModelCustom.style.display = '';
              semModelCustom.focus();
            }
            return;
          }
          var v = (semModelEl.value || '').trim();
          if (semModelCustom) {
            semModelCustom.value = v;
            semModelCustom.style.display = 'none';
          }
          await saveSemModel(v);
        });
      if (semModelCustom)
        semModelCustom.addEventListener('change', async function () {
          var v = (semModelCustom.value || '').trim();
          semModelCustom.value = v;
          await saveSemModel(v);
        });
      var semRebuildBtn = D.$('#btnSemRebuild', el);
      if (semRebuildBtn)
        semRebuildBtn.addEventListener('click', async function () {
          var prog = D.$('#semProgress', el);
          semRebuildBtn.disabled = true;
          semRebuildBtn.textContent = '重建中…';
          if (prog) prog.textContent = '正在生成向量（首次索引需要调用嵌入接口，请稍候）…';
          var off = window.ami.on('semantic:progress', function (p) {
            if (prog && p) prog.textContent = '正在生成向量：' + p.done + ' / ' + p.total + ' 个文本块';
          });
          var r;
          try {
            r = await window.ami.invoke('semantic:rebuild');
          } catch (e) {
            r = { ok: false, error: String((e && e.message) || e) };
          }
          if (off) {
            try {
              off();
            } catch (e) {}
          }
          if (!r || !r.ok) {
            var msg = (r && r.error) || '重建索引失败';
            if (prog) prog.textContent = '重建失败：' + msg;
            D.toast(msg, 'warn', 3600);
            semRebuildBtn.disabled = false;
            semRebuildBtn.innerHTML = icon('refresh', 14) + ' 重建索引';
            return;
          }
          D.toast('语义索引已建立：' + r.records + ' 条资料 / ' + r.chunks + ' 个文本块', 'ok', 2400);
          try {
            await App.refreshBase();
          } catch (e) {}
          await AMI.views.settings.render(el);
        });
      var semClearBtn = D.$('#btnSemClear', el);
      if (semClearBtn)
        semClearBtn.addEventListener('click', async function () {
          var ok = await D.confirmBox({
            title: '清除语义索引',
            text: '只会删除本地缓存的语义索引（semantic-index.json），不会删除任何文书、纪要、记忆或对话；清除后搜索会退回关键词检索，随时可重新建立。',
            okText: '清除索引'
          });
          if (!ok) return;
          var r = await window.ami.invoke('semantic:clear');
          if (r && r.ok) {
            D.toast('语义索引已清除', 'ok', 1600);
            try {
              await App.refreshBase();
            } catch (e) {}
            await AMI.views.settings.render(el);
          } else {
            D.toast((r && r.error) || '清除失败', 'warn');
          }
        });

      // ---------- 绑定：本地 OCR 兜底（v1.3.0；v1.9.0 增加识别语言） ----------
      var ocrModeEl = D.$('#setOcrMode', el);
      if (ocrModeEl)
        ocrModeEl.addEventListener('change', async function () {
          await window.ami.invoke('settings:set', { ocr: { mode: ocrModeEl.value } });
          D.toast('已保存图片识别策略', 'ok', 1400);
        });
      var ocrLangEl = D.$('#setOcrLang', el);
      if (ocrLangEl)
        ocrLangEl.addEventListener('change', async function () {
          var ocrRes = await window.ami.invoke('settings:set', { ocr: { lang: ocrLangEl.value } });
          if (ocrRes && ocrRes.ok === false) D.toast(ocrRes.error || '保存失败', 'warn');
          else D.toast('已保存本机 OCR 语言', 'ok', 1400);
        });

      // ---------- 绑定：语音转文字 ----------
      var transProvEl = D.$('#setTransProvider', el);
      if (transProvEl)
        transProvEl.addEventListener('change', async function () {
          await window.ami.invoke('settings:set', { transcribe: { providerId: transProvEl.value || '' } });
          D.toast('已保存语音转写服务商', 'ok', 1400);
        });
      var transModelEl = D.$('#setTransModel', el);
      if (transModelEl)
        transModelEl.addEventListener('change', async function () {
          var v = (transModelEl.value || '').trim() || 'whisper-1';
          transModelEl.value = v;
          await window.ami.invoke('settings:set', { transcribe: { model: v } });
          D.toast('已保存转写模型：' + v, 'ok', 1400);
        });

      // ---------- 绑定：数据 ----------
      D.$('#btnOpenDir', el).addEventListener('click', function () {
        window.ami.invoke('app:openDataDir');
      });
      var changeDirBtn = D.$('#btnChangeDir', el);
      if (changeDirBtn)
        changeDirBtn.addEventListener('click', async function () {
          changeDirBtn.disabled = true;
          var pick;
          try {
            pick = await window.ami.invoke('dataDir:pick');
          } catch (e) {
            pick = { ok: false, error: String((e && e.message) || e) };
          }
          changeDirBtn.disabled = false;
          if (!pick || !pick.ok) {
            if (pick && !pick.canceled && pick.error) D.toast('选择目录失败：' + pick.error, 'warn', 3200);
            return;
          }
          var target = pick.dir || '';
          if (!target) return;
          var sure = await D.confirmBox({
            title: '更改数据目录',
            text:
              '会把当前数据目录（' +
              (info.dataDir || '') +
              '）里的业务数据（设置、服务商、日程、待办、文书、纪要、记忆、联系人、对话）完整复制到：\n' +
              target +
              '\n\n复制后逐文件校验 SHA-256，校验全部通过才切换并自动重启阿秘；运行缓存（runtime）不迁移。' +
              (info.dataDirIsCustom
                ? '原自定义目录里的数据不会删除，会保留作回退副本、不再更新，可在设置里用「清理旧备份」清理。'
                : '原默认目录里的旧数据会整理成「旧数据备份-时间戳」保留作回退副本，不会自动删除，可在设置里用「清理旧备份」清理。'),
            okText: '开始迁移并重启',
          });
          if (!sure) return;
          changeDirBtn.disabled = true;
          changeDirBtn.textContent = '正在复制并校验…';
          var res;
          try {
            res = await window.ami.invoke('dataDir:change', { dir: target });
          } catch (e) {
            res = { ok: false, error: String((e && e.message) || e) };
          }
          if (res && res.ok) {
            D.toast('迁移完成，正在重启阿秘…', 'ok', 2200);
            setTimeout(function () {
              window.ami.invoke('app:relaunch');
            }, 800);
          } else {
            changeDirBtn.disabled = false;
            changeDirBtn.innerHTML = icon('edit', 14) + ' 更改目录…';
            D.toast('无法更改：' + ((res && res.error) || '未知错误'), 'warn', 4400);
          }
        });
      var resetDirBtn = D.$('#btnResetDir', el);
      if (resetDirBtn)
        resetDirBtn.addEventListener('click', async function () {
          var sure = await D.confirmBox({
            title: '恢复默认数据目录',
            text:
              '会把当前自定义目录（' +
              (info.dataDir || '') +
              '）的业务数据复制回默认目录（' +
              (info.defaultDataDir || '') +
              '），逐文件校验通过后自动重启；自定义目录里的原文件不会删除，会保留作回退副本、不再更新，可在设置里用「清理旧备份」清理；运行缓存（runtime）不迁移。确定恢复吗？',
            okText: '恢复并重启',
          });
          if (!sure) return;
          resetDirBtn.disabled = true;
          resetDirBtn.textContent = '正在恢复…';
          var res;
          try {
            res = await window.ami.invoke('dataDir:resetDefault');
          } catch (e) {
            res = { ok: false, error: String((e && e.message) || e) };
          }
          if (res && res.ok) {
            D.toast('已恢复默认目录，正在重启阿秘…', 'ok', 2200);
            setTimeout(function () {
              window.ami.invoke('app:relaunch');
            }, 800);
          } else {
            resetDirBtn.disabled = false;
            resetDirBtn.innerHTML = icon('restore', 14) + ' 恢复默认';
            D.toast('恢复失败：' + ((res && res.error) || '未知错误'), 'warn', 4200);
          }
        });
      var cleanBackupsBtn = D.$('#btnCleanBackups', el);
      if (cleanBackupsBtn)
        cleanBackupsBtn.addEventListener('click', async function () {
          var infoRes;
          try {
            infoRes = await window.ami.invoke('dataDir:cleanupInfo');
          } catch (e) {
            infoRes = { ok: false, error: String((e && e.message) || e) };
          }
          if (!infoRes || !infoRes.ok) {
            D.toast('读取清理信息失败：' + ((infoRes && infoRes.error) || '未知错误'), 'warn', 3200);
            return;
          }
          var b = infoRes.backups || { count: 0, bytes: 0, items: [] };
          var oc = infoRes.oldCopies || { count: 0, bytes: 0, items: [] };
          if (!b.count && !oc.count) {
            D.toast('没有可清理的旧备份', 'ok', 2000);
            return;
          }
          var lines = [];
          if (b.count) lines.push('· 默认目录里的旧数据备份 ' + b.count + ' 份，约 ' + fmtSize(b.bytes));
          if (oc.count) {
            lines.push('· 旧自定义目录回退副本 ' + oc.count + ' 个，约 ' + fmtSize(oc.bytes));
            oc.items.slice(0, 4).forEach(function (x) {
              lines.push('    ' + x.path);
            });
            if (oc.count > 4) lines.push('    …等共 ' + oc.count + ' 个');
          }
          var sure = await D.confirmBox({
            title: '清理旧备份',
            text:
              '将永久删除以下回退副本（只删阿秘自己的数据文件，旧目录里你自己放的其它文件会保留；当前正在使用的数据不受影响）：\n' +
              lines.join('\n') +
              '\n\n确定清理吗？',
            danger: true,
            okText: '永久清理',
          });
          if (!sure) return;
          cleanBackupsBtn.disabled = true;
          var res;
          try {
            res = await window.ami.invoke('dataDir:cleanBackups');
          } catch (e) {
            res = { ok: false, error: String((e && e.message) || e) };
          }
          cleanBackupsBtn.disabled = false;
          if (res && res.ok) {
            D.toast('已清理旧备份，释放 ' + fmtSize(res.freedBytes || 0), 'ok', 2400);
          } else {
            D.toast(
              '清理旧备份未完成：' + (((res && res.errors && res.errors[0]) || (res && res.error)) || '未知错误'),
              'warn',
              4400
            );
          }
        });
      var cleanCacheBtn = D.$('#btnCleanCache', el);
      if (cleanCacheBtn)
        cleanCacheBtn.addEventListener('click', async function () {
          var infoRes;
          try {
            infoRes = await window.ami.invoke('dataDir:cleanupInfo');
          } catch (e) {
            infoRes = { ok: false, error: String((e && e.message) || e) };
          }
          if (!infoRes || !infoRes.ok) {
            D.toast('读取清理信息失败：' + ((infoRes && infoRes.error) || '未知错误'), 'warn', 3200);
            return;
          }
          var lc = infoRes.legacyCache || { count: 0, bytes: 0, items: [] };
          var rt = infoRes.runtime || { bytes: 0, exists: false };
          if (!lc.count && !(rt.bytes > 0)) {
            D.toast('没有可清理的旧缓存', 'ok', 2000);
            return;
          }
          var lines = [];
          if (lc.count) lines.push('· 默认目录里的旧版运行残留 ' + lc.count + ' 项，约 ' + fmtSize(lc.bytes));
          if (rt.bytes > 0)
            lines.push('· 当前运行缓存 runtime，约 ' + fmtSize(rt.bytes) + '（正在使用，清理后会自动重启阿秘）');
          var sure = await D.confirmBox({
            title: '清理旧缓存',
            text:
              '只删除运行缓存（界面缓存、Local Storage 等），不动设置、API Key、日程、待办、文书、纪要、记忆、对话和旧备份；清理当前运行缓存后阿秘会自动重启，首次打开稍慢属于正常现象。\n' +
              lines.join('\n') +
              '\n\n确定清理吗？',
            okText: '清理并重启',
          });
          if (!sure) return;
          cleanCacheBtn.disabled = true;
          var res;
          try {
            res = await window.ami.invoke('dataDir:cleanCache');
          } catch (e) {
            res = { ok: false, error: String((e && e.message) || e) };
          }
          if (res && res.ok) {
            if (res.restart) {
              D.toast('已清理旧缓存，正在重启阿秘…', 'ok', 2200);
              setTimeout(function () {
                window.ami.invoke('app:relaunch');
              }, 800);
            } else {
              cleanCacheBtn.disabled = false;
              var errs = res.legacyErrors || [];
              D.toast(
                '已清理旧缓存，释放 ' + fmtSize(res.legacyBytes || 0) + (errs.length ? '（部分未能清理：' + errs[0] + '）' : ''),
                errs.length ? 'warn' : 'ok',
                errs.length ? 3600 : 2400
              );
            }
          } else {
            cleanCacheBtn.disabled = false;
            D.toast('清理旧缓存失败：' + ((res && res.error) || '未知错误'), 'warn', 3800);
          }
        });
      D.$('#btnExport', el).addEventListener('click', async function () {
        var r = await window.ami.invoke('backup:export');
        if (r && r.ok) D.toast('备份已导出', 'ok', 2000);
        else if (r && !r.canceled) D.toast('导出失败：' + (r.error || '未知错误'), 'warn', 3200);
      });
      D.$('#btnImport', el).addEventListener('click', async function () {
        var ok = await D.confirmBox({
          title: '导入备份',
          text: '导入会用备份内容覆盖当前所有数据（设置、服务商、日程、待办、文书、纪要、记忆、联系人、对话），确定继续吗？',
          danger: true,
          okText: '选择备份文件'
        });
        if (!ok) return;
        var r = await window.ami.invoke('backup:import');
        if (r && r.ok) {
          if (r.rekeyProviders && r.rekeyProviders.length) {
            D.toast('已导入备份；以下服务商需重新填写 API Key：' + r.rekeyProviders.join('、'), 'warn', 5600);
          } else {
            D.toast('已导入备份', 'ok', 2000);
          }
          App.go('settings');
        } else if (r && !r.canceled) {
          D.toast('导入失败：' + (r.error || '未知错误'), 'warn', 3400);
        }
      });

      // 从会议邀请弹窗的「去设置」跳转到腾讯会议区块
      if (payload && payload.section === 'tencentMeeting') {
        setTimeout(function () {
          var sec = el.querySelector('#secTencentMeeting');
          if (!sec) return;
          try {
            sec.scrollIntoView({ behavior: 'auto', block: 'start' });
          } catch (e) {
            try {
              sec.scrollIntoView();
            } catch (e2) {}
          }
          var h2 = sec.querySelector('h2');
          if (h2) {
            h2.classList.add('m-dir-hit');
            setTimeout(function () {
              try {
                h2.classList.remove('m-dir-hit');
              } catch (e) {}
            }, 2200);
          }
        }, 180);
      }
    }
  };
})();