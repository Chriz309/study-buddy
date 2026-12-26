// Draws one prop (see src/main/props.js): the owl's branch, the spider's web, or the thread it hangs from. Real pixels on a small canvas, scaled up,
// so they match the pixel-art buddies. It only animates while something moves; a finished web costs nothing.
(() => {
  'use strict';
  const cv = document.getElementById('c'), g = cv.getContext('2d'); let U = 2, W = 0, H = 0, side = 1, kind = '', raf = 0, last = 0, dying = 0;
  function setup(m) { kind = m.t; U = m.u; side = m.side || 1; W = Math.ceil(m.w / U); H = Math.ceil(m.h / U); cv.width = W; cv.height = H; cv.style.width = W * U + 'px'; cv.style.height = H * U + 'px'; if (side < 0) { cv.style.left = 'auto'; cv.style.right = '0'; } cv.style.transform = side < 0 ? 'scaleX(-1)' : ''; }
  const dot = (x, y, c, s = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), s, s); };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  function tick(t) { raf = 0; const dt = Math.min(0.05, (t - last) / 1000); last = t; if (dying) dying = Math.min(1, dying + dt * 2); g.clearRect(0, 0, W, H); const more = kind === 'branch' ? drawBranch(dt) : kind === 'web' ? drawWeb(dt) : drawLine(dt); if (more || dying && dying < 1) wake(); }

  // ---------------------------------------------------------------- web
  const SILK = '#f4f6ff', SILK2 = '#c9d4f2', SHADE = 'rgba(24,20,48,.5)';
  let T = [], ends = [], snips = [], vib = {}, bug = null, bugT = 0, shine = 0;
  const pt = (a, c, b, u) => { const v = 1 - u; return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]]; };
  function curve(a, c, b, u0, u1, fade, wob) { const n = Math.max(2, Math.ceil((Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1])) / U * (u1 - u0) * 1.3)), P = []; let lx, ly;
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, p = pt(a, c, b, u), w = wob ? wob * Math.sin(u * Math.PI) : 0, x = Math.round((p[0] - dy / L * w) / U), y = Math.round((p[1] + dx / L * w) / U); if (x !== lx || y !== ly) P.push([lx = x, ly = y]); }
    g.globalAlpha = fade; for (const [x, y] of P) dot(x + 1, y + 1, SHADE); P.forEach(([x, y], i) => dot(x, y, i % 5 === 3 ? SILK2 : SILK)); g.globalAlpha = 1; }
  // a snipped half: hangs from its own end, swings down and fades
  function half(e) { const s = Math.min(1, e.t * 2.4), a = e.a0 + (Math.PI / 2 - e.a0) * (1 - Math.exp(-e.t * 5) * Math.cos(e.t * 11)), x = e.p[0] + Math.cos(a) * e.L, y = e.p[1] + Math.sin(a) * e.L, m = [(e.p[0] + x) / 2 + Math.sin(e.t * 9) * 5 * (1 - s), (e.p[1] + y) / 2]; curve(e.p, m, [x, y], 0, 1, Math.max(0, 1 - Math.max(0, e.t - 0.7) / 0.8)); }
  const SC = [['a...a', 'aa.aa', '.aaa.', '..a..', '.r.r.', 'r.r.r', '.r.r.'], ['.a.a.', '.a.a.', '..a..', '..a..', '.r.r.', 'r.r.r', '.r.r.']];   // open, shut
  const stamp = (rows, x, y, pal, z = 1) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (pal[c]) dot(x + i * z, y + j * z, pal[c], z); }));
  const BUG = [['.w.w.', 'wwkww', '.kgk.', 'kgggk', '.kgk.'], ['.....', 'w.k.w', 'wkgkw', 'kgggk', '.kgk.']], PACK = ['..rr.rr..', '...rrr...', '.wwwrwww.', '.wsswsws.', '.wwwrwww.', '.wswrsws.', '..wwrww..'];
  function drawWeb(dt) { let more = false; const gone = dying;
    T.forEach(([a, c, b, k], i) => { if (k <= 0) return; let w = 0; if (vib[i]) { vib[i] -= dt; if (vib[i] > 0) { w = Math.sin(vib[i] * 60) * 5 * vib[i]; more = true; } else delete vib[i]; } curve(a, c, b, 0, k, gone ? 1 - gone : 1, w); });
    if (shine > 0) { shine -= dt; more = true; const p = 1 - shine / 1.4; T.forEach(([a, c, b, k], i) => { if (k < 1) return; for (const u of [0.02, 0.5]) { const q = pt(a, c, b, u), d = (q[0] + q[1]) / (W * U * 1.5); if (Math.abs(d - p * 1.2) < 0.07) { const x = Math.round(q[0] / U), y = Math.round(q[1] / U); dot(x - 1, y, '#fff6b0', 1); dot(x + 1, y, '#fff6b0', 1); dot(x, y - 1, '#fff6b0', 1); dot(x, y + 1, '#fff6b0', 1); dot(x, y, '#ffffff', 1); } } }); }
    ends = ends.filter(e => (e.t += dt) < 1.5); ends.forEach(half); if (ends.length) more = true;
    snips = snips.filter(s => (s.t += dt) < 0.55); for (const s of snips) { more = true; g.save(); if (side < 0) { g.translate(2 * Math.round(s.x), 0); g.scale(-1, 1); } const z = 2, q = SC[s.t < 0.14 ? 0 : s.t < 0.36 ? 1 : 0], x = Math.round(s.x) - 5, y = Math.max(0, Math.round(s.y) - 4); g.globalAlpha = s.t > 0.4 ? 0.5 : 1;
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) stamp(q, x + ox, y + oy, { a: '#1d2036', r: '#1d2036' }, z); stamp(q, x, y, { a: '#e9eefc', r: '#ff5a6e' }, z); g.restore(); }
    if (bug) { more = true; bugT += dt; const jit = bug.st === 'stuck' ? Math.sin(bugT * 40) * 1.2 : 0, x = Math.round(bug.x / U + jit), y = Math.round(bug.y / U); if (bug.st === 'wrapped') { for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) stamp(PACK, x - 9 + ox, y - 7 + oy, { w: '#2a1033', s: '#2a1033', r: '#2a1033' }, 2); stamp(PACK, x - 9, y - 7, { w: '#ffffff', s: '#c9d4f2', r: '#ff5a8a' }, 2); } else stamp(BUG[Math.floor(bugT * 14) % 2], x - 5, y - 5, { k: '#1c2a24', g: '#6fdc5a', w: '#b9dcf5' }, 2); }
    return more; }
  function cut(f) { const t = T[f.id]; if (!t) return; const [a, c, b] = t, q = pt(a, c, b, f.u), e = pt(a, c, b, f.k), ha = (p, to, n) => ends.push({ p, a0: Math.atan2(to[1] - p[1], to[0] - p[0]), L: Math.hypot(to[0] - p[0], to[1] - p[1]), t: 0 });
    ha(a, q); if (f.k > f.u + 0.02) ha(e, q); t[3] = 0; delete vib[f.id]; if (f.first) snips.push({ x: q[0] / U, y: q[1] / U, t: 0 }); }

  // ---------------------------------------------------------------- the thread it hangs from
  let ly = 0, lc = null, lt = 0;
  function drawLine(dt) { const x = Math.floor(W / 2); if (lc != null) lt += dt; const y1 = Math.round((lc != null ? lc : ly) / U * (dying && lc == null ? 1 - dying : 1)); g.globalAlpha = lc != null ? Math.max(0, 1 - lt * 1.6) : 1;
    for (let y = 0; y < y1; y++) { const c = lc != null ? Math.round(Math.sin(y * 0.09 + lt * 20) * Math.min(6, (y / y1) * 9) * Math.min(1, lt * 6)) : 0; dot(x + c + 1, y, SHADE); dot(x + c, y, y % 5 === 3 ? SILK2 : SILK); } g.globalAlpha = 1; return lc != null && lt < 0.7; }

  // ---------------------------------------------------------------- branch
  let B = null; const PAL = ['', '#2c1a14', '#5b3a26', '#7d5434', '#a87849', '#1e4a2b', '#3c8a3f', '#6fbf4f', '#a9e06a', '#f7b3c8', '#fff3f6', '#ffd257'];   // 1 line, 2-4 bark, 5-8 leaf, 9-11 blossom
  const LEAF = [[], ['6'], ['.67', '66.'], ['..77', '.678', '566.'], ['...777', '.66788', '566677', '.5566.'], ['....777.', '..667887', '.6667888', '56666777', '.555666.']], BLOSSOM = ['.9.', '9b9', '.9.'];
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function plantBranch(m) { const R = rng(m.seed || 7), L = m.len / U, top = m.top / U, B = { L, top, k: m.k || 0, dip: 0, shake: 0, wob: 0, leaves: [], fall: [], twigs: [] };
    B.twigs = [[0.3, -1, 0.17], [0.42, 1, 0.16], [0.76, 1, 0.14], [0.82, -1, 0.2]].map(([u, d, l]) => ({ u, d, l: l * L, a: 0.7 + R() * 0.35 }));
    for (const t of B.twigs) for (const [f, dir] of [[0.35, 1], [0.65, -1], [0.7, 1], [1, 1], [1, -1]]) B.leaves.push({ tw: t, f, dir, at: Math.min(0.94, t.u + 0.08 + f * 0.06), z: f > 0.4 ? 5 : 4 });
    for (const [u, d] of [[0.07, 1], [0.12, -1], [0.22, 1], [0.24, -1], [0.55, 1], [0.7, 1], [0.9, 1], [0.93, -1], [1, 1], [1, -1]]) B.leaves.push({ u, d, dir: u >= 0.95 ? 1 : R() < 0.5 ? -1 : 1, at: Math.min(0.96, u + 0.03), z: u > 0.88 ? 5 : 4 });
    for (const u of [0.14, 0.36, 0.86]) B.leaves.push({ u, d: -1, blossom: true, up: 2, at: Math.min(0.97, u + 0.12), z: 3 }); return B; }
  const spine = (u) => { const x = u * B.L, bend = 9 * (1 - u) ** 2 - 5 * Math.max(0, u - 0.62) + Math.sin(u * 9) * 0.9; return [x, B.top + bend + (B.dip / U + B.wob) * Math.pow(u, 1.4)]; };   // (top edge of the wood; flat about where the owl sits)
  const thick = (u) => 2 + 8 * Math.pow(1 - u, 0.8);
  function drawBranch(dt) { if (dying) B.k = Math.min(B.k, 1 - dying); const k = B.k, buf = new Uint8Array(W * H), put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c; };
    if (B.shake > 0) { B.shake = Math.max(0, B.shake - dt); B.wob = Math.sin(B.shake * 26) * 2.2 * B.shake; } else B.wob = 0;
    const tw = (t) => { const s = Math.max(0, Math.min(1, (k - t.u) / 0.12)), [x, y] = spine(t.u), y0 = y + (t.d > 0 ? thick(t.u) - 1 : 0); return { x, y: y0, s, at: (f) => [x + Math.cos(t.a) * t.l * f * s, y0 + t.d * Math.sin(t.a) * t.l * f * s] }; };
    for (const t of B.twigs) { const q = tw(t); if (q.s <= 0) continue; const n = Math.ceil(t.l * 1.5); for (let i = 0; i <= n; i++) { const [x, y] = q.at(i / n); put(x, y, 3); put(x, y + 1, 2); } }
    const N = Math.ceil(B.L * k); for (let x = 0; x <= N; x++) { const u = x / B.L, [, y] = spine(u), h = Math.max(1, Math.round(thick(u) * Math.min(1, 0.35 + (k - u) * 5))), y0 = Math.round(y); for (let j = 0; j < h; j++) { const n = (x * 7 + j * 13 + (x >> 2) * 5) % 11; put(x, y0 + j, j === 0 ? 4 : j >= h - Math.max(1, h * 0.3) ? 2 : n === 0 ? 2 : n === 5 ? 4 : 3); } }
    for (const l of B.leaves) { const s = Math.min(l.z, Math.ceil(Math.max(0, (k - l.at) / 0.05) * l.z)); if (s <= 0 || l.gone) continue; let x, y; if (l.tw) [x, y] = tw(l.tw).at(l.f); else { [x, y] = spine(l.u); if (l.d > 0) y += thick(l.u); }
      const rows = l.blossom ? (s > 1 ? BLOSSOM : ['9']) : LEAF[s], w = rows[0].length; rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === '.') return; const v = parseInt(c, 16); put(x + (l.dir < 0 ? -i : i) - (l.blossom ? 1 : 0), y + j - (l.d < 0 || l.tw && l.tw.d < 0 ? rows.length - 1 : 0), v); })); l.px = x; l.py = y; l.on = true; }
    const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : buf[y * W + x], im = g.createImageData(W, H), rgb = PAL.map(h => h ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : null);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let c = at(x, y); if (!c) { const n = Math.max(at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)); if (n) c = n >= 5 && n <= 8 ? 5 : 1; } if (c) { const i = (y * W + x) * 4; im.data.set(rgb[c], i); im.data[i + 3] = 255; } } g.putImageData(im, 0, 0);
    B.fall = B.fall.filter(f => (f.t += dt) < 1.6 && f.y < H); for (const f of B.fall) { f.y += 14 * dt; g.globalAlpha = Math.max(0, 1 - f.t / 1.6); const x = f.x + Math.sin(f.t * 5 + f.p) * 5; dot(x, f.y, PAL[6], 2); dot(x + 1, f.y - 1, PAL[7], 1); g.globalAlpha = 1; }
    return B.shake > 0 || B.fall.length > 0; }

  function onMsg(m) {
    if (m.t === 'web') { setup(m); T = m.threads.map(t => [...t]); bug = m.bug || null; }
    else if (m.t === 'fx') { for (const f of m.list) { if (f.t === 'k') { if (T[f.id]) T[f.id][3] = f.k; } else if (f.t === 'cut') cut(f); else if (f.t === 'pluck') vib[f.id] = 0.7; else if (f.t === 'shine') shine = 1.4; } }
    else if (m.t === 'bug') bug = m.bug;
    else if (m.t === 'line') setup(m); else if (m.t === 'y') ly = m.y; else if (m.t === 'cutline') { lc = m.y; lt = 0; }
    else if (m.t === 'branch') { setup(m); B = plantBranch(m); }
    else if (m.t === 'b') { if (!B) return; B.k = m.k; B.dip = m.dip || 0; if (m.shake > (B.n || 0)) { B.n = m.shake; B.shake = 1; for (const l of B.leaves) if (l.on && B.fall.length < 5 && (l.at * 97 | 0) % 2) B.fall.push({ x: l.px, y: l.py + 3, t: 0, p: l.at * 40 }); } }
    else if (m.t === 'bye') dying = 0.001;
    wake();
  }
  if (window.prop) window.prop.on(onMsg); window.__prop = onMsg;
})();
