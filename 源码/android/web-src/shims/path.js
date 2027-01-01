'use strict';

// 最小 POSIX 路径垫片（足够支撑桌面端业务库的 join / basename / extname / sep）
var sep = '/';

function normalize(p) {
  var s = String(p == null ? '' : p).replace(/\\/g, '/');
  var abs = s.charAt(0) === '/';
  var parts = s.split('/');
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var part = parts[i];
    if (!part || part === '.') continue;
    if (part === '..') {
      if (out.length && out[out.length - 1] !== '..') out.pop();
      else if (!abs) out.push('..');
    } else out.push(part);
  }
  var res = out.join('/');
  if (abs) res = '/' + res;
  return res || (abs ? '/' : '.');
}

function join() {
  var parts = [];
  for (var i = 0; i < arguments.length; i++) {
    var a = arguments[i];
    if (a == null || a === '') continue;
    parts.push(String(a));
  }
  return normalize(parts.join('/'));
}

function resolve() {
  var parts = [];
  for (var i = 0; i < arguments.length; i++) {
    var a = arguments[i];
    if (a == null || a === '') continue;
    parts.push(String(a));
  }
  var joined = parts.join('/');
  if (joined.charAt(0) !== '/') joined = '/ami-data/' + joined;
  return normalize(joined);
}

function basename(p, ext) {
  var s = String(p == null ? '' : p).replace(/\\/g, '/').replace(/\/+$/, '');
  var b = s.substring(s.lastIndexOf('/') + 1);
  if (ext && b.slice(-ext.length) === ext) b = b.slice(0, -ext.length);
  return b;
}

function dirname(p) {
  var s = String(p == null ? '' : p).replace(/\\/g, '/');
  var i = s.lastIndexOf('/');
  if (i < 0) return '.';
  if (i === 0) return '/';
  return s.slice(0, i);
}

function extname(p) {
  var b = basename(p);
  var i = b.lastIndexOf('.');
  if (i <= 0) return '';
  return b.slice(i);
}

module.exports = { sep: sep, normalize: normalize, join: join, resolve: resolve, basename: basename, dirname: dirname, extname: extname };
