'use strict';
// Squiggle the octopus, drawn as flat vector shapes; scripts/pixelkit.js turns them into 72x72 pixel art.   node scripts/draw_octopus.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');

const C = { line: '#4a1a30', d: '#cf5560', m: '#f27d72', l: '#ffad98', su: '#ffe6d2', pu: '#2a0f1f', wh: '#ffffff', br: '#8a3350', pk: '#ff5f7e', mo: '#8a2340', tg: '#ff9fae',
  i1: '#33285a', i2: '#51428c', i3: '#7d6cc4', pg: '#fff8e8', gr: '#2f9e8f', g2: '#217568', gd: '#ffd23f', w1: '#d99a2b', bl: '#4aa8f0', b2: '#2f78c0', gy: '#c9c2d6' };

// ---- parts (72x72 box, arms on the bottom row, light from the top left)
const HEAD = 'M36 3 C51 3 60 13 60 26 C60 35 56 41 50 45 C46 48 26 48 22 45 C16 41 12 35 12 26 C12 13 21 3 36 3 Z';
const eye = (x, y, o) => { if (o.shut) return ln(`M${x - 4} ${y + 1} q4 ${o.shut === 'happy' ? -5 : 3.600} 8 0`, C.pu, 2);
  const r = o.wide ? [5.200, 6.200] : [4.600, 5.400]; return el(x, y, r[0], r[1], C.pu) + el(x, y + 2.200, r[0] - 1.400, r[1] - 2.800, C.br) + `<rect x="${x - 3}" y="${y - 4}" width="3.200" height="3.200" fill="${C.wh}"/><rect x="${x + 1.200}" y="${y + 1.600}" width="1.600" height="1.600" fill="${C.wh}"/>` +
    (o.half ? clip(el(x, y, 5.600, 6.400), `<rect x="${x - 6}" y="${y - 7}" width="12" height="5" fill="${C.d}"/>`) + ln(`M${x - 4.500} ${y - 2} h9`, C.pu, 1.500) : ''); };
const mouth = (o) => (o.open ? pa('M32.500 38.500 C33 44 39 44 39.500 38.500 Z', C.mo) + el(36, 41.500, 1.800, 1, C.tg) : o.round ? el(36, 40.500, 2.200, 2.600, C.mo) : ln('M33 39.500 q3 2.400 6 0', C.pu, 1.500));
const face = (o) => eye(25, 32, o) + eye(47, 32, o) + mouth(o) + (o.shut === 'calm' && !o.blush ? '' : el(18, 38.500, 2.800, 1.700, C.pk) + el(54, 38.500, 2.800, 1.700, C.pk));
const head = (o = {}, t = '') => g(pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(56, 30, 9, 24, C.d) + el(36, 49, 22, 4, C.d) + el(26, 10, 9, 4, C.l, 'rotate(-28 26 10)') + el(17, 21, 2, 4, C.l, 'rotate(14 17 21)') +
  el(44, 11, 3.200, 2.600, C.d) + el(50, 17, 2, 1.800, C.d) + el(38, 17, 1.800, 1.600, C.d)) + (o.blank ? '' : face(o)), t);
// an arm: thick stroke with its own outline; the suckers are dots along the way
const arm = (d, dots = [], far) => ln(d, C.line, 9.200) + ln(d, far ? C.d : C.m, 7) + dots.map(([x, y]) => el(x, y, 1.500, 1.400, C.su)).join('');
const mir = (s) => g(s, 'translate(72 0) scale(-1 1)');
const both = (d, dots, far) => arm(d, dots, far) + mir(arm(d, dots, far));
const OUT = { rest: ['M22 42 C11 43 5 50 6 57 C7 64 15 63 14.500 57', [[10, 60.500], [7, 54]]], sway: ['M22 42 C12 41 5 45 4 52 C3.500 59 12 60 12.500 54', [[8, 56.500], [5, 50]]],
  up: ['M22 42 C10 43 4 35 5 27 C6 20 14 21 13.500 27', [[9, 24], [6, 32]]], wide: ['M22 41 C14 40 8 37 5 33', [[8, 37], [13, 40]]], hug: ['M22 42 C10 46 9 58 18 61 C23 62.500 26 60 27 57', [[14, 57.500], [20, 60]]] };
