'use strict';

// Electron safeStorage 垫片：转调 Android Keystore 加解密（AES/GCM）。
var native = require('./native');

var safeStorage = {
  isEncryptionAvailable: function () {
    return true;
  },
  encryptString: function (plain) {
    var enc = native.secretEnc(String(plain == null ? '' : plain));
    return Buffer.from(enc, 'utf8');
  },
  decryptString: function (buf) {
    var enc = Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf);
    return native.secretDec(enc);
  },
};

module.exports = { safeStorage: safeStorage };
