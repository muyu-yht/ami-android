'use strict';

// Android 版大模型调用适配层：协议语义与桌面端 llm.js 一致，
// 传输层改为经 Kotlin HttpBridge（HttpURLConnection）发出，绕过 WebView CORS。

const crypto = require('node:crypto');
const native = require('../shims/native');

class LlmError extends Error {
  constructor(message, { status = 0, detail = '' } = {}) {
    super(message);
    this.name = 'LlmError';
    this.status = status;
    this.detail = detail;
    this.userMessage = message;
  }
}

function trimBase(baseUrl) {
  let b = String(baseUrl || '').trim();
  while (b.endsWith('/')) b = b.slice(0, -1);
  return b;
}

function endpoints(provider) {
  const base = trimBase(provider.baseUrl);
  if (provider.protocol === 'anthropic') {
    const root = base.endsWith('/v1') ? base : `${base}/v1`;
    return { chat: `${root}/messages`, models: `${root}/models` };
  }
  return { chat: `${base}/chat/completions`, models: `${base}/models`, embeddings: `${base}/embeddings` };
}

function authHeaders(provider, apiKey) {
  if (provider.protocol === 'anthropic') {
    return { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' };
  }
  return { Authorization: `Bearer ${apiKey}` };
}

function mapNetError(e) {
  if (e instanceof LlmError) return e;
  const msg = String((e && e.message) || e || '');
  if (msg === '已取消' || (e && e.code === 'ECANCEL')) return new LlmError('已取消', { status: -2 });
  if (/timeout|请求超时|超时/i.test(msg)) return new LlmError('请求超时，请检查网络或稍后重试');
  return new LlmError(`网络请求失败：${msg}`);
}

async function doRequest({ url, method = 'POST', headers = {}, body = null, rawBody = null, timeoutMs = 180000, signal, onHead, onChunk }) {
  let payload = null;
  if (rawBody != null) payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody));
  else if (body) payload = Buffer.from(JSON.stringify(body), 'utf8');
  const h = { ...headers };
  if (payload) {
    if (!h['Content-Type'] && !h['content-type']) h['Content-Type'] = 'application/json';
    h['Content-Length'] = payload.length;
  }
  try {
    return await native.nativeHttp({
      url: String(url),
      method,
      headers: h,
      body: payload,
      timeoutMs,
      signal,
      onHead,
      onChunk,
    });
  } catch (e) {
    throw mapNetError(e);
  }
}

function extractErrorDetail(text) {
  try {
    const j = JSON.parse(text);
    const d =
      (j.error && (j.error.message || (typeof j.error === 'string' ? j.error : ''))) ||
      j.message ||
      j.msg ||
      j.error_description ||
      '';
    if (d) return String(d).slice(0, 400);
  } catch {}
  return String(text || '').replace(/\s+/g, ' ').slice(0, 300);
}

function friendlyHttpError(status, text) {
  const detail = extractErrorDetail(text);
  const tail = detail ? ` · ${detail}` : '';
  if (status === 401 || status === 403) return `鉴权失败（${status}）：API Key 无效或无权限${tail}`;
  if (status === 404) return `接口或模型不存在（404）：请检查 Base URL 与模型名${tail}`;
  if (status === 429) return `触发限流或额度不足（429），请稍后再试或检查余额${tail}`;
  if (status >= 500) return `服务商服务异常（${status}），请稍后再试${tail}`;
  if (
    (status === 400 || status === 422) &&
    detail &&
    !/context[_ ]length|上下文/i.test(detail) &&
    /max_tokens|max_completion_tokens|max_output_tokens|max output token|output (?:length|tokens?) (?:limit|exceed)|最大输出|输出上限/i.test(detail)
  ) {
    return `所选模型不支持本次请求的输出长度（${detail}）：请缩短篇幅或「目标字数」，或更换输出上限更高的模型`;
  }
  return `请求失败（${status}）${tail || '：未知错误'}`;
}

function contentForOpenAI(content) {
  if (!Array.isArray(content)) return String(content ?? '');
  const out = [];
  for (const part of content) {
    if (!part || typeof part !== 'object') continue;
    if (part.type === 'text') out.push({ type: 'text', text: String(part.text || '') });
    else if (part.type === 'image' && part.data) {
      out.push({ type: 'image_url', image_url: { url: `data:${part.mediaType || 'image/png'};base64,${part.data}` } });
    }
  }
  return out;
}

