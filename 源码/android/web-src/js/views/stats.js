/* 阿秘 · 工作统计（本地数据聚合 + 图表 + 周报 / 月报） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var state = {
    range: 12, // 4 或 12 周
    report: null, // { period, content, source, local, generatedAt }
    loadingPeriod: null
  };

  var _dcTimer = null;

  function firstHeading(md, fallback) {
    var m = String(md || '').match(/^\s*#\s+(.+)$/m);
    return m ? m[1].trim() : fallback;
  }

  function localReport(digest, period) {
    var isMonth = period === 'month';
    var r = (digest && digest.range) || {};
    var o = (digest && digest.overview) || {};
    var lines = [];
    lines.push('# ' + (isMonth ? '月度工作汇报' : '本周工作汇报') + '（本地数据版）');
    lines.push('');
    lines.push('> 统计区间：' + (digest.fromDate || '—') + ' ~ ' + (digest.toDate || '—') + '（' + (digest.periodLabel || '') + '）');
    lines.push('');
    lines.push('## 一、总体概览');
    lines.push(
      '- 待办：新增 **' +
        (r.todosCreated || 0) +
        '** 项，完成 **' +
        (r.todosDone || 0) +
        '** 项；累计完成率 **' +
        (o.todoRate == null ? '—' : o.todoRate + '%') +
        '**，当前逾期 **' +
        (o.todosOverdue || 0) +
        '** 项。'
    );
    lines.push(
      '- 日程 **' +
        (r.schedules || 0) +
        '** 场 · 会议纪要 **' +
        (r.meetings || 0) +
        '** 篇 · 文书草稿 **' +
        (r.docs || 0) +
        '** 篇 · 对话 **' +
        (r.chats || 0) +
        '** 段。'
    );
    lines.push(
      '- 纪要行动项：已转待办 **' +
        (o.actionTotal || 0) +
        '** 条，完成 **' +
        (o.actionDone || 0) +
        '** 条' +
        (o.actionRate == null ? '。' : '（完成率 **' + o.actionRate + '%**）。')
    );
    lines.push('');
    lines.push('## 二、完成事项');
    if (digest.doneTodos && digest.doneTodos.length) {
      digest.doneTodos.forEach(function (t) {
        lines.push('- ' + t.title + (t.doneAt ? '（' + t.doneAt + ' 完成）' : ''));
      });
    } else {
      lines.push('- 本阶段暂无已完成的待办');
    }
    lines.push('');
    lines.push('## 三、未完成与风险');
    if (digest.overdueTodos && digest.overdueTodos.length) {
      digest.overdueTodos.forEach(function (t) {
        lines.push('- 逾期：' + t.title + '（截止 ' + t.due + (Number(t.priority) === 1 ? ' · 高优先级' : '') + '）');
      });
    } else {
      lines.push('- 暂无逾期待办；当前未完成待办 **' + (o.todosOpen || 0) + '** 项。');
    }
    if (digest.highOpen && digest.highOpen.length) {
      lines.push('- 高优先级待办待推进：' + digest.highOpen.slice(0, 5).join('、'));
    }
    lines.push('');
    lines.push('## 四、' + (isMonth ? '下月' : '下周') + '重点建议');
    if ((o.todosOverdue || 0) > 0) lines.push('1. 先清理逾期事项，逐条确认新的截止时间；');
    if (digest.highOpen && digest.highOpen.length) lines.push('2. 优先推进高优先级待办，避免与日程冲突；');
    lines.push('3. 会后 24 小时内把纪要行动项转为待办并明确责任人；');
    lines.push('4. 每天收盘前花 5 分钟核对次日日程与待办。');
    lines.push('');
    lines.push('## 附：近 4 周趋势');
    lines.push('| 周次 | 新增待办 | 完成待办 | 日程 |');
    lines.push('| --- | --- | --- | --- |');
    (digest.recentWeeks || []).forEach(function (w) {
      lines.push('| ' + w.week + ' | ' + w.created + ' | ' + w.completed + ' | ' + w.schedules + ' |');
    });
    return lines.join('\n');
  }

  function statCard(label, num, sub) {
    return (
      '<div class="stat-card"><div class="stat-label">' +
      esc(label) +
      '</div><div class="stat-num">' +
      esc(num) +
      '</div><div class="stat-sub">' +
      esc(sub) +
      '</div></div>'
    );
  }

  function chartCard(title, sub, svg) {
    return (
      '<div class="chart-card"><div class="chart-head"><div class="chart-title">' +
      esc(title) +
      '</div><div class="chart-sub">' +
      esc(sub) +
      '</div></div><div class="chart-body">' +
      svg +
      '</div></div>'
    );
  }

  function reportHtml() {
    var rep = state.report;
    if (!rep) {
      return (
        '<div class="report-empty">还没有生成汇报。点上面「生成周报」或「生成月报」：有模型时由模型起草，没接模型也会生成本地数据版，数字全部来自本机真实记录。</div>'
      );
    }
    var heading = firstHeading(rep.content, rep.period === 'month' ? '月度工作汇报' : '本周工作汇报');
    var at = D.shortDate(new Date(rep.generatedAt)) + ' ' + D.clock(new Date(rep.generatedAt));
    return (
      '<div class="report-meta"><span class="tag ' +
      (rep.local ? 'gold' : 'jade') +
      '">' +
      esc(rep.local ? '本地数据版' : '模型起草') +
      '</span><span class="report-src">' +
      esc(rep.source || '') +
      ' · ' +
      esc(at) +
      '</span>' +
      '<span class="report-tools">' +
      '<button class="btn ghost sm" data-rep-export="docx" type="button">' +
      icon('download', 13) +
      ' 导出 Word</button>' +
      '<button class="btn ghost sm" data-rep-export="pdf" type="button">' +
      icon('download', 13) +
      ' 导出 PDF</button>' +
      '<button class="btn ghost sm" data-rep-export="md" type="button">' +
      icon('download', 13) +
      ' 导出 Markdown</button>' +
      '<button class="btn ghost sm" data-rep-copy type="button">' +
      icon('copy', 13) +
      ' 复制</button>' +
      '</span></div>' +
      '<div class="report-body card md">' +
      D.md(rep.content) +
      '</div>' +
      '<div class="report-foot">导出文件名将使用「' +
      esc(heading) +
      '」</div>'
    );
  }

  function bindReport(root) {
    var area = D.$('#reportArea', root);
    if (!area) return;
    D.$$('[data-rep-export]', area).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!state.report) return;
        var fmt = btn.getAttribute('data-rep-export');
        var heading = firstHeading(state.report.content, state.report.period === 'month' ? '月度工作汇报' : '本周工作汇报');
        btn.disabled = true;
        var res = await AMI.viz.exportDoc({ format: fmt, title: heading, markdown: state.report.content });
        btn.disabled = false;
        if (res && res.ok) {
          var name = String(res.filePath || '').split(/[\\/]/).pop();
          var shown = false;
          if (AMI.viz && typeof AMI.viz.showSavedFileActions === 'function') {
            shown = AMI.viz.showSavedFileActions(res, {
              title: '导出完成',
              format: fmt,
              mime: AMI.viz.exportMime ? AMI.viz.exportMime(fmt) : '',
              name: name,
            });
          }
          if (!shown) D.toast('已导出：' + (name || fmt.toUpperCase()), 'ok', 2600);
        } else if (res && !res.canceled) {
          D.toast('导出失败：' + ((res && res.error) || '未知错误'), 'warn', 3400);
        }
      });
    });
    var copyBtn = D.$('[data-rep-copy]', area);
    if (copyBtn) {
      copyBtn.addEventListener('click', async function () {
        if (!state.report) return;
        var ok = false;
        try {
          var r = await window.ami.invoke('clipboard:write', { text: state.report.content });
          ok = !!(r && r.ok);
        } catch (e) {
          ok = false;
        }
        if (!ok) ok = await D.copyText(state.report.content);
        D.toast(ok ? '已复制到剪贴板' : '复制失败', ok ? 'ok' : 'warn', 1600);
      });
    }
  }

  function refreshReportArea(el) {
    var area = D.$('#reportArea', el);
    if (!area) return;
    area.innerHTML = reportHtml();
    bindReport(el);
  }

  function renderBody(el, data) {
    var range = state.range === 4 ? 4 : 12;
    var rd = data.ranges[range === 4 ? 'w4' : 'w12'] || {};
    var o = data.overview || {};
    var weeks = (data.weeks || []).slice(-range);
    var labels = weeks.map(function (w, i) {
      return i === weeks.length - 1 ? '本周' : w.label;
    });

    var trendSvg = AMI.viz.chartSvg({
      type: 'line',
      title: '',
      categories: labels,
      series: [
        { name: '新增', values: weeks.map(function (w) { return w.created; }) },
        { name: '完成', values: weeks.map(function (w) { return w.completed; }) }
      ]
    });
    var prioSvg = AMI.viz.chartSvg({
      type: 'pie',
      title: '',
      categories: ['高优先级', '中优先级', '低优先级'],
      series: [{ name: '数量', values: data.priorityCounts || [0, 0, 0] }]
    });
    var weekdaySvg = AMI.viz.chartSvg({
      type: 'bar',
      title: '',
      categories: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
      series: [{ name: '日程', values: data.weekdayCounts || [0, 0, 0, 0, 0, 0, 0] }]
    });
    var statusSvg = AMI.viz.chartSvg({
      type: 'pie',
      title: '',
      categories: ['已完成', '进行中', '已逾期'],
      series: [{ name: '数量', values: [(data.statusCounts && data.statusCounts.done) || 0, (data.statusCounts && data.statusCounts.doing) || 0, (data.statusCounts && data.statusCounts.overdue) || 0] }]
    });

    var cards =
      statCard('待办完成率', o.todoRate == null ? '—' : o.todoRate + '%', '已完成 ' + (o.todosDone || 0) + ' / 共 ' + (o.todosTotal || 0) + ' · 逾期 ' + (o.todosOverdue || 0)) +
      statCard('本阶段新增待办', String(rd.todosCreated || 0), '完成 ' + (rd.todosDone || 0) + ' 项 · 近 ' + range + ' 周') +
      statCard('日程场次', String(rd.schedules || 0), '近 ' + range + ' 周展开后的发生次数') +
      statCard('会议纪要', String(rd.meetings || 0), '纪要行动项待办 ' + (o.actionTotal || 0) + ' 条') +
      statCard('纪要行动项完成率', o.actionRate == null ? '—' : o.actionRate + '%', '已转待办 ' + (o.actionDone || 0) + ' / ' + (o.actionTotal || 0) + ' 已完成') +
      statCard('文书 / 对话', (rd.docs || 0) + ' / ' + (rd.chats || 0), '篇文书 · 段对话（近 ' + range + ' 周）');

    el.innerHTML =
      '<div class="page stats-page">' +
      '<header class="page-head"><div><div class="eyebrow">STATS · 统计</div><h1 class="page-title">工作统计</h1>' +
      '<div class="page-sub">所有数字来自本机真实数据实时计算；图表纯本地绘制，周报 / 月报可一键导出 Word、PDF</div></div>' +
      '<div class="head-actions stats-head-actions">' +
      '<div class="chip-row range-chips" id="statsRange">' +
      '<button class="chip' + (range === 12 ? ' active' : '') + '" data-range="12" type="button">近 12 周</button>' +
      '<button class="chip' + (range === 4 ? ' active' : '') + '" data-range="4" type="button">近 4 周</button>' +
      '</div>' +
      '<button class="btn ghost" id="statsRefresh" type="button">' +
      icon('refresh', 14) +
      ' 刷新</button>' +
      '</div></header>' +

      '<div class="stat-grid">' + cards + '</div>' +

      '<div class="stats-chart-grid">' +
      chartCard('每周待办趋势', '新增 vs 完成 · 近 ' + range + ' 周', trendSvg) +
      chartCard('待办优先级分布', '全部待办按优先级统计', prioSvg) +
      chartCard('日程分布 · 按星期', '近 12 周日程发生次数按星期汇总', weekdaySvg) +
      chartCard('待办状态分布', '已完成 / 进行中 / 已逾期', statusSvg) +
      '</div>' +

      '<section class="card report-card" id="reportCard">' +
      '<div class="card-head"><div><h2 class="card-title">周报 / 月报</h2>' +
      '<div class="card-sub">只依据上面的本地统计与待办、日程、纪要、文书摘要起草，不编造数据</div></div>' +
      '<div class="result-tools report-actions">' +
      '<button class="btn soft sm" id="repWeekBtn" type="button">' + icon('sparkles', 14) + ' 生成周报（近 7 天）</button>' +
      '<button class="btn soft sm" id="repMonthBtn" type="button">' + icon('sparkles', 14) + ' 生成月报（近 30 天）</button>' +
      '</div></div>' +
      '<div id="reportStatus" class="result-foot mt8"></div>' +
      '<div id="reportArea" class="report-area">' + reportHtml() + '</div>' +
      '</section>' +
      '</div>';

    // 绑定：区间切换
    D.$$('#statsRange .chip', el).forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.range = Number(chip.getAttribute('data-range')) === 4 ? 4 : 12;
        renderBody(el, data);
      });
    });
    var refreshBtn = D.$('#statsRefresh', el);
    if (refreshBtn) refreshBtn.addEventListener('click', function () { AMI.views.stats.render(el); });
    bindReport(el);

    async function generate(period) {
      if (state.loadingPeriod) return;
      state.loadingPeriod = period;
      var weekBtn = D.$('#repWeekBtn', el),
        monthBtn = D.$('#repMonthBtn', el);
      if (weekBtn) weekBtn.disabled = true;
      if (monthBtn) monthBtn.disabled = true;
      var status = D.$('#reportStatus', el);
      if (status) status.textContent = '阿秘正在依据本地数据撰写' + (period === 'month' ? '月报' : '周报') + '…';
      var r = null;
      try {
        r = await window.ami.invoke('report:generate', { period: period });
      } catch (e) {
        r = { ok: false, error: String((e && e.message) || e) };
      }
      state.loadingPeriod = null;
      if (weekBtn) weekBtn.disabled = false;
      if (monthBtn) monthBtn.disabled = false;
      var digest = (r && r.digest) || null;
      var content;
      var source;
      var local = false;
      if (r && r.ok && r.content) {
        content = r.content;
        source = (r.providerName || '模型') + ' · ' + r.model;
      } else {
        content = localReport(digest || {}, period);
        source = '本地数据版（未调用模型）';
        local = true;
        if (r && r.code === 'NO_PROVIDER') D.toast('未接入模型，已生成本地数据版' + (period === 'month' ? '月报' : '周报'), 'warn', 2800);
        else if (r && r.error) D.toast('模型生成失败（' + r.error + '），已生成本地数据版', 'warn', 3600);
      }
      state.report = {
        period: period,
        content: content,
        source: source,
        local: local,
        generatedAt: new Date().toISOString()
      };
      if (status) status.textContent = '已生成（' + (period === 'month' ? '月报' : '周报') + '）· 可继续修改数据后重新生成';
      refreshReportArea(el);
    }

    var repWeek = D.$('#repWeekBtn', el);
    if (repWeek) repWeek.addEventListener('click', function () { generate('week'); });
    var repMonth = D.$('#repMonthBtn', el);
    if (repMonth) repMonth.addEventListener('click', function () { generate('month'); });
  }

  AMI.views.stats = {
    onDataChanged: function (entity) {
      if (['todos', 'schedules', 'meetings', 'docs', 'chat', 'settings', 'providers'].indexOf(entity) < 0) return;
      if (_dcTimer) clearTimeout(_dcTimer);
      _dcTimer = setTimeout(function () {
        _dcTimer = null;
        if (App.current !== 'stats') return;
        var el = document.getElementById('view');
        if (el) AMI.views.stats.render(el);
      }, 350);
    },
    async render(el) {
      if (!AMI.viz) {
        el.innerHTML = '<div class="page"><div class="empty" style="padding:60px 0;">统计模块加载失败（viz.js 未加载）</div></div>';
        return;
      }
      var data = null;
      try {
        data = await window.ami.invoke('stats:get');
      } catch (e) {
        data = null;
      }
      if (!data) {
        el.innerHTML = '<div class="page"><div class="empty" style="padding:60px 0;">读取统计数据失败，请稍后重试</div></div>';
        return;
      }
      renderBody(el, data);
    }
  };

  // 供 E2E / 调试：本模块的本地报告生成
  AMI.views.stats._localReport = localReport;
})();