'use strict';

// 腾讯会议 MCP 客户端（个人 Token 模式）
// 官方云端 MCP：https://mcp.meeting.tencent.com/mcp/wemeet-open/v1
// 只负责协议与纯数据校验；Token 的加密保存与文件读写由 backend/entry.js 负责。
// 注意：不在任何错误信息、日志里输出 Token 或请求头。

const MCP_ENDPOINT = 'https://mcp.meeting.tencent.com/mcp/wemeet-open/v1';
const MCP_PROTOCOL_VERSION = '2025-03-26';
const MCP_SKILL_VERSION = '1.1.3';
const CLIENT_INFO = { os: 'Android', agent: 'Ami', model: 'Ami Android' };

function clean(raw) {
  return String(raw == null ? '' : raw).trim();
}

function normalizeToken(raw) {
  const token = clean(raw);
  if (!token) return { ok: false, error: '请先粘贴腾讯会议 Token' };
  if (/[\r\n\t]/.test(token) || /\s/.test(token)) return { ok: false, error: 'Token 格式不正确：应为一行、不能包含空格或换行' };
  if (token.length < 16 || token.length > 200) return { ok: false, error: 'Token 格式不正确：长度不在合理范围内，请重新从官方页面复制' };
  return { ok: true, token };
}

function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  if (y < 2000 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function validTime(s) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) return false;
  return true;
}

function toCstIso(date, time) {
  return date + 'T' + time + ':00+08:00';
}

function validateMeetingInput(payload = {}) {
  const subject = clean(payload.subject);
  if (!subject) return { ok: false, error: '请填写会议主题' };
  if (subject.length > 160) return { ok: false, error: '会议主题不能超过 160 个字' };
  const date = clean(payload.date);
  const start = clean(payload.start);
  const end = clean(payload.end);
  if (!validDate(date)) return { ok: false, error: '请选择有效的会议日期' };
  if (!validTime(start)) return { ok: false, error: '开始时间格式应为 HH:mm' };
  if (!validTime(end)) return { ok: false, error: '结束时间格式应为 HH:mm' };
  if (end <= start) return { ok: false, error: '结束时间要晚于开始时间（暂不支持跨天会议）' };
  const startTime = toCstIso(date, start);
  const endTime = toCstIso(date, end);
  const startMs = Date.parse(startTime);
  if (Number.isFinite(startMs) && startMs < Date.now() - 60 * 1000) {
    return { ok: false, error: '会议开始时间已经过去，请选择晚于当前的时间' };
  }
  let description = clean(payload.description);
  if (description) description = description.slice(0, 2000);
  return {
    ok: true,
    value: { subject, startTime, endTime, timeZone: 'Asia/Shanghai', description },
  };
}

function parseRpcText(raw) {
  let text = String(raw == null ? '' : raw).trim();
  if (!text) throw mcpError('EMPTY', '腾讯会议返回了空响应');
  if (text[0] === '{' || text[0] === '[') {
    try { return JSON.parse(text); } catch { throw mcpError('BAD_JSON', '腾讯会议返回格式异常'); }
  }
  // 兼容 SSE 风格响应：取最后一个 data: JSON 行
  let last = '';
  text.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^data:[ \t]?(.*)$/);
    if (m && m[1]) last = m[1];
  });
  if (last) {
    try { return JSON.parse(last); } catch { throw mcpError('BAD_JSON', '腾讯会议返回格式异常'); }
  }
  throw mcpError('BAD_JSON', '腾讯会议返回格式异常');
}

function mcpError(code, message, extra) {
  const err = new Error(message || '腾讯会议请求失败');
  err.code = code || 'MCP_ERROR';
  if (extra && typeof extra === 'object') Object.assign(err, extra);
  return err;
}

function extractErrorMessage(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  if (typeof obj.error === 'string') return obj.error;
  if (obj.error && typeof obj.error === 'object') {
    return String(obj.error.message || obj.error.msg || obj.error.error || '');
  }
  if (typeof obj.msg === 'string') return obj.msg;
  if (typeof obj.message === 'string') return obj.message;
  return '';
}

