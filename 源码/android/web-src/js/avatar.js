/* 阿秘 · 秘书头像（v1.4.7）：预设头像 + 相册自定义，统一供消息 / 顶栏 / 欢迎页 / 设置预览使用 */
(function () {
  var D = AMI.dom;

  var PRESETS = [
    { id: 'seal', name: '朱红印章', desc: '默认' },
    { id: 'jade', name: '墨绿徽标', desc: '竹青' },
    { id: 'ink', name: '墨韵徽标', desc: '墨色' },
    { id: 'illustration', name: '秘书插画', desc: '手绘' }
  ];
  var DEFAULT_ID = 'seal';
  var MAP = {};
  PRESETS.forEach(function (p) {
    MAP[p.id] = p;
  });

  function getSettings() {
    return (window.App && App.state && App.state.settings) || {};
  }

  function normalizeId(v) {
    var id = String(v == null ? '' : v).trim();
    if (id === 'custom') return 'custom';
    return MAP[id] ? id : DEFAULT_ID;
  }

  function isValidCustomData(s) {
    if (typeof s !== 'string' || s.length < 32 || s.length > 560000) return false;
    var m = s.match(/^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=\r\n]+)$/i);
    if (!m) return false;
    var payload = m[2].replace(/\s+/g, '');
    return payload.length >= 16 && payload.length <= 520000;
  }

  function resolve(settings) {
    var s = settings || getSettings();
    var id = normalizeId(s.assistantAvatar);
    if (id === 'custom') {
      if (isValidCustomData(s.assistantAvatarData)) {
        return { type: 'custom', id: 'custom', name: '相册自定义', cls: 'ami-av-custom', img: s.assistantAvatarData };
      }
      id = DEFAULT_ID;
    }
    var p = MAP[id] || PRESETS[0];
    if (p.id === 'illustration') {
      return { type: 'preset', id: p.id, name: p.name, cls: 'ami-av-illustration', img: './assets/avatar_secretary.jpg' };
    }
    return { type: 'preset', id: p.id, name: p.name, cls: 'ami-av-' + p.id, glyph: '秘' };
  }

  function innerHtml(res) {
    if (res.img) return '<img src="' + D.esc(res.img) + '" alt="" draggable="false" />';
    return '<span class="ami-av-glyph" aria-hidden="true">' + D.esc(res.glyph || '秘') + '</span>';
  }

  function classFor(res) {
    return 'ami-av ' + res.cls + (res.img ? ' ami-av-img' : '');
  }

  /** 生成头像节点 HTML；tag 默认 span，可传 div。 */
  function html(tag, baseCls, settings) {
    var res = resolve(settings);
    var t = tag || 'span';
    return (
      '<' +
      t +
      ' class="' +
      (baseCls ? baseCls + ' ' : '') +
      classFor(res) +
      '" data-avatar="' +
      res.id +
      '">' +
      innerHtml(res) +
      '</' +
      t +
      '>'
    );
  }

  /** 把已有节点重绘为当前头像（保留节点原有基础 class，只替换 ami-av-* 类与内容）。 */
  function paint(el, settings) {
    if (!el) return null;
    var res = resolve(settings);
    Array.prototype.slice.call(el.classList || []).forEach(function (c) {
      if (c.indexOf('ami-av') === 0) el.classList.remove(c);
    });
    el.classList.add('ami-av');
    el.classList.add(res.cls);
    if (res.img) el.classList.add('ami-av-img');
    el.innerHTML = innerHtml(res);
    el.setAttribute('data-avatar', res.id);
    return res;
  }

  function refreshChrome(settings) {
    var seal = document.getElementById('mSeal') || document.querySelector('.m-seal');
    if (seal) paint(seal, settings);
  }

  AMI.avatar = {
    presets: function () {
      return PRESETS.map(function (p) {
        return { id: p.id, name: p.name, desc: p.desc };
      });
    },
    defaultId: DEFAULT_ID,
    normalizeId: normalizeId,
    isValidCustomData: isValidCustomData,
    resolve: resolve,
    html: html,
    paint: paint,
    refreshChrome: refreshChrome
  };
})();
