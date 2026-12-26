'use strict';
// Moss the frog, drawn as flat vector shapes; scripts/pixelkit.js turns them into 72x72 pixel art.   node scripts/draw_frog.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');

const C = { line: '#17331f', d: '#3a9142', m: '#5fbf52', l: '#9be077', be: '#f3f1bd', b2: '#d5d68c', pu: '#142018', wh: '#ffffff', pk: '#f59a86', mo: '#8c2f3c', tg: '#ff7d8c', t2: '#d9566c',
  or: '#ffb04a', o2: '#e0862a', lf: '#2f7f6b', l2: '#4fae8f', st: '#7a5230', wa: '#8fdcf0', w2: '#4fa6d8', bk: '#d0506a', b3: '#a03650', pg: '#fff8e8', fl: '#4a4a63', wi: '#dfe8ff', nt: '#ffd23f' };

// ---- parts (72x72 box, toes on the bottom row, light from the top left)
const HEAD = 'M9 33 C9 22 22 18 36 18 C50 18 63 22 63 33 C63 43 52 49 36 49 C20 49 9 43 9 33 Z';
const eye = (x, o, look = 0) => { const s = x < 36 ? 1 : -1, y = 18;
  const ball = el(x, y, 9.500, 9.500, C.line) + el(x, y, 8.500, 8.500, C.m) + clip(`<circle cx="${x}" cy="${y}" r="8.500"/>`, el(x + 7, y + 5, 5, 8, C.d) + el(x - 3, y - 7.500, 5, 2.200, C.l));
  if (o.shut) return ball + ln(`M${x - 4.500} ${y + (o.shut === 'happy' ? 2 : 0)} q4.500 ${o.shut === 'happy' ? -5.500 : 4} 9 0`, C.pu, 2.200);
  const r = o.wide ? 6.200 : 5.400;
  return ball + el(x + s * .5, y + .5, r, r, C.wh) + el(x + s * 1 + look, y + .8 - (o.up || 0), o.wide ? 3 : 4.300, o.wide ? 3.300 : 4.800, C.pu) + `<rect x="${x + s * 1 + look - 2.600}" y="${y - 2.600 - (o.up || 0)}" width="2.600" height="2.600" fill="${C.wh}"/>`; };
const mouth = (o) => (o.open ? pa('M24 36 C27 47 45 47 48 36 C40 38 32 38 24 36 Z', C.mo) + el(36, 42.500, 6, 2.400, C.tg) : o.sad ? ln('M25 41 C30 36.500 42 36.500 47 41', C.line, 1.900) : o.small ? el(36, 38, 3.200, 2.800, C.mo) : ln('M20 35 C26 42 46 42 52 35', C.line, 1.900));
const head = (o = {}, t = '') => g(pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(60, 40, 13, 14, C.d) + el(36, 50, 24, 7, C.be) + el(26, 21, 9, 1.800, C.l)) + eye(20, o, o.look || 0) + eye(52, o, o.look || 0) +
  el(33.500, 29.500, 1.100, 1, C.d) + el(38.500, 29.500, 1.100, 1, C.d) + mouth(o) + el(14.500, 34, 3, 2, C.pk) + el(57.500, 34, 3, 2, C.pk), t);
const BODY = 'M36 40 C49 40 54 50 53 60 C52 68 46 71 36 71 C26 71 20 68 19 60 C18 50 23 40 36 40 Z';
const toes = (x, s = 1) => [-4.500, 0, 4.500].map(k => el(x + k * s, 69.500, 2.500, 2, C.or)).join('') + el(x, 68, 5.500, 1.800, C.o2);
const thigh = (s) => g(el(15, 60, 9.800, 9.600, C.line) + el(15, 60, 8.800, 8.600, s ? C.d : C.m) + (s ? '' : el(12, 55, 4, 2.400, C.l)) + ln('M20 55 q4 6 -1 11', s ? C.line : C.d, 1.300) + toes(14), s ? 'translate(72 0) scale(-1 1)' : '');
const armDown = (s) => g(ln('M27 53 C25 58 26 62 27 66', C.line, 7.400) + ln('M27 53 C25 58 26 62 27 66', s ? C.d : C.m, 5.400) + [-3, 0, 3].map(k => el(28 + k, 69, 2, 2, C.or)).join(''), s ? 'translate(72 0) scale(-1 1)' : '');
const armUp = (s) => g(ln('M22 54 C14 52 9 48 7 43', C.line, 7.600) + ln('M22 54 C14 52 9 48 7 43', s ? C.d : C.m, 5.600) + [[4, 42], [7, 39.500], [10, 41.500]].map(([x, y]) => el(x, y, 2.100, 2.200, C.or)).join(''), s ? 'translate(72 0) scale(-1 1)' : '');
const armIn = (s) => g(ln('M21 53 C18 58 21 62 26 61', C.line, 7.400) + ln('M21 53 C18 58 21 62 26 61', s ? C.d : C.m, 5.400) + [[27, 59], [28.500, 61], [27, 63]].map(([x, y]) => el(x, y, 1.900, 1.700, C.or)).join(''), s ? 'translate(72 0) scale(-1 1)' : '');
const front = (h = {}, o = {}) => { const a = o.arms || 'down', f = { down: armDown, up: armUp, in: armIn }[a]; return (o.back || '') + thigh(0) + thigh(1) + pa(BODY, C.m) + clip(`<path d="${BODY}"/>`, el(54, 58, 8, 16, C.d) + el(36, 60, 12.500, 14, C.be) + el(45, 65, 5, 9, C.b2)) +
  (a === 'in' ? '' : f(0) + f(1)) + head(h, o.t) + (o.over || '') + (a === 'in' ? f(0) + f(1) : '') + (o.top || ''); };
