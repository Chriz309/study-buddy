'use strict';
// Bobbin the spider, drawn as flat vector shapes; scripts/pixelkit.js turns them into 72x72 pixel art.   node scripts/draw_spider.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');

const C = { line: '#2a1033', d: '#7b3482', m: '#ab52ad', l: '#d68bd0', be: '#ffe9d2', bs: '#efc6b4', sk: '#ffd257', sd: '#e09a2c', pu: '#1d0c26', br: '#6b2f78', wh: '#ffffff', pk: '#ff7fa8', mo: '#8a2350', tg: '#ff9fae', yn: '#49b7b0', yd: '#2b8086', nd: '#dfe5f5' };

const mir = (s) => g(s, 'translate(72 0) scale(-1 1)');
// a leg: hip -> knee -> foot, a yellow sock at the end
const leg = (hx, hy, kx, ky, fx, fy, far) => { const w = far ? 4.400 : 5.200, d = `M${hx} ${hy} L${kx} ${ky} L${fx} ${fy}`, sx = kx + (fx - kx) * .58, sy = ky + (fy - ky) * .58, s = `M${sx} ${sy} L${fx} ${fy}`;
  return ln(d, C.line, w + 2.200) + ln(d, far ? C.d : C.m, w) + (far ? '' : ln(`M${hx - 1} ${hy - 1} L${kx} ${ky - .8}`, C.l, 1.300)) + ln(s, far ? C.sd : C.sk, w); };
// four per side, back to front: [knee x, knee y, foot x, foot y] measured from the middle, for the right side
const REST = [[17, 25, 25, 45], [25, 30, 33, 55], [24, 41, 30, 67], [14, 53, 15, 69.500]];
const legs = (P, far, side) => P.map(([kx, ky, fx, fy], i) => leg(36 + [9, 13, 13, 8][i], [39, 43, 48, 53][i], 36 + kx, ky, 36 + fx, fy, i === 0)).join('');
const allLegs = (R, L = R) => legs(R) + mir(legs(L));
const eye = (x, y, o, r = 6.200) => { if (o.shut) return ln(`M${x - 4.400} ${y + 1} q4.400 ${o.shut === 'happy' ? -5.500 : 4} 8.800 0`, C.pu, 2.100); const R = o.wide ? r + .8 : r, dx = o.look || 0;
  return el(x, y, R, R + .4, C.pu) + el(x + dx, y + 2.400, R - 2.200, R - 3.400, C.br) + `<rect x="${x - 3.500 + dx}" y="${y - 4.500}" width="4" height="4" fill="${C.wh}"/><rect x="${x + 1.500 + dx}" y="${y + 1.500}" width="2" height="2" fill="${C.wh}"/>` +
    (o.half ? clip(el(x, y, R + .6, R + 1), `<rect x="${x - 8}" y="${y - 9}" width="16" height="7" fill="${C.m}"/>`) + ln(`M${x - 5.500} ${y - 2} h11`, C.pu, 1.500) : '') + (o.cross ? pa(`M${x - 7} ${y - 8} L${x + 7} ${y - 8} L${x + (x < 36 ? 7 : -7)} ${y - 1.500} Z`, C.m) : ''); };
const small = (x, y, o) => o.shut ? ln(`M${x - 1.500} ${y} h3`, C.pu, 1.400) : el(x, y, 2.300, 2.400, C.pu) + `<rect x="${x - 1.500}" y="${y - 1.500}" width="1.500" height="1.500" fill="${C.wh}"/>`;
const mouth = (o) => (o.open ? pa('M32 55 C32.500 61 39.500 61 40 55 Z', C.mo) + el(36, 58.500, 2, 1, C.tg) : o.round ? el(36, 56.500, 2.300, 2.800, C.mo) : o.frown ? ln('M32.500 57.500 q3.500 -3 7 0', C.pu, 1.500) : ln('M32 55 q2 2.400 4 0 q2 2.400 4 0', C.pu, 1.400)) + (o.frown || o.round ? '' : pa('M32.500 56 l1.700 0 l-.8 2.600 z', C.wh) + pa('M37.800 56 l1.700 0 l-.8 2.600 z', C.wh));
const HEAD = 'M36 27 C48 27 57 34 57 45 C57 56 48 62 36 62 C24 62 15 56 15 45 C15 34 24 27 36 27 Z';
// the round behind with its gold bobbin mark, peeking over the head
const bum = (dy = 0) => el(36, 22 + dy, 16.500, 14.500, C.m) + clip(el(36, 22 + dy, 16.500, 14.500, C.m), el(49, 27 + dy, 8, 14, C.d) + el(29, 12 + dy, 7, 3.500, C.l, `rotate(-22 29 ${12 + dy})`)) + pa(`M30 ${12 + dy} h12 l-2.500 3.500 v5 l2.500 3.500 h-12 l2.500 -3.500 v-5 z`, C.sk) + ln(`M33 ${17 + dy} h6 M33 ${19.500 + dy} h6`, C.sd, 1.200);
const face = (o) => { const k = o.look ? 2 : 0; return eye(27 + k, 45, o) + eye(46 + k, 45, o) + small(17.800 + k, 38.500, o) + small(55 - (k ? 0 : .8), 38.500, o) + g(mouth(o), `translate(${k} 0)`) + (o.frown ? '' : el(20 + k, 53.500, 2.800, 1.700, C.pk) + el(52 + k / 2, 53.500, 2.800, 1.700, C.pk)); };
const head = (o = {}) => pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(57, 48, 8, 20, C.d) + el(36, 64, 22, 7, C.d) + el(36, 58, 13, 8, C.be) + el(43, 61, 8, 5, C.bs) + el(28, 31, 10, 3, C.l, 'rotate(-14 28 31)') + ln('M34 28 l1 4 M39 27.500 l-.5 4', C.l, 1.300)) + face(o);
const front = (h = {}, o = {}) => (o.back || '') + (o.bum === false ? '' : bum(o.bumY || 0)) + allLegs(o.R || REST, o.L || o.R || REST) + g(head(h), `translate(0 ${o.hy || 0})`) + (o.over || '');
const sway = (k) => REST.map(([a, b, c, d], i) => [a, b + k * (i % 2 ? .8 : -.8), c, d]);
// crawling: legs 0 and 2 of one side move with 1 and 3 of the other
const crawl = (p) => { const S = [[0, 0], [2.500, -5], [0, -2], [-2.500, 0]], at = (i, q) => S[(p + (i % 2 ? 2 : 0) + q) % 4], mk = (q, s) => REST.map(([a, b, c, d], i) => { const [x, y] = at(i, q); return [a + x * .5 * s, b + y * .7, c + x * s, d + y]; });
  return front({ look: 1 }, { R: mk(0, 1), L: mk(2, -1), hy: p % 2 ? -1 : 0, bumY: p % 2 ? 0 : 1 }); };
