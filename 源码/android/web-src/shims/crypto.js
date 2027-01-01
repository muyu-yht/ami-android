'use strict';

// 业务库所需的最小同步 crypto 垫片：randomUUID / randomBytes / createHash('sha256')
var jsSha256 = require('js-sha256');
var native = require('./native');

function randomBytes(n) {
  var len = Number(n) || 0;
  var out = Buffer.alloc(len);
  var g = typeof globalThis !== 'undefined' && globalThis.crypto;
  if (g && typeof g.getRandomValues === 'function') {
    var view = new Uint8Array(len);
    var step = 65536;
    for (var i = 0; i < len; i += step) {
      g.getRandomValues(view.subarray(i, Math.min(len, i + step)));
    }
    for (var j = 0; j < len; j++) out[j] = view[j];
    return out;
  }
  // 兜底：用原生文件哈希 + 时间做伪随机（仅极端无 WebCrypto 环境）
  for (var k = 0; k < len; k++) out[k] = Math.floor(Math.random() * 256) & 0xff;
  return out;
}

function randomUUID() {
  var b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  var hex = b.toString('hex');
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
}

function createHash(alg) {
  if (!/^sha-?256$/i.test(String(alg || '').replace('-', ''))) throw new Error('仅支持 sha256');
  var parts = [];
  return {
    update: function (data) {
      if (Buffer.isBuffer(data)) parts.push(data);
      else if (data instanceof Uint8Array) parts.push(Buffer.from(data));
      else parts.push(Buffer.from(String(data == null ? '' : data), 'utf8'));
      return this;
    },
    digest: function (enc) {
      var all = Buffer.concat(parts);
      var hex = jsSha256(new Uint8Array(all));
      if (enc === 'hex' || !enc) return hex;
      return Buffer.from(hex, 'hex');
    },
  };
}

module.exports = { randomUUID: randomUUID, randomBytes: randomBytes, createHash: createHash };
