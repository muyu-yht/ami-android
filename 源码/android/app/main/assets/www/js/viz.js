/* 阿秘 · 可视化与导出工具箱：思维导图 / 图表 / 文档导出（纯本地渲染，无第三方依赖） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  var PALETTE = ['#B5432A', '#2F6F5E', '#B08D4C', '#4A5A7A', '#7A4E6E', '#6B6459'];
  var PAPER = '#FBF8F1';
  var INK = '#2B2A26';
  var MUTED = '#6B6459';
  var LINE = '#D9D1C2';
  var FONT = 'Microsoft YaHei, PingFang SC, Noto Sans SC, sans-serif';
  var MD_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/;

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function approxTextWidth(text, fs) {
    var w = 0;
    var s = String(text == null ? '' : text);
    for (var i = 0; i < s.length; i++) {
      var code = s.charCodeAt(i);
      if (code > 255) w += fs * 1.0;
      else if (/[ilI.,:;|!'\[\] ]/.test(s.charAt(i))) w += fs * 0.34;
      else if (/[mwMW]/.test(s.charAt(i))) w += fs * 0.82;
      else w += fs * 0.56;
    }
    return w;
  }

  function truncateText(text, max) {
    var s = String(text == null ? '' : text)
      .replace(/\s+/g, ' ')
      .trim();
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  function cleanInline(text) {
    return String(text == null ? '' : text)
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ============================================================
  // 一、思维导图
  // ============================================================

  function mmFont(depth) {
    return depth === 0 ? 16 : depth === 1 ? 13.5 : depth === 2 ? 12.5 : 11.5;
  }
  function mmPadX(depth) {
    return depth === 0 ? 18 : depth === 1 ? 13 : 11;
  }
  function mmHeight(depth) {
    return depth === 0 ? 44 : depth === 1 ? 32 : 28;
  }
  function mmWidth(node, depth) {
    var fs = mmFont(depth);
    return Math.max(depth === 0 ? 96 : 64, Math.ceil(approxTextWidth(node.text, fs) + mmPadX(depth) * 2));
  }

  /** 把模型 / 本地生成的任意大纲清洗成受控树：≤4 层、每层节点 ≤10、总节点 ≤48、每节点 ≤24 字 */
  function normalizeOutline(raw, fallbackTitle) {
    var total = 0;
    function norm(node, depth) {
      if (node == null) return null;
      var text =
        typeof node === 'string'
          ? node
          : node.text != null
          ? node.text
          : node.title != null
          ? node.title
          : node.name != null
          ? node.name
          : '';
      text = truncateText(cleanInline(text), depth === 0 ? 20 : 24);
      if (!text) return null;
      total++;
      var out = { text: text, children: [] };
      var kids = Array.isArray(node) ? node : Array.isArray(node.children) ? node.children : [];
      if (depth < 3) {
        for (var i = 0; i < kids.length && out.children.length < 10 && total < 48; i++) {
          var c = norm(kids[i], depth + 1);
          if (c) out.children.push(c);
        }
      }
      return out;
    }
    var obj = raw;
    if (Array.isArray(raw)) obj = { title: fallbackTitle || '要点', children: raw };
    if (!obj || typeof obj !== 'object') {
      obj = { title: fallbackTitle || cleanInline(raw) || '思维导图', children: [] };
    }
    var rootText = truncateText(cleanInline(obj.title != null ? obj.title : obj.text != null ? obj.text : fallbackTitle || '思维导图'), 20);
    var root = norm({ text: rootText || fallbackTitle || '思维导图', children: obj.children || [] }, 0);
    return root;
  }

  /** 本地兜底：从 Markdown / 纯文本结构里提取大纲（不依赖模型） */
  function outlineFromMarkdown(text, fallbackTitle) {
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var root = { text: cleanInline(fallbackTitle) || '要点', children: [] };
    var stack = [{ level: 1, node: root }];
    var titleSet = false;
    var inCode = false;
    var plain = [];

    function pushNode(level, label) {
      var txt = truncateText(cleanInline(label), 26);
      if (!txt) return;
      while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
      var parent = stack[stack.length - 1].node;
      if (parent.children.length >= 10) return;
      var node = { text: txt, children: [] };
      parent.children.push(node);
      stack.push({ level: level, node: node });
    }

    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      var line = raw.trim();
      if (/^```/.test(line)) {
        inCode = !inCode;
        continue;
      }
      if (inCode || !line) continue;
      if (MD_SEP.test(line)) continue;
      if (line.indexOf('|') >= 0 && i + 1 < lines.length && MD_SEP.test(lines[i + 1])) {
        // 跳过表格块
        while (i + 1 < lines.length && lines[i + 1].trim() && lines[i + 1].indexOf('|') >= 0) i++;
        continue;
      }
      var m = line.match(/^(#{1,4})\s+(.*)$/);
      if (m) {
        var lv = m[1].length;
        var t = cleanInline(m[2]);
        if (!t) continue;
        if (lv === 1 && !titleSet && root.children.length === 0) {
          root.text = truncateText(t, 20) || root.text;
          titleSet = true;
          stack = [{ level: 1, node: root }];
        } else {
          var target = lv <= 1 ? 2 : lv;
          pushNode(target, t);
        }
        continue;
      }
      m = raw.match(/^(\s*)[-*+•·]\s+(.*)$/);
      if (m) {
        var indent = m[1].replace(/\t/g, '  ').length;
        pushNode(10 + Math.floor(indent / 2) * 2, m[2]);
        continue;
      }
      m = raw.match(/^(\s*)(\d+)[.、)]\s+(.*)$/);
      if (m) {
        var indent2 = m[1].replace(/\t/g, '  ').length;
        pushNode(10 + Math.floor(indent2 / 2) * 2, m[3]);
        continue;
      }
      if (/^>\s?/.test(line)) {
        plain.push(line.replace(/^>\s?/, ''));
        continue;
      }
      plain.push(line);
    }

    if (root.children.length === 0) {
      // 没有标题 / 列表：按句子切分
      var parts = src
        .replace(/[#*`>|]/g, ' ')
        .split(/[。；;！!？?\n]+/)
        .map(function (x) {
          return cleanInline(x);
        })
        .filter(function (x) {
          return x.length >= 4;
        });
      var picked = [];
      for (var k = 0; k < parts.length && picked.length < 6; k++) {
        var seg = truncateText(parts[k], 22);
        if (seg && picked.indexOf(seg) < 0) picked.push(seg);
      }
      if (!picked.length && src.trim()) picked.push(truncateText(cleanInline(src), 22) || '要点');
      picked.forEach(function (p) {
        root.children.push({ text: p, children: [] });
      });
    }
    return normalizeOutline({ title: root.text, children: root.children }, fallbackTitle || root.text);
  }

  /** 水平树布局（左侧根节点 → 右侧分支） */
  function layoutMindmap(root) {
    var nodes = [];
    var colW = {};
    var seq = 0;

    function measure(node, depth, colorIdx, parent, parentColor) {
      node._id = 'm' + seq++;
      node._depth = depth;
      node._parent = parent;
      node._color = depth === 0 ? -1 : depth === 1 ? colorIdx : parentColor;
      node._w = mmWidth(node, depth);
      node._h = mmHeight(depth);
      node._hasKids = !!(node.children && node.children.length);
      node._open = node._hasKids && !node._collapsed;
      colW[depth] = Math.max(colW[depth] || 0, node._w);
      nodes.push(node);
      if (node._open) {
        for (var i = 0; i < node.children.length; i++) {
          measure(node.children[i], depth + 1, i % PALETTE.length, node, node._color);
        }
      }
    }
    measure(root, 0, 0, null, -1);

    var maxDepth = 0;
    nodes.forEach(function (n) {
      if (n._depth > maxDepth) maxDepth = n._depth;
    });
    var colX = {};
    var x = 38;
    for (var d = 0; d <= maxDepth; d++) {
      colX[d] = x;
      x += (colW[d] || 80) + 54;
    }
    var width = Math.max(320, x - 54 + 38);
    var V_GAP = 12;
    var cursor = 30;

    function assign(node) {
      node._x = colX[node._depth];
      if (!node._open) {
        var top = cursor;
        cursor += node._h + V_GAP;
        node._cy = top + node._h / 2;
        node._top = top;
        return node._cy;
      }
      var ys = [];
      for (var i = 0; i < node.children.length; i++) ys.push(assign(node.children[i]));
      node._cy = (ys[0] + ys[ys.length - 1]) / 2;
      node._top = node._cy - node._h / 2;
      return node._cy;
    }
    assign(root);
    var height = Math.max(160, cursor - V_GAP + 30);

    var links = [];
    nodes.forEach(function (n) {
      if (n._parent && n._parent._open) links.push({ from: n._parent, to: n, color: PALETTE[(n._color + PALETTE.length) % PALETTE.length] });
    });
    return { nodes: nodes, links: links, width: width, height: height };
  }

  function mmInner(layout, interactive) {
    var html = '';
    layout.links.forEach(function (l) {
      var x1 = l.from._x + l.from._w;
      var y1 = l.from._cy;
      var x2 = l.to._x;
      var y2 = l.to._cy;
      var dx = Math.max(22, (x2 - x1) * 0.5);
      html +=
        '<path d="M ' +
        x1.toFixed(1) +
        ' ' +
        y1.toFixed(1) +
        ' C ' +
        (x1 + dx).toFixed(1) +
        ' ' +
        y1.toFixed(1) +
        ', ' +
        (x2 - dx).toFixed(1) +
        ' ' +
        y2.toFixed(1) +
        ', ' +
        x2.toFixed(1) +
        ' ' +
        y2.toFixed(1) +
        '" fill="none" stroke="' +
        l.color +
        '" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>';
    });
    layout.nodes.forEach(function (n) {
      var depth = n._depth;
      var fs = mmFont(depth);
      var isRoot = depth === 0;
      var color = isRoot ? INK : PALETTE[(n._color + PALETTE.length) % PALETTE.length];
      var fill = isRoot ? INK : '#FFFDF8';
      var textFill = isRoot ? '#F7F2E8' : INK;
      var x = n._x;
      var y = n._top;
      var w = n._w;
      var h = n._h;
      html +=
        '<g' +
        (interactive ? ' class="mm-node' + (n._hasKids ? ' has-kids' : '') + (n._collapsed ? ' is-collapsed' : '') + '" data-mm-id="' + n._id + '"' : '') +
        '>' +
        '<rect x="' +
        x +
        '" y="' +
        y.toFixed(1) +
        '" width="' +
        w +
        '" height="' +
        h +
        '" rx="' +
        (isRoot ? 12 : 9) +
        '" fill="' +
        fill +
        '" stroke="' +
        (isRoot ? '#1E1D1A' : color) +
        '" stroke-width="' +
        (isRoot ? 1 : 1.4) +
        '"' +
        (isRoot ? '' : ' stroke-opacity="0.72"') +
        '/>';
      if (isRoot) {
        html +=
          '<text x="' +
          (x + w / 2).toFixed(1) +
          '" y="' +
          n._cy.toFixed(1) +
          '" text-anchor="middle" dominant-baseline="central" font-family="' +
          FONT +
          '" font-size="' +
          fs +
          '" font-weight="700" fill="' +
          textFill +
          '">' +
          esc(n.text) +
          '</text>';
      } else {
        html +=
          '<text x="' +
          (x + mmPadX(depth)).toFixed(1) +
          '" y="' +
          n._cy.toFixed(1) +
          '" dominant-baseline="central" font-family="' +
          FONT +
          '" font-size="' +
          fs +
          '" font-weight="' +
          (depth === 1 ? 600 : 400) +
          '" fill="' +
          textFill +
          '">' +
          esc(n.text) +
          '</text>';
      }
      if (n._hasKids && n._collapsed) {
        var bx = x + w - 2;
        html +=
          '<circle cx="' +
          bx +
          '" cy="' +
          n._cy.toFixed(1) +
          '" r="8.5" fill="' +
          PAPER +
          '" stroke="' +
          color +
          '" stroke-width="1.4"/>' +
          '<text x="' +
          bx +
          '" y="' +
          (n._cy + 0.5).toFixed(1) +
          '" text-anchor="middle" dominant-baseline="central" font-family="' +
          FONT +
          '" font-size="12" font-weight="700" fill="' +
          color +
          '">+</text>';
      }
      html += '</g>';
    });
    return html;
  }

  function mindmapStandaloneSvg(root) {
    var layout = layoutMindmap(root);
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      layout.width +
      '" height="' +
      layout.height +
      '" viewBox="0 0 ' +
      layout.width +
      ' ' +
      layout.height +
      '">' +
      '<rect x="0" y="0" width="' +
      layout.width +
      '" height="' +
      layout.height +
      '" fill="' +
      PAPER +
      '"/>' +
      mmInner(layout, false) +
      '</svg>';
    return { svg: svg, width: layout.width, height: layout.height };
  }

  function outlineToMarkdown(root) {
    var lines = ['# ' + root.text, ''];
    function walk(node, depth) {
      (node.children || []).forEach(function (c) {
        lines.push(new Array(depth + 1).join('  ') + '- ' + c.text);
        walk(c, depth + 1);
      });
    }
    walk(root, 0);
    return lines.join('\n') + '\n';
  }

  function svgToPngDataUrl(svgStr, scale) {
    return new Promise(function (resolve, reject) {
      var m = String(svgStr).match(/<svg[^>]*width="(\d+(?:\.\d+)?)"[^>]*height="(\d+(?:\.\d+)?)"/);
      var w = m ? Math.ceil(Number(m[1])) : 800;
      var h = m ? Math.ceil(Number(m[2])) : 600;
      var s = scale || 2;
      var img = new Image();
      img.onload = function () {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = Math.round(w * s);
          canvas.height = Math.round(h * s);
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = PAPER;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        } catch (e) {
          reject(e);
        }
      };
      img.onerror = function () {
        reject(new Error('SVG 转 PNG 失败'));
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    });
  }

  function saveDataFile(payload) {
    return window.ami.invoke('file:saveData', payload).catch(function (e) {
      return { ok: false, error: String((e && e.message) || e) };
    });
  }

  function exportMime(format) {
    var f = String(format || '').toLowerCase();
    if (f === 'docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    if (f === 'pdf') return 'application/pdf';
    if (f === 'png') return 'image/png';
    if (f === 'svg') return 'image/svg+xml';
    if (f === 'md') return 'text/markdown';
    return 'text/plain';
  }

  /** 手机端导出成功后：提供「打开文件 / 分享文件」后续动作（依赖原生保存返回的 content:// URI）。 */
  function showSavedFileActions(res, opts) {
    opts = opts || {};
    if (!res || !res.ok) return false;
    var uri = String(res.uri || '');
    if (!uri || typeof window.amiMobileCall !== 'function') return false;
    var name = String(res.filePath || res.name || opts.name || '').split(/[\\/]/).pop() || (opts.title || '导出文件');
    var mime = opts.mime || exportMime(opts.format || '');
    var modal = D.showModal({
      title: opts.title || '导出完成',
      bodyHtml:
        '<div class="exp-wrap">' +
        '<div class="share-preview" style="white-space:normal;word-break:break-all;">' +
        esc(name) +
        '</div>' +
        '<div class="share-tip">文件已保存到你选择的位置。可以直接打开，或用其他应用分享。</div>' +
        '<div class="share-actions">' +
        '<button class="btn primary" id="expOpenFile" type="button">' +
        icon('file-text', 15) +
        ' 打开文件</button>' +
        '<button class="btn ghost" id="expShareFile" type="button">' +
        icon('send', 15) +
        ' 分享文件</button>' +
        '</div>' +
        '<div class="exp-status" id="expActStatus" hidden></div>' +
        '</div>',
      onMount: function (card) {
        var status = card.querySelector('#expActStatus');
        var setMsg = function (t) {
          if (!status) return;
          status.hidden = !t;
          status.textContent = t || '';
        };
        var openBtn = card.querySelector('#expOpenFile');
        var shareBtn = card.querySelector('#expShareFile');
        if (openBtn) {
          openBtn.addEventListener('click', async function () {
            if (openBtn.disabled) return;
            openBtn.disabled = true;
            setMsg('');
            var r = await window.amiMobileCall('openSavedFile', { uri: uri, mime: mime }, 30000).catch(function (e) {
              return { ok: false, error: String((e && e.message) || e) };
            });
            openBtn.disabled = false;
            if (!r || !r.ok) setMsg((r && r.error) || '没有找到可以打开此文件的应用，可改用「分享文件」');
          });
        }
        if (shareBtn) {
          shareBtn.addEventListener('click', async function () {
            if (shareBtn.disabled) return;
            shareBtn.disabled = true;
            setMsg('');
            var r = await window.amiMobileCall('shareSavedFile', { uri: uri, mime: mime, title: name }, 30000).catch(function (e) {
              return { ok: false, error: String((e && e.message) || e) };
            });
            shareBtn.disabled = false;
            if (!r || !r.ok) setMsg((r && r.error) || '暂时无法调起系统分享');
          });
        }
      },
    });
    void modal;
    return true;
  }

  var currentMindmap = null;

  async function exportMindmap(format, filePath) {
    if (!currentMindmap) return { ok: false, error: '未打开思维导图' };
    var root = currentMindmap.root;
    var res;
    try {
      if (format === 'md') {
        res = await saveDataFile({
          defaultName: '思维导图-' + root.text,
          ext: 'md',
          data: outlineToMarkdown(root),
          encoding: 'utf8',
          filePath: filePath,
        });
      } else if (format === 'svg') {
        var st = mindmapStandaloneSvg(root);
        res = await saveDataFile({
          defaultName: '思维导图-' + root.text,
          ext: 'svg',
          data: st.svg,
          encoding: 'utf8',
          filePath: filePath,
        });
      } else if (format === 'png') {
        var st2 = mindmapStandaloneSvg(root);
        var dataUrl = await svgToPngDataUrl(st2.svg, 2);
        res = await saveDataFile({
          defaultName: '思维导图-' + root.text,
          ext: 'png',
          data: dataUrl.replace(/^data:image\/png;base64,/, ''),
          encoding: 'base64',
          filePath: filePath,
        });
      } else {
        res = { ok: false, error: '不支持的导出格式' };
      }
    } catch (e) {
      res = { ok: false, error: String((e && e.message) || e) };
    }
    if (res && res.ok) {
      if (!showSavedFileActions(res, { title: '导出完成', format: format, mime: exportMime(format) })) {
        D.toast('已导出 ' + format.toUpperCase() + ' 文件', 'ok', 2000);
      }
    } else if (res && !res.canceled) D.toast('导出失败：' + ((res && res.error) || '未知错误'), 'warn', 3200);
    return res;
  }

  function openMindmap(opts) {
    opts = opts || {};
    var titleText = String(opts.title || '思维导图').trim();
    var sourceText = String(opts.text || '');
    var modalRef = null;
    var mm = {
      root: null,
      layout: null,
      scale: 1,
      tx: 0,
      ty: 0,
      stageW: 900,
      stageH: 520,
      closed: false,
      svgEl: null,
      stageEl: null,
    };

    function draw() {
      if (!mm.root || !mm.svgEl) return;
      mm.layout = layoutMindmap(mm.root);
      var tr = 'translate(' + mm.tx.toFixed(1) + ' ' + mm.ty.toFixed(1) + ') scale(' + mm.scale.toFixed(4) + ')';
      mm.svgEl.innerHTML = '<g transform="' + tr + '">' + mmInner(mm.layout, true) + '</g>';
      var z = document.getElementById('mmZoom');
      if (z) z.textContent = Math.round(mm.scale * 100) + '%';
    }

    function fit() {
      if (!mm.root) return;
      var layout = layoutMindmap(mm.root);
      var sw = mm.stageW,
        sh = mm.stageH;
      mm.scale = clamp(Math.min(1.05, (sw - 36) / layout.width, (sh - 36) / layout.height), 0.25, 1.05);
      mm.tx = (sw - layout.width * mm.scale) / 2;
      mm.ty = (sh - layout.height * mm.scale) / 2;
      draw();
    }

    function zoomBy(factor) {
      var next = clamp(mm.scale * factor, 0.25, 3.2);
      var cx = mm.stageW / 2,
        cy = mm.stageH / 2;
      var wx = (cx - mm.tx) / mm.scale;
      var wy = (cy - mm.ty) / mm.scale;
      mm.tx = cx - wx * next;
      mm.ty = cy - wy * next;
      mm.scale = next;
      draw();
    }

    var modal = D.showModal({
      title: '思维导图 · ' + truncateText(titleText, 22),
      wide: true,
      bodyHtml:
        '<div class="mm-wrap">' +
        '<div class="mm-toolbar">' +
        '<div class="mm-tools-left">' +
        '<button class="btn ghost sm" id="mmZoomOut" type="button" title="缩小">−</button>' +
        '<span class="mm-zoom" id="mmZoom">100%</span>' +
        '<button class="btn ghost sm" id="mmZoomIn" type="button" title="放大">＋</button>' +
        '<button class="btn ghost sm" id="mmFit" type="button">适应窗口</button>' +
        '</div>' +
        '<div class="mm-tools-right">' +
        '<button class="btn ghost sm" id="mmPng" type="button">导出 PNG</button>' +
        // 注意：按钮 id 不能叫 mmSvg，否则会与舞台里的 <svg id="mmSvg"> 撞 id，querySelector 会选中按钮
        '<button class="btn ghost sm" id="mmSvgBtn" type="button">导出 SVG</button>' +
        '<button class="btn ghost sm" id="mmMd" type="button">导出 Markdown</button>' +
        '</div>' +
        '</div>' +
        '<div class="mm-stage" id="mmStage"><svg id="mmSvg" class="mm-svg" width="100%" height="100%"></svg>' +
        '<div class="mm-loading" id="mmLoading"><span class="spin"></span><span>正在提炼结构，请稍候…</span></div>' +
        '</div>' +
        '<div class="mm-hint" id="mmHint">正在生成大纲…</div>' +
        '</div>',
      onMount: function (card, close) {
        modalRef = { card: card, close: close };
        var stage = card.querySelector('#mmStage');
        var svg = card.querySelector('#mmSvg');
        var loading = card.querySelector('#mmLoading');
        var hint = card.querySelector('#mmHint');
        mm.stageEl = stage;
        mm.svgEl = svg;

        function measureStage() {
          // 以 SVG 自身的内容盒为准：<g> 的 translate/scale 就发生在 SVG 局部坐标系里。
          // 不能用带 1px 边框的 stage，也不能把宽度强行抬到 320（手机竖屏只有约 282px 宽，
          // 强行抬高会让 zoomBy / fit 的中心比真实画布中心偏右十几像素）。
          var r = svg.getBoundingClientRect();
          mm.stageW = r.width > 1 ? r.width : 900;
          mm.stageH = r.height > 1 ? r.height : 520;
        }

        card.querySelector('#mmZoomIn').addEventListener('click', function () {
          zoomBy(1.18);
        });
        card.querySelector('#mmZoomOut').addEventListener('click', function () {
          zoomBy(1 / 1.18);
        });
        card.querySelector('#mmFit').addEventListener('click', function () {
          measureStage();
          fit();
        });
        card.querySelector('#mmPng').addEventListener('click', function () {
          exportMindmap('png');
        });
        card.querySelector('#mmSvgBtn').addEventListener('click', function () {
          exportMindmap('svg');
        });
        card.querySelector('#mmMd').addEventListener('click', function () {
          exportMindmap('md');
        });

        // 平移 / 双指缩放：单指拖动空白区域平移，双指捏合缩放并跟随双指中点
        var pointers = new Map();
        var drag = null;
        var pinch = null;
        var suppressClickUntil = 0;
        // 指针位置统一换算为 SVG 局部坐标（用户单位 = CSS px）：
        // draw() 写入的是 SVG 内部的 transform，若直接拿 clientX/clientY 参与计算，
        // 会忽略画布在页面中的偏移（标题栏、工具栏、弹窗位置），导致缩放中心漂移。
        function localPoint(clientX, clientY) {
          var r = svg.getBoundingClientRect();
          return { x: clientX - r.left, y: clientY - r.top };
        }
        function pointerPair() {
          var arr = [];
          pointers.forEach(function (p) {
            arr.push(p);
          });
          return arr;
        }
        function pinchInfo() {
          var pair = pointerPair();
          if (pair.length < 2) return null;
          var a = pair[0],
            b = pair[1];
          var dx = a.x - b.x,
            dy = a.y - b.y;
          return {
            dist: Math.max(1, Math.sqrt(dx * dx + dy * dy)),
            midX: (a.x + b.x) / 2,
            midY: (a.y + b.y) / 2,
          };
        }
        // 记录捏合基准：初始双指中点对应的世界坐标、初始距离与缩放比例。
        // 之后移动时让这个世界点始终贴住当前双指中点，实现「在哪里捏合就在哪里缩放」，
        // 双指整体平移时导图内容也随之平移；触点数量变化（2→3、3→2）时重新建立基准。
        function beginPinch() {
          var pi = pinchInfo();
          if (!pi) {
            pinch = null;
            return false;
          }
          pinch = {
            dist: pi.dist,
            scale: mm.scale,
            worldX: (pi.midX - mm.tx) / mm.scale,
            worldY: (pi.midY - mm.ty) / mm.scale,
          };
          return true;
        }
        svg.addEventListener('pointerdown', function (ev) {
          pointers.set(ev.pointerId, localPoint(ev.clientX, ev.clientY));
          try {
            svg.setPointerCapture(ev.pointerId);
          } catch (e) {}
          if (pointers.size >= 2) {
            if (!beginPinch()) return;
            drag = null;
            suppressClickUntil = Date.now() + 600;
            ev.preventDefault();
            return;
          }
          if (pointers.size === 1 && ev.target === svg) {
            var p0 = pointers.get(ev.pointerId);
            drag = { x: p0.x, y: p0.y, tx: mm.tx, ty: mm.ty, moved: false };
          }
        });
        svg.addEventListener('pointermove', function (ev) {
          if (!pointers.has(ev.pointerId)) return;
          var pt = localPoint(ev.clientX, ev.clientY);
          pointers.set(ev.pointerId, pt);
          if (pinch && pointers.size >= 2) {
            var pi = pinchInfo();
            if (!pi) return;
            var next = clamp(pinch.scale * (pi.dist / pinch.dist), 0.25, 3.2);
            mm.scale = next;
            mm.tx = pi.midX - pinch.worldX * next;
            mm.ty = pi.midY - pinch.worldY * next;
            suppressClickUntil = Date.now() + 600;
            draw();
            ev.preventDefault();
            return;
          }
          if (!drag) return;
          var mx = pt.x - drag.x,
            my = pt.y - drag.y;
          if (Math.abs(mx) + Math.abs(my) > 4) drag.moved = true;
          mm.tx = drag.tx + mx;
          mm.ty = drag.ty + my;
          draw();
        });
        function endPointer(ev) {
          pointers.delete(ev.pointerId);
          if (pointers.size >= 2) {
            // 3 指变 2 指等：触点组合变了，立即以剩下的前两根手指重建捏合基准，避免跳变。
            if (pinch) beginPinch();
          } else {
            pinch = null;
          }
          if (pointers.size === 0) {
            if (drag && drag.moved) suppressClickUntil = Date.now() + 120;
            drag = null;
          }
          try {
            if (svg.hasPointerCapture && svg.hasPointerCapture(ev.pointerId)) svg.releasePointerCapture(ev.pointerId);
          } catch (e) {}
        }
        svg.addEventListener('pointerup', endPointer);
        svg.addEventListener('pointercancel', endPointer);
        // 阻止双指触摸触发 WebView 页面缩放 / 滚动
        svg.addEventListener('touchmove', function (ev) {
          if (ev.touches && ev.touches.length >= 2) ev.preventDefault();
        }, { passive: false });
        svg.addEventListener('wheel', function (ev) {
          ev.preventDefault();
          zoomBy(ev.deltaY < 0 ? 1.1 : 1 / 1.1);
        }, { passive: false });

        // 点击节点折叠 / 展开（刚完成拖动或双指缩放时不触发）
        svg.addEventListener('click', function (ev) {
          if (Date.now() < suppressClickUntil) {
            ev.preventDefault();
            return;
          }
          var t = ev.target;
          var g = t && t.closest ? t.closest('g[data-mm-id]') : null;
          if (!g || !mm.layout) return;
          var id = g.getAttribute('data-mm-id');
          var node = mm.layout.nodes.filter(function (n) {
            return n._id === id;
          })[0];
          if (!node || !node._hasKids) return;
          node._collapsed = !node._collapsed;
          draw();
        });

        window.addEventListener('resize', function () {
          if (mm.closed || !mm.root) return;
          measureStage();
          draw();
        });

        var modelUsed = false;
        async function load() {
          var root = null;
          var r = null;
          try {
            r = await window.ami.invoke('mindmap:outline', { title: titleText, text: sourceText });
          } catch (e) {
            r = { ok: false, error: String((e && e.message) || e) };
          }
          if (mm.closed) return;
          var usedModel = !!(r && r.ok && r.outline);
          if (usedModel) {
            root = normalizeOutline(r.outline, titleText);
            if (!root || !root.children || !root.children.length) usedModel = false;
          }
          if (!usedModel) {
            root = outlineFromMarkdown(sourceText, titleText);
            if (r && r.code && r.code !== 'NO_PROVIDER' && r.code !== 'EMPTY') {
              D.toast('模型提炼未成功，已按原文结构生成导图', 'warn', 2800);
            } else if (r && r.ok === false && !r.code) {
              D.toast('模型提炼未成功，已按原文结构生成导图', 'warn', 2800);
            }
          }
          mm.root = root;
          loading.hidden = true;
          hint.textContent =
            (usedModel ? '由 ' + (r.providerName || '模型') + ' 提炼' : '按原文结构本地整理') +
            ' · 点击有子节点的节点可折叠 / 展开 · 拖动空白处平移 · 双指或滚轮缩放';
          measureStage();
          fit();
        }
        load();
      },
      onClose: function () {
        mm.closed = true;
        if (currentMindmap && currentMindmap._mm === mm) currentMindmap = null;
      },
    });
    void modal;
    void modalRef;
    currentMindmap = {
      _mm: mm,
      get root() {
        return mm.root;
      },
      export: exportMindmap,
    };
  }

  // ============================================================
  // 二、表格解析与图表
  // ============================================================

  function splitRow(line) {
    var t = String(line || '').trim();
    if (t.charAt(0) === '|') t = t.slice(1);
    if (t.charAt(t.length - 1) === '|') t = t.slice(0, -1);
    return t.split('|').map(function (c) {
      return cleanInline(c);
    });
  }

  function extractTables(md) {
    var lines = String(md == null ? '' : md).replace(/\r\n?/g, '\n').split('\n');
    var tables = [];
    for (var i = 0; i + 1 < lines.length; i++) {
      var line = lines[i].trim();
      if (line.indexOf('|') < 0 || !MD_SEP.test(lines[i + 1])) continue;
      var header = splitRow(line);
      var rows = [];
      var j = i + 2;
      while (j < lines.length && lines[j].trim() && lines[j].indexOf('|') >= 0) {
        rows.push(splitRow(lines[j]));
        j++;
      }
      var cols = header.length;
      if (!cols) continue;
      rows = rows.map(function (r) {
        var a = r.slice(0, cols);
        while (a.length < cols) a.push('');
        return a;
      });
      tables.push({ header: header, rows: rows, index: tables.length });
      i = j - 1;
    }
    return tables;
  }

  function toNumber(cell) {
    var s = String(cell == null ? '' : cell)
      .replace(/[,\s，]/g, '')
      .replace(/[¥￥$]/g, '')
      .replace(/%$/, '');
    if (!s || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    return Number(s);
  }

  function numericColumns(table) {
    var out = [];
    for (var c = 0; c < table.header.length; c++) {
      var nonEmpty = 0;
      var num = 0;
      for (var r = 0; r < table.rows.length; r++) {
        var v = table.rows[r][c];
        if (v == null || String(v).trim() === '') continue;
        nonEmpty++;
        if (Number.isFinite(toNumber(v))) num++;
      }
      if (num >= 1 && nonEmpty > 0 && num / nonEmpty >= 0.6) out.push(c);
    }
    return out;
  }

  function niceNum(range) {
    if (!(range > 0)) return 1;
    var exp = Math.floor(Math.log10(range));
    var f = range / Math.pow(10, exp);
    var nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nf * Math.pow(10, exp);
  }

  function fmtNum(v) {
    if (!Number.isFinite(v)) return '';
    if (Math.abs(v) >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
    return String(Math.round(v * 100) / 100);
  }

  function svgText(x, y, text, opts) {
    opts = opts || {};
    return (
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="' +
      (opts.anchor || 'start') +
      '" font-family="' +
      FONT +
      '" font-size="' +
      (opts.size || 11) +
      '" font-weight="' +
      (opts.weight || 400) +
      '" fill="' +
      (opts.fill || MUTED) +
      '"' +
      (opts.baseline ? ' dominant-baseline="' + opts.baseline + '"' : '') +
      '>' +
      esc(text) +
      '</text>'
    );
  }

  function emptyChartSvg(title) {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="300" viewBox="0 0 640 300">' +
      '<rect width="640" height="300" fill="' +
      PAPER +
      '"/>' +
      (title ? svgText(22, 30, truncateText(title, 24), { size: 14, weight: 700, fill: INK }) : '') +
      svgText(320, 160, '暂无可绘制的数据', { size: 13, anchor: 'middle' }) +
      '</svg>'
    );
  }

  function renderChartSvg(spec) {
    spec = spec || {};
    var type = spec.type || 'bar';
    var title = String(spec.title || '').trim();
    var cats = (spec.categories || []).map(function (c) {
      return String(c == null ? '' : c);
    });
    var series = (spec.series || [])
      .map(function (s) {
        return {
          name: String((s && s.name) || '数值'),
          values: ((s && s.values) || []).map(function (v) {
            var n = Number(v);
            return Number.isFinite(n) ? n : 0;
          }),
        };
      })
      .filter(function (s) {
        return s.values.length > 0;
      });
    if (!cats.length || !series.length) return emptyChartSvg(title);

    if (type === 'pie') {
      var vals = series[0].values.slice();
      var pairs = [];
      for (var i = 0; i < cats.length; i++) pairs.push({ name: cats[i], value: Math.max(0, vals[i] || 0) });
      // 超过 9 项时合并尾部为「其他」
      if (pairs.length > 9) {
        var rest = pairs.slice(8);
        var restSum = rest.reduce(function (a, b) {
          return a + b.value;
        }, 0);
        pairs = pairs.slice(0, 8).concat([{ name: '其他', value: restSum }]);
      }
      var total = pairs.reduce(function (a, b) {
        return a + b.value;
      }, 0);
      if (total <= 0) return emptyChartSvg(title);
      var W = 640,
        H = 304;
      var cx = 178,
        cy = 164,
        R = 92,
        r0 = 55;
      var topPad = title ? 40 : 8;
      if (title) cy = 164 + 8;
      void topPad;
      var svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        W +
        '" height="' +
        H +
        '" viewBox="0 0 ' +
        W +
        ' ' +
        H +
        '"><rect width="' +
        W +
        '" height="' +
        H +
        '" fill="' +
        PAPER +
        '"/>';
      if (title) svg += svgText(22, 28, truncateText(title, 26), { size: 14, weight: 700, fill: INK });
      var ang = -Math.PI / 2;
      var nonZero = pairs.filter(function (p) {
        return p.value > 0;
      });
      var colorOf = {};
      pairs.forEach(function (p, idx) {
        colorOf[p.name + '#' + idx] = PALETTE[idx % PALETTE.length];
      });
      if (nonZero.length === 1) {
        var col0 = PALETTE[pairs.indexOf(nonZero[0]) % PALETTE.length];
        svg +=
          '<circle cx="' +
          cx +
          '" cy="' +
          cy +
          '" r="' +
          (R + r0) / 2 +
          '" fill="none" stroke="' +
          col0 +
          '" stroke-width="' +
          (R - r0) +
          '"/>';
      } else {
        pairs.forEach(function (p, idx) {
          if (p.value <= 0) return;
          var frac = p.value / total;
          var a0 = ang;
          var a1 = ang + frac * Math.PI * 2;
          ang = a1;
          var large = a1 - a0 > Math.PI ? 1 : 0;
          function pt(rad, a) {
            return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
          }
          var o1 = pt(R, a0),
            o2 = pt(R, a1),
            i2 = pt(r0, a1),
            i1 = pt(r0, a0);
          var d =
            'M ' +
            o1[0].toFixed(2) +
            ' ' +
            o1[1].toFixed(2) +
            ' A ' +
            R +
            ' ' +
            R +
            ' 0 ' +
            large +
            ' 1 ' +
            o2[0].toFixed(2) +
            ' ' +
            o2[1].toFixed(2) +
            ' L ' +
            i2[0].toFixed(2) +
            ' ' +
            i2[1].toFixed(2) +
            ' A ' +
            r0 +
            ' ' +
            r0 +
            ' 0 ' +
            large +
            ' 0 ' +
            i1[0].toFixed(2) +
            ' ' +
            i1[1].toFixed(2) +
            ' Z';
          svg += '<path d="' + d + '" fill="' + PALETTE[idx % PALETTE.length] + '" stroke="' + PAPER + '" stroke-width="2"/>';
        });
      }
      svg += svgText(cx, cy - 4, fmtNum(total), { size: 21, weight: 700, fill: INK, anchor: 'middle' });
      svg += svgText(cx, cy + 18, '合计', { size: 11, anchor: 'middle' });
      // 图例
      var lx = 320;
      var ly = Math.max(60, cy - Math.min(pairs.length, 9) * 13);
      pairs.forEach(function (p, idx) {
        var y = ly + idx * 26;
        var pct = total ? Math.round((p.value / total) * 1000) / 10 : 0;
        svg += '<circle cx="' + (lx + 6) + '" cy="' + (y - 4) + '" r="5" fill="' + PALETTE[idx % PALETTE.length] + '"/>';
        svg += svgText(lx + 20, y, truncateText(p.name, 10), { size: 12, fill: INK });
        svg += svgText(W - 24, y, fmtNum(p.value) + ' · ' + pct + '%', { size: 11.5, anchor: 'end' });
      });
      svg += '</svg>';
      return svg;
    }

    if (type === 'hbar') {
      var rows = [];
      for (var hi = 0; hi < cats.length; hi++) rows.push({ name: cats[hi], value: Math.max(0, series[0].values[hi] || 0) });
      if (rows.length > 14) rows = rows.slice(0, 14);
      var H2 = Math.max(220, 70 + rows.length * 36 + (title ? 20 : 0));
      var svg2 =
        '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="' +
        H2 +
        '" viewBox="0 0 640 ' +
        H2 +
        '"><rect width="640" height="' +
        H2 +
        '" fill="' +
        PAPER +
        '"/>';
      var top2 = title ? 52 : 28;
      if (title) svg2 += svgText(22, 28, truncateText(title, 26), { size: 14, weight: 700, fill: INK });
      var L2 = 126,
        R2 = 62;
      var maxV = Math.max.apply(
        null,
        rows.map(function (r) {
          return r.value;
        })
      );
      if (maxV <= 0) maxV = 1;
      var step = niceNum(maxV / 4);
      var maxScale = Math.ceil(maxV / step) * step;
      var pw2 = 640 - L2 - R2;
      var ticks = Math.round(maxScale / step);
      for (var t2 = 0; t2 <= ticks; t2++) {
        var gx2 = L2 + (pw2 * t2) / ticks;
        svg2 += '<line x1="' + gx2.toFixed(1) + '" y1="' + top2 + '" x2="' + gx2.toFixed(1) + '" y2="' + (H2 - 24) + '" stroke="' + LINE + '" stroke-dasharray="3 3" stroke-width="1"/>';
        svg2 += svgText(gx2, H2 - 10, fmtNum(step * t2), { size: 10.5, anchor: 'middle' });
      }
      rows.forEach(function (r, idx) {
        var y = top2 + idx * 36;
        svg2 += svgText(L2 - 12, y + 14, truncateText(r.name, 9), { size: 12, anchor: 'end', fill: INK });
        var bw = Math.max(2, (r.value / maxScale) * pw2);
        svg2 += '<rect x="' + L2 + '" y="' + (y + 2) + '" width="' + bw.toFixed(1) + '" height="18" rx="3" fill="' + PALETTE[idx % PALETTE.length] + '"/>';
        svg2 += svgText(L2 + bw + 8, y + 15.5, fmtNum(r.value), { size: 11.5, fill: INK });
      });
      svg2 += '</svg>';
      return svg2;
    }

    // 柱状图 / 折线图
    var top = title ? 54 : 34;
    var L = 54,
      R = 22,
      B = 46;
    var W3 = 640,
      H3 = top + 215 + B;
    var plotW = W3 - L - R;
    var plotH = 215;
    var allVals = [];
    series.forEach(function (s) {
      s.values.forEach(function (v) {
        allVals.push(v);
      });
    });
    var maxV3 = Math.max.apply(null, allVals.concat([0]));
    var minV3 = Math.min.apply(null, allVals.concat([0]));
    var span = maxV3 - minV3 || 1;
    var step3 = niceNum(span / 4);
    var yMax = Math.ceil((maxV3 > 0 ? maxV3 * 1.06 : 0) / step3) * step3;
    var yMin = Math.floor((minV3 < 0 ? minV3 * 1.06 : 0) / step3) * step3;
    if (yMax === yMin) yMax = yMin + step3;
    function yOf(v) {
      return top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
    }
    var svg3 =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      W3 +
      '" height="' +
      H3 +
      '" viewBox="0 0 ' +
      W3 +
      ' ' +
      H3 +
      '"><rect width="' +
      W3 +
      '" height="' +
      H3 +
      '" fill="' +
      PAPER +
      '"/>';
    if (title) svg3 += svgText(22, 28, truncateText(title, 26), { size: 14, weight: 700, fill: INK });
    // 图例（多序列时，右上角）
    if (series.length > 1) {
      var lw = series.map(function (s) {
        return 18 + approxTextWidth(s.name, 11) + 18;
      });
      var totalLw = lw.reduce(function (a, b) {
        return a + b;
      }, 0);
      var lx3 = W3 - R - totalLw;
      var ly3 = title ? 24 : 14;
      series.forEach(function (s, idx) {
        svg3 += '<circle cx="' + (lx3 + 5) + '" cy="' + ly3 + '" r="4.5" fill="' + PALETTE[idx % PALETTE.length] + '"/>';
        svg3 += svgText(lx3 + 14, ly3 + 4, s.name, { size: 11, fill: MUTED });
        lx3 += lw[idx];
      });
    }
    // 网格与 y 轴
    for (var gv = yMin; gv <= yMax + 1e-9; gv += step3) {
      var gy = yOf(gv);
      var isZero = Math.abs(gv) < 1e-9;
      svg3 +=
        '<line x1="' +
        L +
        '" y1="' +
        gy.toFixed(1) +
        '" x2="' +
        (W3 - R) +
        '" y2="' +
        gy.toFixed(1) +
        '" stroke="' +
        (isZero ? '#BDB4A4' : LINE) +
        '" stroke-width="1"' +
        (isZero ? '' : ' stroke-dasharray="3 3"') +
        '/>' +
        svgText(L - 8, gy + 3.5, fmtNum(Math.round(gv * 100) / 100), { size: 10.5, anchor: 'end' });
    }
    var n = cats.length;
    var band = plotW / n;
    var showValue = n <= 12;
    // x 轴分类标签
    cats.forEach(function (c, idx) {
      var cx = L + band * (idx + 0.5);
      svg3 += svgText(cx, top + plotH + 18, truncateText(c, 6), { size: 10.5, anchor: 'middle' });
    });
    if (type === 'line') {
      series.forEach(function (s, si) {
        var pts = [];
        for (var i2 = 0; i2 < n; i2++) {
          var xx = L + band * (i2 + 0.5);
          var yy = yOf(s.values[i2] || 0);
          pts.push([xx, yy]);
        }
        svg3 +=
          '<polyline points="' +
          pts
            .map(function (p) {
              return p[0].toFixed(1) + ',' + p[1].toFixed(1);
            })
            .join(' ') +
          '" fill="none" stroke="' +
          PALETTE[si % PALETTE.length] +
          '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
        pts.forEach(function (p, i3) {
          svg3 += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.6" fill="' + PAPER + '" stroke="' + PALETTE[si % PALETTE.length] + '" stroke-width="2"/>';
          if (showValue && series.length === 1) {
            svg3 += svgText(p[0], p[1] - 9, fmtNum(s.values[i3] || 0), { size: 10.5, anchor: 'middle' });
          }
        });
      });
    } else {
      var sn = series.length;
      var barW = Math.min(30, (band * 0.64) / sn);
      var gap = sn > 1 ? 2 : 0;
      series.forEach(function (s, si) {
        for (var i4 = 0; i4 < n; i4++) {
          var v = s.values[i4] || 0;
          var cx2 = L + band * (i4 + 0.5);
          var groupW = barW * sn + gap * (sn - 1);
          var bx = cx2 - groupW / 2 + si * (barW + gap);
          var y0 = yOf(Math.max(v, 0));
          var y1 = yOf(Math.min(v, 0));
          var bh = Math.max(1.5, y1 - y0);
          svg3 += '<rect x="' + bx.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2.5" fill="' + PALETTE[si % PALETTE.length] + '"/>';
          if (showValue && sn <= 2) {
            svg3 += svgText(bx + barW / 2, v >= 0 ? y0 - 5 : y1 + 13, fmtNum(v), { size: 10.5, anchor: 'middle' });
          }
        }
      });
    }
    svg3 += '</svg>';
    return svg3;
  }

  var currentChart = null;

  async function exportChart(format, filePath) {
    if (!currentChart || !currentChart.svg) return { ok: false, error: '没有可导出的图表' };
    var svg = currentChart.svg;
    var base = '图表-' + (currentChart.title || '数据');
    var res;
    try {
      if (format === 'svg') {
        res = await saveDataFile({ defaultName: base, ext: 'svg', data: svg, encoding: 'utf8', filePath: filePath });
      } else if (format === 'png') {
        var dataUrl = await svgToPngDataUrl(svg, 2);
        res = await saveDataFile({
          defaultName: base,
          ext: 'png',
          data: dataUrl.replace(/^data:image\/png;base64,/, ''),
          encoding: 'base64',
          filePath: filePath,
        });
      } else res = { ok: false, error: '不支持的导出格式' };
    } catch (e) {
      res = { ok: false, error: String((e && e.message) || e) };
    }
    if (res && res.ok) {
      if (!showSavedFileActions(res, { title: '导出完成', format: format, mime: exportMime(format) })) {
        D.toast('已导出 ' + format.toUpperCase() + ' 图片', 'ok', 2000);
      }
    } else if (res && !res.canceled) D.toast('导出失败：' + ((res && res.error) || '未知错误'), 'warn', 3200);
    return res;
  }

  function openChartModal(opts) {
    opts = opts || {};
    var tables = opts.tables && opts.tables.length ? opts.tables : extractTables(opts.md || '');
    if (!tables.length) {
      D.toast('没有找到可用的表格（需要带表头与分隔线的 Markdown 表格）', 'warn', 3000);
      return;
    }
    var state = { tIdx: 0, type: 'bar', xCol: 0, yCol: null };
    var titleBase = String(opts.title || '数据').trim();

    var modal = D.showModal({
      title: '表格转图表',
      wide: true,
      bodyHtml:
        '<div class="ch-wrap">' +
        '<div class="ch-toolbar">' +
        (tables.length > 1
          ? '<div class="ch-field"><label>选择表格</label><select id="chTable" class="select">' +
            tables
              .map(function (t, i) {
                return '<option value="' + i + '">表格 ' + (i + 1) + '（' + t.rows.length + ' 行 × ' + t.header.length + ' 列）</option>';
              })
              .join('') +
            '</select></div>'
          : '') +
        '<div class="ch-field"><label>图表类型</label><div class="chip-row" id="chTypes">' +
        [
          ['bar', '柱状图'],
          ['line', '折线图'],
          ['pie', '环形饼图'],
          ['hbar', '横向条形']
        ]
          .map(function (t, i) {
            return '<button class="chip' + (i === 0 ? ' active' : '') + '" type="button" data-ctype="' + t[0] + '">' + t[1] + '</button>';
          })
          .join('') +
        '</div></div>' +
        '<div class="ch-field"><label>分类列（X 轴）</label><select id="chX" class="select"></select></div>' +
        '<div class="ch-field"><label>数值列（Y 轴）</label><select id="chY" class="select"></select></div>' +
        '</div>' +
        '<div class="ch-preview" id="chPreview"></div>' +
        '<div class="ch-foot">' +
        '<span class="f-hint" id="chHint">数据全部取自上方表格，纯本地绘制</span>' +
        '<span class="ch-actions"><button class="btn ghost sm" id="chPng" type="button">导出 PNG</button><button class="btn ghost sm" id="chSvg" type="button">导出 SVG</button></span>' +
        '</div>' +
        '</div>',
      onMount: function (card) {
        var tableSel = card.querySelector('#chTable');
        var xSel = card.querySelector('#chX');
        var ySel = card.querySelector('#chY');
        var preview = card.querySelector('#chPreview');
        var hint = card.querySelector('#chHint');

        function curTable() {
          return tables[state.tIdx] || tables[0];
        }
        function fillColumns() {
          var t = curTable();
          var nums = numericColumns(t);
          xSel.innerHTML = t.header
            .map(function (h, i) {
              return '<option value="' + i + '">' + esc(h || '列 ' + (i + 1)) + '</option>';
            })
            .join('');
          if (nums.length) {
            ySel.innerHTML = nums
              .map(function (c) {
                return '<option value="' + c + '">' + esc(t.header[c] || '列 ' + (c + 1)) + '</option>';
              })
              .join('');
            ySel.disabled = false;
            if (nums.indexOf(state.yCol) < 0) state.yCol = nums[0];
          } else {
            ySel.innerHTML = '<option value="">（表格里没有可识别的数值列）</option>';
            ySel.disabled = true;
            state.yCol = null;
          }
          if (state.xCol >= t.header.length) state.xCol = 0;
          // X 轴尽量避开与 Y 轴同列（表格还有其它列时）
          if (nums.length && state.xCol === state.yCol && t.header.length > 1) {
            for (var c0 = 0; c0 < t.header.length; c0++) {
              if (c0 !== state.yCol) {
                state.xCol = c0;
                break;
              }
            }
          }
          xSel.value = String(state.xCol);
          if (state.yCol != null) ySel.value = String(state.yCol);
        }
        function draw() {
          var t = curTable();
          if (state.yCol == null) {
            preview.innerHTML = '<div class="empty" style="padding:40px 0;">这张表格里没有可识别的数值列，无法绘制图表</div>';
            currentChart = null;
            return;
          }
          var categories = t.rows.map(function (r) {
            return r[state.xCol] || '';
          });
          var values = t.rows.map(function (r) {
            var n = toNumber(r[state.yCol]);
            return Number.isFinite(n) ? n : 0;
          });
          var header = t.header[state.yCol] || '数值';
          var spec = {
            type: state.type,
            title: titleBase + (titleBase === header ? '' : ' · ' + header),
            categories: categories,
            series: [{ name: header, values: values }],
          };
          var svg = renderChartSvg(spec);
          preview.innerHTML = svg;
          currentChart = { svg: svg, title: header, spec: spec };
          hint.textContent = '数据全部取自上方表格 · 共 ' + t.rows.length + ' 行 · 纯本地绘制';
        }
        if (tableSel) {
          tableSel.addEventListener('change', function () {
            state.tIdx = Number(tableSel.value) || 0;
            state.xCol = 0;
            state.yCol = null;
            fillColumns();
            draw();
          });
        }
        xSel.addEventListener('change', function () {
          state.xCol = Number(xSel.value) || 0;
          draw();
        });
        ySel.addEventListener('change', function () {
          state.yCol = Number(ySel.value);
          draw();
        });
        D.$$('#chTypes .chip', card).forEach(function (chip) {
          chip.addEventListener('click', function () {
            D.$$('#chTypes .chip', card).forEach(function (c) {
              c.classList.remove('active');
            });
            chip.classList.add('active');
            state.type = chip.getAttribute('data-ctype');
            draw();
          });
        });
        card.querySelector('#chPng').addEventListener('click', function () {
          exportChart('png');
        });
        card.querySelector('#chSvg').addEventListener('click', function () {
          exportChart('svg');
        });
        fillColumns();
        draw();
      },
      onClose: function () {
        currentChart = null;
      },
    });
    void modal;
  }

  // ============================================================
  // 三、文档导出（Word / PDF / Markdown / TXT）
  // ============================================================

  async function exportDoc(opts) {
    opts = opts || {};
    try {
      return await window.ami.invoke('export:save', {
        format: opts.format,
        title: opts.title || '',
        markdown: opts.markdown == null ? '' : opts.markdown,
        filePath: opts.filePath || undefined,
      });
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  }

  function openExportModal(opts) {
    opts = opts || {};
    var title = String(opts.title || '阿秘文档').trim() || '阿秘文档';
    var markdown = String(opts.content == null ? '' : opts.content);
    if (!markdown.trim()) {
      D.toast('内容为空，没有可导出的内容', 'warn', 2400);
      return;
    }
    var modal = D.showModal({
      title: '导出 · ' + truncateText(title, 20),
      bodyHtml:
        '<div class="exp-wrap">' +
        '<div class="exp-intro">选一种格式导出，文件会保存到你选择的位置；全部本地生成，不上传任何内容。</div>' +
        '<div class="exp-grid">' +
        '<button class="exp-opt" type="button" data-export-format="docx"><span class="eo-ico">' +
        icon('file-text', 22) +
        '</span><span class="eo-main"><span class="eo-name">Word 文档</span><span class="eo-ext">.docx</span><span class="eo-desc">适合正式文书、继续排版与打印</span></span></button>' +
        '<button class="exp-opt" type="button" data-export-format="pdf"><span class="eo-ico">' +
        icon('bookmark', 22) +
        '</span><span class="eo-main"><span class="eo-name">PDF 文档</span><span class="eo-ext">.pdf</span><span class="eo-desc">版式固定，适合直接发送或打印</span></span></button>' +
        '<button class="exp-opt" type="button" data-export-format="md"><span class="eo-ico">' +
        icon('pen', 22) +
        '</span><span class="eo-main"><span class="eo-name">Markdown</span><span class="eo-ext">.md</span><span class="eo-desc">保留标题、列表与表格结构</span></span></button>' +
        '<button class="exp-opt" type="button" data-export-format="txt"><span class="eo-ico">' +
        icon('file-text', 22) +
        '</span><span class="eo-main"><span class="eo-name">纯文本</span><span class="eo-ext">.txt</span><span class="eo-desc">去除排版符号，哪里都能打开</span></span></button>' +
        '</div>' +
        '<div class="exp-status" id="expStatus" hidden></div>' +
        '</div>',
      onMount: function (card, close) {
        var status = card.querySelector('#expStatus');
        var btns = D.$$('.exp-opt', card);
        btns.forEach(function (btn) {
          btn.addEventListener('click', async function () {
            if (btn.disabled) return;
            var format = btn.getAttribute('data-export-format');
            btns.forEach(function (b) {
              b.disabled = true;
            });
            status.hidden = false;
            status.textContent = '正在生成 ' + format.toUpperCase() + ' 文件…';
            var res = await exportDoc({ format: format, title: title, markdown: markdown });
            btns.forEach(function (b) {
              b.disabled = false;
            });
            if (res && res.ok) {
              close();
              var name = String(res.filePath || '').split(/[\\/]/).pop();
              if (!showSavedFileActions(res, { title: '导出完成', format: format, mime: exportMime(format), name: name })) {
                D.toast('已导出：' + (name || format.toUpperCase()), 'ok', 2600);
              }
            } else if (res && res.canceled) {
              status.hidden = true;
            } else {
              status.textContent = '导出失败：' + ((res && res.error) || '未知错误');
              D.toast('导出失败：' + ((res && res.error) || '未知错误'), 'warn', 3400);
            }
          });
        });
      },
    });
    void modal;
  }

  // ---------- 对外暴露 ----------
  AMI.viz = {
    // 思维导图
    openMindmap: openMindmap,
    outlineFromMarkdown: outlineFromMarkdown,
    normalizeOutline: normalizeOutline,
    outlineToMarkdown: outlineToMarkdown,
    mindmapStandaloneSvg: mindmapStandaloneSvg,
    exportMindmap: exportMindmap,
    // 图表
    extractTables: extractTables,
    numericColumns: numericColumns,
    chartSvg: renderChartSvg,
    openChartFromMarkdown: function (md, title) {
      openChartModal({ md: md, title: title });
    },
    openChartModal: openChartModal,
    exportChart: exportChart,
    toNumber: toNumber,
    // 文档导出
    exportDoc: exportDoc,
    openExportModal: openExportModal,
    showSavedFileActions: showSavedFileActions,
    exportMime: exportMime,
    svgToPngDataUrl: svgToPngDataUrl,
  };
})();