'use strict';

// 用户可输入文本长度上限（按 UTF-16 码元计数，与 String.prototype.length / slice 一致）。
// 修改时须同步：js/views/todo.js、js/views/schedule.js、js/views/memory.js、js/views/minutes.js、js/mobile.js、文档与回归脚本。
const TEXT_LIMITS = Object.freeze({
  todoTitle: 120,
  todoNote: 10000,
  todoSource: 30,
  subtaskText: 120,
  subtaskCount: 30,
  scheduleTitle: 120,
  scheduleNote: 10000,
  memoryText: 500,
  meetingRaw: 100000,
});

module.exports = { TEXT_LIMITS };
