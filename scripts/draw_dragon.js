'use strict';
// Ember the dragon, legendary: ruby scales, gold horns and spikes, a molten chest and wings built from joints, so they really beat.
// Flat vector shapes; scripts/pixelkit.js turns them into 96x80 pixel art (wider than the other buddies: it is mostly wings).   node scripts/draw_dragon.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');
const NW = 96, NH = 80;

const C = { line: '#2a0a1c', d: '#7d1735', m: '#c62a41', l: '#f2685c', go: '#ffcf4d', gs: '#cf8424', gl: '#fff2b0', be: '#f7b04a', bs: '#c96f2c', wi: '#f58a2b', wd: '#b8431f', wl: '#ffc04a', pu: '#1a0a14', wh: '#ffffff',
  f0: '#fff7c9', f1: '#ffdf57', f2: '#ff9a2e', f3: '#f0532d', mo: '#5e0f26', pk: '#ff6f61', rd: '#2f8f8a', rs: '#1f6764', pg: '#fff8e8', st: '#8a5a33', ma: '#fdf6ef', mt: '#d99a55' };
const mir = (s) => g(s, `translate(${NW} 0) scale(-1 1)`);
const n = (v) => Math.round(v * 100) / 100;

// a wing: shoulder s, wrist w, finger tips t[] (front to back), root r where the membrane meets the body
function wing(s, w, t, r, o = {}) {
  const q = (a, b, k) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return `Q${n(mx + (w[0] - mx) * k)} ${n(my + (w[1] - my) * k)} ${b[0]} ${b[1]}`; };
  let d = `M${s[0]} ${s[1]} L${w[0]} ${w[1]} L${t[0][0]} ${t[0][1]}`; for (let i = 1; i < t.length; i++) d += ' ' + q(t[i - 1], t[i], 0.34); d += ' ' + q(t[t.length - 1], r, 0.22) + ' Z';
  const far = !!o.far, lit = t.map((p) => `M${n(w[0] + (p[0] - w[0]) * .18)} ${n(w[1] + (p[1] - w[1]) * .18)} L${p[0]} ${p[1]}`).join(' ');
  const claw = `M${w[0] - 1.8} ${w[1] + 1.5} L${w[0] - (o.cx == null ? 1 : o.cx)} ${w[1] - 5.5} L${w[0] + 2.4} ${w[1] + .5} Z`;
  return pa(d, far ? C.wd : C.wi) + clip(pa(d, '#000'), (far ? '' : t.slice(1).map((p, i) => { const a = t[i]; return el((a[0] + p[0]) / 2 + (w[0] - (a[0] + p[0]) / 2) * .16, (a[1] + p[1]) / 2 + (w[1] - (a[1] + p[1]) / 2) * .16, 5, 5, C.wl); }).join('')) + el(s[0], s[1], 15, 13, far ? C.d : C.wd)) +
    ln(lit, C.d, 1.7) + ln(`M${s[0]} ${s[1]} L${w[0]} ${w[1]}`, C.d, 4.4) + (far ? '' : ln(`M${s[0]} ${s[1]} L${w[0]} ${w[1]}`, C.m, 2.4)) + pa(claw, far ? C.gs : C.go);
}
// front view, left wing; the right one is its mirror image
const FW = { rest: [[37, 53], [17, 25], [[4, 33], [2, 48], [7, 61], [18, 67]], [36, 64]], rest2: [[37, 53], [16, 23], [[3, 30], [1, 46], [5, 60], [17, 67]], [36, 64]],
  up: [[37, 53], [18, 16], [[7, 3], [1, 18], [2, 35], [12, 49]], [35, 62]], down: [[37, 50], [18, 36], [[3, 37], [1, 53], [9, 67], [21, 70]], [36, 62]], hug: [[38, 52], [25, 34], [[14, 46], [13, 58], [18, 69], [27, 73]], [38, 66]] };
const wings = (k) => wing(...FW[k]) + mir(wing(...FW[k], { far: false }));