const MID = { rest: ['M27 45 C20 51 16 58 18 64 C20 69.500 27 67.500 25.500 62.500', [[21.500, 65.500], [18.500, 59]]], sway: ['M27 45 C22 51 19 58 20 65 C21 69 14 69.500 13.500 65.500', [[18, 67], [20.500, 58]]], wide: ['M27 45 C20 50 14 56 10 64', [[13, 59], [18, 52]]] };
const IN = { rest: ['M33 46 C31 54 30 60 31.500 67', [[31, 58], [31, 64]]], sway: ['M33 46 C30 53 31 60 33 67', [[31, 56], [32, 62]]], wide: ['M33 46 C31 53 29 60 27 67', [[30, 56], [28, 63]]] };
const front = (h = {}, o = {}) => { const k = o.arms || 'rest', m = o.low || (MID[k] ? k : 'rest');
  return (o.behind || '') + both(...IN[m], true) + both(...MID[m]) + (o.outer === false ? '' : both(...OUT[k])) + head(h, o.t) + (o.over || ''); };

const book = pa('M17 52 L36 56 L55 52 L55 67 L36 71 L17 67 Z', C.gr) + pa('M36 56 L55 52 L55 67 L36 71 Z', C.g2) + pa('M19 50.500 Q28 49.500 36 54 Q44 49.500 53 50.500 L53 54 Q44 53 36 58 Q28 53 19 54 Z', C.pg) + ln('M36 55 V70', C.line, 1.200) + el(26.500, 62, 3, 3, C.gd);
const tipL = ln('M8 52 C7 60 12 64 19 61', C.line, 9.200) + ln('M8 52 C7 60 12 64 19 61', C.m, 7) + el(13, 60.500, 1.500, 1.400, C.su);
// everything scaled down, feet kept on the bottom row, to make room above the head
const small = (s, k = 0.8) => g(s, `translate(${36 - 36 * k} ${71 - 71 * k}) scale(${k})`);
const ball = (x, y, a, b) => el(x, y, 5, 5, C.line) + el(x, y, 4, 4, a) + el(x + 1, y + 1.500, 2.600, 2, b) + el(x - 1.400, y - 1.400, 1.200, 1.200, C.wh);
const juggle = (p) => small(front({ open: true, half: false }, { arms: 'up' })) + ball(p[0][0], p[0][1], C.gd, C.w1) + ball(p[1][0], p[1][1], C.bl, C.b2) + ball(p[2][0], p[2][1], C.gr, C.g2);
const pencil = (x, y, r) => g(ln('M-5.500 0 H4', C.line, 5) + ln('M-5 0 H4', C.gd, 3) + pa('M4 -2 L8.500 0 L4 2 Z', C.pg) + el(8, 0, 1, 1, C.pu) + ln('M-6 0 H-6.500', C.pk, 3), `translate(${x} ${y}) rotate(${r})`);
const mug = (x, y) => el(x - 5, y, 2.800, 3.200, C.line) + el(x - 5, y, 1.300, 1.700, C.wh) + pa(`M${x - 5} ${y - 5.500} H${x + 5} V${y + 4} Q${x + 5} ${y + 5.500} ${x + 3} ${y + 5.500} H${x - 3} Q${x - 5} ${y + 5.500} ${x - 5} ${y + 4} Z`, C.line) + `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" fill="${C.bl}"/><rect x="${x - 4}" y="${y - 4.500}" width="8" height="2" fill="${C.br}"/>`;
const pad = (x, y, n) => `<rect x="${x - 8}" y="${y - 6}" width="16" height="13" fill="${C.line}"/><rect x="${x - 7}" y="${y - 5}" width="14" height="11" fill="${C.pg}"/>` + Array.from({ length: n }, (_, i) => ln(`M${x - 5} ${y - 2.500 + i * 3} h${i === n - 1 ? 5 : 10}`, C.i3, 1.200)).join('');
// four jobs at once: writes left and right, holds a mug and a pencil up
const busy = (k) => both(...IN.rest, true) + pad(19, 62, k ? 3 : 2) + pad(53, 62, k ? 2 : 3) + arm(k ? 'M26 44 C18 46 14 50 16 56' : 'M26 44 C20 46 18 50 21 56', [], true) + mir(arm(k ? 'M26 44 C20 46 18 50 21 56' : 'M26 44 C18 46 14 50 16 56', [], true)) + pencil(k ? 12 : 17, 57, 55) + pencil(k ? 50 : 55, 57, 55) +
  arm(...OUT.up) + mir(arm(...OUT.up)) + head({ half: true }, 'translate(0 2)') + mug(8, k ? 15 : 17) + pencil(64, k ? 17 : 15, -70);
