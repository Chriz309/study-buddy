/* Ember's big moves: screen-wide fire for the legendary dragon. UMD, loaded by the main process (planning, sprite script) and the overlay page (drawing), like gags.js and
   spells.js, and played by the same manager. find() is null unless env.char === 'dragon'. Everything is a pure function of time and is only ever painted on the overlay:
   nothing on the desktop is touched. Only `hoard` borrows something from the screen (pictures of desktop icons); it puts every one back exactly where it was.
   DRAGON_IMG (overlay.js, moves with dragonArt: true) holds Ember's own frames; without it plain shapes are drawn. Units: DIP, ms, global desktop coordinates. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./gags'), require('./spells')); else root.DRAGON = factory(root.GAGS, root.SPELLS); })(this, function (GAGS, SPELLS) {
  'use strict';
  const { Seq, spriteOf, kit: Q, helpers: H } = GAGS, { cl, lerp, sm, seg, spring, hash, ctr } = H, { mk, stand, pulse, disc, oval, smokeUp, sideRoom, pick, rnd } = SPELLS.kit, TAU = Math.PI * 2;
  const isD = (e) => !!e && e.char === 'dragon';
  const F = ['#f0532d', '#ff9a2e', '#ffdf57', '#fff7c9'];           // outside to inside, the palette of draw_dragon.js

  // the finish of gags.js plus an extra box the drawing needs (not a zone: the cursor may be in there)
  const wrap = (p, s, box) => { s.hold(250, 'idle', { f: p.dir }); Q.finish(p, s); if (box) { const a = p.area, x0 = Math.min(a.x, box.x), y0 = Math.min(a.y, box.y); p.area = { x: x0, y: y0, w: Math.max(a.x + a.w, box.x + box.w) - x0, h: Math.max(a.y + a.h, box.y + box.h) - y0 }; } return p; };
  const start = (env, id, tg) => { const p = mk(env, tg, id); p.tint = env.tint || 0; p.air = []; return p; };
  const whole = (p) => ({ x: p.db.x0, y: p.db.y0, w: p.db.x1 - p.db.x0, h: p.gy - p.db.y0 });
  const mouth = (sp, S, f) => ({ x: sp.x + S / 2 + f * S * 0.2, y: sp.y + S * 0.3 });   // where the open mouth is in the `blow` frame
  const mid = (sp, S) => ({ x: sp.x + S / 2, y: sp.y + S * 0.45 });

  // ---- fire: a list of [x, y, radius, heat 0..1], melted together by K.heat
  const fire = (g, K, t, key, rect, list) => K.heat(g, key, rect, list, F, t);
  const glow = (g, x, y, r, a, c) => { if (a <= 0.01 || r < 2) return; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + (c || '255,140,40') + ',' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + (c || '255,140,40') + ',0)'); g.save(); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
  // a flame standing on (x, y): h high, licking; i = its own rhythm
  const lick = (out, t, x, y, h, i, heat) => { if (h < 3) return; const n = 4; for (let j = 0; j < n; j++) { const k = j / (n - 1), fl = 0.8 + 0.2 * Math.sin(t * 0.013 + i * 1.7), sw = Math.sin(t * 0.009 + i * 2.1 + k * 2.4) * h * 0.13 * k; out.push([x + sw, y - h * 0.16 - k * h * 0.78 * fl, h * (0.24 - 0.17 * k), (heat == null ? 1 : heat) * (1 - 0.42 * k)]); } };
  // sparks drifting up from a strip of ground
  const embers = (g, K, t, x0, x1, y, up, n, a) => { if (a <= 0.01) return; g.save(); for (let i = 0; i < n; i++) { const ph = (t / (1300 + 900 * hash(i + 2)) + hash(i)) % 1; g.globalAlpha = a * (1 - ph) * 0.95; K.px(g, lerp(x0, x1, hash(i + 9)) + Math.sin(ph * 7 + i) * 14, y - ph * up * (0.5 + hash(i + 4) * 0.5), 3, 3, ph < 0.35 ? F[2] : ph < 0.7 ? F[1] : F[0]); } g.restore(); };
  // charred ground with coals in it
  const scorch = (g, K, t, x0, x1, y, a, grown) => { if (a <= 0.01) return; const w = x1 - x0, n = Math.max(1, Math.floor(w / 9)); g.save(); for (let i = 0; i < n; i++) { if (grown != null && !grown(x0 + i * 9)) continue; const h = 3 + Math.floor(hash(i + 1) * 3) * 3, ed = Math.min(1, Math.min(i, n - i) / 5); if (hash(i + 40) > ed + 0.25) continue; g.globalAlpha = 0.72 * a; K.px(g, x0 + i * 9, y - h, 9, h, '#1c0d08');
    if (hash(i + 6) > 0.45) { g.globalAlpha = a * (0.45 + 0.55 * Math.sin(t * 0.005 + i * 1.3) ** 2); K.px(g, x0 + i * 9 + 3, y - 3 - (hash(i + 7) > 0.5 && h > 5 ? 3 : 0), 3 + (hash(i + 8) > 0.6 ? 3 : 0), 3, hash(i + 3) > 0.5 ? F[1] : F[0]); } } g.restore(); };
  const boom = (out, t, t0, x, y, R, ms) => { const k = (t - t0) / ms; if (k < 0 || k > 1) return; const n = 22; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + hash(i) * 0.5, d = R * (1 - (1 - k) ** 3) * (0.45 + 0.55 * hash(i + 3)); out.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 - k * R * 0.15, R * 0.3 * (1 - k) * (0.6 + hash(i + 5) * 0.6), 1.05 - k]); } };
  const img = (key) => (globalThis.DRAGON_IMG || {})[key];

  const G = {};
  // =============================================================== 1. inferno: takes a very deep breath and sets the whole edge of the taskbar alight
  G.inferno = {
    label: 'Ember inferno', weight: 1.3, spell: true,
    find: (m, env) => (isD(env) && sideRoom({ sx: env.sx, S: env.S, wa: env.wa }).room > env.S * 5 ? {} : null),
    plan(tg, env) {
      const p = start(env, 'inferno'), S = p.S, { dir, room, cx } = sideRoom(p), len = cl(room - S * 0.5, S * 4, 1150);
      Object.assign(p, { dir, len, cx }); const s = stand(p, dir, 250);
      p.t1 = s.t; s.hold(1300, 'inhale', { f: dir }); p.ev.push([p.t1 + 100, 'popup', { text: 'Stand back!' }], [p.t1 + 700, 'squash', { a: 0.25 }]);
      p.t2 = s.t; s.hold(3300, 'blow', { f: dir }); p.t3 = s.t; p.jit.push([p.t2, p.t3, 2]); p.ev.push([p.t2, 'launch']);
      s.hold(700, 'surprised', { f: dir }); p.ev.push([p.t3 + 80, 'smoke', { ms: 1300 }]); s.hold(1900, 'proud', { f: dir }); p.ev.push([p.t3 + 900, 'popup', { text: 'Toasty!' }]); p.t4 = s.t; s.hold(900, 'happy', { f: dir });
      return wrap(p, s, { x: dir > 0 ? cx : cx - len - S, y: p.gy - S * 3.2, w: len + S, h: S * 3.2 });
    },
    sprite: spriteOf,
    over(g, t, p, K) {
      const S = p.S, d = p.dir, sp = spriteOf(t, p), m = mouth(sp, S, d), x0 = Math.min(p.cx, p.cx + d * p.len), x1 = Math.max(p.cx, p.cx + d * p.len), box = { x: x0 - S, y: p.gy - S * 3, w: x1 - x0 + S * 2, h: S * 3 };
      if (t >= p.t1 && t < p.t2) {   // breathing in: sparks and air rush to the mouth
        const k = seg(t, p.t1, p.t2); g.save(); for (let i = 0; i < 26; i++) { const ph = (t / 620 + hash(i)) % 1, a = -1.1 + 2.2 * hash(i + 2), R = S * (1.9 * (1 - ph) + 0.05); g.globalAlpha = k * ph; K.px(g, m.x + d * Math.cos(a) * R, m.y + Math.sin(a) * R * 0.8, 3, 3, ph > 0.6 ? F[2] : F[1]); } g.restore(); glow(g, m.x - d * S * 0.05, m.y + S * 0.25, S * (0.4 + 0.5 * k), 0.4 * k); return;
      }
      if (t < p.t2) return;
      const reach = p.len * (1 - (1 - seg(t, p.t2, p.t2 + 1500)) ** 2), lit = (x) => Math.abs(x - p.cx) < reach, fade = 1 - sm(seg(t, p.t4 - 400, p.dur - 200)), burn = 1 - sm(seg(t, p.t3 + 200, p.t3 + 2300)), L = [];
      scorch(g, K, t, Math.min(p.cx + d * S * 0.7, p.cx + d * p.len), Math.max(p.cx + d * S * 0.7, p.cx + d * p.len), p.gy, fade, lit);
      const n = Math.floor(p.len / 17); for (let i = 3; i < n; i++) { const dist = i * 17 + hash(i) * 10, x = p.cx + d * dist, since = reach - dist; if (since <= 0) continue; const own = 1 - sm(seg(t, p.t3 + 300 + hash(i + 3) * 1500, p.t3 + 900 + hash(i + 3) * 1700)); lick(L, t, x, p.gy + 2, S * (0.34 + 0.62 * hash(i + 11) ** 2) * cl(since / 60, 0, 1) * (0.35 + 0.65 * own) * (own > 0.02 ? 1 : 0), i, 0.95); }
      const dt = 8, life = 760; for (let e = Math.max(p.t2, Math.ceil((t - life) / dt) * dt); e <= Math.min(t, p.t3); e += dt) { const i = Math.round(e / dt), k = (t - e) / life; for (let j = 0; j < 1; j++) { const h = hash(i * 2 + j), D = Math.min(p.len, S * 1.2 + reach) * (1 - (1 - k) ** 1.7), r = S * (0.12 + 0.5 * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.62)) * (0.65 + 0.5 * h) * (1 - k * k * 0.85), yy = lerp(m.y, p.gy - r * 0.75, sm(k * 1.5)) + (h - 0.5) * S * 0.75 * k; L.push([m.x + d * D, yy, r, 1.12 - 0.72 * k]); } }
      glow(g, p.cx + d * reach * 0.5, p.gy - S * 0.4, Math.max(S, reach * 0.6), 0.32 * (0.35 + 0.65 * burn) * fade); fire(g, K, t, 'inferno', box, L);
      embers(g, K, t, Math.min(p.cx, p.cx + d * reach), Math.max(p.cx, p.cx + d * reach), p.gy - 6, S * 2.4, 46, fade * (0.4 + 0.6 * burn));
      if (t > p.t3) for (let i = 0; i < 4; i++) smokeUp(g, t + i * 333, p.cx + d * p.len * (0.2 + 0.22 * i), p.gy - 8, S * 0.8, 3, 0.65 * sm(seg(t, p.t3 + 300, p.t3 + 1200)) * fade);
    },
  };

  // =============================================================== 2. skydive: up and out of the screen, a huge shadow passes over the desktop, and it comes down like a comet
  G.skydive = {
    label: 'Ember sky dive', weight: 1.3, spell: true, dragonArt: true,
    find: (m, env) => (isD(env) && env.wa.x1 - env.wa.x0 > env.S * 8 ? { u: rnd(env)() } : null),
    plan(tg, env) {
      const p = start(env, 'skydive'), S = p.S, { dir, room, cx } = sideRoom(p), top = p.db.y0 - S * 1.9, land = Q.clampX(p, cx + dir * cl(room * (0.35 + 0.35 * ((tg && tg.u) || 0.5)), S * 2, 900) - S / 2), s = stand(p, dir, 200);
      p.dir = dir; p.t0 = s.t; s.hold(900, 'proud', { f: dir }); p.ev.push([p.t0 + 100, 'popup', { text: 'Watch the sky!' }]);
      s.hold(60, 'proud', { f: dir }); p.t1 = s.t; p.ev.push([p.t1, 'launch'], [p.t1, 'dust']); s.to(950, p.sx + dir * S * 1.4, top, 'fly', { f: dir, rot: -dir * 38 }); s.hold(60, 'fly', { f: dir, rot: -dir * 38 }); s.set({ alpha: 0 });   // invisible while it is above the edge: there may be another screen up there
      p.t2 = s.t; s.to(3400, land - dir * S * 3.2, top, 'fly', { f: dir, lin: true, rot: dir * 50 }); s.hold(60, 'dive', { f: dir, rot: dir * 58 }); s.set({ alpha: 1 });   // out of sight; the shadow crosses meanwhile
      p.t3 = s.t; s.to(480, land, p.fy, 'dive', { f: dir, lin: true, rot: dir * 58 }); s.hold(20, 'dive', { f: dir, rot: dir * 58 }); p.t4 = s.t;   // rot eases from one key to the next: this one keeps the nose down until it hits
      p.air.push([p.t1 + 200, p.t4]); p.lx = land + S / 2;
      p.ev.push([p.t4, 'land', { vy: 1400 }], [p.t4, 'dust'], [p.t4 + 60, 'burst', { n: 18 }]); s.hold(900, 'surprised', { f: dir, rot: 0 }); s.hold(2100, 'proud', { f: dir }); p.ev.push([p.t4 + 1100, 'popup', { text: 'Perfect landing!' }]); p.jit.push([p.t4, p.t4 + 420, 7]); s.hold(900, 'happy', { f: dir });
      return wrap(p, s, whole(p));
    },
    sprite: spriteOf,
    over(g, t, p, K) {
      const S = p.S, L = [], W = p.db.x1 - p.db.x0, Hh = p.gy - p.db.y0, box = { x: p.lx - S * 7, y: p.db.y0, w: S * 14, h: Hh + 6 };
      if (t >= p.t1 && t < p.t2 + 600) { const L1 = []; for (let i = 0; i < 26; i++) { const e = t - i * 26; if (e < p.t1 || e > p.t2) continue; const c = mid(spriteOf(e, p), S), k = i / 26; L1.push([c.x + (hash(i) - 0.5) * S * 0.4 * k, c.y + S * 0.3, S * 0.3 * (1 - k), 1 - k * 0.8]); } fire(g, K, t, 'dive-up', { x: p.sx - S * 2, y: p.db.y0, w: S * 6, h: Hh }, L1); }
      if (t >= p.t2 - 200 && t < p.t3 + 300) {   // the shadow: far bigger than the dragon can possibly be
        const k = seg(t, p.t2 - 200, p.t3 + 300), w = Math.min(W * 0.62, 1100), x = p.dir > 0 ? lerp(p.db.x0 - w * 0.6, p.db.x1 + w * 0.6, k) : lerp(p.db.x1 + w * 0.6, p.db.x0 - w * 0.6, k), y = p.db.y0 + Hh * (0.42 + 0.06 * Math.sin(k * 6)), fr = ['fly1', 'fly2', 'fly3', 'fly2'][Math.floor(t / 230) % 4], im = img('shadow_' + fr);
        g.save(); g.globalAlpha = 0.34 * pulse(k, 0.02, 0.12, 0.86, 0.12); g.translate(x, y); g.scale(p.dir, 1); if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, -w / 2, -w * 5 / 12, w, w * 5 / 6); } else oval(g, 0, 0, w * 0.45, w * 0.16, '#12060c'); g.restore();
        for (let i = 0; i < 14; i++) { const ph = (t / 900 + hash(i)) % 1; g.save(); g.globalAlpha = 0.6 * (1 - ph); K.px(g, x - p.dir * w * (0.1 + 0.3 * hash(i + 2)), y + ph * Hh * 0.4 + (hash(i + 5) - 0.5) * w * 0.2, 3, 3, F[1 + (i % 2)]); g.restore(); }
      }
      if (t >= p.t3 && t < p.t4 + 250) for (let i = 0; i < 44; i++) { const e = t - i * 9; if (e < p.t3 || e > p.t4) continue; const c = mid(spriteOf(e, p), S), k = i / 44; L.push([c.x + (hash(i) - 0.5) * S * 0.5 * k, c.y + (hash(i + 7) - 0.5) * S * 0.3, S * 0.62 * (1 - k * 0.8), 1.1 - k]); }
      if (t >= p.t4) {
        const q = t - p.t4, fade = 1 - sm(seg(t, p.t4 + 2700, p.dur - 150)); boom(L, t, p.t4, p.lx, p.gy - S * 0.2, S * 2.6, 700); glow(g, p.lx, p.gy - S * 0.3, S * 3.4, 0.5 * (1 - seg(q, 0, 1700)));
        for (const [d0, R] of [[0, 5.5], [130, 4]]) { const k = seg(q, d0, d0 + 850); if (k > 0 && k < 1) { g.save(); g.globalAlpha = 1 - k; g.strokeStyle = d0 ? F[1] : F[3]; g.lineWidth = 3 + 6 * (1 - k); g.beginPath(); g.ellipse(p.lx, p.gy - 3, S * R * (1 - (1 - k) ** 2), S * 0.62 * (1 - (1 - k) ** 2), 0, Math.PI, TAU); g.stroke(); g.restore(); } }
        scorch(g, K, t, p.lx - S * 2.6, p.lx + S * 2.6, p.gy, fade * seg(q, 0, 200));
        for (let i = 0; i < 44; i++) { const side = i % 2 ? 1 : -1, dd = S * (0.5 + (i >> 1) * 0.2), since = q - dd / (S * 5) * 620; if (since < 0) continue; const h = S * (0.95 - 0.55 * dd / (S * 5)) * (0.55 + 0.6 * hash(i)), k = since / (850 + 900 * hash(i + 2)); if (k < 1) lick(L, t, p.lx + side * dd, p.gy + 2, h * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k * k), i); }
        embers(g, K, t, p.lx - S * 3.4, p.lx + S * 3.4, p.gy, S * 3, 40, fade); smokeUp(g, t, p.lx - S, p.gy - 6, S, 4, 0.55 * fade * seg(q, 400, 1200)); smokeUp(g, t + 500, p.lx + S, p.gy - 6, S, 4, 0.55 * fade * seg(q, 400, 1200));
      }
      fire(g, K, t, 'dive', box, L);
    },
  };

  // =============================================================== 3. hoard: gold rains down, the desktop icons join the pile, and a dragon sleeps on what is his
  const GOLD = ['#ffcf4d', '#cf8424', '#fff2b0'], GEM = [['#4fd0ff', '#1f7fc4'], ['#6df0a0', '#1f9a58'], ['#ff7ad9', '#b8308f'], ['#b18cff', '#6a3fd0']];
  const coin = (g, K, x, y, w, i, spin) => {   // a round pixel coin, seen from the side when it spins
    const k = Math.max(0.2, Math.abs(Math.cos(spin))), u = Math.max(1.5, w / 7), X = Math.round(x), Y = Math.round(y), row = (h, a, c, dx) => { g.fillStyle = c; g.fillRect(X - a * u * k + (dx || 0), Y - h * u, a * 2 * u * k, h * 2 * u); };
    row(2.5, 3.5, '#5a2f0c'); row(3.5, 2.5, '#5a2f0c'); row(1.5, 2.6, GOLD[0]); row(2.6, 1.6, GOLD[0]); if (k > 0.45) { g.fillStyle = GOLD[1]; g.fillRect(X + 0.9 * u * k, Y - 1.5 * u, 1.7 * u * k, 3 * u); g.fillRect(X - 0.6 * u * k, Y + 1.5 * u, 2.2 * u * k, 1.1 * u); g.fillStyle = GOLD[2]; g.fillRect(X - 1.6 * u * k, Y - 1.6 * u, 1.3 * u * k, 1.3 * u); }
  };
  const gem = (g, x, y, w, c) => { for (const [k, f] of [[1.35, '#1a0a24'], [1, c[0]]]) { g.fillStyle = f; g.beginPath(); g.moveTo(x - w * 0.5 * k, y - w * 0.1); g.lineTo(x - w * 0.25 * k, y - w * 0.4 * k); g.lineTo(x + w * 0.25 * k, y - w * 0.4 * k); g.lineTo(x + w * 0.5 * k, y - w * 0.1); g.lineTo(x, y + w * 0.5 * k); g.fill(); } g.fillStyle = c[1]; g.beginPath(); g.moveTo(x + w * 0.1, y - w * 0.1); g.lineTo(x + w * 0.5, y - w * 0.1); g.lineTo(x, y + w * 0.5); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(x - w * 0.22, y - w * 0.26, 3, 3); };
  G.hoard = {
    label: 'Ember treasure hoard', weight: 1.2, spell: true,
    find(m, env) {   // up to eight whole icons of this display, the nearest ones; a desktop without icons gets a pile of plain gold
      if (!isD(env) || sideRoom({ sx: env.sx, S: env.S, wa: env.wa }).room < env.S * 4) return null; const db = env.db, S = env.S, cx = env.sx + S / 2, cy = env.fy, t = {};
      (m.desktop || []).filter((r) => r.x >= db.x0 && r.x + r.w <= db.x1 && r.y >= db.y0 && r.y + r.h <= db.y1 && r.w <= 190 && r.h <= 190 && r.w >= 16 && r.h >= 16).sort((a, b) => Math.hypot(ctr(a).x - cx, ctr(a).y - cy) - Math.hypot(ctr(b).x - cx, ctr(b).y - cy)).slice(0, 8).forEach((r, i) => { t['i' + i] = r; }); return t;
    },
    plan(tg, env) {
      const p = start(env, 'hoard', tg), S = p.S, { dir, cx } = sideRoom(p), ks = Object.keys(p.tg), px = cl(cx + dir * S * 2, p.wa.x0 + S * 1.9, p.wa.x1 - S * 1.9), hh = S * 0.82, s = stand(p, dir, 200);
      Object.assign(p, { dir, px, hh, pw: S * 3.2, ks }); p.pr.push({ x: px - p.pw / 2, y: p.gy - hh - S, w: p.pw, h: hh + S });
      p.t1 = s.t; s.hold(900, 'roar', { f: dir }); p.ev.push([p.t1 + 80, 'popup', { text: 'MINE!' }], [p.t1 + 80, 'squash', { a: 0.4 }]); p.tG = p.t1 + 300; s.hold(1500, 'happy', { f: dir });
      p.t2 = s.t; p.ev.push([p.t2, 'launch']); const y1 = p.gy - hh * 0.94 - S; s.to(850, px - S / 2, y1, 'fly', { f: dir, h: Q.hopH(p, p.fy, y1, S * 0.8) }); p.t3 = s.t; p.ev.push([p.t3, 'land', { vy: 500 }], [p.t3 + 50, 'sparkle', { n: 12 }]);
      s.hold(700, 'proud', { f: dir }); s.hold(3400, 'sleep', { f: dir }); p.t4 = s.t; s.hold(650, 'surprised', { f: dir }); p.ev.push([p.t4 + 60, 'popup', { text: 'Fine. Have it back.' }]);
      p.tB = p.t4 + 350; p.t5 = s.t; s.to(700, px - S / 2 - dir * S * 1.1, p.fy, 'fly', { f: dir, h: Q.hopH(p, y1, p.fy, S * 0.5) }); p.ev.push([s.t, 'land', { vy: 420 }], [s.t, 'dust']); s.hold(1300, 'idle', { f: dir }); return wrap(p, s, { x: px - p.pw / 2 - S, y: p.gy - S * 6, w: p.pw + S * 2, h: S * 6 });
    },
    sprite: spriteOf,
    _icon(t, p, k) {   // home -> an arc -> its place in the pile -> back home, to the pixel
      const i = p.ks.indexOf(k), r = p.tg[k], c = ctr(r), n = p.ks.length, S = p.S, sz = cl(S * 0.62 / Math.max(r.w, r.h), 0.3, 1), u = n > 1 ? i / (n - 1) - 0.5 : 0, qx = p.px + u * p.pw * 0.72, qy = p.gy - p.hh * (0.72 - 1.05 * Math.abs(u)) * 0.72 - S * 0.12;
      const go = sm(seg(t, p.tG + i * 130, p.tG + 750 + i * 130)), bk = sm(seg(t, p.tB + i * 90, p.tB + 700 + i * 90)), a = go * (1 - bk), arc = Math.sin(Math.PI * (bk > 0 ? bk : go)) * Math.min(120, S * 1.4), l = t > p.tB + 700 + i * 90 ? spring((t - p.tB - 700 - i * 90) / 1000, 22, 9) : 0;
      return { dx: (qx - c.x) * a, dy: (qy - c.y) * a - arc * (a > 0 && a < 1 ? 1 : 0), rot: a * (hash(i + 2) - 0.5) * 0.9 + (a > 0 && a < 1 ? Math.sin(Math.PI * a) * 0.8 * (i % 2 ? 1 : -1) : 0), sx: lerp(1, sz, a), sy: lerp(1, sz, a) * (1 - 0.07 * l) };
    },
    tf(t, p) { const o = {}; for (const k of p.ks) o[k] = G.hoard._icon(t, p, k); return o; },
    _pile(g, t, p, K, front) {   // coins and gems: fall in, lie there, shoot up and vanish
      const S = p.S, n = 150, w = cl(S * 0.15, 9, 16); if (t < p.tG || t > p.tB + 1300) return;
      for (let i = 0; i < n; i++) { if ((i % 3 === 0) !== front) continue; const lay = i / n, u = (hash(i + 1) - 0.5) * 2, hw = p.pw / 2 * (1 - lay * 0.82), x = p.px + u * hw, y = p.gy - w * 0.4 - lay * p.hh * (1 - 0.25 * u * u), t0 = p.tG + lay * 1500 + hash(i + 2) * 150, k = seg(t, t0, t0 + 480); if (k <= 0) continue;
        const yy = lerp(p.gy - S * 5.6, y, k * k) - (k >= 1 ? Math.max(0, Math.sin(seg(t, t0 + 480, t0 + 640) * Math.PI)) * 5 : 0), out = seg(t, p.tB + 250 + (1 - lay) * 350, p.tB + 850 + (1 - lay) * 350), xx = x + u * S * 0.8 * out, yo = yy - Math.sin(out * Math.PI * 0.8) * S * (0.5 + 1.5 * hash(i + 11)); g.save(); g.globalAlpha = 1 - sm(seg(out, 0.45, 1));
        if (i % 13 === 5) gem(g, xx, yo, w * 1.35, GEM[(i / 13 | 0) % 4]); else coin(g, K, xx, yo, w, i, k < 1 || out > 0 ? t * 0.02 + i : (hash(i + 4) - 0.5) * 1.1); g.restore(); }
    },
    under(g, t, p, K) { for (const k of p.ks) { const o = G.hoard._icon(t, p, k), r = p.tg[k], a = Math.min(1, Math.hypot(o.dx, o.dy) / 30); if (a > 0.05) { g.save(); g.globalAlpha = 0.1 * a; g.fillStyle = '#000'; g.fillRect(r.x, r.y, r.w, r.h); g.restore(); } } glow(g, p.px, p.gy - p.hh * 0.5, p.pw * 0.8, 0.3 * pulse(t, p.tG + 500, 900, p.tB + 200, 700), '255,205,90'); G.hoard._pile(g, t, p, K, false); },
    over(g, t, p, K) {
      G.hoard._pile(g, t, p, K, true); const a = pulse(t, p.tG + 1200, 500, p.tB, 400); if (a > 0.01) for (let i = 0; i < 9; i++) { const ph = (t / 900 + hash(i)) % 1, z = Math.sin(ph * Math.PI) * 5; g.save(); g.globalAlpha = a * Math.sin(ph * Math.PI); const x = p.px + (hash(i + Math.floor(t / 900 + hash(i)) * 7) - 0.5) * p.pw * 0.8, y = p.gy - hash(i + 5 + Math.floor(t / 900 + hash(i)) * 3) * p.hh * 0.8; g.fillStyle = '#ffffff'; g.fillRect(x - z, y - 1, z * 2, 2); g.fillRect(x - 1, y - z, 2, z * 2); g.restore(); }
      if (t > p.t3 + 1100 && t < p.t4) { const sp = spriteOf(t, p); smokeUp(g, t, sp.x + p.S * (0.5 + p.dir * 0.05), sp.y + p.S * 0.62, p.S * 0.42, 2, 0.6); }   // little smoke rings while it snores
    },
  };

  // =============================================================== 4. skywrite: writes in fire on the sky with its own flight path
  const PATHS = {   // strokes in a 0..1 box (x right, y down); between strokes the fire is off
    'A+': { w: 1.65, s: [[[0, 1], [0.42, 0], [0.84, 1]], [[0.72, 0.66], [0.15, 0.66]], [[1.05, 0.5], [1.65, 0.5]], [[1.35, 0.2], [1.35, 0.82]]] },
    heart: { w: 1.1, s: [[[0.55, 0.32], [0.45, 0.12], [0.28, 0.03], [0.1, 0.1], [0, 0.32], [0.08, 0.56], [0.28, 0.78], [0.55, 1], [0.82, 0.78], [1.02, 0.56], [1.1, 0.32], [1, 0.1], [0.82, 0.03], [0.65, 0.12], [0.55, 0.32]]] },
    star: { w: 1.05, s: [[[0.2, 1], [0.525, 0], [0.85, 1], [0, 0.38], [1.05, 0.38], [0.2, 1]]] },
    GO: { w: 1.75, s: [[[0.72, 0.18], [0.5, 0.02], [0.22, 0.05], [0.03, 0.3], [0.03, 0.7], [0.24, 0.96], [0.55, 0.98], [0.75, 0.8], [0.75, 0.54], [0.45, 0.54]], [[1.35, 0], [1.08, 0.16], [0.98, 0.5], [1.08, 0.84], [1.35, 1], [1.62, 0.84], [1.72, 0.5], [1.62, 0.16], [1.35, 0]]] },
  };
  G.skywrite = {
    label: 'Ember fire writing', weight: 1.1, spell: true,
    find: (m, env) => (isD(env) && env.wa.x1 - env.wa.x0 > env.S * 9 && env.fy - env.wa.y0 > env.S * 4.5 ? { w: pick(rnd(env), Object.keys(PATHS)) } : null),
    plan(tg, env) {
      const p = start(env, 'skywrite'), S = p.S, P = PATHS[(tg && tg.w) || 'A+'], h = cl((p.fy - p.wa.y0) * 0.42, S * 2.6, 430), W = h * P.w, { cx } = sideRoom(p), x0 = cl(cx - W / 2, p.wa.x0 + S * 1.2, p.wa.x1 - W - S * 1.2), y0 = p.wa.y0 + S * 0.9, s = stand(p, 1, 150); p.dir = 1;
      const pt = (q) => ({ x: x0 + q[0] * h, y: y0 + q[1] * h }), leg = (q, st, v, f) => { const nx = q.x - S / 2, ny = q.y - S * 0.45, dx = nx - s.x, dy = ny - s.y, D = Math.hypot(dx, dy); if (D < 2) return; const ff = Math.abs(dx) > 4 ? Math.sign(dx) : p.f || 1; p.f = ff; s.to(Math.max(60, D / v * 1000), nx, ny, st, { f: ff, lin: true, rot: ff * cl(Math.atan2(dy, Math.abs(dx) + 1) * 57.3, -40, 40) * 0.7 }); };
      p.t1 = s.t; s.hold(650, 'happy', { f: 1 }); p.ev.push([p.t1 + 60, 'popup', { text: 'Watch this!' }], [s.t, 'launch'], [s.t, 'dust']); p.a0 = s.t; let total = 0; P.s.forEach((st) => st.forEach((q, i) => { if (i) total += Math.hypot(q[0] - st[i - 1][0], q[1] - st[i - 1][1]) * h; }));
      const v = total / 4.1, hop = Math.max(v * 1.25, 620); p.pts = []; let len = 0;
      P.s.forEach((st) => st.forEach((q, i) => { const a = s.t, b = pt(q); if (!i) { const D = Math.hypot(b.x - S / 2 - s.x, b.y - S * 0.45 - s.y); leg(b, 'fly', Math.max(hop, D / 1.1)); return; } const c = pt(st[i - 1]); leg(b, 'fly', v); const D = Math.hypot(b.x - c.x, b.y - c.y), n = Math.max(1, Math.round(D / 13)); for (let j = 0; j <= n; j++) p.pts.push([Math.round(lerp(c.x, b.x, j / n)), Math.round(lerp(c.y, b.y, j / n)), Math.round(lerp(a, s.t, j / n))]); len += D; }));
      p.tW = s.t; const lx = Q.clampX(p, x0 + W / 2 - S / 2); s.to(900, lx, p.fy, 'fly', { f: lx >= s.x ? 1 : -1, rot: 0 }); p.air.push([p.a0 + 200, s.t - 200]); p.dir = 1; p.ev.push([s.t, 'land', { vy: 400 }], [s.t, 'dust'], [s.t + 250, 'popup', { text: tg && tg.w === 'heart' ? 'For you!' : tg && tg.w === 'GO' ? 'You can do it!' : 'That is you!' }]); s.hold(1500, 'proud', { f: 1 }); p.tE = s.t; s.hold(900, 'happy', { f: 1 });
      p.wb = { x: x0 - S, y: p.db.y0, w: W + S * 2, h: h + S * 2.4 }; return wrap(p, s, { x: p.wb.x, y: p.wb.y, w: p.wb.w, h: p.gy - p.wb.y });
    },
    sprite: spriteOf,
    over(g, t, p, K) {
      const S = p.S, L = [], end = seg(t, p.tE - 300, p.dur - 250), c = { x: p.wb.x + p.wb.w / 2, y: p.wb.y + p.wb.h / 2 }, seen = p.pts.filter((q) => q[2] <= t).length / p.pts.length;
      if (seen > 0) glow(g, c.x, c.y, p.wb.w * 0.6, 0.2 * seen * (1 - end));
      p.pts.forEach((q, i) => { const age = t - q[2]; if (age < 0) return; const fr = 1 + 0.9 * Math.exp(-age / 160), gone = cl(end * 1.7 - hash(i + 3) * 0.7, 0, 1), r = S * 0.115 * fr * (0.85 + 0.25 * Math.sin(t * 0.012 + i * 1.9)) * (1 - gone); if (r < 1) return; L.push([q[0] + Math.sin(t * 0.007 + i) * 2, q[1] + gone * gone * 60, r * 1.25, 0.98], [q[0] + Math.sin(t * 0.008 + i * 2) * 4, q[1] - r * 1.5, r * 0.75, 0.62]); });
      fire(g, K, t, 'write', p.wb, L);
      for (let i = 0; i < p.pts.length; i += 5) { const q = p.pts[i], age = t - q[2]; if (age < 0) continue; const ph = (age / 1100 + hash(i)) % 1; g.save(); g.globalAlpha = (1 - ph) * (1 - end * 0.7); K.px(g, q[0] + Math.sin(ph * 6 + i) * 9, q[1] + (end > 0 ? ph * 120 : -ph * 46), 3, 3, F[1 + (i % 2)]); g.restore(); }
    },
  };

  // =============================================================== 5. meteors: roars at the sky and the sky answers
  G.meteors = {
    label: 'Ember meteor shower', weight: 1.1, spell: true,
    find: (m, env) => (isD(env) && env.wa.x1 - env.wa.x0 > env.S * 9 ? { u: Math.floor(rnd(env)() * 1000) } : null),
    plan(tg, env) {
      const p = start(env, 'meteors'), S = p.S, { dir, cx } = sideRoom(p), s = stand(p, dir, 200), u = (tg && tg.u) || 7, W = p.wa.x1 - p.wa.x0, w = Math.min(W * 0.94, 1700), mx = cl(cx, p.wa.x0 + w / 2 + 8, p.wa.x1 - w / 2 - 8); Object.assign(p, { dir, cx });
      p.t1 = s.t; s.hold(800, 'inhale', { f: dir }); p.t2 = s.t; s.hold(1300, 'roar', { f: dir }); p.jit.push([p.t2, p.t2 + 900, 3]); p.ev.push([p.t2, 'popup', { text: 'RAWR!' }], [p.t2, 'squash', { a: 0.5 }]); s.hold(3700, 'proud', { f: dir });
      p.M = []; for (let i = 0; i < 17; i++) { let x = mx + (hash(u + i * 3) - 0.5) * w; if (Math.abs(x - cx) < S * 1.3) x += (x >= cx ? 1 : -1) * S * 1.5; p.M.push([Math.round(cl(x, p.wa.x0 + 20, p.wa.x1 - 20)), Math.round(p.t2 + 650 + i * 235 + hash(u + i) * 160), Math.round(S * (0.2 + 0.22 * hash(u + i * 5))), 560 + Math.round(hash(u + i * 7) * 260)]); }
      p.t3 = s.t; s.hold(900, 'surprised', { f: dir }); p.ev.push([p.t3 + 80, 'popup', { text: 'Ooh, a big one' }]); p.tC = s.t; p.ev.push([p.tC, 'squash', { a: 0.8 }], [p.tC + 80, 'popup', { text: 'GULP' }], [p.tC + 900, 'smoke', { ms: 1500 }], [p.tC + 1000, 'popup', { text: 'Spicy!' }]); s.hold(2300, 'happy', { f: dir }); p.bb = whole(p); return wrap(p, s, p.bb);
    },
    sprite: spriteOf,
    over(g, t, p, K) {
      const S = p.S, L = [], Hh = p.gy - p.db.y0, sl = -p.dir * 0.42, sky = pulse(t, p.t2, 700, p.tC + 200, 900);
      if (sky > 0.01) { const gr = g.createLinearGradient(0, p.db.y0, 0, p.db.y0 + Hh * 0.55); gr.addColorStop(0, 'rgba(90,14,30,' + (0.42 * sky).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(90,14,30,0)'); g.save(); g.fillStyle = gr; g.fillRect(p.db.x0, p.db.y0, p.db.x1 - p.db.x0, Hh * 0.55); g.restore(); }
      if (t >= p.t2 && t < p.t2 + 900) { const k = seg(t, p.t2, p.t2 + 900); g.save(); for (let i = 0; i < 3; i++) { const q = cl(k * 1.4 - i * 0.18, 0, 1); if (q <= 0 || q >= 1) continue; g.globalAlpha = (1 - q) * 0.8; g.strokeStyle = F[1]; g.lineWidth = 4; g.beginPath(); g.arc(p.cx, p.gy - S * 0.7, S * (0.5 + q * 2.4), 0, TAU); g.stroke(); } g.restore(); }
      const falling = (x1, y1, t0, r, ms, top) => { const k = (t - t0) / ms; if (k < 0 || k >= 1) return; for (let i = 0; i < 20; i++) { const kk = k - i * 0.022; if (kk < 0) break; const y = lerp(top, y1, kk), x = x1 - sl * (y1 - y); L.push([x + (hash(i) - 0.5) * r * 0.9 * (i / 20), y, r * (1 - i / 21), 1.1 - i / 20]); } };
      p.M.forEach(([x, t0, r, ms], i) => { falling(x, p.gy - r * 0.5, t0, r, ms, p.db.y0 - r * 2); const hit = t0 + ms, q = t - hit; if (q < 0) return; boom(L, t, hit, x, p.gy - r * 0.4, r * 3.2, 430); if (q < 500) glow(g, x, p.gy - r, r * 6, 0.4 * (1 - q / 500)); const b = 1 - sm(seg(q, 600, 2000)); if (b > 0.02) { for (let j = -1; j < 2; j++) lick(L, t, x + j * r * 0.75, p.gy + 2, r * (1.9 - Math.abs(j) * 0.7) * b * cl(q / 90, 0, 1), i * 3 + j); } scorch(g, K, t, x - r * 1.7, x + r * 1.7, p.gy, (1 - sm(seg(q, 1500, 2700))) * Math.min(1, q / 100)); embers(g, K, t + i * 97, x - r * 2, x + r * 2, p.gy, S * 1.4, 5, b); });
      falling(p.cx + p.dir * S * 0.1, p.gy - S * 0.75, p.tC - 900, S * 0.62, 900, p.db.y0 - S * 2); if (t >= p.tC && t < p.tC + 400) { K.burst(g, p.cx, p.gy - S * 0.75, (t - p.tC) / 400, 22, S * 1.3, F[2]); }
      fire(g, K, t, 'meteors', { x: p.bb.x, y: p.bb.y, w: p.bb.w, h: p.bb.h + 4 }, L);
    },
  };

  // =============================================================== 6. true form: what it says it looks like. A giant rises from behind the taskbar, roars, and sinks away again
  G.trueform = {
    label: 'Ember true form', weight: 1, spell: true, dragonArt: true,
    find: (m, env) => (isD(env) && env.wa.x1 - env.wa.x0 >= 900 && env.wa.y1 - env.db.y0 >= 560 ? {} : null),
    plan(tg, env) {
      const p = start(env, 'trueform'), S = p.S, { dir, cx } = sideRoom(p), s = stand(p, dir, 200), px = Math.max(4, Math.floor(Math.min((p.gy - p.db.y0) * 0.78 / 80, (p.wa.x1 - p.wa.x0) * 0.8 / 96)));   // whole pixels: one art pixel is px screen pixels
      Object.assign(p, { dir, k: px, gx: Math.round(cl(cx, p.wa.x0 + px * 50, p.wa.x1 - px * 50)), cx }); p.gw = Math.min(p.wa.x1 - p.wa.x0, px * 150);
      p.t1 = s.t; s.hold(1100, 'inhale', { f: dir }); p.ev.push([p.t1 + 60, 'popup', { text: 'Want to see something?' }]); p.t2 = s.t; s.hold(700, 'roar', { f: dir }); p.jit.push([p.t2, s.t, 5]); s.set({ alpha: 0 }); s.hold(120, 'roar', { f: dir });
      p.t3 = s.t; p.tR = p.t3 + 1500; p.tS = p.tR + 2500; p.t4 = p.tS + 1000; s.hold(p.t4 + 700 - p.t3, 'idle', { f: dir }); s.set({ alpha: 0 }); s.hold(150, 'surprised', { f: dir }); s.set({ alpha: 1 }); p.t5 = s.t; p.ev.push([p.t5 - 60, 'burst', { n: 20 }], [p.t5 - 60, 'dust']); s.hold(900, 'surprised', { f: dir }); p.ev.push([p.t5 + 350, 'popup', { text: 'Too much?' }]); s.hold(1500, 'happy', { f: dir }); p.air.push([p.t3, p.t5]);
      return wrap(p, s, { x: p.gx - p.gw / 2, y: p.gy - px * 92, w: p.gw, h: px * 92 });
    },
    sprite: spriteOf,
    over(g, t, p, K) {
      const S = p.S, k = p.k, L = [], W = 96 * k, Hh = 80 * k, up = cl(seg(t, p.t3 + 250, p.t3 + 1250), 0, 1), dn = seg(t, p.tS, p.t4), rise = (1 - (1 - up) ** 3) * (1 - dn * dn), roar = t >= p.tR && t < p.tS - 350, x0 = p.gx - p.gw / 2, box = { x: x0, y: p.gy - k * 90, w: p.gw, h: k * 90 + 4 };
      if (t >= p.t1 && t < p.t3 + 500) { const a = seg(t, p.t1, p.t2), q = 1 - seg(t, p.t3, p.t3 + 500); for (let i = 0; i < 14; i++) lick(L, t, p.cx + (i / 13 - 0.5) * S * 1.7, p.gy + 2, S * (0.3 + 1.7 * seg(t, p.t2 - 200, p.t3)) * a * q * (0.6 + 0.5 * hash(i)), i); glow(g, p.cx, p.gy - S * 0.5, S * 2.6, 0.45 * a * q); if (t >= p.t3 - 160) boom(L, t, p.t3 - 160, p.cx, p.gy - S * 0.5, S * 2.4, 600); }
      if (rise > 0.004) {
        const sh = roar ? Math.sin(t * 0.11) * k * 0.5 : 0, y = p.gy - Hh * rise, fr = roar ? 'roar' : t > p.tR - 260 && t < p.tR ? 'blink' : t >= p.tS - 350 ? 'happy' : Math.floor(t / 520) % 2 ? 'idle2' : 'idle', im = img(fr), dim = sm(rise);
        const gr = g.createRadialGradient(p.gx, p.gy - Hh * 0.45, W * 0.1, p.gx, p.gy - Hh * 0.45, Math.min(p.gw * 0.5, W * 0.78)); gr.addColorStop(0, 'rgba(18,4,10,' + (0.62 * dim).toFixed(3) + ')'); gr.addColorStop(0.55, 'rgba(40,6,14,' + (0.42 * dim).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(60,10,14,0)'); g.save(); g.beginPath(); g.rect(x0, box.y, p.gw, p.gy - box.y); g.clip(); g.translate(0, p.gy - Hh * 0.45); g.scale(1, 0.7); g.translate(0, -(p.gy - Hh * 0.45)); g.fillStyle = gr; g.fillRect(x0, p.gy - Hh * 2, p.gw, Hh * 3); g.restore(); g.save(); g.beginPath(); g.rect(x0, box.y, p.gw, p.gy - box.y); g.clip();
        if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, Math.round(p.gx - W / 2 + sh), Math.round(y), W, Hh); } else { oval(g, p.gx, y + Hh * 0.6, W * 0.2, Hh * 0.4, '#c62a41'); disc(g, p.gx, y + Hh * 0.33, W * 0.17, '#c62a41'); } g.restore();
        if (!roar && fr !== 'blink' && fr !== 'happy') for (const ex of [39.8, 56.2]) glow(g, p.gx + (ex - 48) * k, y + 27 * k, k * 11, 0.32 * rise, '255,190,60');
        if (roar) {   // the breath: straight down out of the mouth and out along the taskbar on both sides
          const mx = p.gx + sh, my = y + 41 * k, dt = 13, life = 900, a = p.tR; for (let e = Math.max(a, Math.ceil((t - life) / dt) * dt); e <= t; e += dt) { const i = Math.round(e / dt), q = (t - e) / life, h = hash(i), sd = i % 3 - 1, r = k * (2.2 + 9 * Math.sin(Math.min(1, q * 1.2) * 1.7)) * (0.7 + 0.5 * h) * (1 - q * q * 0.8), fall = Math.min(1, q * 2.6); L.push([mx + sd * (k * 2 * h + Math.max(0, q - 0.22) * p.gw * 0.62 * (0.55 + 0.45 * h)), lerp(my, p.gy - r * 0.7, fall * fall), r, 1.15 - 0.75 * q]); }
          glow(g, mx, my + k * 12, k * 34, 0.5); const rk = (t - p.tR) / 1000, sz = k * 9 * (1 + 0.05 * Math.sin(t * 0.05)); K.text(g, 'RAAAWR!', p.gx + Math.sin(t * 0.09) * 5, Math.max(p.db.y0 + sz * 0.8, y - k * 3), sz, '#ffdf57', '#5e0f26', cl(rk * 6, 0, 1));
        }
        const wall = pulse(t, p.tR + 250, 500, p.tS - 100, 900); if (wall > 0.02) { const n = Math.floor(p.gw / (k * 3.4)); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, edge = Math.sin(u * Math.PI); lick(L, t, x0 + u * p.gw, p.gy + 3, k * (5 + 12 * hash(i + 4)) * wall * Math.min(1, edge * 2.2), i); } }
        embers(g, K, t, p.gx - W * 0.6, p.gx + W * 0.6, p.gy, Hh * 0.95, 60, rise);
      }
      fire(g, K, t, 'true', box, L);
    },
  };

  return { G, IDS: Object.keys(G), PATHS };
});