const spike = (x, y, s, r) => g(pa('M-3 1.5 L0 -5.500 L3 1.5 Z', C.go) + pa('M.6 1.500 L0 -5.500 L3 1.5 Z', C.gs), `translate(${x} ${y}) rotate(${r}) scale(${s})`);
const foot = (x, lift = 0) => g(el(x, 75.800, 6.400, 4.200, C.m) + el(x - 1, 74.500, 4.200, 2.200, C.l) + ln(`M${x - 3.500} 78.600 v-1.200 M${x} 79 v-1.400 M${x + 3.500} 78.600 v-1.200`, C.go, 1.800), `translate(0 ${-lift})`);
const BODY = 'M48 41 C57 41 63 50 63 61 C63 72 57 78 48 78 C39 78 33 72 33 61 C33 50 39 41 48 41 Z';
const PLATE = 'M48 43 C54 43 56.500 51 56.500 60 C56.500 70 53 77 48 77 C43 77 39.500 70 39.500 60 C39.500 51 42 43 48 43 Z';
// chest: gold plates; hot 0..2 = how much the fire inside shows
const chest = (hot = 0) => clip(pa(PLATE, '#000'), pa(PLATE, C.be) + el(53, 62, 4, 16, C.bs) + (hot ? el(48, 54, 6 + hot * 2.500, 7 + hot * 4, C.f2) + el(48, 53, 4 + hot * 1.500, 4.500 + hot * 3, C.f1) + (hot > 1 ? el(48, 53, 3.500, 5, C.f0) : '') : el(48, 50, 3.500, 3, C.go)) + ln('M38 50.500 q10 3.500 20 0 M38 57 q10 3.500 20 0 M38 63.500 q10 3.500 20 0 M38 70 q10 3.500 20 0', hot > 1 ? C.f3 : C.gs, 1.300));
const body = (hot) => pa(BODY, C.m) + clip(pa(BODY, '#000'), el(63, 65, 9, 20, C.d) + el(36, 54, 3.500, 9, C.l)) + chest(hot);
const spade = (x, y, r, s = 1) => g(pa('M-5 0 L0 -9 L5 0 L0 5 Z', C.go) + pa('M0 -9 L5 0 L0 5 Z', C.gs), `translate(${x} ${y}) rotate(${r}) scale(${s})`);
const tail = ln('M58 72 C68 77 78 76 80 68', C.d, 6) + ln('M59 71 C68 75.500 76 74.500 78.500 68', C.m, 2.600) + spade(80.500, 63, 14, 1.050);
const arm = (pose) => pose === 'up' ? pa('M36 51 C30 50 25 45 23 39 C24 35 29 35 30.500 39 C32 43 35 46 39 47 Z', C.l) + ln('M23.500 37.500 l-1 -2.500 M26.500 36 l0 -2.700 M29.500 37.500 l1.300 -2.300', C.go, 1.500) : pose === 'hold' ? pa('M35 51 C30 54 29 61 33 64 C36 65 38.500 63 38.500 60 C38.500 57 39.500 55 40.500 53 Z', C.l) : pose === 'hip' ? pa('M36 49 C31 51 28 56 30 61 C32 64 36 63.500 38 61 C36 59 35.500 56 39.500 52 Z', C.l) + ln('M34.500 63.500 l1 1.800 M37 62.500 l1.300 1.600', C.go, 1.400) : pa('M36 49 C31.500 52 30 58 32 63 C34 65.500 37 64.500 38 61.500 C39 57.500 40 54 40 51 Z', C.l) + ln('M32.500 64.500 l-.4 1.800 M35 65.300 l.2 1.800 M37.300 63.500 l.8 1.700', C.go, 1.400);
const arms = (p) => p === 'none' ? '' : arm(p) + mir(arm(p));
// ---- the head from the front: swept gold horns, a frill, a brow that means it
const hornL = pa('M36 19 C30 17 24 11 24 1 C29 5 33 8 41 13 Z', C.go) + pa('M36 19 C30 17 24 11 24 1 C26.500 9 31 13 38.500 16 Z', C.gs) + ln('M30.500 9.500 l-3.800 3 M34 12.500 l-4 3.800', C.gs, 1);
const frill = pa('M33 27 L21.500 21.500 L25.500 28 L19.500 31 L26 33.500 L24 39 L34 37 Z', C.wi) + pa('M33 33 L26 33.500 L24 39 L34 37 Z', C.wd) + ln('M33 29 L22.500 22.300 M33 32 L20.500 31 M33 34 L24.500 38.500', C.d, 1.300);
const eye = (x, y, o, s) => { if (o.shut) return ln(`M${x - 4} ${y + .8} q4 ${o.shut === 'happy' ? -5.200 : 3.600} 8 0`, C.pu, 2.200);
  const w = o.wide; return el(x, y, w ? 5.400 : 4.900, w ? 6.200 : 5.400, C.pu) + el(x, y + .600, w ? 4 : 3.700, w ? 4.800 : 4.200, C.go) + el(x, y + 2.200, 2.800, 2, C.f2) + el(x, y + .300, w ? 1.200 : 1.500, w ? 3 : 3.900, C.pu) + `<rect x="${x - 3}" y="${y - 3.500}" width="2.600" height="2.600" fill="${C.wh}"/>` +
    (o.half ? clip(el(x, y, 5.600, 6.200, '#000'), `<rect x="${x - 7}" y="${y - 8}" width="14" height="7.200" fill="${C.m}"/>`) + ln(`M${x - 4.800} ${y - .800} h9.600`, C.pu, 1.400) : w ? '' : ln(`M${x - s * 5.200} ${y - 6.800} L${x + s * 4.600} ${y - 3.600}`, C.d, 2.400)); };
