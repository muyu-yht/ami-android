'use strict';

// API Key 本地加密：Electron safeStorage（Windows 下走系统 DPAPI）；
// 不可用时退回到 base64（仅用于开发/无钥匙串环境），前缀区分。

const { safeStorage } = require('electron');

function encryptSecret(plain) {
  if (!plain) return '';
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return 'enc:' + safeStorage.encryptString(String(plain)).toString('base64');
    }
  } catch {}
  return 'b64:' + Buffer.from(String(plain), 'utf8').toString('base64');
}

function decryptSecret(stored) {
  if (!stored) return '';
  try {
    if (stored.startsWith('enc:')) {
      return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'));
    }
    if (stored.startsWith('b64:')) {
      return Buffer.from(stored.slice(4), 'base64').toString('utf8');
    }
    return stored;
  } catch {
    return '';
  }
}

module.exports = { encryptSecret, decryptSecret };