function tidyServerMessage(raw) {
  let s = clean(raw);
  if (!s) return '';
  s = s.replace(/^type:[ \t]*[\w-]+[ \t]*,[ \t]*code:[ \t]*[^,]+,[ \t]*msg:[ \t]*/i, '').trim();
  s = s.replace(/^type:[ \t]*[\w-]+[ \t]*,[ \t]*code:[ \t]*[^,]+,[ \t]*message:[ \t]*/i, '').trim();
  return s.slice(0, 300);
}

function mapError(rawMessage, status, fallback) {
  const cleaned = tidyServerMessage(rawMessage);
  const lower = cleaned.toLowerCase();
  if (status === 401 || status === 403 || /token\s*not\s*found|invalid\s*token|token.*(无效|失效|过期)|未登录|not\s*login/.test(lower)) {
    return mcpError('TOKEN_INVALID', '腾讯会议 Token 无效或已失效，请到设置 → 腾讯会议 重新填写');
  }
  if (/quota|rate\s*limit|too\s*many|限流|频率|频繁|超出.*(上限|额度)|额度.*用完/.test(lower)) {
    return mcpError('QUOTA', '腾讯会议调用已达上限或被限流，请稍后再试' + (cleaned ? '（' + cleaned + '）' : ''));
  }
  return mcpError('TENCENT_API', cleaned ? '腾讯会议：' + cleaned : (fallback || '腾讯会议调用失败'));
}

function parseRpcBody(text, status) {
  if (status && (status < 200 || status >= 300)) {
    let rawMsg = '';
    try {
      const j = parseRpcText(text);
      rawMsg = extractErrorMessage(j) || extractErrorMessage(j && j.error) || '';
    } catch {}
    throw mapError(rawMsg || text, status, '腾讯会议服务暂时不可用（HTTP ' + status + '）');
  }
  const rpc = parseRpcText(text);
  if (rpc && rpc.error) {
    const rawMsg = extractErrorMessage(rpc.error) || extractErrorMessage(rpc);
    throw mapError(rawMsg, 0, '腾讯会议调用失败');
  }
  return rpc;
}

// tools/call 返回结构可能是：
// 1) result.content[0].text = {"status_code":200,"body":"{...}"}
// 2) result.content[0].text = {"_meta":{...},"data":{"status_code":200,"body":"{...}"}}
// 3) result.content[0].text = 业务 JSON（如 convert_timestamp）
function unwrapToolResult(rpc) {
  const result = rpc && rpc.result;
  if (!result) throw mcpError('EMPTY', '腾讯会议返回缺少结果');
  const items = Array.isArray(result.content) ? result.content : [];
  const textItem = items.find((x) => x && x.type === 'text' && typeof x.text === 'string');
  const rawText = textItem ? textItem.text : '';
  if (result.isError) {
    let msg = rawText || '腾讯会议工具调用失败';
    try {
      const j = JSON.parse(rawText);
      msg = extractErrorMessage(j) || extractErrorMessage(j && j.error) || msg;
    } catch {}
    throw mapError(msg, 0, '腾讯会议工具调用失败');
  }
  if (!rawText) {
    if (result.structuredContent && typeof result.structuredContent === 'object') {
      return { outer: result.structuredContent, inner: result.structuredContent, body: result.structuredContent, status: 200 };
    }
    throw mcpError('EMPTY', '腾讯会议返回内容为空');
  }
  let outer;
  try {
    outer = JSON.parse(rawText);
  } catch {
    return { outer: null, inner: null, body: null, status: 200, rawText };
  }
  if (!outer || typeof outer !== 'object') return { outer: null, inner: null, body: outer, status: 200, rawText };
  let inner = outer;
  if (outer.data && typeof outer.data === 'object' && !Array.isArray(outer.data)) inner = outer.data;
  let body = inner.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch {}
  }
  const statusNum = Number(inner.status_code != null ? inner.status_code : outer.status_code);
  if (Number.isFinite(statusNum) && statusNum >= 400) {
    const rawMsg = extractErrorMessage(body) || extractErrorMessage(inner) || extractErrorMessage(outer);
    throw mapError(rawMsg, statusNum, '腾讯会议调用失败（' + statusNum + '）');
  }
  if (body && typeof body === 'object' && body.error && !body.meeting_info_list && !body.meeting_info) {
    const rawMsg = extractErrorMessage(body);
    throw mapError(rawMsg, 0, '腾讯会议调用失败');
  }
  if (!inner.body && inner.error && !inner.status_code) {
    const rawMsg = extractErrorMessage(inner);
    throw mapError(rawMsg, 0, '腾讯会议调用失败');
  }
  return { outer, inner, body, status: Number.isFinite(statusNum) ? statusNum : 200 };
}