// swimming to the right: head first, arms trailing. k 0 = arms together, 1 = arms spread
// one tapering arm: walks from (x, y) for `len` px, turning as `ang(u)` says (degrees, 0 = right, 90 = down; u = 0 at the body, 1 at the tip). Suckers on the way.
const tent = (x, y, len, ang, o = {}) => { const N = 16, P = [[x, y]]; for (let i = 1; i <= N; i++) { const a = ang((i - 0.5) / N) * Math.PI / 180; x += Math.cos(a) * len / N; y += Math.sin(a) * len / N; P.push([x, y]); }
  const w0 = o.w0 || 7.200, w1 = o.w1 || 3.400, run = (c, add) => P.slice(1).map((q, i) => ln(`M${P[i][0].toFixed(2)} ${P[i][1].toFixed(2)} L${q[0].toFixed(2)} ${q[1].toFixed(2)}`, c, w0 + (w1 - w0) * (i / N) + add)).join('');
  return run(C.line, 2.200) + run(o.far ? C.d : C.m, 0) + (o.far ? '' : [0.38, 0.58, 0.78].map((u) => { const q = P[Math.round(u * N)]; return el(q[0], q[1], 1.500 - u * .4, 1.400 - u * .4, C.su); }).join('')); };
const TAU = Math.PI * 2, wave = (u, f, a) => a * u * Math.sin(TAU * (u * .85 - f));
// resting in the water: four phases of a slow ripple that runs down every arm, one side a little behind the other
const hover = (f, h = {}) => { const legs = (q) => tent(33, 46, 23.500, (u) => 106 - 26 * u + wave(u, q, 26), { far: true }) + tent(27, 45, 27, (u) => 142 - 38 * u - 165 * u ** 4 + wave(u, q + .15, 24)) + tent(22, 42, 33, (u) => 178 - 86 * u - 165 * u ** 3 + wave(u, q + .3, 22));
  return legs(f) + mir(legs(f + .12)) + head(h); };
// jet swimming, seven moments of one stroke: the arms open like an umbrella, snap shut (that is the push), and trail behind in a glide. S = how open at the root, L = how open at the tip (it lags)
const STROKE = [[.16, .1, 1.05], [.4, .12, 1], [.82, .3, .95], [1.120, .9, .92], [.7, 1.250, .96], [.22, .75, 1.09], [.1, .22, 1.1]];
const swim = (n) => { const [S, L, m] = STROKE[n], ax = 146, A = ax * Math.PI / 180, bx = 31, by = 41, f = n / STROKE.length;
  const one = (k, far, len) => { const o = k * 11; return tent(bx + Math.sin(A) * -o * .9 * -1, by - Math.cos(A) * o * .9 * -1 * -1, len, (u) => ax - k * (66 * (S + (L - S) * u) + 6) + wave(u, f + k * .1, 13), { far, w0: 7, w1: 3 }); };
  return [[-.55, 27], [.55, 27], [0, 29]].map(([k, l]) => one(k, true, l)).join('') + [[-1, 26], [1, 25], [-.3, 30], [.3, 30]].map(([k, l]) => one(k, false, l)).join('') +
    g(head({ blank: true }), `translate(9 -1) rotate(56 36 28) translate(36 28) scale(${(2 - m).toFixed(3)} ${m}) translate(-36 -28)`) + eye(46, 36, {}) + eye(61, 29, {}) + ln('M54.500 40 q3.500 1.200 5 -2', C.pu, 1.500) + el(40.500, 42.500, 2.600, 1.600, C.pk) + el(66.500, 34, 1.600, 1.500, C.pk); };