const HEAD = 'M48 11 C58 11 65 17 65 26 C65 31 62 34 58.500 36.500 C56 41.500 52.500 43.500 48 43.500 C43.500 43.500 40 41.500 37.500 36.500 C34 34 31 31 31 26 C31 17 38 11 48 11 Z';
const head = (o = {}) => frill + mir(frill) + hornL + mir(hornL) + pa(HEAD, C.m) + clip(pa(HEAD, '#000'), el(63, 32, 9, 14, C.d) + el(41, 15.500, 7, 2.800, C.l, 'rotate(-18 41 15.500)') + el(48, 38.500, 11.500, 6.800, C.l) + el(51, 40.500, 9.500, 4.500, C.pk)) +
  pa('M48 8 L51.200 14.500 L48 21 L44.800 14.500 Z', C.go) + pa('M48 8 L51.200 14.500 L48 21 Z', C.gs) + eye(39.800, 27, o, 1) + eye(56.200, 27, o, -1) + ln('M44.800 34.500 l1 .6 M51.200 34.500 l-1 .6', C.mo, 1.500) +
  (o.blush ? el(34.500, 33.500, 2.600, 1.500, C.pk) + el(61.500, 33.500, 2.600, 1.500, C.pk) : '') +
  (o.open ? pa('M41.500 37.200 h13 q-.8 6.300 -6.500 6.300 q-5.700 0 -6.500 -6.300 z', C.mo) + el(48, 42, 3, 1.500, C.pk) + pa('M42.500 37 h3 l-1.500 3 z M50.500 37 h3 l-1.500 3 z', C.wh) : ln('M42 38.300 q3 2 6 .2 q3 1.800 6 -.2', C.mo, 1.400) + pa('M43.300 38.900 h2.600 l-1.200 2.600 z M50.100 38.900 h2.600 l-1.400 2.600 z', C.wh));
const front = (h = {}, o = {}) => (o.wings === false ? '' : wings(o.wings || 'rest')) + tail + (o.feet === false ? '' : foot(39.500, o.lift) + foot(56.500, o.lift)) + body(o.hot) + arms(o.arms || 'rest') + g(head(h), `translate(0 ${o.hy || 0})`) + (o.over || '');