function contentToAnthropicBlocks(content) {
  if (Array.isArray(content)) {
    const blocks = [];
    for (const part of content) {
      if (!part || typeof part !== 'object') continue;
      if (part.type === 'text') blocks.push({ type: 'text', text: String(part.text || '') });
      else if (part.type === 'image' && part.data) {
        blocks.push({
          type: 'image',
          source: { type: 'base64', media_type: part.mediaType || 'image/png', data: String(part.data) },
        });
      }
    }
    return blocks;
  }
  return [{ type: 'text', text: String(content ?? '') }];
}

function buildOpenAIBody(model, messages, opts) {
  const body = {
    model,
    messages: (messages || []).map((m) => ({ role: m.role, content: contentForOpenAI(m.content) })),
    stream: !!opts.stream,
  };
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (typeof opts.temperature === 'number') body.temperature = opts.temperature;
  return body;
}

function buildAnthropicBody(model, messages, opts) {
  const system = (messages || [])
    .filter((m) => m.role === 'system')
    .map((m) => String(m.content ?? ''))
    .join('\n\n');
  const msgs = [];
  for (const m of messages || []) {
    if (m.role === 'system') continue;
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const blocks = contentToAnthropicBlocks(m.content);
    if (msgs.length && msgs[msgs.length - 1].role === role) {
      msgs[msgs.length - 1].content = msgs[msgs.length - 1].content.concat(blocks);
    } else {
      msgs.push({ role, content: blocks });
    }
  }
  if (!msgs.length || msgs[0].role !== 'user') msgs.unshift({ role: 'user', content: [{ type: 'text', text: '（对话开始）' }] });
  const body = {
    model,
    max_tokens: opts.maxTokens || 2048,
    messages: msgs,
    stream: !!opts.stream,
  };
  if (system) body.system = system;
  if (typeof opts.temperature === 'number') body.temperature = opts.temperature;
  return body;
}