function makeHttpPost(fetchImpl) {
  return async function httpPost(url, headers, payload, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 30000);
    try {
      const res = await fetchImpl(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      const text = await res.text();
      return { status: res.status, headers: {}, text };
    } finally {
      clearTimeout(timer);
    }
  };
}

function createClient(opts = {}) {
  const token = clean(opts.token);
  const endpoint = opts.endpoint || MCP_ENDPOINT;
  const skillVersion = opts.skillVersion || MCP_SKILL_VERSION;
  const httpPost = opts.httpPost;
  if (!token) throw mcpError('NO_TOKEN', '未配置腾讯会议 Token');
  if (typeof httpPost !== 'function') throw mcpError('NO_HTTP', '缺少网络请求实现');

  let sessionId = '';
  let rpcSeq = 0;

  function baseHeaders(includeSession) {
    const h = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'X-Tencent-Meeting-Token': token,
      'X-Skill-Version': skillVersion,
      'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
    };
    if (includeSession && sessionId) h['Mcp-Session-Id'] = sessionId;
    return h;
  }

  async function send(payload) {
    let res;
    try {
      res = await httpPost(endpoint, baseHeaders(!!sessionId), payload, 30000);
    } catch (err) {
      const msg = String((err && err.message) || err || '');
      if (/timeout|超时|abort/i.test(msg)) throw mcpError('NETWORK', '连接腾讯会议超时，请检查网络后重试');
      throw mcpError('NETWORK', '无法连接腾讯会议，请检查网络后重试');
    }
    const h = (res && res.headers) || {};
    for (const k of Object.keys(h)) {
      if (String(k).toLowerCase() === 'mcp-session-id' && h[k]) sessionId = String(h[k]);
    }
    const text = res && res.text != null ? res.text : (res && res.body ? String(res.body) : '');
    return { rpc: parseRpcBody(text, Number(res && res.status) || 0), text };
  }

  async function rpc(method, params) {
    rpcSeq += 1;
    const payload = { jsonrpc: '2.0', id: rpcSeq, method, params: params || {} };
    const { rpc: data } = await send(payload);
    return data;
  }

  async function notify(method, params) {
    const payload = { jsonrpc: '2.0', method, params: params || {} };
    try { await send(payload); } catch {}
  }

  async function initialize() {
    const data = await rpc('initialize', {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'Ami Android', version: '1.6.0' },
    });
    if (data && data.error) {
      const rawMsg = extractErrorMessage(data.error);
      throw mapError(rawMsg, 0, '腾讯会议初始化失败');
    }
    await notify('notifications/initialized', {});
    return data;
  }

  async function callTool(name, args) {
    await initialize();
    const data = await rpc('tools/call', { name, arguments: args || {} });
    return unwrapToolResult(data);
  }

  return { initialize, callTool, rpc };
}

function extractMeeting(payload) {
  const body = payload && payload.body && typeof payload.body === 'object' ? payload.body : null;
  if (!body) return null;
  let info = null;
  if (Array.isArray(body.meeting_info_list) && body.meeting_info_list.length) info = body.meeting_info_list[0];
  else if (body.meeting_info && typeof body.meeting_info === 'object') info = body.meeting_info;
  else if (Array.isArray(body.meeting_info) && body.meeting_info.length) info = body.meeting_info[0];
  if (!info) return null;
  const meetingId = clean(info.meeting_id);
  const meetingCode = clean(info.meeting_code);
  const joinUrl = clean(info.join_url);
  if (!meetingId && !meetingCode && !joinUrl) return null;
  return {
    meetingId,
    meetingCode,
    joinUrl,
    subject: clean(info.subject),
    startTime: clean(info.start_time),
    endTime: clean(info.end_time),
  };
}

