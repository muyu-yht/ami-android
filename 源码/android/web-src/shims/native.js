'use strict';

// 原生桥接 JS 侧封装：文件、密钥、通知、文件选择、HTTP（经 Kotlin，避免 WebView CORS）
var native = function () {
  if (!window.AmiNative) throw new Error('原生桥接不可用');
  return window.AmiNative;
};

function parseEnvelope(raw, fallbackError) {
  var r;
  try {
    r = JSON.parse(raw);
  } catch (e) {
    throw new Error((fallbackError || '原生返回格式错误') + '：' + String(raw).slice(0, 120));
  }
  if (!r || !r.ok) {
    var err = new Error((r && r.error) || fallbackError || '原生操作失败');
    err.code = 'ENATIVE';
    throw err;
  }
  return r;
}

function fsCall(op, a, b) {
  var raw;
  try {
    raw = native().fsOp(op, String(a == null ? '' : a), String(b == null ? '' : b));
  } catch (e) {
    throw new Error((e && e.message) || '文件操作失败');
  }
  var r = JSON.parse(raw);
  if (!r || !r.ok) {
    var err = new Error((r && r.error) || '文件操作失败');
    err.code = 'ENOENT';
    throw err;
  }
  return r;
}

function appInfo() {
  return JSON.parse(native().appInfo());
}

function secretEnc(plain) {
  return parseEnvelope(native().secretEnc(String(plain == null ? '' : plain)), '加密失败').data;
}

function secretDec(stored) {
  var raw = native().secretDec(String(stored == null ? '' : stored));
  var r = JSON.parse(raw);
  if (!r || !r.ok) throw new Error((r && r.error) || '解密失败');
  return r.data;
}

function log(level, msg) {
  try {
    native().log(String(level || 'info'), String(msg == null ? '' : msg).slice(0, 4000));
  } catch (e) {}
}

// ---------- 异步调用：pickFile / saveFile / shareText / toast ----------
var callSeq = 0;
var callPending = {};

window.__amiNativeResolve = function (callbackId, ok, payloadJson) {
  var p = callPending[callbackId];
  if (!p) return;
  delete callPending[callbackId];
  clearTimeout(p.timer);
  var data = {};
  try {
    data = payloadJson ? JSON.parse(payloadJson) : {};
  } catch (e) {
    data = { ok: false, error: '原生返回格式错误' };
  }
  if (ok) p.resolve(data);
  else {
    var err = new Error((data && data.error) || '原生操作失败');
    err.code = 'ENATIVE';
    p.reject(err);
  }
};

function callNative(method, payload, timeoutMs) {
  return new Promise(function (resolve, reject) {
    var id = 'c_' + ++callSeq + '_' + Date.now();
    var timer = setTimeout(function () {
      if (callPending[id]) {
        delete callPending[id];
        reject(new Error('等待用户操作或原生响应超时'));
      }
    }, timeoutMs || 180000);
    callPending[id] = { resolve: resolve, reject: reject, timer: timer };
    try {
      native().call(id, String(method), JSON.stringify(payload || {}));
    } catch (e) {
      clearTimeout(timer);
      delete callPending[id];
      reject(e);
    }
  });
}

// ---------- 原生 HTTP（流式 / 非流式统一事件） ----------
var httpSeq = 0;
var httpPending = {};

window.__amiHttpEvent = function (requestId, eventJson) {
  var entry = httpPending[requestId];
  if (!entry || entry.settled) return;
  var ev;
  try {
    ev = JSON.parse(eventJson);
  } catch (e) {
    return;
  }
  if (ev.type === 'head') {
    entry.status = Number(ev.status) || 0;
    var h = {};
    var src = ev.headers || {};
    for (var k in src) {
      if (Object.prototype.hasOwnProperty.call(src, k)) h[String(k).toLowerCase()] = src[k];
    }
    entry.headers = h;
    if (entry.onHead) {
      try {
        entry.onHead({ status: entry.status, headers: h });
      } catch (e) {
        log('error', 'onHead error: ' + (e && e.message));
      }
    }
  } else if (ev.type === 'chunk') {
    var text = String(ev.text == null ? '' : ev.text);
    entry.chunks.push(text);
    if (entry.onChunk) {
      try {
        entry.onChunk(text);
      } catch (e) {
        log('error', 'onChunk error: ' + (e && e.message));
      }
    }
  } else if (ev.type === 'end') {
    entry.settled = true;
    delete httpPending[requestId];
    var full = entry.chunks.join('');
    entry.resolve({ status: entry.status, headers: entry.headers, text: full, body: Buffer.from(full, 'utf8') });
  } else if (ev.type === 'error') {
    entry.settled = true;
    delete httpPending[requestId];
    var msg = String(ev.message || '网络请求失败');
    var err = new Error(/timeout/i.test(msg) ? '请求超时，请检查网络或稍后重试' : msg);
    err.code = 'ENET';
    entry.reject(err);
  }
};

function nativeHttp(opts) {
  return new Promise(function (resolve, reject) {
    var reqId = 'h_' + ++httpSeq + '_' + Date.now();
    var body = opts.body;
    var b64 = '';
    if (body != null) {
      if (Buffer.isBuffer(body)) b64 = body.toString('base64');
      else if (body instanceof Uint8Array) b64 = Buffer.from(body).toString('base64');
      else if (typeof body === 'string') b64 = Buffer.from(body, 'utf8').toString('base64');
      else b64 = Buffer.from(JSON.stringify(body), 'utf8').toString('base64');
    }
    var entry = {
      settled: false,
      status: 0,
      headers: {},
      chunks: [],
      resolve: resolve,
      reject: reject,
      onHead: opts.onHead,
      onChunk: opts.onChunk,
    };
    httpPending[reqId] = entry;
    var signal = opts.signal;
    if (signal && signal.aborted) {
      delete httpPending[reqId];
      entry.settled = true;
      var ae = new Error('已取消');
      ae.code = 'ECANCEL';
      reject(ae);
      return;
    }
    var onAbort = function () {
      if (entry.settled) return;
      entry.settled = true;
      delete httpPending[reqId];
      try {
        native().httpAbort(reqId);
      } catch (e) {}
      var ce = new Error('已取消');
      ce.code = 'ECANCEL';
      reject(ce);
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    try {
      native().httpStart(
        reqId,
        JSON.stringify({
          url: String(opts.url || ''),
          method: String(opts.method || 'GET').toUpperCase(),
          headers: opts.headers || {},
          bodyBase64: b64,
          timeoutMs: Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 60000,
        })
      );
    } catch (e) {
      entry.settled = true;
      delete httpPending[reqId];
      reject(e);
    }
  });
}

// 供 modelupdate.js 复用的缓冲请求助手
globalThis.__amiHttpBuffered = async function (url, opts) {
  opts = opts || {};
  var res = await nativeHttp({
    url: url,
    method: opts.method || 'GET',
    headers: opts.headers || {},
    timeoutMs: opts.timeoutMs || 8000,
  });
  return { status: res.status, headers: res.headers, body: res.body };
};

module.exports = {
  fsCall: fsCall,
  appInfo: appInfo,
  secretEnc: secretEnc,
  secretDec: secretDec,
  log: log,
  callNative: callNative,
  nativeHttp: nativeHttp,
};
