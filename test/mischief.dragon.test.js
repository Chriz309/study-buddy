'use strict';
// Ember's big moves: inferno, skydive, hoard, skywrite, meteors, trueform. The same rules as the wizard's spells: painted only, short, never a full-screen overlay, everything back in place.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/main/mischief/logic');
const M = require('../src/main/mischief/manager');
const { spriteOf } = require('../src/mischief/gags');
const D = require('../src/mischief/dragon');
const K = require('../src/mischief/kit');
const { rig } = require('./mischief.rig');
const { decodeArt, rng } = require('./helpers');
const { G, IDS, PATHS } = D;

const D1 = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1032 }, scaleFactor: 1, phys: L.R(0, 0, 1920, 1080) };
const ICONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => L.R(30 + 90 * Math.floor(i / 6), 60 + (i % 6) * 110, 75, 90));
const model = (icons = ICONS) => { const m = L.buildModel(null, (r) => r, [D1]); m.desktop = icons; return m; };
const envFor = (S = 72, sx = 700, char = 'dragon', w = 1920, h = 1080) => ({ char, S, rand: rng(5), fy: h - 48 - S, sx, sy: h - 48 - S, wa: { x0: 0, x1: w, y0: 0, y1: h - 48 }, db: { x0: 0, x1: w, y0: 0, y1: h }, display: D1 });
const recorder = () => new Proxy({}, { get: (t, p) => (/^create.*Gradient$/.test(String(p)) ? () => ({ addColorStop() {} }) : p in t ? t[p] : (...a) => { for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), String(p) + ' got ' + a); }), set: (t, p, v) => { t[p] = v; return true; } });
const variants = (id, env) => (id === 'skywrite' ? Object.keys(PATHS).map((w) => ({ w })) : id === 'hoard' ? [G.hoard.find(model(), env), {}] : [G[id].find(model(), env)]);

test('six moves, registered with the manager, only ever found for the dragon', () => {
  assert.deepEqual([...IDS].sort(), ['hoard', 'inferno', 'meteors', 'skydive', 'skywrite', 'trueform']);
  for (const id of IDS) { assert.equal(M.G[id], G[id]); assert.equal(G[id].spell, true); assert.ok(!/[–—]/.test(G[id].label)); assert.ok(G[id].find(model(), envFor()), id); for (const c of ['wizard', 'cat', 'panda', '']) assert.equal(G[id].find(model(), envFor(72, 700, c)), null, id + ' as ' + c); }
});

for (const S of [60, 80, 110, 160]) for (const [sx, w, h] of [[700, 1920, 1080], [0, 1920, 1080], [1920 - S, 1920, 1080], [600, 1366, 768], [500, 1280, 720]]) test(`dragon moves (S ${S}, x ${sx}, ${w}x${h}): in time, on screen, calm at the end, overlay smaller than the screen`, () => {
  const env = envFor(S, sx, 'dragon', w, h), B = { x: 0, y: 0, width: w, height: h };
  for (const id of IDS) { if (!G[id].find(model(), env)) { assert.ok(w < 1900 || S > 110, id + ' must be possible on an ordinary screen'); continue; }
    for (const tg of variants(id, env)) {
      const p = G[id].plan(tg, env); assert.deepEqual(JSON.parse(JSON.stringify(p)), JSON.parse(JSON.stringify(G[id].plan(tg, env))), 'deterministic');
      assert.ok(p.dur >= 6900 && p.dur <= L.CAP_MS - 1500, `${id} ${JSON.stringify(tg).slice(0, 40)} lasts ${p.dur}`);
      let prev = -1; for (const e of p.ev) { assert.ok(e[0] >= prev && e[0] <= p.dur, id + ' event order ' + e[1]); prev = e[0]; }
      const s0 = spriteOf(0, p); assert.ok(Math.abs(s0.x - env.sx) < 1 && Math.abs(s0.y - env.sy) < 1, id + ' starts where the dragon stands');
      for (let t = 0; t <= p.dur; t += 40) { const s = spriteOf(t, p); assert.ok([s.x, s.y, s.rot, s.alpha].every(Number.isFinite)); assert.ok(s.x >= -8 && s.x + S <= w + 8 || s.alpha < 0.05, `${id} x ${s.x} at ${t}`); assert.ok(s.y <= h - 48 - S + 8, `${id} y ${s.y}`); if (s.y < -S * 0.2) assert.ok(id === 'skydive', id + ' stays below the top'); }
      const last = spriteOf(p.dur + 500, p); assert.equal(last.state, 'idle'); assert.ok(Math.abs(last.alpha - 1) < 1e-9 && Math.abs(last.rot) < 1e-9 && Math.abs(last.y - env.fy) < 1, id + ' ends on the floor');
      const box = L.overlayBox(p.area, B); assert.ok(box.w <= w - 16 && box.h <= h - 16 && box.x >= 0 && box.y >= 0 && box.x + box.w <= w && box.y + box.h <= h, `${id} box ${JSON.stringify(box)}`);
      const T = {}; for (const k of Object.keys(p.tg)) T[k] = { rect: p.tg[k], img: {}, patch: {} }; const g = recorder(); for (let t = 0; t <= p.dur + 200; t += 90) { if (G[id].under) G[id].under(g, t, p, K, T); G[id].over(g, t, p, K, T); }
    } }
});