function wrapNetworkError(err) {
  if (err && err.code && /^(TOKEN_INVALID|QUOTA|TENCENT_API|NETWORK|BAD_JSON|EMPTY|MCP_ERROR|NO_TOKEN|NO_HTTP|INVALID_INPUT|PARSE)$/.test(err.code)) {
    return { ok: false, error: err.message || '腾讯会议调用失败', code: err.code };
  }
  const msg = String((err && err.message) || err || '腾讯会议调用失败');
  return { ok: false, error: /fetch|network|failed/i.test(msg) ? '无法连接腾讯会议，请检查网络后重试' : msg, code: 'UNKNOWN' };
}

async function testConnection(opts = {}) {
  try {
    const nt = normalizeToken(opts.token);
    if (!nt.ok) return { ok: false, error: nt.error, code: 'INVALID_TOKEN_FORMAT' };
    const client = createClient({ ...opts, token: nt.token });
    await client.callTool('get_user_meetings', {
      _client_info: CLIENT_INFO,
      is_compact: true,
      page_size: 1,
    });
    return { ok: true };
  } catch (err) {
    return wrapNetworkError(err);
  }
}

async function createMeeting(opts = {}) {
  try {
    const nt = normalizeToken(opts.token);
    if (!nt.ok) return { ok: false, error: nt.error, code: 'INVALID_TOKEN_FORMAT' };
    const v = validateMeetingInput(opts);
    if (!v.ok) return { ok: false, error: v.error, code: 'INVALID_INPUT' };
    const client = createClient({ ...opts, token: nt.token });
    const args = {
      _client_info: CLIENT_INFO,
      subject: v.value.subject,
      start_time: v.value.startTime,
      end_time: v.value.endTime,
      time_zone: v.value.timeZone,
    };
    if (v.value.description) args.description = v.value.description;
    const payload = await client.callTool('schedule_meeting', args);
    const meeting = extractMeeting(payload);
    if (!meeting || !meeting.meetingCode || !meeting.joinUrl) {
      return { ok: false, error: '腾讯会议未返回完整的会议号或入会链接，请稍后重试', code: 'PARSE' };
    }
    return { ok: true, meeting };
  } catch (err) {
    return wrapNetworkError(err);
  }
}

async function updateMeeting(opts = {}) {
  try {
    const nt = normalizeToken(opts.token);
    if (!nt.ok) return { ok: false, error: nt.error, code: 'INVALID_TOKEN_FORMAT' };
    const meetingId = clean(opts.meetingId);
    if (!/^\d{1,24}$/.test(meetingId)) return { ok: false, error: '缺少有效的腾讯会议会议 ID，请重新创建腾讯会议', code: 'INVALID_INPUT' };
    const v = validateMeetingInput(opts);
    if (!v.ok) return { ok: false, error: v.error, code: 'INVALID_INPUT' };
    const client = createClient({ ...opts, token: nt.token });
    const args = {
      _client_info: CLIENT_INFO,
      meeting_id: meetingId,
      subject: v.value.subject,
      start_time: v.value.startTime,
      end_time: v.value.endTime,
      time_zone: v.value.timeZone,
    };
    // update_meeting 的 description：不传不改；传空字符串=清空。这里始终传，保证与邀请说明一致
    args.description = v.value.description || '';
    const payload = await client.callTool('update_meeting', args);
    let meeting = extractMeeting(payload);
    if (!meeting || !meeting.meetingCode || !meeting.joinUrl) {
      // 部分更新接口只返回空对象，保留原会议号与链接，仅更新本地快照
      if (opts.fallbackMeeting && opts.fallbackMeeting.meetingCode && opts.fallbackMeeting.joinUrl) {
        meeting = {
          meetingId: meetingId,
          meetingCode: clean(opts.fallbackMeeting.meetingCode),
          joinUrl: clean(opts.fallbackMeeting.joinUrl),
          subject: v.value.subject,
          startTime: v.value.startTime,
          endTime: v.value.endTime,
        };
      } else {
        return { ok: false, error: '腾讯会议未返回更新后的会议信息，请重新创建会议', code: 'PARSE' };
      }
    }
    if (!meeting.meetingId) meeting.meetingId = meetingId;
    return { ok: true, meeting };
  } catch (err) {
    return wrapNetworkError(err);
  }
}

// ---------- 个人会议号 / 剪贴板邀请解析（v1.7.0） ----------
function halfWidthDigits(raw) {
  return String(raw == null ? '' : raw)
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[－—–]/g, '-')
    .replace(/\u00a0/g, ' ');
}

