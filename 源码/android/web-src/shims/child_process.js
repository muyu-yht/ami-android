'use strict';

module.exports = {
  execFile: function () { throw new Error('Android 端不提供 PowerShell 调用'); },
  execFileSync: function () { throw new Error('Android 端不提供 PowerShell 调用'); },
  spawn: function () { throw new Error('Android 端不提供子进程能力'); },
};