// ---- from the side (faces right), on four legs: neck up, tail out behind
const SKULL = 'M58 28 C57 19 64 14.500 72 16 C78 17 80 21 82 24 C87 25 91 27.500 91 31 C91 35 86 36.500 79 36.500 C74 40 66 41 61.500 38 C59 36 58.300 32 58 28 Z';
const sideHead = (o = {}) => { const jaw = o.open ? pa('M69 35 C75 36 82 36 88 34 C87 41 79 45 71 42 Z', C.mo) + pa('M67 38 C71 43 79 44 86 40.500 C83 47 72 48.500 66 43 Z', C.l) + ln('M74 41.500 l.8 -2.300 M79 42 l.8 -2.500', C.wh, 1.500) : '';
  const horn = (c1, c2) => pa('M61 23 C52 23 43 16 44 1 C48 9 55 11 67 15.500 Z', c1) + pa('M61 23 C52 23 43 16 44 1 C46.500 12.500 54 17 64 18.500 Z', c2) + ln('M49.500 9 l-3.600 2.600 M54.500 12 l-3.600 4.600', c2, 1);
  return g(horn(C.gs, C.st), 'translate(9 -.5) rotate(12 62 20)') + horn(C.go, C.gs) + jaw + pa(SKULL, C.m) + clip(pa(SKULL, '#000'), el(63, 40, 11, 7, C.d) + el(68, 18, 7, 2.600, C.l, 'rotate(8 68 18)') + el(85, 34, 11, 5, C.l) + el(86, 36.500, 11, 3, C.pk)) +
    pa('M61 27 L49.500 24 L53.500 29.500 L48 33 L55 35 L54 40 L63 37 Z', C.wi) + ln('M60 29 L51 25 M60 32 L49.500 33 M60.500 34.500 L54.700 39.300', C.d, 1.200) + spike(77, 19.500, .8, 30) + eye(72, 25.500, o, -1) + el(88, 28.700, 1.100, .9, C.mo) + (o.open ? pa('M83 35.500 h3.600 l-1.700 3.300 z M75.500 36 h3.200 l-1.500 2.800 z', C.wh) : ln('M75 33.500 q7 2 14 -.8', C.mo, 1.300) + pa('M82.500 33.800 h3 l-1.500 2.800 z', C.wh)); };
const leg = (x, y, fx, far, big) => { const a = far ? C.d : C.m; return (big ? el(x, y, 8.200, 9, a) : '') + ln(`M${x} ${y} L${fx} 74.500`, a, big ? 7 : 6.400) + el(fx + 1.800, 76.300, 5.400, 3.400, a) + ln(`M${fx + 2} 78.800 v-1 M${fx + 5} 78.500 v-1.200`, far ? C.gs : C.go, 1.700); };
// st: where the four feet are; w: wing [wrist, tips]; h: head options; hd: head offset
const SIDEWING = { rest: [[45, 53], [36, 25], [[13, 12], [5, 27], [9, 41], [20, 50]], [33, 57]], beat: [[45, 53], [37, 22], [[15, 5], [4, 19], [6, 35], [17, 47]], [33, 57]], low: [[45, 53], [32, 30], [[9, 25], [4, 39], [11, 50], [21, 55]], [33, 58]] };
const side = (o = {}) => { const st = o.st || [30, 24, 54, 60], hd = o.hd || [0, 0], hot = o.hot || 0, by = o.by || 0;
  const nx = 66 + hd[0], ny = 33 + hd[1], NECK = `M51 56 C59 54 60 44 ${nx} ${ny}`;
  return g(ln('M26 60 C15 63 8 68 5 60', C.d, 6.400) + ln('M25 59 C15 61.500 9 65 6 60', C.m, 2.800) + spade(5, 54.500, 2, 1.100) + (o.noWing ? '' : wing(...SIDEWING[o.w || 'rest'].map((p, i) => i === 2 ? p.map(([x, y]) => [x + 7, y - 2]) : [p[0] + 5, p[1] - 1]), { far: true })) +
    leg(32, 64, st[1], true, true) + leg(52, 63, st[3], true) + ln(NECK, C.d, 14.500) + ln(NECK, C.m, 12) + ln(`M57 58 C65 55 65 46 ${nx + 4} ${ny + 5}`, C.be, 4.600) + ln(`M57.500 54.500 l5 3.300 M60.300 50 l5 2 M62 45.500 l5 1`, hot ? C.f3 : C.gs, 1.200) +
    g(el(40, 58, 19, 12.500, C.m) + clip(el(40, 58, 19, 12.500, '#000'), el(42, 71.500, 22, 6.500, C.be) + ln('M37 64 v8 M41.500 64 v8 M46 64 v8', C.gs, 1.200) + el(30, 49, 11, 3.500, C.l) + (hot ? el(56, 60, 9, 9, C.f2) + el(57, 60, 5.500, 6, C.f1) : '')), '') +
    spike(24, 49.500, .9, -28) + spike(31, 46.500, 1, -12) + spike(52, 45, .9, 34) + spike(55.500, 38.500, .9, 52) + leg(30, 63, st[0], false, true) + leg(53, 63, st[2], false) + (o.noWing ? '' : wing(...SIDEWING[o.w || 'rest'])) + g(sideHead(o.h), `translate(${hd[0]} ${hd[1]})`), `translate(${o.x || 0} ${by})`) + (o.over || ''); };