// 个人会议号固定 10 位。支持直接输入 10 位数字、带分隔符，或粘贴「#腾讯会议：123-456-7890」。
function normalizePersonalCode(raw) {
  let s = halfWidthDigits(raw).trim();
  if (!s) return { ok: true, code: '' };
  s = s.replace(/[【】\[\]（）()]/g, ' ').replace(/^[#＃][ \t]*/, ' ').trim();
  let m = s.match(/(?:腾讯会议|个人会议号|会议号|会议[ \t]*ID)[ \t]*[:：]?[ \t]*([0-9][0-9 \t\-]*[0-9])/i);
  let digits = '';
  if (m) digits = m[1].replace(/[^0-9]/g, '');
  if (!digits) {
    const compact = s.replace(/[ \t\-]/g, '');
    if (/^\d+$/.test(compact)) digits = compact;
  }
  if (!digits) return { ok: false, error: '个人会议号应为 10 位数字，例如 123-456-7890' };
  if (digits.length === 9) return { ok: false, error: '这是 9 位普通会议号；个人会议号是 10 位数字，请在腾讯会议 App「个人会议室」中查看' };
  if (digits.length !== 10) return { ok: false, error: '个人会议号应为 10 位数字，例如 123-456-7890' };
  return { ok: true, code: digits };
}

function personalJoinUrl(code) {
  const c = String(code == null ? '' : code).replace(/[^0-9]/g, '');
  if (!/^\d{10}$/.test(c)) return '';
  return 'https://meeting.tencent.com/p/' + c;
}

// 从腾讯会议 App「邀请 → 复制邀请信息」的文字里提取会议号与入会链接。
// 只接受腾讯会议官方域名的链接，不使用输入里的其它链接。
function parseInviteText(raw) {
  const text = halfWidthDigits(raw).slice(0, 8000).trim();
  if (!text) return { ok: false, error: '剪贴板里没有文字，请先在腾讯会议里点「邀请 → 复制邀请信息」' };
  let joinUrl = '';
  const lm = text.match(/(?:https?:\/\/)?(?:meeting\.tencent\.com|meeting\.qq\.com)\/[A-Za-z0-9_?=&%#\/.\-]+/i);
  if (lm) {
    const path = lm[0].replace(/^https?:\/\//i, '').replace(/[.,;!?，。；！？）)】\]}>]+$/g, '');
    const candidate = 'https://' + path;
    if (candidate.length <= 500 && /^https:\/\/meeting\.(?:tencent|qq)\.com\/[A-Za-z0-9_?=&%#\/.\-]+$/i.test(candidate)) {
      joinUrl = candidate;
    }
  }
  let digits = '';
  const cm = text.match(/(?:腾讯会议|会议号|会议[ \t]*ID)[ \t]*[:：]?[ \t]*([0-9][0-9 \t\-]{7,18}[0-9])/i);
  if (cm) digits = cm[1].replace(/[^0-9]/g, '');
  if (digits && digits.length !== 9 && digits.length !== 10) digits = '';
  if (!digits) {
    const pm = text.match(/meeting\.(?:tencent|qq)\.com\/p\/(\d{10})(?:$|[?#\/])/i);
    if (pm) digits = pm[1];
  }
  if (digits.length === 10 && !joinUrl) joinUrl = personalJoinUrl(digits);
  if (!digits && !joinUrl) {
    return { ok: false, error: '没有识别到腾讯会议信息：请在腾讯会议中点「邀请 → 复制邀请信息」后再试' };
  }
  return {
    ok: true,
    meetingCode: digits,
    joinUrl,
    isPersonal: /\/p\/\d{10}/i.test(joinUrl) || digits.length === 10,
  };
}

module.exports = {
  MCP_ENDPOINT,
  MCP_PROTOCOL_VERSION,
  MCP_SKILL_VERSION,
  normalizeToken,
  normalizePersonalCode,
  personalJoinUrl,
  parseInviteText,
  validateMeetingInput,
  parseRpcBody,
  unwrapToolResult,
  extractMeeting,
  createClient,
  makeHttpPost,
  testConnection,
  createMeeting,
  updateMeeting,
};
