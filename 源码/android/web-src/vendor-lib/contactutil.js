'use strict';

// 联系人工具：字段规范化 / 校验、mailto 链接、ICS 会议邀请文件生成（纯函数，便于单测）

const crypto = require('node:crypto');
const T = require('./timeutil');

const ROLES = ['客户', '同事', '上级', '下属', '供应商', '合作伙伴', '朋友', '其他'];

function clean(v, max) {
  return String(v == null ? '' : v).trim().slice(0, max);
}

function normalizeContact(data = {}) {
  const rawRole = clean(data.role, 20);
  return {
    name: clean(data.name, 60),
    company: clean(data.company, 100),
    title: clean(data.title, 80),
    role: ROLES.includes(rawRole) ? rawRole : rawRole ? '其他' : '',
    phone: clean(data.phone, 40),
    email: clean(data.email, 120).toLowerCase(),
    birthday: clean(data.birthday, 10),
    note: clean(data.note, 500),
  };
}

function validateContact(data) {
  const v = normalizeContact(data);
  if (!v.name) return { ok: false, error: '请填写联系人姓名', value: v };
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) {
    return { ok: false, error: '邮箱格式不正确，请检查后重试', value: v };
  }
  if (v.birthday && !/^\d{1,2}-\d{1,2}$|^\d{4}-\d{1,2}-\d{1,2}$/.test(v.birthday)) {
    return { ok: false, error: '生日格式请写 MM-DD 或 YYYY-MM-DD', value: v };
  }
  if (v.birthday) v.birthday = /^\d{4}-/.test(v.birthday) ? v.birthday.replace(/^(\d{4})-(\d)-/, '$1-0$2-').replace(/-(\d)$/, '-0$1') : v.birthday.replace(/^(\d)-/, '0$1-').replace(/-(\d)$/, '-0$1');
  return { ok: true, value: v };
}

function buildMailtoUrl({ to, subject = '', body = '', cc = '' } = {}) {
  const addr = String(to || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr)) return { ok: false, error: '收件人邮箱格式不正确' };
  const params = [];
  const subj = String(subject || '').trim().slice(0, 200);
  const text = String(body || '').slice(0, 12000);
  params.push('subject=' + encodeURIComponent(subj));
  params.push('body=' + encodeURIComponent(text));
  const c = String(cc || '').trim();
  if (c && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) params.push('cc=' + encodeURIComponent(c));
  return { ok: true, url: 'mailto:' + encodeURIComponent(addr).replace(/%40/g, '@') + '?' + params.join('&') };
}

function icsEscape(s) {
  return String(s == null ? '' : s)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldLine(line) {
  const s = String(line || '');
  // 以字符数保守折行（中文单字 3 字节，60 字约 180 字节，避免超过 75 字节 RFC 建议但兼容主流客户端）
  if (s.length <= 60) return s;
  const parts = [];
  for (let i = 0; i < s.length; i += 60) parts.push(s.slice(i, i + 60));
  return parts.join('\r\n ');
}

function compactDate(dateStr) {
  const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  return `${m[1]}${T.pad2(+m[2])}${T.pad2(+m[3])}`;
}

function compactTime(timeStr) {
  const m = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const hh = +m[1];
  const mm = +m[2];
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${T.pad2(hh)}${T.pad2(mm)}00`;
}

function toUtcStamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

/**
 * 生成 .ics 会议邀请（本地浮动时间，兼容 Outlook / Windows 邮件 / Google / Apple 日历）
 * @param {object} opts { title, date, start, end, location, description, attendeeName, attendeeEmail, organizerName, uid?, now? }
 */
function buildIcs(opts = {}) {
  const title = clean(opts.title, 160) || '会议邀请';
  const date = compactDate(opts.date);
  const start = compactTime(opts.start || '09:00');
  let end = compactTime(opts.end || '');
  if (!date) return { ok: false, error: '请选择会议日期' };
  if (!start) return { ok: false, error: '请填写有效的开始时间（HH:mm）' };
  if (opts.end && !end) return { ok: false, error: '结束时间格式应为 HH:mm' };
  const startMin = +String(opts.start || '09:00').slice(0, 2) * 60 + +String(opts.start || '09:00').slice(3, 5);
  let endMin = end ? +String(opts.end).slice(0, 2) * 60 + +String(opts.end).slice(3, 5) : startMin + 60;
  if (endMin <= startMin) return { ok: false, error: '结束时间要晚于开始时间' };
  const eh = Math.floor(endMin / 60);
  const em = endMin % 60;
  if (eh > 23) return { ok: false, error: '会议结束时间不能跨天' };
  const endCompact = `${T.pad2(eh)}${T.pad2(em)}00`;
  const now = opts.now || new Date();
  const uid = opts.uid || crypto.randomUUID() + '@ami.local';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//yht制作//阿秘 AI 秘书//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    'UID:' + uid,
    'DTSTAMP:' + toUtcStamp(now),
    `DTSTART:${date}T${start}`,
    `DTEND:${date}T${endCompact}`,
    'SUMMARY:' + icsEscape(title),
  ];
  if (opts.location) lines.push('LOCATION:' + icsEscape(clean(opts.location, 200)));
  let desc = String(opts.description || '').trim().slice(0, 4000);
  if (opts.attendeeName && !desc.includes(opts.attendeeName)) desc = (desc ? desc + '\n' : '') + '参会人：' + opts.attendeeName;
  if (desc) lines.push('DESCRIPTION:' + icsEscape(desc));
  if (opts.organizerName) lines.push('ORGANIZER;CN=' + icsEscape(clean(opts.organizerName, 60)) + ':mailto:ami@localhost');
  if (opts.attendeeEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(opts.attendeeEmail).trim())) {
    lines.push(
      'ATTENDEE;CN=' +
        icsEscape(clean(opts.attendeeName || opts.attendeeEmail, 80)) +
        ';ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:' +
        opts.attendeeEmail.trim()
    );
  }
  lines.push('STATUS:CONFIRMED', 'SEQUENCE:0', 'END:VEVENT', 'END:VCALENDAR');
  return { ok: true, content: lines.map(foldLine).join('\r\n') + '\r\n', uid };
}

function buildInviteText(opts = {}) {
  const lines = [];
  lines.push('会议邀请：' + (clean(opts.title, 160) || '会议'));
  if (opts.date) lines.push('时间：' + opts.date + (opts.start ? ' ' + opts.start : '') + (opts.end ? ' - ' + opts.end : ''));
  if (opts.location) lines.push('地点：' + clean(opts.location, 200));
  if (opts.attendeeName) lines.push('参会人：' + clean(opts.attendeeName, 80));
  if (opts.description) lines.push('', String(opts.description).trim().slice(0, 2000));
  return lines.join('\n');
}

module.exports = {
  ROLES,
  normalizeContact,
  validateContact,
  buildMailtoUrl,
  buildIcs,
  buildInviteText,
  icsEscape,
  foldLine,
};