// ---- in the air (faces right): long and low, wings doing the work
const AIRWING = { up: [[45, 47], [40, 18], [[24, 1], [10, 8], [9, 23], [18, 36]], [31, 47]], mid: [[45, 47], [30, 31], [[7, 21], [1, 34], [7, 46], [19, 53]], [31, 51]], down: [[45, 48], [37, 66], [[21, 79], [10, 72], [9, 60], [17, 50]], [31, 49]] };
const air = (w, o = {}) => { const NECK = 'M52 48 C60 47 62 41 68 38', T = [0, 0];
  return g(ln('M28 50 C18 54 12 50 6 55', C.d, 6) + ln('M27 49 C18 52.500 12 49 7 53.500', C.m, 2.600) + spade(3.800, 57, -118, 1) + wing(...AIRWING[w].map((p, i) => i === 2 ? p.map(([x, y]) => [x + 9, y + (w === 'down' ? -3 : 1)]) : [p[0] + 7, p[1]]), { far: true }) +
    ln('M31 56 C27 60 23 61 19 60', C.d, 5.500) + ln('M50 56 C48 61 44 63 41 62', C.d, 4.800) + ln(NECK, C.d, 13.500) + ln(NECK, C.m, 11.500) + ln('M57 52.500 C64 51 67 46 71 43.500', C.be, 4.200) +
    el(41, 51, 18, 9.500, C.m) + clip(el(41, 51, 18, 9.500, '#000'), el(43, 60, 20, 5.500, C.be) + ln('M32 55 v8 M39 55 v8 M46 55 v8 M53 54 v8', C.gs, 1.200) + el(32, 44, 10, 3, C.l)) + spike(26, 45, .85, -26) + spike(33, 42.500, .9, -10) + spike(56, 41, .8, 30) +
    ln('M34 57 C30 62 26 63.500 22 63', C.m, 5.500) + ln('M52 57 C51 62 47 64.500 44 64', C.m, 4.800) + ln('M21 63.500 l-2 1.500 M43 64.500 l-2 1.500', C.go, 1.600) + wing(...AIRWING[w]) + g(sideHead(o.h), 'translate(1 6)'), `translate(${o.x || 0} ${o.y || 0})`) + (o.over || ''); };

// sitting up from the side, everything pulled in to the left: room for a flame in front. f 0 = no flame, 1 = a spark, 2 and 3 = the real thing
const FLAME = (k) => k === 1 ? pa('M58 38 C62 32 66 35 71 31 C71 35 75 36 79 36 C75 39 74 43 69 44 C65 42 61 44 58 41 Z', C.f3) + pa('M58 38.500 C63 35 66 37 71 35.500 C70 39 68 42 65 41.500 C62 41 60 41.500 58 41 Z', C.f1)
  : pa(k === 2 ? 'M57 38 C61 30 66 32 70 25 C74 28 77 23 82 17 C82 22 87 22 94 18 C91 24 93 27 95.500 31 C92 33 92 37 95.500 41 C92 43 93 48 95 53 C88 51 86 54 83 60 C80 53 76 55 72 52 C69 51 62 48 57 41 Z' : 'M57 38 C62 32 67 28 73 28 C75 23 82 23 87 20 C87 24 92 24 95 25 C92 29 95 33 95.500 36 C91 39 94 44 95.500 47 C91 49 90 53 91 57 C86 55 82 57 78 60 C77 54 72 54 69 50 C65 49 61 46 57 41 Z', C.f3) +
    pa(k === 2 ? 'M57 38.500 C63 32 68 34 73 29 C77 31 81 28 85 25 C85 29 88 30 91 30 C88 33 89 37 91 40 C88 43 89 46 89 49 C84 47 81 49 79 52 C76 48 71 48 67 46 C63 45 60 43 57 41 Z' : 'M57 38.500 C63 33 69 32 75 32 C78 28 83 29 88 27 C87 31 90 34 91 36 C88 39 89 43 90 46 C86 47 85 50 82 53 C79 49 74 49 70 47 C65 46 61 43 57 41 Z', C.f2) +
    pa('M57 38.700 C64 34 71 36.500 79 33.500 C80 37 84 38.500 85 41.500 C80 41 75 44.500 70 43.500 C65 43.500 61 42.500 57 41 Z', C.f1) + pa('M57 39 C63 37 69 38 75 37.800 C73 41 68 41.800 64 41.500 C61 41.300 59 41 57 40.700 Z', C.f0);
