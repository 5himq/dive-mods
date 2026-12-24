/* dive module: sausagesmash reflex AI v5 (registered on the dive host) */
(function () {
  var G = { on: true, ver: 5, swings: [], points: [], reacts: [], spd: [], log: [] };
  window.__fdGame = G;
  var IDEAL = 0.12;
  var dtPerBt = 1, lastT = -1, lastBt = -1, lastPt = '';
  var plan = null, lastHitter = -1, scWatch = null, reactT0 = -1, reacted = false;

  function S() { return window.__s; }
  function dist(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); }
  function pickContacts(pl, B) {
    var pts = B.traj && B.traj.pts; if (!pts || !pts.length) return null;
    var side = pl.side, out = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (p.t < B.t) continue;
      if (p.z * side <= 0.05) continue;
      if (p.y > 2.5 || p.y < 0.25) continue;
      out.push(p);
    }
    return out;
  }
  function choose(pl, B, cands, spd) {
    var p1 = S().P[1];
    var oppX = p1 ? p1.x : 0;
    var best = null;
    for (var i = 0; i < cands.length; i++) {
      var p = cands[i];
      var tAvail = (p.t - B.t) * dtPerBt;
      var need = dist(pl.x, pl.z, p.x, p.z) / spd + 0.12 + 0.05;
      if (tAvail < need) continue;
      var kind, g, pw;
      if (p.y >= 1.95 && Math.abs(p.z) <= 2.2) { kind = 'smash'; g = 'up'; pw = 1; }
      else if (p.y >= 1.2) { kind = 'drive'; g = 'up'; pw = 0.85; }
      else { kind = 'lift'; g = 'clear'; pw = 0.95; }
      var ax = (oppX >= 0 ? -0.6 : 0.6);
      var c = { use: p, g: g, power: pw, ax: ax, kind: kind, pri: kind === 'smash' ? 0 : (kind === 'drive' ? 1 : 2) };
      if (!best || c.pri < best.pri) best = c;
    }
    if (!best && cands.length) {
      var p = cands[cands.length - 1];
      best = { use: p, g: p.y >= 1.2 ? 'up' : 'clear', power: 0.9, ax: (oppX >= 0 ? -0.6 : 0.6), kind: 'save', pri: 3 };
    }
    return best;
  }
  function register(host) {
    var api = host.api;
    host.register({
      id: 'ss', ver: 5,
      frame: function (dt) {
        var S0 = S(); if (!S0 || !S0.P || !S0.P[0] || !S0.B) return;
        var B = S0.B, pl = S0.P[0], ph = S0.phase;
        if (pl.sw && pl.sw.sc != null && scWatch && !scWatch.done) {
          scWatch.sc = pl.sw.sc; scWatch.tc = pl.sw.tc; scWatch.done = true;
        }
        if (!G.on) { if (pl.tgt) pl.tgt = null; api.hud(null); return; }
        if (lastT >= 0 && lastBt >= 0 && B.live && B.t > lastBt + 1e-4) {
          var dT = S0.T - lastT, dBt = B.t - lastBt;
          if (dT > 0 && dBt > 0 && dT < 0.2) { var r = dT / dBt; if (r > 0.4 && r < 2.5) dtPerBt = dtPerBt * 0.7 + r * 0.3; }
        }
        lastT = S0.T; lastBt = B.live ? B.t : -1;
        if (G._lp && B.live && !pl.sw && pl.tgt) {
          var dd = dist(pl.x, pl.z, G._lp.x, G._lp.z), sT = S0.T - G._lpT;
          if (sT > 0.05 && dd > 0.05) { var sp = dd / sT; if (sp > 1 && sp < 13) G.spd.push(+sp.toFixed(2)); }
        }
        G._lp = { x: pl.x, z: pl.z }; G._lpT = S0.T;

        if (ph === 'serve') {
          if (pl.tgt) pl.tgt = null;
          if (window.INTRO) { try { window.introEnd(); } catch (e) {} }
          if (B.pos && B.pos.z > 0 && !pl.sw) { try { S0.gesture(0, 'up', 0.3, 0.3); } catch (e) {} }
          lastHitter = -1; plan = null; return;
        }
        if (ph !== 'rally') {
          if (lastPt !== S0.pts.join('-')) {
            lastPt = S0.pts.join('-');
            G.points.push({ pts: lastPt, B: B.live ? null : { x: +B.pos.x.toFixed(1), y: +B.pos.y.toFixed(1), z: +B.pos.z.toFixed(1), ty: B.type, hit: B.hitter }, lastSw: scWatch ? { sc: scWatch.sc, est: scWatch.est, g: scWatch.g, d: scWatch.at ? scWatch.at.d : null } : null });
            scWatch = null; plan = null;
            G.hud = 'pts ' + lastPt;
          }
          if (pl.tgt) pl.tgt = null; lastHitter = -1;
          return;
        }
        if (!B.live) { if (pl.tgt) pl.tgt = null; return; }
        var mine = B.hitter !== 0;
        if (!mine) {
          if (lastHitter !== 0 && reactT0 >= 0 && !reacted) {
            // their ball ended; unresolved reaction window closed
            reactT0 = -1;
          }
          lastHitter = 0; plan = null;
          pl.tgt = [pl.side * (0 - pl.bx0), -pl.side * (3.2 - pl.bz0)];
          return;
        }
        if (lastHitter !== 1) {
          plan = null;
          reactT0 = S0.T; reacted = false;  // their hit began: clock starts
        }
        lastHitter = 1;
        if (plan && plan.ball === B.fireT && B.t > plan.use.t + 0.02) { plan = null; }
        if (!plan) {
          var cands = pickContacts(pl, B);
          plan = cands ? choose(pl, B, cands, G.spd.length ? median(G.spd) : 9) : null;
          if (plan) {
            plan.ball = B.fireT;
            if (!reacted) { reacted = true; G.reacts.push(+((S0.T - reactT0) * 1000).toFixed(0)); }
          }
        }
        if (!plan) { if (pl.tgt) pl.tgt = null; return; }
        var use = plan.use;
        pl.tgt = [pl.side * (use.x - pl.bx0), -pl.side * (use.z - pl.bz0)];
        var dnow = dist(pl.x, pl.z, use.x, use.z);
        var est = (use.t - B.t) * dtPerBt;
        if (!pl.sw && est <= IDEAL + 0.03 && est > -0.06 && dnow <= 0.9) {
          scWatch = { T: +(S0.T % 1000).toFixed(2), est: +est.toFixed(3), g: plan.g, pw: plan.power, kind: plan.kind, done: false, at: { px: +pl.x.toFixed(2), pz: +pl.z.toFixed(2), d: +dnow.toFixed(2) } };
          G.swings.push(scWatch);
          try { S0.gesture(0, plan.g, plan.ax, plan.power); } catch (e) {}
          if (!pl.sw) G.log.push('noop');
        }
      }
    });
  }
  function median(a) { var b = a.slice(-40).sort(); return b[Math.floor(b.length / 2)] || 9; }
  var registered = false;
  function tryInit() {
    if (window.__dive && !registered) { register(window.__dive); registered = true; return true; }
    return false;
  }
  if (!tryInit()) { var n = setInterval(function () { if (tryInit()) clearInterval(n); }, 50); }
})();
