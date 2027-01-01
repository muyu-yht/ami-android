(function () {
  'use strict';
  var KEY = 'ami_diag_log_v1';
  var MAX = 120;

  function sanitize(s) {
    return String(s == null ? '' : s)
      .replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***')
      .replace(/1[3-9]\d{9}/g, '1**********')
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '***@***')
      .replace(/[\r\n\t]+/g, ' ')
      .slice(0, 300);
  }

  function read() {
    try {
      var arr = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function write(arr) {
    try {
      localStorage.setItem(KEY, JSON.stringify(arr.slice(-MAX)));
    } catch (e) {}
  }

  function log(tag, msg) {
    var arr = read();
    var ts = new Date().toISOString();
    arr.push(ts + ' [' + sanitize(tag) + '] ' + sanitize(msg));
    write(arr);
  }

  function text() {
    var arr = read();
    return arr.length ? arr.join('\n') : '';
  }

  function clear() {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
  }

  window.addEventListener('error', function (ev) {
    var file = String((ev && ev.filename) || '').split('/').pop();
    log('js/error', ((ev && ev.message) || '脚本错误') + (file ? ' @' + file : '') + ':' + ((ev && ev.lineno) || 0));
  });

  window.addEventListener('unhandledrejection', function (ev) {
    var r = ev && ev.reason;
    var msg = r && (r.message || r.stack) ? r.message || r.stack : String(r || '未处理的异步错误');
    log('js/rejection', msg);
  });

  window.AmiDiag = { log: log, text: text, clear: clear };
})();
