'use strict';
// Cog the little robot, drawn as flat vector shapes; scripts/pixelkit.js turns them into 72x72 pixel art.   node scripts/draw_robot.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');

const C = { line: '#1d2a3a', d: '#c97f1e', m: '#f2a93b', l: '#ffd98a', gy: '#8fa3b8', g2: '#5f7288', g3: '#c8d5e3', sc: '#12222f', s2: '#1f3b4d', on: '#6ff2e0', o2: '#2fb8b0', wh: '#ffffff', pk: '#ff8fa8', rd: '#ff5a5a', yl: '#ffe066', gn: '#6fe08a',
  bk: '#4668c9', b2: '#344fa3', pg: '#fff8e8', bt: '#3f5166', sm: '#aab8c6' };

const rr = (x, y, w, h, r, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const box = (x, y, w, h, r, c) => rr(x - 1, y - 1, w + 2, h + 2, r + 1, C.line) + rr(x, y, w, h, r, c);
// ---- head: a box with a screen for a face
const EYES = {
  open: (x) => rr(x - 2.500, 25, 5, 7, 1.500, C.on) + rr(x - 1.500, 26, 2, 2, 0, C.wh), shut: (x) => rr(x - 3.500, 29, 7, 2, 0, C.on), happy: (x) => ln(`M${x - 3.500} 31 l3.500 -4 l3.500 4`, C.on, 2.200),
  wide: (x) => rr(x - 3.500, 23, 7, 10, 2, C.on) + rr(x - 2, 24.500, 3, 3, 0, C.wh), sad: (x) => rr(x - 2.500, 28, 5, 4, 1, C.on) + ln(`M${x - 3.500} ${x < 36 ? 27 : 24.500} l7 ${x < 36 ? -2.500 : 2.500}`, C.on, 1.500),
  x: (x) => ln(`M${x - 3} 25 l6 6 M${x + 3} 25 l-6 6`, C.rd, 2), scan: () => '',
};
const mouths = { smile: ln('M31.500 35.500 q4.500 3 9 0', C.on, 1.800), open: rr(32, 34.500, 8, 4, 1.500, C.on), flat: rr(32, 36, 8, 1.600, 0, C.on), sad: ln('M31.500 38 q4.500 -3 9 0', C.on, 1.800), none: '' };
const head = (o = {}, t = '') => { const lamp = o.lamp || C.rd, e = EYES[o.eyes || 'open'];
  return g(ln('M36 14 V8', C.line, 3.500) + ln('M36 14 V8', C.gy, 1.600) + el(36, 6.500, 4, 4, C.line) + el(36, 6.500, 3, 3, lamp) + el(35, 5.500, 1, 1, C.wh) +
    box(9, 23, 5, 12, 2, C.g2) + box(58, 23, 5, 12, 2, C.g2) + box(13, 14, 46, 30, 7, C.m) + clip(rr(13, 14, 46, 30, 7, '#000'), rr(50, 10, 12, 40, 0, C.d) + rr(13, 40, 50, 6, 0, C.d) + rr(17, 15, 28, 2.500, 0, C.l) + rr(14, 18, 2, 14, 0, C.l)) +
    box(19, 20, 34, 20, 4, C.sc) + clip(rr(19, 20, 34, 20, 4, '#000'), pa('M19 20 H31 L23 40 H19 Z', C.s2)) + (o.face || e(28) + e(44) + mouths[o.mouth || 'smile'] + (o.blush ? rr(21.500, 33.500, 4, 2, 0, C.pk) + rr(46.500, 33.500, 4, 2, 0, C.pk) : '')), t); };
// ---- body, wheels-free feet, bendy arms
const body = (o = {}) => box(20, 47, 32, 18, 5, C.gy) + clip(rr(20, 47, 32, 18, 5, '#000'), rr(44, 44, 12, 24, 0, C.g2) + rr(22, 48, 18, 2, 0, C.g3) + rr(20, 61, 40, 6, 0, C.g2)) + box(29, 51, 14, 9, 2, C.sc) + (o.panel || rr(31, 53, 2.500, 5, 0, C.gn) + rr(35, 55, 2.500, 3, 0, C.yl) + rr(39, 52.500, 2.500, 5.500, 0, C.on));
const neck = box(31, 43, 10, 5, 0, C.g2);
const foot = (x, y = 0) => box(x - 3, 63 - y, 6, 4, 0, C.g2) + pa(`M${x - 7} ${71 - y} C${x - 7} ${66.500 - y} ${x + 7} ${66.500 - y} ${x + 7} ${71 - y} Z`, C.d);
const hand = (x, y) => el(x, y, 4.200, 4.200, C.line) + el(x, y, 3.200, 3.200, C.m);
const arm = (d, x, y) => ln(d, C.line, 6) + ln(d, C.g3, 3.800) + hand(x, y);
const ARMS = { down: () => arm('M19 51 Q12 54 13 60', 13, 61.500) + arm('M53 51 Q60 54 59 60', 59, 61.500), up: () => arm('M19 51 Q8 50 7 41', 6.500, 39) + arm('M53 51 Q64 50 65 41', 65.500, 39), in: () => arm('M19 52 Q14 60 24 61', 26, 61) + arm('M53 52 Q58 60 48 61', 46, 61),
  l: () => arm('M19 51 Q8 50 7 41', 6.500, 39) + arm('M53 51 Q60 54 59 60', 59, 61.500), r: () => arm('M19 51 Q12 54 13 60', 13, 61.500) + arm('M53 51 Q64 50 65 41', 65.500, 39) };
const front = (h = {}, o = {}) => foot(28, o.fl) + foot(44, o.fr) + g(neck + (o.arms === 'in' ? body(o) + head(h, o.t) + (o.over || '') + ARMS.in() : ARMS[o.arms || 'down']() + body(o) + head(h, o.t) + (o.over || '')), o.all || '');
const book = pa('M19 55 L36 58 L53 55 L53 67 L36 70 L19 67 Z', C.bk) + pa('M36 58 L53 55 L53 67 L36 70 Z', C.b2) + pa('M21 53.500 Q29 52.500 36 56 Q43 52.500 51 53.500 L51 56 Q43 55 36 59 Q29 55 21 56 Z', C.pg) + ln('M36 57 V69', C.line, 1.200);
// ---- side view, facing right
const sfoot = (x, y, far) => box(x - 2, 60, 4, 7 - y, 0, far ? C.bt : C.g2) + pa(`M${x - 5} ${71 - y} C${x - 5} ${66 - y} ${x + 8} ${66 - y} ${x + 9} ${71 - y} Z`, far ? '#9a5f14' : C.d);
const side = (a, b, bob, sw) => sfoot(...b, true) + g(box(30, 43, 9, 5, 0, C.g2) + box(23, 47, 24, 17, 5, C.gy) + clip(rr(23, 47, 24, 17, 5, '#000'), rr(23, 60, 30, 6, 0, C.g2) + rr(26, 48, 14, 2, 0, C.g3)), `translate(0 ${bob})`) + sfoot(...a) +
  g(arm(sw > 0 ? 'M34 52 Q38 57 45 57' : 'M34 52 Q31 58 26 60', sw > 0 ? 47 : 24.500, sw > 0 ? 57 : 61) + ln('M33 14 V8', C.line, 3.500) + ln('M33 14 V8', C.gy, 1.600) + el(33 - sw, 6.500, 4, 4, C.line) + el(33 - sw, 6.500, 3, 3, C.rd) + box(15, 14, 40, 30, 7, C.m) + clip(rr(15, 14, 40, 30, 7, '#000'), rr(15, 40, 46, 6, 0, C.d) + rr(15, 14, 6, 34, 0, C.d) + rr(22, 15, 26, 2.500, 0, C.l)) +
    box(26, 23, 7, 11, 2, C.g2) + pa('M39 20 H53 C56 20 57 22 57 24 V36 C57 39 56 40 53 40 H39 C37 40 36 39 36 37 V23 C36 21 37 20 39 20 Z', C.sc) + rr(42, 25, 4.500, 7, 1.500, C.on) + rr(50.500, 25, 4.500, 7, 1.500, C.on) + rr(43, 26, 2, 2, 0, C.wh) + rr(51.500, 26, 2, 2, 0, C.wh) + ln('M46 36 q3 1.800 6 0', C.on, 1.600), `translate(0 ${bob})`);
// ---- special frames
const sleep = () => g(foot(26) + foot(46) + body({ panel: rr(31, 54.500, 10, 2, 0, C.s2) }), 'translate(0 0)') + head({ lamp: C.bt, eyes: 'shut', mouth: 'none' }, 'translate(0 13)') + ln('M52 60 q9 1 12 -3 q3 -5 6 -3', C.line, 3) + ln('M52 60 q9 1 12 -3 q3 -5 6 -3', C.yl, 1.300);   // plugged in
const scan = (k) => front({ lamp: C.on, face: rr(21, 22 + k * 11, 30, 3, 0, C.on) + rr(21, 21 + k * 11, 30, 1, 0, C.o2) }, { arms: k ? 'l' : 'r' });
const bars = (a) => a.map((h, i) => rr(23 + i * 5.500, 38 - h, 3.500, h, 0, [C.gn, C.on, C.yl, C.pk, C.on][i])).join('');
const smoke = el(18, 9, 5, 4, C.sm) + el(12, 5, 3.500, 3, C.sm) + el(56, 8, 4.500, 3.800, C.sm) + el(62, 4, 3, 2.600, C.sm);

const FRAMES = {
  idle: () => front(), idle2: () => front({ lamp: C.yl }), blink: () => front({ eyes: 'shut' }), happy: () => front({ eyes: 'happy', mouth: 'open', blush: true, lamp: C.gn }, { arms: 'up' }), surprised: () => front({ eyes: 'wide', mouth: 'open', lamp: C.yl }, { t: 'translate(0 -2)' }),
  walk1: () => side([42, 0], [27, 2], 0, 1), walk2: () => side([28, 2], [42, 0], -1, -1), sleep, read: () => front({ mouth: 'flat' }, { arms: 'in', over: book }), sad: () => front({ eyes: 'sad', mouth: 'sad', lamp: C.bt }, { t: 'translate(0 2)' }),
  dance1: () => front({ lamp: C.gn, face: bars([6, 13, 9, 15, 5]) }, { arms: 'l', fl: 4, t: 'rotate(-7 36 44)' }), dance2: () => front({ lamp: C.pk, face: bars([14, 6, 15, 8, 12]) }, { arms: 'r', fr: 4, t: 'rotate(7 36 44)' }),
  scan1: () => scan(0), scan2: () => scan(1), error: () => front({ eyes: 'x', mouth: 'flat', lamp: C.rd }, { t: 'rotate(5 36 44)', over: smoke, panel: rr(31, 53, 10, 5, 0, C.rd) }),
  boot1: () => front({ lamp: C.bt, face: rr(24, 29, 24, 4, 1, C.s2) + rr(24, 29, 8, 4, 1, C.on) }, { t: 'translate(0 3)', panel: ' ' }), boot2: () => front({ lamp: C.yl, face: rr(24, 29, 24, 4, 1, C.s2) + rr(24, 29, 19, 4, 1, C.on) }, { t: 'translate(0 2)', panel: rr(31, 53, 2.500, 5, 0, C.gn) }),
};
drawBuddy({ id: 'robot', title: 'Cog the little robot', C, details: [C.on, C.wh, C.line, C.rd], FRAMES });