const book = pa('M17 54 L36 58 L55 54 L55 67 L36 71 L17 67 Z', C.bk) + pa('M36 58 L55 54 L55 67 L36 71 Z', C.b3) + pa('M19 52.500 Q28 51.500 36 56 Q44 51.500 53 52.500 L53 56 Q44 55 36 60 Q28 55 19 56 Z', C.pg) + ln('M36 57 V70', C.line, 1.200);

// side view, facing right: crouched, and stretched out in the air
const sEye = (x, y) => el(x, y, 8, 8, C.line) + el(x, y, 7, 7, C.m) + el(x - 2, y - 5.500, 4, 1.600, C.l) + el(x + 1.500, y + .5, 4.800, 4.800, C.wh) + el(x + 2.500, y + .800, 3.600, 4.200, C.pu) + `<rect x="${x + .5}" y="${y - 2.200}" width="2.300" height="2.300" fill="${C.wh}"/>`;
const SB = 'M8 62 C5 50 18 40 34 36 C46 31 62 32 65 40 C67 48 58 54 48 57 C42 66 12 71 8 62 Z';
const crouch = () => pa(SB, C.m) + clip(`<path d="${SB}"/>`, el(54, 54, 16, 7, C.be) + el(30, 68, 24, 6, C.b2) + el(24, 43, 12, 2.200, C.l)) + sEye(49, 29) + ln('M50 47 C56 47.500 61 46 64.500 43', C.line, 1.800) + el(50, 41.500, 2.600, 1.800, C.pk) +
  ln('M46 55 C45 60 47 63 48 66', C.line, 7) + ln('M46 55 C45 60 47 63 48 66', C.m, 5) + [47, 50, 53].map(x => el(x, 69, 2.100, 2, C.or)).join('') + el(20, 59, 12, 9.500, C.line) + el(20, 59, 11, 8.500, C.m) + el(16, 53.500, 5, 2.200, C.l) + ln('M28 55 q3 7 -5 11', C.d, 1.500) + el(24, 68, 9, 1.900, C.o2) + [26, 30, 34].map(x => el(x, 69.500, 2.400, 1.900, C.or)).join('');
const LB = 'M10 52 C12 42 26 34 40 28 C50 22 65 24 67 32 C69 40 60 45 50 47 C38 52 20 60 10 52 Z';
const leap = () => ln('M18 52 C10 52 8 58 4 64', C.line, 9) + ln('M18 52 C10 52 8 58 4 64', C.d, 7) + pa(LB, C.m) + clip(`<path d="${LB}"/>`, el(50, 48, 26, 6, C.be) + el(30, 36, 12, 2.200, C.l, 'rotate(-28 30 36)')) + sEye(51, 20) + pa('M51 37 C57 38 63 37 66.500 33.500 C66 41 56 43 51 37 Z', C.mo) + el(52, 32.500, 2.600, 1.800, C.pk) +
  ln('M20 50 C14 54 14 60 9 67', C.line, 9) + ln('M20 50 C14 54 14 60 9 67', C.m, 7) + [[4, 68], [8, 69.500], [12, 69]].map(([x, y]) => el(x, y, 2.400, 1.900, C.or)).join('') + ln('M48 46 C52 51 57 53 62 53', C.line, 7) + ln('M48 46 C52 51 57 53 62 53', C.m, 5) + [[64, 50.500], [66, 53], [64, 55.500]].map(([x, y]) => el(x, y, 2.100, 2, C.or)).join('');
