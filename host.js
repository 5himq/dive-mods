/* dive host - generic MAIN-world reflex host v2 (site-agnostic).
   v2: input goes through the extension's trusted bridge when one answers the
   handshake (real browser input via the debugger); the DOM synthetic path
   stays as the fallback when no bridge is present. */
(function () {
  if (window.__dive) return;
  var mods = [];
  function now() { return performance.now(); }
  var trusted = false, helloTries = 0;
  function sayHello() {
    try { window.postMessage({ __diveIn: 1, type: 'hello' }, '*'); } catch (e) {}
    if (!trusted && ++helloTries < 10) setTimeout(sayHello, 1000);
  }
  sayHello();
  window.addEventListener('message', function (e) {
    if (e.source !== window) return;
    var d = e.data;
    if (!d || d.__diveInAck !== 1) return;
    if (d.type === 'hello-ack') trusted = true;
  });
  function sendTrusted(cmd) {
    var seq = ++sendTrusted.seq;
    try { window.postMessage({ __diveIn: 1, type: 'cmd', seq: seq, cmd: cmd }, '*'); } catch (e) {}
  }
  sendTrusted.seq = 0;
  var api = {
    now: now,
    key: function (code, down) {
      if (trusted) return sendTrusted({ k: 'key', code: code, down: down !== false });
      try {
        document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {
          code: code, key: code.length === 4 ? code.slice(3).toLowerCase() : code,
          bubbles: true, cancelable: true
        }));
      } catch (e) {}
    },
    tap: function (code) { api.key(code, true); api.key(code, false); },
    mouse: function (x, y, type) {
      var t = type || 'click';
      if (trusted) {
        var cmd = t === 'click' ? { k: 'click', x: x, y: y }
          : t === 'down' ? { k: 'mousedown', x: x, y: y }
          : t === 'up' ? { k: 'mouseup', x: x, y: y }
          : { k: 'mousemove', x: x, y: y };
        return sendTrusted(cmd);
      }
      try {
        var ev = new MouseEvent(t === 'down' ? 'mousedown' : t === 'up' ? 'mouseup' : t, { clientX: x, clientY: y, bubbles: true, cancelable: true, view: window });
        (t === 'move' ? document : document.elementFromPoint(x, y) || document).dispatchEvent(ev);
      } catch (e) {}
    },
    // A pressed drag between two points (trusted: one debugger drag; DOM: press, moves, release)
    drag: function (x1, y1, x2, y2, ms) {
      if (trusted) return sendTrusted({ k: 'drag', x: x1, y: y1, x2: x2, y2: y2, ms: ms || 120 });
      try {
        var ev = new MouseEvent('mousedown', { clientX: x1, clientY: y1, bubbles: true, cancelable: true, view: window });
        document.dispatchEvent(ev);
        var steps = 6;
        for (var i = 1; i <= steps; i++) {
          var x = Math.round(x1 + ((x2 - x1) * i) / steps), y = Math.round(y1 + ((y2 - y1) * i) / steps);
          document.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true, cancelable: true, view: window }));
        }
        document.dispatchEvent(new MouseEvent('mouseup', { clientX: x2, clientY: y2, bubbles: true, cancelable: true, view: window }));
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
  window.__dive = { register: register, api: api, mods: mods, ver: 2 };
})();
