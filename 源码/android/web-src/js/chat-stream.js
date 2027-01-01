/* 阿秘 · 流式调用桥（渲染层 → 主进程 chat:stream） */
(function () {
  window.AMI = window.AMI || {};

  var seq = 0;

  /**
   * 发起一次流式调用。
   * @returns {{requestId:string, promise:Promise, cancel:Function}}
   */
  AMI.startStream = function (opts) {
    opts = opts || {};
    seq += 1;
    var requestId = 'rq_' + Date.now().toString(36) + '_' + seq + '_' + Math.random().toString(36).slice(2, 6);
    var off = window.ami.on('llm:delta', function (p) {
      if (p && p.requestId === requestId && typeof opts.onDelta === 'function') {
        opts.onDelta(p.delta || '');
      }
    });
    var payload = {
      requestId: requestId,
      role: opts.role || 'chat',
      messages: opts.messages || []
    };
    if (typeof opts.maxTokens === 'number' && isFinite(opts.maxTokens) && opts.maxTokens > 0) {
      payload.maxTokens = Math.round(opts.maxTokens);
    }
    var promise = window.ami
      .invoke('chat:stream', payload)
      .then(
        function (res) {
          return res || { ok: false, error: '无响应' };
        },
        function (err) {
          return { ok: false, error: String((err && err.message) || err || '调用失败') };
        }
      )
      .finally(function () {
        try {
          off();
        } catch (e) {}
      });
    return {
      requestId: requestId,
      promise: promise,
      cancel: function () {
        try {
          window.ami.invoke('chat:cancel', { requestId: requestId });
        } catch (e) {}
      }
    };
  };

  /** 简易错误文案（面向用户） */
  AMI.friendlyError = function (err) {
    var s = String(err || '调用失败');
    return s;
  };
})();