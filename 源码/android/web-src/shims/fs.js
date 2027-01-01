'use strict';

// 浏览器环境下的 node:fs 同步垫片：映射到 Android 原生文件桥。
// 业务数据根：/ami-data；内置资源：/assets/...（只读）
var native = require('./native');

function assetName(p) {
  var s = String(p).replace(/\\/g, '/');
  if (s.indexOf('/assets/') === 0) return s.slice('/assets/'.length);
  return null;
}

function isUtf8Enc(enc) {
  return typeof enc === 'string' && /^utf-?8$/i.test(enc);
}

function readFileSync(file, opts) {
  var p = String(file);
  var an = assetName(p);
  var enc = typeof opts === 'string' ? opts : opts && opts.encoding;
  if (an != null) {
    var a = native.fsCall('readAssetUtf8', an, '');
    return enc ? a.data : Buffer.from(a.data, 'utf8');
  }
  if (enc) {
    if (!isUtf8Enc(enc)) throw new Error('仅支持 utf8 编码读取');
    return native.fsCall('readUtf8', p, '').data;
  }
  var b = native.fsCall('readB64', p, '');
  return Buffer.from(b.data || '', 'base64');
}

function writeFileSync(file, data, opts) {
  var p = String(file);
  var enc = typeof opts === 'string' ? opts : opts && opts.encoding;
  if (typeof data === 'string') {
    native.fsCall('writeUtf8', p, data);
  } else if (Buffer.isBuffer(data)) {
    native.fsCall('writeB64', p, data.toString('base64'));
  } else if (data instanceof Uint8Array) {
    native.fsCall('writeB64', p, Buffer.from(data).toString('base64'));
  } else {
    native.fsCall('writeUtf8', p, String(data == null ? '' : data));
  }
}

function existsSync(p) {
  var an = assetName(p);
  if (an != null) {
    try {
      native.fsCall('readAssetUtf8', an, '');
      return true;
    } catch (e) {
      return false;
    }
  }
  try {
    return !!native.fsCall('exists', p, '').data;
  } catch (e) {
    return false;
  }
}

function mkdirSync(p, opts) {
  try {
    native.fsCall('mkdirs', p, '');
  } catch (e) {
    if (!(opts && opts.recursive) && existsSync(p)) return;
    throw e;
  }
}

function renameSync(from, to) {
  native.fsCall('rename', from, to);
}

function unlinkSync(p) {
  native.fsCall('remove', p, '');
}

function rmSync(p, opts) {
  try {
    native.fsCall('remove', p, '');
  } catch (e) {
    if (opts && opts.force) return;
    throw e;
  }
}

function readdirSync(p) {
  return native.fsCall('list', p, '').data || [];
}

function copyFileSync(from, to) {
  var buf = readFileSync(from);
  writeFileSync(to, buf);
}

function statSync(p) {
  var r = native.fsCall('stat', p, '');
  var d = r.data || {};
  return {
    size: Number(d.size) || 0,
    mtimeMs: Number(d.mtimeMs) || 0,
    isFile: function () {
      return !!d.isFile;
    },
    isDirectory: function () {
      return !!d.isDir;
    },
  };
}

module.exports = {
  readFileSync: readFileSync,
  writeFileSync: writeFileSync,
  existsSync: existsSync,
  mkdirSync: mkdirSync,
  renameSync: renameSync,
  unlinkSync: unlinkSync,
  rmSync: rmSync,
  readdirSync: readdirSync,
  copyFileSync: copyFileSync,
  statSync: statSync,
};
