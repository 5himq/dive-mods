/* dive host - generic MAIN-world reflex host (site-agnostic) */
(function () {
  if (window.__dive) return;
  var mods = [];
  function now() { return performance.now(); }
  var api = {
    now: now,
    key: function (code, down) {
      try {
        document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {
          code: code, key: code.length === 4 ? code.slice(3).toLowerCase() : code,
          bubbles: true, cancelable: true
        }));
      } catch (e) {}
    },
    tap: function (code) { api.key(code, true); api.key(code, false); },
    mouse: function (x, y, type) {
      try {
        var t = type || 'click';
        var ev = new MouseEvent(t, { clientX: x, clientY: y, bubbles: true, cancelable: true, view: window });
        (t === 'move' ? document : document.elementFromPoint(x, y) || document).dispatchEvent(ev);
      } catch (e) {}
    },
    waitFor: function (get, cb, timeoutMs) {
      var t0 = now();
      (function poll() {
        var v = null; try { v = get(); } catch (e) {}
        if (v) return cb(v);
        if (timeoutMs && now() - t0 > timeoutMs) return;
        setTimeout(poll, 30);
      })();
    },
    hud: (function () {
      var el = null;
      return function (text) {
        try {
          if (!el) {
            el = document.createElement('div');
            el.style.cssText = 'position:fixed;top:8px;right:8px;z-index:2147483647;background:rgba(20,20,24,.82);color:#9ff;font:11px/1.4 monospace;padding:4px 8px;border-radius:6px;pointer-events:none;max-width:280px;white-space:pre-wrap;';
            (document.body || document.documentElement).appendChild(el);
          }
          if (text == null) { el.remove(); el = null; } else el.textContent = text;
        } catch (e) {}
      };
    })(),
    log: function () {}
  };
  function register(m) {
    try { if (m.init) m.init(api); } catch (e) { m.err = (m.err || 0) + 1; }
    mods.push(m);
  }
  var last = now();
  function loop() {
    var t = now(), dt = t - last; last = t;
    for (var i = 0; i < mods.length; i++) {
      var m = mods[i];
      if (m.enabled === false) continue;
      try { if (m.frame) m.frame(dt, api); }
      catch (e) { m.err = (m.err || 0) + 1; if (m.err > 120) { m.enabled = false; api.hud(null); } }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.__dive = { register: register, api: api, mods: mods, ver: 1 };
})();