async function chatCompletion(provider, model, opts = {}) {
  const apiKey = opts.apiKey != null ? opts.apiKey : provider.apiKey;
  if (!provider || !provider.baseUrl) throw new LlmError('未配置 Base URL，请到「设置 → 模型接入」完善');
  if (!apiKey) throw new LlmError('未配置 API Key，请到「设置 → 模型接入」完善');
  if (!model) throw new LlmError('未指定模型，请到「设置 → 模型分配」选择');

  const ep = endpoints(provider);
  const isAnthropic = provider.protocol === 'anthropic';
  const stream = !!opts.stream;
  const body = isAnthropic
    ? buildAnthropicBody(model, opts.messages, opts)
    : buildOpenAIBody(model, opts.messages, opts);

  const headers = { ...authHeaders(provider, apiKey) };
  if (stream) headers.Accept = 'text/event-stream';

  if (!stream) {
    const res = await doRequest({ url: ep.chat, method: 'POST', headers, body, timeoutMs: opts.timeoutMs || 180000, signal: opts.signal });
    if (res.status >= 400) {
      throw new LlmError(friendlyHttpError(res.status, res.text), { status: res.status, detail: res.text });
    }
    const text = res.text;
    let j;
    try {
      j = JSON.parse(text);
    } catch {
      throw new LlmError('响应不是合法 JSON：' + text.slice(0, 200));
    }
    if (j.error) throw new LlmError('服务返回错误：' + (j.error.message || JSON.stringify(j.error)));
    const content = isAnthropic
      ? Array.isArray(j.content)
        ? j.content
            .filter((c) => c.type === 'text')
            .map((c) => c.text)
            .join('')
        : ''
      : (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    return { content: String(content || ''), usage: j.usage || null };
  }

  // ---- 流式 ----
  let content = '';
  let usage = null;
  let rawAll = '';
  let buf = '';
  let status = 0;
  let streamError = null;
  const onDelta = typeof opts.onDelta === 'function' ? opts.onDelta : () => {};

  function handleLine(line) {
    if (!line || line.startsWith(':') || !line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') return;
    let j;
    try {
      j = JSON.parse(data);
    } catch {
      return;
    }
    if (isAnthropic) {
      if (j.type === 'content_block_delta' && j.delta && j.delta.type === 'text_delta' && j.delta.text) {
        content += j.delta.text;
        onDelta(j.delta.text);
      } else if (j.type === 'message_delta' && j.usage) {
        usage = j.usage;
      } else if (j.type === 'error') {
        streamError = new LlmError('服务返回错误：' + ((j.error && j.error.message) || JSON.stringify(j)));
      }
    } else {
      if (j.error) {
        streamError = new LlmError('服务返回错误：' + (j.error.message || JSON.stringify(j.error)));
        return;
      }
      const delta = j.choices && j.choices[0] && j.choices[0].delta ? j.choices[0].delta.content : null;
      let txt = '';
      if (typeof delta === 'string') txt = delta;
      else if (Array.isArray(delta)) txt = delta.map((p) => (p && p.text) || '').join('');
      if (txt) {
        content += txt;
        onDelta(txt);
      }
      if (j.usage) usage = j.usage;
    }
  }

  const res = await doRequest({
    url: ep.chat,
    method: 'POST',
    headers,
    body,
    timeoutMs: opts.timeoutMs || 180000,
    signal: opts.signal,
    onHead: (head) => {
      status = head.status || 0;
    },
    onChunk: (chunk) => {
      if (status >= 400) return;
      rawAll += chunk;
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).replace(/\r$/, '').trim();
        buf = buf.slice(idx + 1);
        handleLine(line);
      }
    },
  });
  if (res.status >= 400) {
    throw new LlmError(friendlyHttpError(res.status, res.text), { status: res.status, detail: res.text });
  }
  if (buf.trim()) handleLine(buf.trim());
  if (streamError) throw streamError;

  // 极端情况：服务端忽略 stream 参数直接返回了整段 JSON
  if (!content && rawAll.trim()) {
    try {
      const j = JSON.parse(rawAll);
      const c = isAnthropic
        ? Array.isArray(j.content)
          ? j.content
              .filter((x) => x.type === 'text')
              .map((x) => x.text)
              .join('')
          : ''
        : (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      if (c) {
        content = c;
        onDelta(c);
      }
    } catch {}
  }

  return { content, usage };
}

async function transcribeAudio(provider, model, opts = {}) {
  const apiKey = provider && provider.apiKey;
  if (!provider || !provider.baseUrl) throw new LlmError('未配置语音转写服务商，请到「设置 → 语音转文字」选择');
  if (provider.protocol === 'anthropic') {
    throw new LlmError('当前语音转写仅支持 OpenAI 兼容协议服务商（需提供 /audio/transcriptions 接口）');
  }
  if (!apiKey) throw new LlmError('未配置语音转写服务商的 API Key');
  if (!model) throw new LlmError('未配置语音转写模型名（如 whisper-1）');
  const buf = opts.buffer;
  if (!Buffer.isBuffer(buf) || !buf.length) throw new LlmError('音频内容为空');
  if (buf.length > 25 * 1024 * 1024) throw new LlmError('音频超过 25 MB 上限，请压缩或分段后再试');
  const boundary = '----AmiAudio' + crypto.randomBytes(10).toString('hex');
  const chunks = [];
  const field = (name, value) => {
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`, 'utf8'));
  };
  field('model', String(model));
  if (opts.language) field('language', String(opts.language).slice(0, 12));
  const filename = String(opts.filename || 'audio.webm').replace(/[^\w.\-()\u4e00-\u9fa5]+/g, '_').slice(-80) || 'audio.webm';
  const mime = String(opts.mime || 'application/octet-stream');
  chunks.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`,
      'utf8'
    )
  );
  chunks.push(buf);
  chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'));
  const rawBody = Buffer.concat(chunks);
  const endpoint = `${trimBase(provider.baseUrl)}/audio/transcriptions`;
  const res = await doRequest({
    url: endpoint,
    method: 'POST',
    headers: {
      ...authHeaders(provider, apiKey),
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    rawBody,
    timeoutMs: opts.timeoutMs || 180000,
    signal: opts.signal,
  });
  const text = res.text;
  if (res.status >= 400) {
    throw new LlmError(friendlyHttpError(res.status, text) + '（该服务商可能未开放语音转写接口）', {
      status: res.status,
      detail: text,
    });
  }
  const ct = String((res.headers && res.headers['content-type']) || '');
  if (ct.includes('application/json')) {
    try {
      const j = JSON.parse(text);
      if (j && j.error) throw new LlmError('语音转写失败：' + (j.error.message || JSON.stringify(j.error)));
      if (j && typeof j.text === 'string') return { text: j.text.trim() };
    } catch (e) {
      if (e instanceof LlmError) throw e;
    }
  }
  return { text: String(text || '').trim() };
}

async function embedTexts(provider, model, texts, opts = {}) {
  const apiKey = provider && provider.apiKey;
  if (!provider || !provider.baseUrl) throw new LlmError('未配置语义检索服务商，请到「设置 → 语义检索」选择');
  if (provider.protocol === 'anthropic') {
    throw new LlmError('语义检索仅支持 OpenAI 兼容协议服务商（需提供 /embeddings 接口）');
  }
  if (!apiKey) throw new LlmError('未配置语义检索服务商的 API Key');
  if (!model) throw new LlmError('未填写嵌入模型名（如 text-embedding-3-small / bge-m3）');
  const input = (Array.isArray(texts) ? texts : [texts]).map((t) => String(t == null ? '' : t));
  if (!input.length || input.some((t) => !t.trim())) throw new LlmError('没有可生成向量的文本');
  if (input.length > 64) throw new LlmError('单次最多生成 64 条向量，请分批调用');
  const endpoint = `${trimBase(provider.baseUrl)}/embeddings`;
  const res = await doRequest({
    url: endpoint,
    method: 'POST',
    headers: authHeaders(provider, apiKey),
    body: { model: String(model), input },
    timeoutMs: opts.timeoutMs || 60000,
    signal: opts.signal,
  });
  const raw = res.text;
  if (res.status >= 400) {
    throw new LlmError(friendlyHttpError(res.status, raw) + '（该服务商可能未开放 /embeddings 接口）', {
      status: res.status,
      detail: raw,
    });
  }
  let j;
  try {
    j = JSON.parse(raw);
  } catch {
    throw new LlmError('嵌入接口返回的不是有效 JSON');
  }
  if (j && j.error) throw new LlmError('嵌入接口返回错误：' + (j.error.message || JSON.stringify(j.error)).slice(0, 300));
  let data = j && Array.isArray(j.data) ? j.data.slice() : null;
  if (!data && j && Array.isArray(j.embeddings)) data = j.embeddings.map((embedding, index) => ({ index, embedding }));
  if (!data || data.length !== input.length) {
    throw new LlmError(`嵌入接口返回条数不符（期望 ${input.length}，实际 ${data ? data.length : 0}）`);
  }
  if (data.every((x) => x && typeof x.index === 'number')) data.sort((a, b) => a.index - b.index);
  const out = [];
  let dims = 0;
  for (const item of data) {
    const vec = item && item.embedding;
    if (!Array.isArray(vec) || !vec.length) throw new LlmError('嵌入接口返回了空向量');
    const arr = new Array(vec.length);
    for (let i = 0; i < vec.length; i++) {
      const n = Number(vec[i]);
      if (!Number.isFinite(n)) throw new LlmError('嵌入接口返回的向量包含非法数值');
      arr[i] = n;
    }
    if (!dims) dims = arr.length;
    else if (arr.length !== dims) throw new LlmError('嵌入接口返回的向量维度不一致');
    out.push(arr);
  }
  return { embeddings: out, model: (j && j.model) || String(model), usage: (j && j.usage) || null };
}

async function listModels(provider, opts = {}) {
  const apiKey = provider.apiKey;
  if (!provider.baseUrl) throw new LlmError('未配置 Base URL');
  const ep = endpoints(provider);
  const res = await doRequest({
    url: ep.models,
    method: 'GET',
    headers: authHeaders(provider, apiKey),
    timeoutMs: Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 20000,
  });
  const text = res.text;
  if (res.status >= 400) throw new LlmError(friendlyHttpError(res.status, text), { status: res.status });
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new LlmError('模型列表响应不是合法 JSON');
  }
  const arr = Array.isArray(j.data) ? j.data : Array.isArray(j.models) ? j.models : [];
  const ids = arr.map((x) => x.id || x.name || x.model).filter(Boolean);
  return [...new Set(ids)].sort();
}