const UP = [[13, 14, 3, 3], [25, 29, 27, 13], [25, 45, 29, 63], [14, 56, 11, 69.500]];
const hang = (k) => front({ open: !k }, { R: [[k ? 15 : 12, k ? 17 : 13, 2.500, k ? 7 : 2], [k ? 14 : 25, k ? 24 : 30, k ? 3.500 : 31, k ? 13 : 20], UP[2], UP[3]], L: [[k ? 12 : 15, k ? 13 : 17, 2.500, k ? 2 : 7], [k ? 25 : 14, k ? 30 : 24, k ? 31 : 3.500, k ? 20 : 13], UP[2], UP[3]], bumY: 3, hy: 1 });
const thread = (d) => ln(d, C.line, 3) + ln(d, C.nd, 1.500);
const spin = (k) => front({ look: 0, half: false }, { R: [REST[0], REST[1], [23, 46, k ? 12 : 7, k ? 66 : 60], REST[3]], L: [REST[0], REST[1], [23, 46, k ? 7 : 12, k ? 60 : 66], REST[3]], over: thread(k ? 'M29 61 Q38 66 48 66' : 'M24 66 Q34 66 43 61') });
// studying: knits a scarf, the stitches on two needles
const knit = pa('M23 58 h27 v6 l-3 2 l-3 -2 l-3 2 l-3 -2 l-3 2 l-3 -2 l-3 2 l-3 -2 l-3 2 z', C.yn) + ln('M25 62.500 h23', C.yd, 1.300) + ln('M27 59.500 l1.500 1.500 l1.500 -1.500 M34 59.500 l1.500 1.500 l1.500 -1.500 M41 59.500 l1.500 1.500 l1.500 -1.500', C.be, 1) + ln('M17 50 L47 59', C.line, 4) + ln('M17 50 L47 59', C.nd, 2) + ln('M55 50 L25 59', C.line, 4) + ln('M55 50 L25 59', C.nd, 2) + el(17, 50, 2.400, 2.400, C.sk) + el(55, 50, 2.400, 2.400, C.sk);
const grip = leg(18, 56, 11, 64, 21, 60) + mir(leg(18, 56, 11, 64, 21, 60));

const FRAMES = {
  idle: () => front(), idle2: () => front({}, { R: sway(1), bumY: 1 }), blink: () => front({ shut: 'calm' }), happy: () => front({ shut: 'happy', open: true }, { R: [REST[0], [25, 28, 32, 14], REST[2], REST[3]] }),
  surprised: () => front({ wide: true, round: true }, { R: [[19, 18, 28, 8], [27, 26, 34, 14], [26, 42, 33, 64], [14, 53, 17, 69.500]], bumY: -2, hy: -1 }), angry: () => front({ cross: true, frown: true }, { R: [REST[0], [24, 46, 16, 57], REST[2], REST[3]] }),
  walk1: () => crawl(0), walk2: () => crawl(1), walk3: () => crawl(2), walk4: () => crawl(3), hang1: () => hang(0), hang2: () => hang(1), spin1: () => spin(0), spin2: () => spin(1),
  sleep: () => front({ shut: 'calm' }, { R: [[17, 38, 25, 60], [24, 44, 31, 66], [22, 53, 25, 69.500], [14, 58, 13, 69.500]], hy: 6, bumY: 9 }), read: () => front({ half: true }, { R: [REST[0], REST[1], REST[2]], over: g(knit, 'translate(0 4.500)') + grip }),
};
drawBuddy({ id: 'spider', title: 'Bobbin the spider', C, details: [C.pu, C.wh, C.line], FRAMES });