const spit = (o) => { const hd = o.hd || [-29, 0], nx = 66 + hd[0], ny = 33 + hd[1], NECK = `M33 56 C40 53 34 44 ${nx - 2} ${ny + 1}`, W = [[27, 52], [21, 24], o.w ? [[7, 3], [1, 15], [1, 31], [8, 45]] : [[4, 11], [1, 23], [2, 38], [9, 50]], [20, 62]];
  return wing([32, 52], [27, 23], [[14, 4], [8, 16], [8, 32], [15, 46]], [24, 62], { far: true }) + ln('M38 60 L45 74', C.d, 6) + el(47, 76.300, 5, 3.300, C.d) + ln('M47 78.700 v-1 M50 78.500 v-1', C.gs, 1.600) +
    ln(NECK, C.d, 14) + ln(NECK, C.m, 12) + pa('M9 72 C6 58 18 49 31 47 C42 48 43 60 38 68 C33 75 20 79 9 72 Z', C.m) + clip(pa('M9 72 C6 58 18 49 31 47 C42 48 43 60 38 68 C33 75 20 79 9 72 Z', '#000'), el(13, 76, 12, 7, C.d)) +
    ln(`M37 63 C44 57 40 48 ${nx + 3} ${ny + 6}`, o.hot > 1 ? C.f1 : C.be, 6) + ln('M36.500 62 l5.800 2.200 M38.300 57 l5.500 1.500 M38 52 l5 .6 M37 47 l5 -.4', o.hot > 1 ? C.f3 : C.gs, 1.200) + (o.hot > 1 ? el(39.500, 57, 2.500, 4, C.f0) : '') +
    el(19, 66, 10.500, 10, C.m) + el(17, 61.500, 6, 2.600, C.l, 'rotate(-28 17 61.500)') + el(23, 76.300, 7, 3.500, C.m) + ln('M22.500 78.900 v-1.200 M26 78.700 v-1.200', C.go, 1.700) + ln('M35 58 L37 74', C.m, 6.400) + el(38.500, 76.300, 5.400, 3.400, C.m) + ln('M38.500 78.800 v-1.200 M41.500 78.500 v-1.200', C.go, 1.700) +
    ln('M10 74 C4 76 3 70 3 66', C.d, 5) + spade(3.800, 61.500, 0, .8) + spike(30, 43.500, .85, -72) + wing(...W) + g(sideHead(o.h), `translate(${hd[0]} ${hd[1]})`) + (o.f ? FLAME(o.f) : ''); };
