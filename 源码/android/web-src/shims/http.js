'use strict';

// http/https 垫片：仅用于未被改写的边缘模块，统一映射到原生 HTTP 桥。
var native = require('./native');

function request() {
  throw new Error('http 模块在 Android 端不可直接使用，请通过 nativeHttp');
}
module.exports = { request: request, get: request };
