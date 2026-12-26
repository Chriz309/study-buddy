// Bobbin's web: the threads across a top corner of the screen, as plain numbers (no Electron), so it can be unit-tested.
// Coordinates are local: the screen corner is (0, 0), x grows into the screen (whichever side it is on), y grows down.
// A thread is a curve a -> b that bends through c; k = how much of it is spun (0..1).
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
const point = (t, u) => mix(mix(t.a, t.c, u), mix(t.c, t.b, u), u);
const lengthOf = (t) => { let l = 0, p = t.a; for (let i = 1; i <= 8; i++) { const q = point(t, i / 8); l += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } return l; };
const SPOKES = 4, RINGS = [0.84, 0.66, 0.48, 0.3];

// D = the display's work area {x0,x1,y0,y1}, side 1 = top left corner, -1 = top right, S = sprite size
function make(D, side, S) {
  const R = Math.round(clamp(Math.max(S * 3.5, 230), 150, Math.max(150, Math.min((D.x1 - D.x0) * 0.4, (D.y1 - D.y0) * 0.6)))), threads = [];
  const add = (kind, a, b, sag, flip) => { const m = mix(a, b, 0.5), c = [m[0] * (1 - sag), m[1] * (1 - sag)]; const t = flip ? { a: b, c, b: a } : { a, c, b }; threads.push({ id: threads.length, kind, ...t, k: 0, wait: 0 }); return t; };
  const bridge = add('bridge', [R, 0], [0, R], 0.16), rays = [[R, 0]];
  for (let i = 1; i <= SPOKES; i++) { const p = point(bridge, i / (SPOKES + 1)); rays.push(p); }
  rays.push([0, R]);
  for (let i = 1; i <= SPOKES; i++) add('spoke', [0, 0], rays[i], 0, i % 2 === 1);
  RINGS.forEach((f, r) => { const seg = []; for (let i = 0; i < rays.length - 1; i++) seg.push([mix([0, 0], rays[i], f), mix([0, 0], rays[i + 1], f)]);
    if (r % 2) seg.reverse(); for (const [a, b] of seg) add('ring', a, b, 0.1, r % 2 === 1); });
  return { side, S, R, D: { ...D }, threads, home: [R * 0.44, clamp(S / 2 + 74, R * 0.46, R * 0.66)], fx: [], rev: 0, snips: 0, snipAt: -1e9, bug: null };
}
const same = (w, D, side, S) => !!w && w.side === side && w.S === S && ['x0', 'x1', 'y0', 'y1'].every(k => w.D[k] === D[k]);
const toLocal = (w, p) => [w.side > 0 ? p.x - w.D.x0 : w.D.x1 - p.x, p.y - w.D.y0];
const toWorld = (w, q) => ({ x: w.side > 0 ? w.D.x0 + q[0] : w.D.x1 - q[0], y: w.D.y0 + q[1] });
const next = (w, now) => w.threads.find(t => t.k < 1 && now >= t.wait) || null;
const done = (w) => w.threads.every(t => t.k >= 1);
const inside = (w, p) => { const [x, y] = toLocal(w, p); return x >= -1 && y >= -1 && x + y <= w.R * 1.3 && x <= w.R * 1.05 && y <= w.R * 1.05; };

// where two straight pieces cross: how far along p-q (0..1), or null
function cross(p, q, a, b) { const rx = q[0] - p[0], ry = q[1] - p[1], sx = b[0] - a[0], sy = b[1] - a[1], d = rx * sy - ry * sx; if (Math.abs(d) < 1e-9) return null;
  const t = ((a[0] - p[0]) * sy - (a[1] - p[1]) * sx) / d, u = ((a[0] - p[0]) * ry - (a[1] - p[1]) * rx) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : null; }
// the cursor went from p to q (local): every spun thread it crossed is snipped. -> how many
function snip(w, p, q, now) {
  if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1 || Math.min(p[0], q[0]) > w.R + 4 || Math.min(p[1], q[1]) > w.R + 4) return 0;
  let n = 0;
  for (const t of w.threads) { if (t.k <= 0.05) continue; const N = 10; let prev = t.a;
    for (let i = 1; i <= N; i++) { const top = Math.min(t.k, i / N), cur = point(t, top), u = cross(p, q, prev, cur);
      if (u != null) { const at = (i - 1) / N + u / N; w.fx.push({ t: 'cut', id: t.id, u: at, k: t.k, first: !n }); t.k = 0; t.wait = now + 2500 + (t.id * 137) % 2000; n++; break; }
      prev = cur; if (top >= t.k) break; } }
  if (n) { w.snips += n; w.snipAt = now; }
  return n;
}
module.exports = { make, same, point, lengthOf, toLocal, toWorld, next, done, inside, snip, cross };