const PUD = 'M5 61 C5 50 18 44 36 44 C54 44 67 50 67 61 C67 68 58 71 36 71 C14 71 5 68 5 61 Z';
const sleep = () => pa(PUD, C.m) + clip(`<path d="${PUD}"/>`, el(63, 65, 12, 12, C.d)) + toes(12) + toes(60) + g(head({ shut: 'calm', small: false }), 'translate(0 20)');

// ---- props
const fly = (x, y, k) => el(x - 3, y - (k ? 2 : 4), 3.400, k ? 2.600 : 3.800, C.wi) + el(x + 3, y - (k ? 2 : 4), 3.400, k ? 2.600 : 3.800, C.wi) + el(x, y, 4.200, 3.600, C.line) + el(x, y, 3.200, 2.600, C.fl);
const hunt = (k) => front({ look: 1.900, up: 2 }, { top: fly(k ? 65 : 62, k ? 9 : 8.500, k) });
const lash = () => front({ look: 1.900, up: 2, open: true }, { top: ln('M37 42 C50 46 66 34 65 13', C.line, 5.800) + ln('M37 42 C50 46 66 34 65 13', C.tg, 3.800) + el(65, 12, 4.600, 4, C.line) + el(65, 12, 3.600, 3, C.t2) + fly(65, 8, 1) });
const puff = (k) => { const r = k ? 14 : 8; return front({ shut: k ? 'happy' : 'calm', small: false }, { over: el(36, 46 + r * .35, r + 1, r * .8 + 1, C.line) + el(36, 46 + r * .35, r, r * .8, C.be) + el(36 + r * .4, 46 + r * .6, r * .5, r * .42, C.b2) + el(36 - r * .4, 46 - r * .05, r * .28, r * .16, C.wh),
  top: k ? ln('M4 9 v-6 l5 -1.500 v6', C.nt, 1.800) + el(3, 10, 2.300, 1.800, C.nt) + el(8, 8.500, 2.300, 1.800, C.nt) : '' }); };
const drops = (k) => (k ? [[4, 22], [8, 42], [64, 28], [68, 46]] : [[7, 28], [3, 48], [68, 20], [64, 40]]).map(([x, y]) => pa(`M${x} ${y - 4} L${x + 3} ${y + 2} C${x + 3} ${y + 5.500} ${x - 3} ${y + 5.500} ${x - 3} ${y + 2} Z`, C.wa) + el(x + .8, y + 2.600, 1.300, 1.300, C.w2)).join('');
const small = (s, k = .84) => g(s, `translate(${36 - 36 * k} ${71 - 71 * k}) scale(${k})`);
const LEAF = 'M4 15 C10 3 30 0 38 1 C54 0 66 7 69 16 C62 13 56 13 52 17 C46 13 40 13 36 17 C31 13 25 13 20 17 C15 13 9 13 4 15 Z';
const rain = (k) => ln('M59 60 C60 40 48 22 38 12', C.line, 4.200) + ln('M59 60 C60 40 48 22 38 12', C.st, 2.200) + small(front({ shut: k ? 'happy' : undefined, open: k }), .78) + g(ln('M46 57 C51 58 55 58 58 56', C.line, 6.600) + ln('M46 57 C51 58 55 58 58 56', C.d, 4.600) + el(59, 55, 2.600, 2.600, C.or)) +
  g(pa(LEAF, C.lf) + clip(`<path d="${LEAF}"/>`, el(24, 5, 16, 5, C.l2) + ln('M37 1 L20 17 M37 1 L52 17 M37 1 V17', C.l2, 1.300)), k ? 'rotate(-2 36 10)' : '') + drops(k);

const FRAMES = {
  idle: () => front(), blink: () => front({ shut: 'calm' }), happy: () => front({ shut: 'happy', open: true }, { arms: 'up' }), surprised: () => front({ wide: true, small: true }, { t: 'translate(0 -2)' }),
  walk1: crouch, walk2: leap, sleep, read: () => front({}, { arms: 'in', over: book }), sad: () => front({ sad: true, shut: 'calm' }, { t: 'translate(0 2)' }),
  climb: () => g(crouch(), 'translate(72 8) scale(-1 1) translate(0 72) rotate(-90)'),   // up the wall on its left, on sticky toes
  hunt1: () => hunt(0), hunt2: () => hunt(1), lash, puff1: () => puff(0), puff2: () => puff(1), rain1: () => rain(0), rain2: () => rain(1),
};
drawBuddy({ id: 'frog', title: 'Moss the frog', C, details: [C.pu, C.wh, C.line], FRAMES });