test('hoard borrows at most eight icons and puts every one back exactly', () => {
  const env = envFor(80, 600), tg = G.hoard.find(model(), env); assert.equal(Object.keys(tg).length, 8); const p = G.hoard.plan(tg, env);
  const far = G.hoard.tf(p.t3, p); for (const k of Object.keys(tg)) assert.ok(Math.hypot(far[k].dx, far[k].dy) > 100, 'on the pile');
  for (const t of [0, p.dur]) for (const o of Object.values(G.hoard.tf(t, p))) assert.ok(Math.abs(o.dx) < 0.5 && Math.abs(o.dy) < 0.5 && Math.abs(o.rot) < 0.01 && Math.abs(o.sx - 1) < 0.01 && Math.abs(o.sy - 1) < 0.02, JSON.stringify(o));
});

test('every pose the moves use exists in the dragon art', () => {
  const art = decodeArt('art-dragon.js', 'DRAGON_ART'), app = require('fs').readFileSync(require('path').join(__dirname, '../src/renderer/app.js'), 'utf8'), map = /dragon:\{ (sit:[\s\S]*?) \},/.exec(app)[1], pose = Object.fromEntries([...map.matchAll(/(\w+):'(\w+)'/g)].map((m) => [m[1], m[2]]));
  for (const id of IDS) for (const tg of variants(id, envFor())) for (const k of G[id].plan(tg, envFor()).keys) { const st = k.s; if (st !== 'idle') assert.ok(pose[st] && art[pose[st]], `${id}: ${st}`); }
});

test('the dragon mostly plays its own moves, and the cursor may be anywhere while it is up in the air', () => {
  const env = envFor(80, 600), n = { own: 0, all: 0 }, R = rng(9); for (let i = 0; i < 600; i++) { const c = L.candidates({ ...M.G }, Object.assign(model(), { bar: L.R(0, 1032, 1920, 48), buttons: [0, 1, 2, 3, 4].map((q) => L.R(900 + q * 44, 1032, 44, 48)) }), env, [], R)[0]; n.all++; if (IDS.includes(c.id)) n.own++; } assert.ok(n.own / n.all > 0.68 && n.own / n.all < 0.92, 'share ' + n.own / n.all);
  const p = G.skydive.plan({ u: 0.5 }, env); assert.ok(p.air.length); assert.ok(p.air[0][0] >= p.t1);
});

test('end to end with the real manager: a move plays, the overlay is taken down, the dragon is itself again', async () => {
  const r = rig({ char: () => 'dragon', rand: () => 0.3 }); try { const run = r.m.start({ only: 'inferno', force: true }); await r.untilGo(); await r.wait(400); r.m.stop('stopped'); const res = await run; assert.equal(res.status, 'aborted'); assert.equal(r.cls.opened, r.cls.closed); assert.equal(r.cls.fx.at(-1), null); } finally { r.done(); }
});
