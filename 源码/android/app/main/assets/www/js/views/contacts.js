/* 阿秘 · 联系人（v1.2.0：结构化通讯录 + 写邮件 + 会议邀请 / .ics / 加入日程） */
(function () {
  var D = AMI.dom,
    icon = AMI.icon,
    esc = D.esc;

  AMI.views = AMI.views || {};

  var ROLES = ['客户', '同事', '上级', '下属', '供应商', '合作伙伴', '朋友', '其他'];
  var ROLE_CLASS = {
    客户: 'accent',
    同事: 'jade',
    上级: 'gold',
    下属: '',
    供应商: '',
    合作伙伴: 'jade',
    朋友: 'gold',
    其他: ''
  };

  var state = { query: '', role: '' };
  var items = [];
  var rootEl = null;

  function todayStr() {
    var n = new Date();
    return n.getFullYear() + '-' + D.pad2(n.getMonth() + 1) + '-' + D.pad2(n.getDate());
  }

  function initial(name) {
    var s = String(name || '').trim();
    return s ? s.slice(0, 1).toUpperCase() : '?';
  }

  function avatarClass(name) {
    var s = String(name || '');
    var n = 0;
    for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 97;
    return 'av' + (n % 5);
  }

  function roleTag(role) {
    if (!role) return '';
    return '<span class="tag ' + (ROLE_CLASS[role] || '') + '">' + esc(role) + '</span>';
  }

  function matches(c, q) {
    if (!q) return true;
    var hay = [c.name, c.company, c.title, c.role, c.phone, c.email, c.birthday, c.note].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }

  function filtered() {
    var q = String(state.query || '').trim().toLowerCase();
    return items.filter(function (c) {
      if (state.role && c.role !== state.role) return false;
      return matches(c, q);
    });
  }

  function contactRowHtml(c) {
    var sub = [c.title, c.company].filter(Boolean).join(' · ');
    var meta = [];
    if (c.phone) meta.push('<span class="c-meta-item">' + esc(c.phone) + '</span>');
    if (c.email) meta.push('<span class="c-meta-item">' + esc(c.email) + '</span>');
    var mailDisabled = c.email ? '' : ' disabled';
    return (
      '<div class="contact-row" data-id="' +
      esc(c.id) +
      '">' +
      '<div class="c-avatar ' +
      avatarClass(c.name) +
      '">' +
      esc(initial(c.name)) +
      '</div>' +
      '<div class="c-main">' +
      '<div class="c-top">' +
      '<div class="c-line1"><span class="c-name">' +
      esc(c.name) +
      '</span>' +
      roleTag(c.role) +
      '</div>' +
      '<div class="c-tools">' +
      '<button class="icon-btn" data-act="edit" type="button" title="编辑" aria-label="编辑联系人">' +
      icon('edit', 15) +
      '</button>' +
      '<button class="icon-btn danger" data-act="del" type="button" title="删除" aria-label="删除联系人">' +
      icon('trash', 15) +
      '</button>' +
      '</div>' +
      '</div>' +
      (sub ? '<div class="c-sub">' + esc(sub) + '</div>' : '') +
      (meta.length ? '<div class="c-meta">' + meta.join('') + '</div>' : '') +
      '</div>' +
      '<div class="c-actions">' +
      '<button class="btn ghost sm" data-act="mail" type="button"' +
      mailDisabled +
      ' title="' +
      (c.email ? '用系统邮件客户端给 ' + esc(c.name) + ' 写邮件' : '未填写邮箱，无法写邮件') +
      '">' +
      icon('mail', 14) +
      ' 写邮件</button>' +
      '<button class="btn soft sm" data-act="invite" type="button" title="发会议邀请或加入日程">' +
      icon('calendarPlus', 14) +
      ' 邀约</button>' +
      (typeof window.amiMobileCall === 'function'
        ? '<button class="btn ghost sm" data-act="sys" type="button" title="写入手机系统通讯录">' +
          icon('users', 14) +
          ' 存到通讯录</button>'
        : '') +
      '</div></div>'
    );
  }

  function tmFormatCode(code) {
    var s = String(code || '').replace(/\s+/g, '');
    if (/^\d{9}$/.test(s)) return s.slice(0, 3) + ' ' + s.slice(3, 6) + ' ' + s.slice(6);
    if (/^\d{10}$/.test(s)) return s.slice(0, 3) + ' ' + s.slice(3, 6) + ' ' + s.slice(6);
    return s;
  }

  function tmLocationText(m) {
    var parts = ['腾讯会议'];
    if (m && m.meetingCode) parts.push('会议号：' + tmFormatCode(m.meetingCode));
    if (m && m.joinUrl) parts.push('入会链接：' + m.joinUrl);
    return parts.join('｜');
  }

  function emptyHtml() {
    if (!items.length) {
      return (
        '<div class="empty contact-empty"><div class="empty-icon">' +
        icon('users', 28) +
        '</div><div>通讯录还是空的</div><div class="empty-sub">把客户、同事、合作伙伴记在这里，写邮件、发会议邀请、加入日程都只需点一下</div>' +
        '<button class="btn primary mt12" id="cEmptyAdd" type="button">' +
        icon('plus', 15) +
        ' 添加第一位联系人</button></div>'
      );
    }
    return (
      '<div class="empty" style="padding:38px 0;"><div class="empty-icon">' +
      icon('search', 26) +
      '</div><div>没有符合条件的联系人</div><div class="empty-sub">换个关键词，或切回「全部」关系分类</div></div>'
    );
  }

  function paint() {
    if (!rootEl) return;
    var box = D.$('#cList', rootEl);
    var count = D.$('#cCount', rootEl);
    if (count) {
      var f = filtered().length;
      count.textContent = f === items.length ? '共 ' + items.length + ' 位联系人' : '显示 ' + f + ' / ' + items.length + ' 位联系人';
    }
    if (!box) return;
    var list = filtered();
    box.innerHTML = list.length ? '<div class="contact-list">' + list.map(contactRowHtml).join('') + '</div>' : emptyHtml();
    var emptyAdd = D.$('#cEmptyAdd', box);
    if (emptyAdd) emptyAdd.addEventListener('click', function () { openContactModal(null); });
    D.$$('.contact-row', box).forEach(function (row) {
      var id = row.getAttribute('data-id');
      var c = items.filter(function (x) { return x.id === id; })[0];
      if (!c) return;
      var mailBtn = row.querySelector('[data-act="mail"]');
      if (mailBtn) mailBtn.addEventListener('click', function () { openMailModal(c); });
      var invBtn = row.querySelector('[data-act="invite"]');
      if (invBtn) invBtn.addEventListener('click', function () { openInviteModal(c); });
      var sysBtn = row.querySelector('[data-act="sys"]');
      if (sysBtn) {
        sysBtn.addEventListener('click', function () {
          if (typeof window.amiMobileCall !== 'function') return;
          sysBtn.disabled = true;
          window.amiMobileCall('systemContactAdd', {
            name: c.name || '',
            phone: c.phone || '',
            email: c.email || '',
            company: c.company || '',
            title: c.title || '',
            note: c.note || '',
          }, 120000)
            .then(function (r) {
              sysBtn.disabled = false;
              if (r && r.ok) D.toast('已保存到系统通讯录', 'ok', 2400);
              else D.toast((r && r.error) || '写入系统通讯录失败', 'warn', 3400);
            })
            .catch(function (e) {
              sysBtn.disabled = false;
              D.toast('写入系统通讯录失败：' + String((e && e.message) || e), 'warn', 3200);
            });
        });
      }
      var editBtn = row.querySelector('[data-act="edit"]');
      if (editBtn) editBtn.addEventListener('click', function () { openContactModal(c); });
      var delBtn = row.querySelector('[data-act="del"]');
      if (delBtn)
        delBtn.addEventListener('click', async function () {
          var ok = await D.confirmBox({
            title: '删除联系人',
            text: '确定删除联系人「' + c.name + '」吗？删除后不可恢复。',
            danger: true,
            okText: '删除'
          });
          if (!ok) return;
          await window.ami.invoke('contacts:remove', { id: c.id });
          D.toast('已删除', 'ok', 1400);
          await reload();
        });
    });
  }

  async function reload() {
    try {
      items = (await window.ami.invoke('contacts:list')) || [];
    } catch (e) {
      items = [];
    }
    paint();
  }

  function roleOptions(cur) {
    return (
      '<option value="">未分类</option>' +
      ROLES.map(function (r) {
        return '<option value="' + esc(r) + '"' + (cur === r ? ' selected' : '') + '>' + esc(r) + '</option>';
      }).join('')
    );
  }

  function openContactModal(c) {
    var isEdit = !!c;
    var d = c || { name: '', company: '', title: '', role: '', phone: '', email: '', birthday: '', note: '' };
    D.showModal({
      title: isEdit ? '编辑联系人' : '添加联系人',
      bodyHtml:
        '<div class="two-col">' +
        '<div class="field"><label>姓名（必填）</label><input id="ctName" class="input" maxlength="60" placeholder="如：示例联系人" value="' + esc(d.name || '') + '" /></div>' +
        '<div class="field"><label>关系</label><select id="ctRole" class="select">' + roleOptions(d.role || '') + '</select></div>' +
        '</div>' +
        '<div class="two-col">' +
        '<div class="field"><label>公司 / 单位</label><input id="ctCompany" class="input" maxlength="100" placeholder="如：示例公司" value="' + esc(d.company || '') + '" /></div>' +
        '<div class="field"><label>职位</label><input id="ctTitle" class="input" maxlength="80" placeholder="如：示例职位" value="' + esc(d.title || '') + '" /></div>' +
        '</div>' +
        '<div class="two-col">' +
        '<div class="field"><label>手机</label><input id="ctPhone" class="input" maxlength="40" placeholder="如：手机号" value="' + esc(d.phone || '') + '" /></div>' +
        '<div class="field"><label>邮箱</label><input id="ctEmail" class="input" maxlength="120" placeholder="如：name@example.com" value="' + esc(d.email || '') + '" /></div>' +
        '</div>' +
        '<div class="field"><label>生日（可选）</label><input id="ctBirthday" class="input" maxlength="10" placeholder="MM-DD 或 YYYY-MM-DD，如 06-15" value="' + esc(d.birthday || '') + '" /></div>' +
        '<div class="field"><label>备注</label><textarea id="ctNote" class="textarea" rows="3" maxlength="500" placeholder="沟通偏好、合作背景、注意事项…">' +
        esc(d.note || '') +
        '</textarea></div>' +
        '<div class="form-error" id="ctError"></div>',
      footerHtml:
        '<button class="btn ghost" data-act="cancel" type="button">取消</button><button class="btn primary" data-act="save" type="button">' +
        (isEdit ? '保存修改' : '添加联系人') +
        '</button>',
      onMount: function (card, close) {
        var errEl = card.querySelector('#ctError');
        card.querySelector('[data-act="cancel"]').addEventListener('click', close);
        card.querySelector('[data-act="save"]').addEventListener('click', async function () {
          var payload = {
            name: card.querySelector('#ctName').value.trim(),
            role: card.querySelector('#ctRole').value,
            company: card.querySelector('#ctCompany').value.trim(),
            title: card.querySelector('#ctTitle').value.trim(),
            phone: card.querySelector('#ctPhone').value.trim(),
            email: card.querySelector('#ctEmail').value.trim(),
            birthday: card.querySelector('#ctBirthday').value.trim(),
            note: card.querySelector('#ctNote').value
          };
          if (!payload.name) {
            errEl.textContent = '请填写联系人姓名';
            card.querySelector('#ctName').focus();
            return;
          }
          var r = isEdit
            ? await window.ami.invoke('contacts:update', { id: c.id, ...payload })
            : await window.ami.invoke('contacts:add', payload);
          if (!r || !r.ok) {
            errEl.textContent = (r && r.error) || '保存失败，请检查后重试';
            return;
          }
          close();
          D.toast(isEdit ? '联系人已更新' : '已添加联系人', 'ok', 1600);
          await reload();
        });
      }
    });
  }

  function mailGreeting(c) {
    return c.name + '，您好：\n\n\n\n此致\n敬礼';
  }

  function openMailModal(c) {
    D.showModal({
      title: '写邮件给 ' + c.name,
      bodyHtml:
        '<div class="mail-to"><span class="mail-to-label">收件人</span><span class="mail-to-addr">' +
        esc(c.name) +
        ' &lt;' +
        esc(c.email) +
        '&gt;</span></div>' +
        '<div class="field"><label>主题</label><input id="mailSubject" class="input" maxlength="200" placeholder="如：关于项目进度的确认" /></div>' +
        '<div class="field"><label>正文</label><textarea id="mailBody" class="textarea" rows="8" maxlength="12000">' +
        esc(mailGreeting(c)) +
        '</textarea></div>' +
        '<div class="modal-note">阿秘会调用系统默认邮件客户端并预填好收件人、主题和正文，不会自动发送，发送前你还可以在邮件客户端里再检查。</div>' +
        '<div class="form-error" id="mailError"></div>',
      footerHtml:
        '<button class="btn ghost" data-act="copy" type="button">' +
        icon('copy', 14) +
        ' 复制邮件内容</button><button class="btn primary" data-act="open" type="button">' +
        icon('send', 14) +
        ' 打开邮件客户端</button>',
      onMount: function (card, close) {
        var errEl = card.querySelector('#mailError');
        var subjectEl = card.querySelector('#mailSubject');
        var bodyEl = card.querySelector('#mailBody');
        card.querySelector('[data-act="copy"]').addEventListener('click', async function () {
          var text = '收件人：' + c.name + ' <' + c.email + '>\n主题：' + subjectEl.value.trim() + '\n\n' + bodyEl.value;
          var ok = await D.copyText(text);
          D.toast(ok ? '已复制邮件内容' : '复制失败，请手动选择复制', ok ? 'ok' : 'warn', 1600);
        });
        card.querySelector('[data-act="open"]').addEventListener('click', async function () {
          errEl.textContent = '';
          var r = await window.ami.invoke('contacts:mailto', {
            to: c.email,
            subject: subjectEl.value.trim(),
            body: bodyEl.value
          });
          if (!r || !r.ok) {
            errEl.textContent = (r && r.error) || '生成邮件链接失败';
            return;
          }
          var opened = await window.ami.invoke('shell:openMailto', { url: r.url });
          if (!opened || !opened.ok) {
            errEl.textContent = (opened && opened.error) || '打开邮件客户端失败';
            return;
          }
          D.toast('已交给系统邮件客户端；若没有弹出，请检查手机是否已配置默认邮件应用', 'ok', 3600);
        });
      }
    });
  }

  async function openInviteModal(c) {
    var defaultTitle = '与' + c.name + '的会议';
    var tmConfigured = false;
    var tmBroken = false;
    var personalCode = '';
    var personalUrl = '';
    try {
      var tmSt = await window.ami.invoke('tencentMeeting:status');
      tmConfigured = !!(tmSt && tmSt.configured);
      tmBroken = !!(tmSt && tmSt.broken && !tmConfigured);
      var pc = String((tmSt && tmSt.personalCode) || '').replace(/[^0-9]/g, '');
      if (/^\d{10}$/.test(pc)) {
        personalCode = pc;
        personalUrl = String((tmSt && tmSt.personalJoinUrl) || 'https://meeting.tencent.com/p/' + pc);
      }
    } catch (e) {}

    function quickRow(id, ic, cls, title, sub, action) {
      return (
        '<button type="button" class="inv-quick-row' + (cls ? ' ' + cls : '') + '" id="' + id + '">' +
        '<span class="inv-quick-ic">' + icon(ic, 16) + '</span>' +
        '<span class="inv-quick-main"><span class="inv-quick-t">' + esc(title) + '</span>' +
        '<span class="inv-quick-s">' + esc(sub) + '</span></span>' +
        '<span class="inv-quick-go">' + esc(action) + icon('chevron', 14) + '</span>' +
        '</button>'
      );
    }
    var quickRows = '';
    if (personalCode) {
      quickRows += quickRow('invTmMine', 'camera', 'is-primary', '我的腾讯会议', '会议号 ' + tmFormatCode(personalCode) + ' · 一键填入', '填入');
    }
    if (tmConfigured) {
      quickRows += quickRow('invTmAuto', 'calendarPlus', personalCode ? '' : 'is-primary', '自动新建腾讯会议', '新建会议号与链接 · 占 1 次额度', '创建');
    } else if (!personalCode) {
      quickRows += quickRow('invTmAuto', 'camera', 'is-primary', tmBroken ? '腾讯会议 Token 需重新填写' : '腾讯会议未配置', tmBroken ? '到设置重新填写 Token，或先用剪贴板识别' : '填个人会议号（推荐），不占额度', '去设置');
    }
    quickRows += quickRow('invTmPaste', 'copy', '', '从剪贴板识别邀请', '复制腾讯会议邀请后回来识别', '识别');

    var hintText, showGoSet = false;
    if (personalCode && tmConfigured) {
      hintText = '个人会议号一键填入，不占额度；自动新建会占用调用额度。';
    } else if (personalCode) {
      hintText = tmBroken ? 'Token 无法解密；自动新建需到设置重新填写，个人会议号仍可使用。' : '个人会议号一键填入，不占调用额度；自动新建需到设置配置 Token。';
      showGoSet = true;
    } else if (tmConfigured) {
      hintText = '未填写个人会议号；到设置填写后可一键填入固定会议室，不占额度。';
      showGoSet = true;
    } else {
      hintText = tmBroken ? 'Token 无法解密；可到设置重新填写，或直接填写个人会议号。' : '未配置腾讯会议：可到设置填写个人会议号或 Token，也可以直接用剪贴板识别。';
      showGoSet = true;
    }
    var tmHintHtml = '<span>' + esc(hintText) + '</span>' + (showGoSet ? '<button type="button" class="inv-link-btn" id="invTmGoSet">去设置</button>' : '');

    D.showModal({
      title: '会议邀请 · ' + c.name,
      wide: true,
      bodyHtml:
        '<div class="mail-to"><span class="mail-to-label">参会人</span><span class="mail-to-addr">' +
        esc(c.name) +
        (c.company ? ' · ' + esc(c.company) : '') +
        (c.email ? ' &lt;' + esc(c.email) + '&gt;' : '（未填邮箱，可保存 .ics 或加入日程）') +
        '</span></div>' +
        '<div class="field"><label>会议主题</label><input id="invTitle" class="input" maxlength="160" value="' +
        esc(defaultTitle) +
        '" /></div>' +
        '<div class="field"><label>日期</label><input id="invDate" type="date" class="input" value="' +
        todayStr() +
        '" /></div>' +
        '<div class="inv-time-grid">' +
        '<div class="field"><label>开始</label><input id="invStart" type="time" class="input" value="10:00" /></div>' +
        '<div class="field"><label>结束</label><input id="invEnd" type="time" class="input" value="11:00" /></div>' +
        '</div>' +
        '<div class="field"><label>地点（可选）</label>' +
        '<input id="invLocation" class="input inv-loc-input" maxlength="200" placeholder="如：三楼会议室 / 腾讯会议" />' +
        '<div class="inv-tm-quick" id="invTmQuick">' + quickRows + '</div>' +
        '<div class="inv-tm-hint" id="invTmHint">' + tmHintHtml + '</div>' +
        '<div class="inv-tm-card" id="invTmCard" hidden>' +
        '<div class="inv-tm-head"><span class="inv-tm-badge" id="invTmBadge"></span><span class="inv-tm-code" id="invTmCode"></span></div>' +
        '<div class="inv-tm-link" id="invTmLink"></div>' +
        '<div class="inv-tm-note" id="invTmNote" hidden></div>' +
        '<div class="inv-tm-actions">' +
        '<button type="button" class="btn primary sm" id="invTmLaunch" hidden>' +
        icon('camera', 13) +
        ' 打开腾讯会议</button>' +
        '<button type="button" class="btn ghost sm" id="invTmCopyCode">' +
        icon('copy', 13) +
        ' 复制会议号</button>' +
        '<button type="button" class="btn ghost sm" id="invTmOpen">打开入会链接 ↗</button>' +
        '<button type="button" class="btn soft sm" id="invTmSync" hidden>更新腾讯会议</button>' +
        '</div>' +
        '<div class="inv-tm-warn" id="invTmWarn" hidden></div>' +
        '<div class="inv-tm-foot"><button type="button" class="inv-link-btn" id="invTmManual">改回手动填写</button>' +
        '<button type="button" class="inv-link-btn" id="invTmRecreate" hidden>重新创建</button></div>' +
        '</div>' +
        '</div>' +
        '<div class="field"><label>说明（可选）</label><textarea id="invDesc" class="textarea" rows="3" maxlength="2000" placeholder="议题、准备材料、参会提醒…"></textarea></div>' +
        '<div class="field"><label>邀请预览</label><textarea id="invPreview" class="textarea inv-preview" rows="5" readonly></textarea></div>' +
        '<div class="result-foot" id="invStatus"></div>' +
        '<div class="form-error" id="invError"></div>',
      footerHtml:
        '<button class="btn ghost" data-act="copy" type="button" id="invCopy">' +
        icon('copy', 14) +
        ' 复制邀请文案</button><button class="btn ghost" data-act="ics" type="button" id="invSave">' +
        icon('download', 14) +
        ' 保存 .ics</button><button class="btn ghost" data-act="syscal" type="button" id="invSysCal"' +
        (typeof window.amiMobileCall === 'function' ? '' : ' style="display:none"') +
        '>' +
        icon('calendarPlus', 14) +
        ' 写入系统日历</button><button class="btn primary" data-act="add" type="button" id="invAdd">' +
        icon('calendarPlus', 14) +
        ' 加入日程</button>',
      onMount: function (card, close) {
        var titleEl = card.querySelector('#invTitle');
        var dateEl = card.querySelector('#invDate');
        var startEl = card.querySelector('#invStart');
        var endEl = card.querySelector('#invEnd');
        var locEl = card.querySelector('#invLocation');
        var descEl = card.querySelector('#invDesc');
        var previewEl = card.querySelector('#invPreview');
        var statusEl = card.querySelector('#invStatus');
        var errEl = card.querySelector('#invError');
        var addBtn = card.querySelector('#invAdd');
        var icsBtn = card.querySelector('#invSave');
        var copyBtn = card.querySelector('#invCopy');
        var sysCalBtn = card.querySelector('#invSysCal');
        var tmCard = card.querySelector('#invTmCard');
        var tmQuick = card.querySelector('#invTmQuick');
        var tmMineBtn = card.querySelector('#invTmMine');
        var tmAutoBtn = card.querySelector('#invTmAuto');
        var tmPasteBtn = card.querySelector('#invTmPaste');
        var tmBadge = card.querySelector('#invTmBadge');
        var tmCode = card.querySelector('#invTmCode');
        var tmLink = card.querySelector('#invTmLink');
        var tmNote = card.querySelector('#invTmNote');
        var tmSyncBtn = card.querySelector('#invTmSync');
        var tmLaunchBtn = card.querySelector('#invTmLaunch');
        var tmWarn = card.querySelector('#invTmWarn');
        var tmCopyCodeBtn = card.querySelector('#invTmCopyCode');
        var tmOpenBtn = card.querySelector('#invTmOpen');
        var tmManualBtn = card.querySelector('#invTmManual');
        var tmRecreateBtn = card.querySelector('#invTmRecreate');
        var tmGoSet = card.querySelector('#invTmGoSet');
        var created = null;
        var picked = null;
        var busy = false;
        var added = false;

        function activeMeeting() {
          return created || picked;
        }

        function collect() {
          return {
            title: titleEl.value.trim() || defaultTitle,
            date: dateEl.value,
            start: startEl.value,
            end: endEl.value,
            location: locEl.value.trim(),
            description: descEl.value.trim(),
            attendeeName: c.name,
            attendeeEmail: c.email || '',
            contactId: c.id
          };
        }

        function buildPreviewText(o) {
          var lines = ['会议邀请：' + (o.title || '会议')];
          if (o.date) lines.push('时间：' + o.date + (o.start ? ' ' + o.start : '') + (o.end ? ' - ' + o.end : ''));
          if (o.location) lines.push('地点：' + o.location);
          lines.push('参会人：' + o.attendeeName);
          if (o.description) lines.push('', o.description);
          return lines.join('\n');
        }

        function refreshPreview() {
          previewEl.value = buildPreviewText(collect());
        }

        function validateDateTime(o) {
          if (!o.date) return '请选择会议日期';
          if (!o.start || !o.end) return '请填写开始和结束时间';
          if (o.end <= o.start) return '结束时间要晚于开始时间';
          return '';
        }

        function coreSnapshot(o) {
          return JSON.stringify({ title: o.title, date: o.date, start: o.start, end: o.end, description: o.description });
        }

        function isStale() {
          return !!(created && created.snapshot !== coreSnapshot(collect()));
        }

        function syncFooterDisabled() {
          [copyBtn, icsBtn, sysCalBtn, addBtn, tmSyncBtn, tmLaunchBtn, tmCopyCodeBtn, tmOpenBtn, tmManualBtn, tmRecreateBtn, tmMineBtn, tmAutoBtn, tmPasteBtn].forEach(function (b) {
            if (b) b.disabled = busy;
          });
          if (!busy && addBtn) addBtn.disabled = !!added;
          if (tmQuick) tmQuick.classList.toggle('is-busy', busy);
        }

        function resetAdded() {
          added = false;
          addBtn.innerHTML = icon('calendarPlus', 14) + ' 加入日程';
          syncFooterDisabled();
        }

        function updateTmCardUI() {
          if (busy) return;
          var cur = activeMeeting();
          if (!cur) {
            tmCard.hidden = true;
            tmQuick.hidden = false;
            tmCard.classList.remove('is-stale');
            tmWarn.hidden = true;
            tmWarn.textContent = '';
            if (tmLaunchBtn) tmLaunchBtn.hidden = true;
            return;
          }
          tmCard.hidden = false;
          tmQuick.hidden = true;
          if (picked) {
            tmCard.classList.remove('is-stale');
            tmBadge.className = 'inv-tm-badge';
            tmBadge.innerHTML = icon('check', 13) + '<span>' + (picked.kind === 'personal' ? '我的腾讯会议' : '腾讯会议已填入') + '</span>';
            tmCode.hidden = !picked.meetingCode;
            tmCode.textContent = picked.meetingCode ? '会议号 ' + tmFormatCode(picked.meetingCode) : '';
            tmLink.hidden = !picked.joinUrl;
            tmLink.textContent = picked.joinUrl || '';
            tmLink.title = picked.joinUrl || '';
            tmNote.hidden = false;
            tmNote.textContent = picked.kind === 'personal'
              ? '改主题、时间或说明只更新邀请文案和日程，会议号与链接不变。点「打开腾讯会议」后勾选「使用个人会议号」并进入会议。'
              : '已从剪贴板填入会议信息；改主题、时间或说明只更新邀请文案，会议号和链接不变。';
            tmSyncBtn.hidden = true;
            tmLaunchBtn.hidden = picked.kind !== 'personal';
            tmCopyCodeBtn.hidden = !picked.meetingCode;
            tmOpenBtn.hidden = !picked.joinUrl;
            tmRecreateBtn.hidden = true;
            tmWarn.hidden = true;
            tmWarn.textContent = '';
            return;
          }
          var stale = isStale();
          tmCard.classList.toggle('is-stale', stale);
          tmBadge.className = 'inv-tm-badge' + (stale ? ' is-stale' : '');
          tmBadge.innerHTML = icon(stale ? 'alert' : 'check', 13) + '<span>' + (stale ? '会议信息已变更' : '腾讯会议已创建') + '</span>';
          tmCode.hidden = !created.meetingCode;
          tmCode.textContent = created.meetingCode ? '会议号 ' + tmFormatCode(created.meetingCode) : '';
          tmLink.hidden = !created.joinUrl;
          tmLink.textContent = created.joinUrl || '';
          tmLink.title = created.joinUrl || '';
          tmNote.hidden = true;
          tmNote.textContent = '';
          tmWarn.hidden = !stale;
          tmWarn.textContent = stale ? '主题、时间或说明已修改；点「更新腾讯会议」，或在复制、保存前会自动更新。' : '';
          tmSyncBtn.hidden = !stale;
          tmLaunchBtn.hidden = true;
          tmCopyCodeBtn.hidden = !created.meetingCode;
          tmOpenBtn.hidden = !created.joinUrl;
          tmRecreateBtn.hidden = false;
        }

        function applyMeeting(m, snap) {
          picked = null;
          created = {
            meetingId: m.meetingId || (created && created.meetingId) || '',
            meetingCode: m.meetingCode || '',
            joinUrl: m.joinUrl || '',
            snapshot: snap || coreSnapshot(collect()),
            location: ''
          };
          created.location = tmLocationText(created);
          locEl.value = created.location;
          updateTmCardUI();
          refreshPreview();
          resetAdded();
        }

        function setCreateBusy(b) {
          if (tmAutoBtn) {
            var go = tmAutoBtn.querySelector('.inv-quick-go');
            if (go) go.textContent = b ? '创建中…' : '创建';
          }
          if (tmRecreateBtn) tmRecreateBtn.textContent = b ? '创建中…' : '重新创建';
        }

        async function doCreate() {
          var o = collect();
          var verr = validateDateTime(o);
          if (verr) {
            errEl.textContent = verr;
            D.toast(verr, 'warn', 2600);
            return false;
          }
          busy = true;
          syncFooterDisabled();
          setCreateBusy(true);
          errEl.textContent = '';
          statusEl.textContent = '';
          var r;
          try {
            r = await window.ami.invoke('tencentMeeting:create', {
              subject: o.title,
              date: o.date,
              start: o.start,
              end: o.end,
              description: o.description
            });
          } catch (e) {
            r = { ok: false, error: String((e && e.message) || e) };
          }
          busy = false;
          setCreateBusy(false);
          if (!r || !r.ok) {
            var msg = (r && r.error) || '创建腾讯会议失败';
            updateTmCardUI();
            syncFooterDisabled();
            errEl.textContent = msg;
            D.toast(msg, 'warn', 3600);
            return false;
          }
          applyMeeting(r.meeting, coreSnapshot(o));
          syncFooterDisabled();
          D.toast('腾讯会议已创建：会议号 ' + tmFormatCode(r.meeting.meetingCode), 'ok', 2600);
          return true;
        }

        async function doUpdate() {
          if (!created) return false;
          var o = collect();
          var verr = validateDateTime(o);
          if (verr) {
            errEl.textContent = verr;
            D.toast(verr, 'warn', 2600);
            return false;
          }
          var snap = coreSnapshot(o);
          var prev = { meetingId: created.meetingId, meetingCode: created.meetingCode, joinUrl: created.joinUrl };
          busy = true;
          syncFooterDisabled();
          if (tmSyncBtn) tmSyncBtn.textContent = '更新中…';
          errEl.textContent = '';
          var r;
          try {
            r = await window.ami.invoke('tencentMeeting:update', {
              meetingId: prev.meetingId,
              subject: o.title,
              date: o.date,
              start: o.start,
              end: o.end,
              description: o.description,
              fallbackMeeting: { meetingCode: prev.meetingCode, joinUrl: prev.joinUrl }
            });
          } catch (e) {
            r = { ok: false, error: String((e && e.message) || e) };
          }
          busy = false;
          if (tmSyncBtn) tmSyncBtn.textContent = '更新腾讯会议';
          if (!r || !r.ok) {
            var msg = (r && r.error) || '更新腾讯会议失败';
            updateTmCardUI();
            syncFooterDisabled();
            errEl.textContent = msg;
            D.toast(msg, 'warn', 3600);
            return false;
          }
          applyMeeting(r.meeting, snap);
          syncFooterDisabled();
          D.toast('腾讯会议信息已更新', 'ok', 2200);
          return true;
        }

        async function ensureMeetingFresh() {
          if (!created) return true;
          if (!isStale()) return true;
          return await doUpdate();
        }

        function onInviteFieldChange(x) {
          var dropped = false;
          if (x === locEl && picked && !busy && locEl.value.trim() !== picked.location) {
            picked = null;
            dropped = true;
          }
          refreshPreview();
          resetAdded();
          errEl.textContent = '';
          if ((activeMeeting() || dropped) && !busy) updateTmCardUI();
        }

        [titleEl, dateEl, startEl, endEl, locEl, descEl].forEach(function (x) {
          x.addEventListener('input', function () {
            onInviteFieldChange(x);
          });
          x.addEventListener('change', function () {
            onInviteFieldChange(x);
          });
        });
        refreshPreview();

        function goTmSettings() {
          if (typeof close === 'function') close();
          if (window.App && typeof App.go === 'function') App.go('settings', { section: 'tencentMeeting' });
        }

        if (tmMineBtn)
          tmMineBtn.addEventListener('click', function () {
            if (busy || !personalCode) return;
            errEl.textContent = '';
            picked = { kind: 'personal', meetingCode: personalCode, joinUrl: personalUrl, location: '' };
            picked.location = tmLocationText(picked);
            locEl.value = picked.location;
            updateTmCardUI();
            refreshPreview();
            resetAdded();
            D.toast('已填入我的腾讯会议：' + tmFormatCode(personalCode), 'ok', 2200);
          });

        if (tmLaunchBtn)
          tmLaunchBtn.addEventListener('click', async function () {
            if (busy) return;
            errEl.textContent = '';
            var r = null;
            try {
              r = await window.ami.invoke('app:openTencentMeeting');
            } catch (e) {
              r = { ok: false, error: String((e && e.message) || e) };
            }
            if (!r || !r.ok) {
              var msg = (r && r.error) || '打开腾讯会议失败';
              errEl.textContent = msg;
              D.toast(msg, 'warn', 3200);
            }
          });

        if (tmPasteBtn)
          tmPasteBtn.addEventListener('click', async function () {
            if (busy) return;
            errEl.textContent = '';
            var go = tmPasteBtn.querySelector('.inv-quick-go');
            busy = true;
            syncFooterDisabled();
            if (go) go.textContent = '识别中…';
            var r = null;
            var p = null;
            try {
              r = await window.ami.invoke('clipboard:read');
              if (r && r.ok) p = await window.ami.invoke('tencentMeeting:parseInvite', { text: r.text });
            } catch (e) {
              r = { ok: false, error: String((e && e.message) || e) };
            }
            busy = false;
            if (go) go.innerHTML = '识别' + icon('chevron', 14);
            syncFooterDisabled();
            if (!r || !r.ok) {
              var e1 = (r && r.error) || '读取剪贴板失败';
              errEl.textContent = e1 + '；也可以长按地点输入框手动粘贴';
              D.toast(e1, 'warn', 3000);
              return;
            }
            if (!p || !p.ok) {
              D.toast((p && p.error) || '没有识别到腾讯会议信息', 'warn', 3200);
              return;
            }
            picked = { kind: 'clipboard', meetingCode: p.meetingCode || '', joinUrl: p.joinUrl || '', location: '' };
            picked.location = tmLocationText(picked);
            locEl.value = picked.location;
            updateTmCardUI();
            refreshPreview();
            resetAdded();
            D.toast('已识别并填入腾讯会议' + (p.meetingCode ? '：' + tmFormatCode(p.meetingCode) : ''), 'ok', 2400);
          });

        if (tmAutoBtn)
          tmAutoBtn.addEventListener('click', async function () {
            if (busy) return;
            errEl.textContent = '';
            if (!tmConfigured) {
              goTmSettings();
              return;
            }
            if (created) {
              if (!isStale()) {
                D.toast('腾讯会议已创建：会议号 ' + tmFormatCode(created.meetingCode), 'ok', 2200);
                return;
              }
              await doUpdate();
              return;
            }
            await doCreate();
          });

        if (tmSyncBtn)
          tmSyncBtn.addEventListener('click', async function () {
            if (busy) return;
            errEl.textContent = '';
            await doUpdate();
          });

        if (tmRecreateBtn)
          tmRecreateBtn.addEventListener('click', async function () {
            if (busy || !created) return;
            var ok = await D.confirmBox({
              title: '重新创建腾讯会议',
              text: '将新建一场腾讯会议并替换当前会议号和入会链接；旧会议不会自动取消，需要时请到腾讯会议 App 取消。会消耗 1 次调用额度。',
              okText: '重新创建'
            });
            if (!ok || busy) return;
            errEl.textContent = '';
            await doCreate();
          });

        if (tmManualBtn)
          tmManualBtn.addEventListener('click', async function () {
            if (busy) return;
            var wasCreated = !!created;
            if (wasCreated) {
              var ok = await D.confirmBox({
                title: '改回手动填写',
                text: '将移除这张会议卡片并按手动方式填写地点；已在腾讯会议创建的会议不会被取消，如需取消请到腾讯会议 App 操作。',
                okText: '改回手动'
              });
              if (!ok || busy) return;
            }
            var prev = activeMeeting();
            var applied = prev && prev.location ? prev.location : '';
            if (applied && locEl.value === applied) locEl.value = '';
            created = null;
            picked = null;
            errEl.textContent = '';
            updateTmCardUI();
            refreshPreview();
            resetAdded();
            if (wasCreated) D.toast('已改为手动填写；已创建的腾讯会议仍保留，需取消请到腾讯会议 App 操作', 'ok', 3600);
            else D.toast('已改为手动填写', 'ok', 1800);
          });

        if (tmCopyCodeBtn)
          tmCopyCodeBtn.addEventListener('click', async function () {
            var cur = activeMeeting();
            if (!cur || !cur.meetingCode) return;
            var ok = await D.copyText(tmFormatCode(cur.meetingCode));
            D.toast(ok ? '已复制会议号' : '复制失败，请手动选择复制', ok ? 'ok' : 'warn', 1600);
          });

        if (tmOpenBtn)
          tmOpenBtn.addEventListener('click', function () {
            var cur = activeMeeting();
            if (!cur || !cur.joinUrl) return;
            window.ami.invoke('shell:open', { url: cur.joinUrl });
          });

        if (tmGoSet) tmGoSet.addEventListener('click', goTmSettings);

        copyBtn.addEventListener('click', async function () {
          if (busy) return;
          errEl.textContent = '';
          if (!(await ensureMeetingFresh())) return;
          var r = await window.ami.invoke('contacts:inviteText', collect());
          var ok = await D.copyText((r && r.text) || previewEl.value);
          D.toast(ok ? '已复制邀请文案' : '复制失败，请手动选择复制', ok ? 'ok' : 'warn', 1600);
        });

        icsBtn.addEventListener('click', async function () {
          if (busy) return;
          errEl.textContent = '';
          statusEl.textContent = '';
          if (!(await ensureMeetingFresh())) return;
          var r = await window.ami.invoke('contacts:saveIcs', collect());
          if (!r || !r.ok) {
            if (r && r.canceled) return;
            errEl.textContent = (r && r.error) || '保存 .ics 失败';
            D.toast(errEl.textContent, 'warn', 3000);
            return;
          }
          statusEl.textContent = '邀请文件已保存：' + (r.filePath || '');
          D.toast('会议邀请（.ics）已保存', 'ok', 2000);
        });

        sysCalBtn.addEventListener('click', async function () {
          if (busy || typeof window.amiMobileCall !== 'function') return;
          errEl.textContent = '';
          statusEl.textContent = '';
          if (!(await ensureMeetingFresh())) return;
          var o = collect();
          var verr = validateDateTime(o);
          if (verr) {
            errEl.textContent = verr;
            return;
          }
          busy = true;
          syncFooterDisabled();
          var r;
          try {
            r = await window.amiMobileCall(
              'systemCalendarAdd',
              {
                title: o.title,
                start: o.date + 'T' + o.start,
                end: o.date + 'T' + o.end,
                location: o.location || '',
                note: '会议对象：' + c.name + (c.email ? ' <' + c.email + '>' : '') + (o.description ? '\n' + o.description : '')
              },
              120000
            );
          } catch (e) {
            r = { ok: false, error: '写入系统日历失败：' + String((e && e.message) || e) };
          }
          busy = false;
          syncFooterDisabled();
          if (r && r.ok) {
            statusEl.textContent = '已写入系统日历：' + o.date + ' ' + o.start + '–' + o.end;
            D.toast('已写入系统日历', 'ok', 2400);
          } else {
            errEl.textContent = (r && r.error) || '写入系统日历失败';
            D.toast(errEl.textContent, 'warn', 3400);
          }
        });

        addBtn.addEventListener('click', async function () {
          if (busy) return;
          errEl.textContent = '';
          statusEl.textContent = '';
          if (!(await ensureMeetingFresh())) return;
          var o = collect();
          var verr = validateDateTime(o);
          if (verr) {
            errEl.textContent = verr;
            return;
          }
          var noteParts = ['会议对象：' + c.name + (c.email ? ' <' + c.email + '>' : '')];
          if (o.location) noteParts.push('地点：' + o.location);
          if (o.description) noteParts.push(o.description);
          var res = await window.ami.invoke('schedules:add', {
            title: o.title,
            start: o.date + 'T' + o.start,
            end: o.date + 'T' + o.end,
            remindBefore: 15,
            note: noteParts.join('\n')
          });
          if (!res || !res.ok) {
            errEl.textContent = (res && res.error) || '加入日程失败';
            return;
          }
          added = true;
          addBtn.innerHTML = icon('check', 14) + ' 已加入日程';
          syncFooterDisabled();
          statusEl.textContent = '已加入日程：' + o.date + ' ' + o.start + '–' + o.end + '（提前 15 分钟提醒）';
          D.toast('已加入日程', 'ok', 2000);
        });
      }
    });
  }

  AMI.views.contacts = {
    onDataChanged: function (entity) {
      if (entity === 'contacts') reload();
    },
    async render(el) {
      rootEl = el;
      var roleChips =
        '<button class="chip' + (!state.role ? ' active' : '') + '" data-role="" type="button">全部</button>' +
        ROLES.map(function (r) {
          return '<button class="chip' + (state.role === r ? ' active' : '') + '" data-role="' + esc(r) + '" type="button">' + esc(r) + '</button>';
        }).join('');
      el.innerHTML =
        '<div class="page contacts-page">' +
        '<header class="page-head">' +
        '<div><div class="eyebrow">CONTACTS · 联系人</div><h1 class="page-title">联系人</h1>' +
        '<div class="page-sub">把客户、同事与合作伙伴结构化记下来：一键写邮件、发会议邀请（.ics）或直接加入日程</div></div>' +
        '<div class="head-actions"><button class="btn primary" id="cAdd" type="button">' +
        icon('plus', 16) +
        ' 添加联系人</button></div>' +
        '</header>' +
        '<section class="card contact-hero">' +
        '<div class="contact-tools">' +
        '<div class="contact-search"><span class="search-box-ico">' +
        icon('search', 16) +
        '</span><input id="cSearch" class="input" type="search" placeholder="搜索姓名、公司、职位、手机、邮箱或备注…" value="' +
        esc(state.query) +
        '" /></div>' +
        '<span class="contact-count" id="cCount"></span>' +
        '</div>' +
        '<div class="chip-row contact-roles" id="cRoles">' +
        roleChips +
        '</div>' +
        '</section>' +
        '<section class="card contact-body"><div id="cList"></div></section>' +
        '</div>';

      D.$('#cAdd', el).addEventListener('click', function () { openContactModal(null); });
      var searchEl = D.$('#cSearch', el);
      if (searchEl)
        searchEl.addEventListener('input', function () {
          state.query = this.value;
          paint();
        });
      D.$$('#cRoles .chip', el).forEach(function (ch) {
        ch.addEventListener('click', function () {
          state.role = ch.getAttribute('data-role') || '';
          D.$$('#cRoles .chip', el).forEach(function (x) {
            x.classList.toggle('active', x === ch);
          });
          paint();
        });
      });
      await reload();
    }
  };
})();