const book = pa('M28 58 L48 62 L68 58 L68 74 L48 78 L28 74 Z', C.rd) + pa('M48 62 L68 58 L68 74 L48 78 Z', C.rs) + pa('M30 56.500 Q39 55.500 48 60 Q57 55.500 66 56.500 L66 60 Q57 59 48 64 Q39 59 30 60 Z', C.pg) + ln('M48 61 V77', C.line, 1.200) + pa('M38 63.500 l1.800 3.300 l3.700 .6 l-2.600 2.600 l.5 3.700 l-3.400 -1.600 l-3.400 1.600 l.5 -3.700 l-2.600 -2.600 l3.700 -.6 z', C.go);
const mallow = (done) => ln('M64 70 L77 50', C.line, 4) + ln('M64 70 L77 50', C.st, 1.800) + pa('M71 40.500 h11 q2 0 2 2 v8.500 q0 2 -2 2 h-11 q-2 0 -2 -2 v-8.500 q0 -2 2 -2 z', C.line) + pa('M72 42 h9 q1.500 0 1.500 1.500 v6.500 q0 1.500 -1.500 1.500 h-9 q-1.500 0 -1.500 -1.500 v-6.500 q0 -1.500 1.500 -1.500 z', done ? C.mt : C.ma) + (done ? ln('M73.500 48 h1.500 M78 46 h1.500', C.st, 1.300) : pa('M70.500 48 h12 v2 q0 1.500 -1.500 1.500 h-9 q-1.500 0 -1.500 -1.500 z', C.pg));
const paw = el(64.500, 65, 3.800, 3.600, C.l) + ln('M62.500 67.500 l-.5 1.500 M65.500 68.300 l0 1.500', C.go, 1.300);
// curled up round its own tail, one wing for a blanket
const curl = (o = {}) => el(48, 68, 33, 11.500, C.m) + clip(el(48, 68, 33, 11.500, '#000'), el(56, 77, 34, 6, C.d) + el(36, 59, 16, 3, C.l)) + spike(27, 60.500, .9, -30) + spike(36, 57.500, 1, -12) + wing([52, 60], [70, 41], [[86, 54], [87, 66], [78, 74], [66, 76]], [48, 72], { cx: -1 }) + ln('M80 72 C70 80 44 79 30 76', C.m, 6) + ln('M78 71.500 C68 77.500 46 77 32 74', C.l, 2) + spade(24, 75, -84, .9) +
  g(sideHead(o.h || { shut: 'calm' }), 'translate(-29 32)');

const FRAMES = {
  idle: () => front(), idle2: () => front({}, { wings: 'rest2', hot: 1 }), blink: () => front({ shut: 'calm' }), happy: () => front({ shut: 'happy', open: true, blush: true }, { arms: 'up', wings: 'up', hot: 1 }), surprised: () => front({ wide: true, open: true }, { wings: 'down', hy: -1 }),
  proud: () => front({}, { wings: 'up', arms: 'hip', hot: 1, hy: -1 }), roar: () => front({ open: true }, { wings: 'up', arms: 'up', hot: 2, hy: -1 }),
  walk1: () => side({ st: [22, 37, 60, 50], w: 'rest' }), walk2: () => side({ st: [28, 31, 55, 55], w: 'low', by: -1 }), walk3: () => side({ st: [37, 22, 49, 61], w: 'rest' }), walk4: () => side({ st: [31, 28, 55, 55], w: 'low', by: -1 }),
  fly1: () => air('up', { x: 3, y: 1 }), fly2: () => air('mid', { x: 3 }), fly3: () => air('down', { x: 3, y: -1 }),
  sleep: () => curl(), read: () => front({ half: true }, { hy: 2, arms: 'none', wings: 'hug', over: book + el(28.500, 66, 3.700, 5, C.l) + el(67.500, 66, 3.700, 5, C.m) }),
  inhale: () => spit({ hd: [-33, -3], hot: 2, w: 1, h: { shut: 'calm' } }), blow: () => spit({ hot: 2, w: 1, h: { open: true } }), fire1: () => spit({ hot: 2, h: { open: true }, f: 1 }), fire2: () => spit({ hot: 2, w: 1, h: { open: true }, f: 2 }), fire3: () => spit({ hot: 2, w: 1, h: { open: true }, f: 3 }),
  roast: () => front({}, { over: mallow(false) + paw }), munch: () => front({ shut: 'happy', blush: true }, { over: mallow(true) + paw }),
};
module.exports = { FRAMES, C };
if (require.main === module) drawBuddy({ id: 'dragon', title: 'Ember the dragon', C, details: [C.pu, C.wh, C.line, C.mo], FRAMES, NW, NH });