// cheeks full of air, lips round
const puff = (k) => { const legs = (q) => tent(33, 46, 23.500, (u) => 106 - 26 * u + wave(u, q, 26), { far: true }) + tent(27, 45, 27, (u) => 142 - 38 * u - 165 * u ** 4 + wave(u, q + .15, 24)) + tent(22, 42, 28, (u) => 200 + 70 * u + wave(u, q + .3, 14)); return legs(k ? .2 : 0) + mir(legs(k ? .2 : 0)) + head({ blank: true }) + eye(25, 30, { shut: k ? 'happy' : null }) + eye(47, 30, { shut: k ? 'happy' : null }) + el(20, 38.500, 6, 5, C.l) + el(52, 38.500, 6, 5, C.l) + el(20, 39.500, 3.600, 2.400, C.pk) + el(52, 39.500, 3.600, 2.400, C.pk) + el(36, 40, k ? 3.600 : 2.200, k ? 3.600 : 2.400, C.line) + el(36, 40, k ? 2.200 : 1.100, k ? 2.200 : 1.200, C.mo); };
const cloud = (list, c) => list.map(([x, y, r]) => el(x, y, r, r * .9, c)).join('');
const INK1 = [[14, 58, 10], [58, 58, 10], [36, 62, 12], [24, 64, 9], [49, 64, 8]], INK2 = [[36, 36, 26], [16, 44, 15], [56, 44, 15], [20, 24, 13], [53, 24, 14], [36, 16, 13], [24, 60, 13], [49, 60, 13], [36, 62, 11]];

const FRAMES = {
  idle: () => hover(0), idle2: () => hover(.25), idle3: () => hover(.5), idle4: () => hover(.75), blink: () => hover(0, { shut: 'calm', blush: true }), happy: () => front({ shut: 'happy', open: true }, { arms: 'up' }), surprised: () => front({ wide: true, round: true }, { arms: 'wide', t: 'translate(0 -1)' }),
  walk1: () => swim(0), walk2: () => swim(1), walk3: () => swim(2), walk4: () => swim(3), walk5: () => swim(4), walk6: () => swim(5), walk7: () => swim(6), puff1: () => puff(0), puff2: () => puff(1),
  sleep: () => arm('M20 60 C10 58 5 62 8 66 C12 69 22 67 30 66', [[14, 66]]) + mir(arm('M20 60 C10 58 5 62 8 66 C12 69 22 67 30 66', [[14, 66]])) + g(head({ shut: 'calm' }), 'translate(0 17)') + arm('M18 63 C24 69 32 67 36 66', [[27, 67]]) + mir(arm('M18 63 C24 69 32 67 36 66', [[27, 67]])),
  read: () => front({ half: true }, { outer: false, behind: both('M22 42 C10 43 7 48 8 54', [], false), over: book + tipL + mir(tipL) }), sad: () => front({ half: true, round: true }, { arms: 'hug' }),
  jug1: () => juggle([[12, 22], [36, 6], [60, 22]]), jug2: () => juggle([[20, 11], [52, 11], [61, 27]]), jug3: () => juggle([[11, 27], [28, 6], [54, 13]]),
  busy1: () => busy(0), busy2: () => busy(1),
  ink1: () => front({ shut: 'happy', round: true }, { arms: 'hug' }) + cloud(INK1, C.i1) + cloud([[13, 56, 6], [57, 56, 6], [36, 60, 7]], C.i2), 
  ink2: () => cloud(INK2, C.i1) + cloud([[30, 30, 17], [16, 42, 9], [52, 24, 9], [48, 50, 10], [24, 58, 8]], C.i2) + cloud([[25, 22, 6], [14, 38, 4], [50, 20, 4]], C.i3) + el(28, 40, 4, 5, C.wh) + el(46, 40, 4, 5, C.wh) + el(29, 41, 2, 3, C.pu) + el(47, 41, 2, 3, C.pu),
};
drawBuddy({ id: 'octopus', title: 'Squiggle the octopus', C, details: [C.pu, C.wh, C.line, C.su], FRAMES });