function classifyTestError(err) {
  const status = err && err.status ? err.status : 0;
  const msg = (err && (err.userMessage || err.message)) || String(err || '');
  if (status === 401 || status === 403 || status === 404) return 'config';
  if (/未配置|接口地址格式不正确|请填写 Base URL|请填写 API Key/.test(msg)) return 'config';
  return 'transient';
}

function testFailResult(err) {
  return {
    ok: false,
    kind: classifyTestError(err),
    status: (err && err.status) || 0,
    message: (err && (err.userMessage || err.message)) || String(err),
  };
}

async function testConnection(provider) {
  const started = Date.now();
  try {
    const models = await listModels(provider);
    return {
      ok: true,
      latency: Date.now() - started,
      models,
      message: `连接成功，共 ${models.length} 个模型`,
    };
  } catch (e1) {
    const first = (provider.models || [])[0];
    if (first) {
      try {
        await chatCompletion(provider, first, {
          messages: [{ role: 'user', content: '你好' }],
          maxTokens: 8,
          timeoutMs: 30000,
        });
        return {
          ok: true,
          latency: Date.now() - started,
          models: provider.models,
          message: '连接成功（该服务不支持模型列表接口，已用对话验证）',
        };
      } catch (e2) {
        return testFailResult(e2);
      }
    }
    return testFailResult(e1);
  }
}

module.exports = { LlmError, chatCompletion, transcribeAudio, embedTexts, listModels, testConnection, endpoints, trimBase };
