'use strict';
// Biscuit the capybara, drawn as flat vector shapes; scripts/pixelkit.js turns them into 72x72 pixel art.   node scripts/draw_capybara.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');

const C = { line: '#3b2114', d: '#8f5f38', m: '#b9824f', l: '#dcae78', be: '#e6c499', mz: '#8a5637', m2: '#6f4229', no: '#2c160d', pu: '#2a1410', wh: '#ffffff', br: '#7a4a30', pk: '#f08a78', mo: '#7c2f33', tg: '#ff9a94',
  gr: '#2f9e8f', g2: '#217568', pg: '#fff8e8', gd: '#ffd23f', or: '#ff9a2e', o2: '#dd6f14', lf: '#4fae4a', wo: '#c98a4b', w2: '#96602e', wa: '#8fdcf0', w3: '#5bb6d6', st: '#f3f7ff', tw: '#ffffff', t2: '#cfd8ea', rd: '#f0505a', r2: '#c93545', rg: '#2f8a4a', cr: '#dff2c4' };

// ---- parts (72x72 box, paws on the bottom row, light from the top left)
const HEAD = 'M19 13 C24 8 48 8 53 13 C58 19 59 33 57 39 C54 48 46 50 36 50 C26 50 18 48 15 39 C13 33 14 19 19 13 Z';
const MUZ = 'M22 35 C22 28 28 26 36 26 C44 26 50 28 50 35 C50 44 45 49 36 49 C27 49 22 44 22 35 Z';
const ear = (x) => el(x, 12, 4.600, 5, C.line) + el(x, 12, 3.600, 4, C.d) + el(x, 13, 1.800, 2.200, C.pk);
const eye = (x, y, o) => { if (o.shut) return ln(`M${x - 3.500} ${y + .5} q3.500 ${o.shut === 'happy' ? -4.500 : 3} 7 0`, C.pu, 2);
  if (o.wide) return el(x, y, 4, 4.800, C.pu) + `<rect x="${x - 2.600}" y="${y - 3.400}" width="2.800" height="2.800" fill="${C.wh}"/>`;
  return clip(`<rect x="${x - 6}" y="${y - 1.500}" width="12" height="9"/>`, el(x, y, 3.900, 4.900, C.pu)) + `<rect x="${x - 2.600}" y="${y - .5}" width="2.400" height="2.400" fill="${C.wh}"/>` + ln(`M${x - 4.500} ${y - .4} q4.500 -2.600 9 0`, C.pu, 1.600); };   // always a little sleepy
const mouth = (o) => (o.open ? pa('M31.500 42 C32 47 40 47 40.500 42 Z', C.mo) + el(36, 45, 2.200, 1.100, C.tg) : ln(o.sad ? 'M33 44.500 q3 -2.400 6 0' : 'M31.500 42.500 q2.300 2.200 4.500 0 q2.300 2.200 4.500 0', C.no, 1.500));
const head = (o = {}, t = '') => g((o.noears ? '' : ear(18) + ear(54)) + pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(57, 30, 7, 20, C.d) + el(30, 12, 12, 2.800, C.l) + el(17, 25, 2, 7, C.l)) +
  pa(MUZ, C.mz) + clip(`<path d="${MUZ}"/>`, el(49, 42, 8, 10, C.m2) + el(31, 28.500, 6, 1.600, C.m)) + el(31, 33.500, 2.300, 1.700, C.no) + el(41, 33.500, 2.300, 1.700, C.no) + ln('M36 37 V42', C.no, 1.300) + mouth(o) + eye(21, 26, o) + eye(51, 26, o) +
  (o.blush !== false ? el(18.500, 33.500, 2.600, 1.700, C.pk) + el(53.500, 33.500, 2.600, 1.700, C.pk) : ''), t);
const BODY = 'M36 38 C52 38 60 50 59.500 61 C59 69 52 71 36 71 C20 71 13 69 12.500 61 C12 50 20 38 36 38 Z';
const foot = (x) => el(x, 69, 6, 2.900, C.m2) + ln(`M${x - 2} 71 v-1.600 M${x + 2} 71 v-1.600`, C.no, 1);
const armDown = (s) => g(pa('M25 50 C21 53 21 62 24 67 L31 67 C32 60 32 53 30 49 Z', s ? C.d : C.m) + el(27.500, 67.500, 4.200, 2.800, C.m2), s ? 'translate(72 0) scale(-1 1)' : '');
const armUp = (s) => g(ln('M20 54 C13 50 9 45 8 38', C.line, 9.600) + ln('M20 54 C13 50 9 45 8 38', s ? C.d : C.m, 7.600) + el(8, 37, 3.700, 3.500, C.m2), s ? 'translate(72 0) scale(-1 1)' : '');
const armIn = (s) => g(ln('M19 54 C17 60 21 63 27 61', C.line, 9.400) + ln('M19 54 C17 60 21 63 27 61', s ? C.d : C.m, 7.400) + el(27.500, 61, 3.600, 3.200, C.m2), s ? 'translate(72 0) scale(-1 1)' : '');
const front = (h = {}, o = {}) => { const a = o.arms || 'down', f = { down: armDown, up: armUp, in: armIn }[a]; return pa(BODY, C.m) + clip(`<path d="${BODY}"/>`, el(59, 58, 9, 18, C.d) + el(15, 56, 2, 8, C.l) + el(36, 62, 14, 14, C.be) + el(47, 64, 5, 12, C.l)) +
  foot(20) + foot(52) + (a === 'down' ? f(0) + f(1) : '') + (a === 'up' ? f(0) + f(1) : '') + head(h, o.t) + (o.over || '') + (a === 'in' ? f(0) + f(1) : '') + (o.top || ''); };
const book = pa('M17 52 L36 56 L55 52 L55 67 L36 71 L17 67 Z', C.gr) + pa('M36 56 L55 52 L55 67 L36 71 Z', C.g2) + pa('M19 50.500 Q28 49.500 36 54 Q44 49.500 53 50.500 L53 54 Q44 53 36 58 Q28 53 19 54 Z', C.pg) + ln('M36 55 V70', C.line, 1.200) + el(26.500, 62, 3, 3, C.gd);

// side view, facing right: a long barrel, a square nose and short legs. legs: [x, lift, far?]
const leg = (x, lift, far) => pa(`M${x - 3.600} 54 L${x + 3.600} 54 L${x + 3} ${68 - lift} L${x - 3} ${68 - lift} Z`, far ? C.d : C.m) + el(x + .800, 69 - lift, 4.200, 2.500, C.m2);
const SBODY = 'M4 47 C4 34 14 29 28 29 C40 29 50 32 51 43 C52 55 45 61 29 61 C12 61 4 58 4 47 Z', SHEAD = 'M39 24 C41 16 50 15 57 19 L67 24 C70 26 70.500 36 69 39 C67 43 56 44 50 43 C42 42 37 34 39 24 Z', SMUZ = 'M59 21 L67 24 C70 26 70.500 36 69 39 C67.500 42 62 43 58 43 C56 36 56 27 59 21 Z';
const side = (legs, o = {}) => g(legs.filter(l => l[2]).map(l => leg(...l)).join('') + pa(SBODY, C.m) + clip(`<path d="${SBODY}"/>`, el(28, 62, 26, 7, C.d) + el(24, 31, 15, 2.500, C.l) + el(6, 45, 2, 6, C.l)) + legs.filter(l => !l[2]).map(l => leg(...l)).join('') +
  el(43, 17.500, 4.200, 4.600, C.line) + el(43, 17.500, 3.200, 3.600, C.d) + pa(SHEAD, C.m) + clip(`<path d="${SHEAD}"/>`, el(48, 43, 12, 4, C.d) + el(50, 18.500, 7, 1.800, C.l)) + pa(SMUZ, C.mz) + clip(`<path d="${SMUZ}"/>`, el(64, 43, 9, 4, C.m2)) + el(66.500, 28, 1.700, 2, C.no) + ln('M68 37 q-4 1.800 -7 0', C.no, 1.500) + eye(52, 25, o), o.all || '');
const LOAF = 'M5 60 C5 46 16 38 34 38 C54 38 67 47 67 60 C67 68 58 71 36 71 C14 71 5 68 5 60 Z';
const sleep = () => pa(LOAF, C.m) + clip(`<path d="${LOAF}"/>`, el(62, 64, 14, 14, C.d) + el(38, 40, 16, 2.500, C.l)) + g(head({ shut: 'calm' }), 'translate(-3 22) scale(.98)');

// ---- props
const orange = (x, y, r = 5) => el(x, y, r + 1, r + 1, C.line) + el(x, y, r, r, C.or) + el(x + 1.200, y + 1.800, r - 1.600, r - 2.200, C.o2) + el(x - 1.600, y - 1.800, 1.300, 1.100, C.gd) + ln(`M${x} ${y - r + .5} l2.500 -1.500`, C.lf, 1.800);
const lower = (s, k = .82) => g(s, `translate(${36 - 36 * k} ${71 - 71 * k}) scale(${k})`);   // smaller, feet kept on the floor, to make room above the head
const tower = (n, lean, h) => { const k = [.9, .82, .72][n - 1], y = 71 - 71 * k + 9 * k - 4.200; return lower(front(h), k) + Array.from({ length: n }, (_, i) => orange(36 + lean * i, y - i * 9.200, 4.600)).join(''); };
const TUB = 'M6 47 L66 47 L62 71 L10 71 Z';
const tub = (k) => g(head({ shut: k ? 'happy' : 'calm', blush: true }), 'translate(0 3)') + pa('M20 9 C24 5 48 5 52 9 L52 14 C44 11.500 28 11.500 20 14 Z', C.tw) + pa('M20 11.500 C28 9 44 9 52 11.500 L52 14 C44 11.500 28 11.500 20 14 Z', C.t2) +
  el(36, 48, 29, 4.500, C.wa) + el(k ? 30 : 42, 47.500, 9, 1.300, C.st) + el(k ? 50 : 18, 49, 5, 1.100, C.w3) + pa(TUB, C.wo) + clip(`<path d="${TUB}"/>`, el(64, 60, 10, 18, C.w2) + [16, 26, 36, 46, 56].map(x => ln(`M${x} 48 L${x + (36 - x) * .12} 71`, C.w2, 1.300)).join('') + `<rect x="0" y="52" width="72" height="3" fill="${C.line}"/><rect x="0" y="64" width="72" height="3" fill="${C.line}"/>`) + pa('M4 45 H68 V49 H4 Z', C.wo) + ln('M4 49.500 H68', C.line, 1.200) +
  el(k ? 13 : 58, 44, 4.200, 3.800, C.line) + el(k ? 13 : 58, 44, 3.200, 2.900, C.or) + el(k ? 14 : 59, 45, 1.700, 1.300, C.o2) +   // an orange floats along
  (k ? ln('M6 36 q-3 -4 0 -8 q3 -4 0 -8', C.st, 2.200) + ln('M66 32 q3 -4 0 -8 q-3 -4 0 -8', C.st, 2.200) : ln('M7 30 q3 -4 0 -8 q-3 -4 0 -8', C.st, 2.200) + ln('M65 37 q-3 -4 0 -8 q3 -4 0 -8', C.st, 2.200));
const MEL = 'M17 53 L55 53 C54 65 46 70 36 70 C26 70 18 65 17 53 Z';
const melon = (bite) => pa(MEL, C.rg) + pa('M19 53 L53 53 C52 63 45 67.500 36 67.500 C27 67.500 20 63 19 53 Z', C.cr) + pa('M21 53 L51 53 C50 61 44 65 36 65 C28 65 22 61 21 53 Z', C.rd) + [[29, 58], [36, 61], [43, 58], [36, 56]].slice(0, bite ? 3 : 4).map(([x, y]) => el(x, y, 1.200, 1.600, C.no)).join('') + (bite ? el(33, 52, 5, 4.500, C.be) + el(40, 51.500, 4.500, 4, C.be) : '');

const FRAMES = {
  idle: () => front(), blink: () => front({ shut: 'calm' }), happy: () => front({ shut: 'happy', open: true, blush: true }, { arms: 'up' }), surprised: () => front({ wide: true, open: true }, { t: 'translate(0 -1)' }),
  walk1: () => side([[14, 0], [42, 0], [20, 3, true], [36, 3, true]]), walk2: () => side([[19, 3], [37, 3], [13, 0, true], [43, 0, true]], { all: 'translate(0 -1)' }),
  sleep, read: () => front({}, { arms: 'in', over: book, t: 'translate(0 1)' }), sad: () => front({ sad: true, shut: 'calm' }),
  orange1: () => tower(1, 0, {}), orange2: () => tower(2, 1.5, {}), orange3: () => tower(3, -1.5, { shut: 'calm' }), wobble: () => tower(3, 3.2, { wide: true }),
  tub1: () => tub(0), tub2: () => tub(1), melon1: () => front({ blush: true }, { arms: 'in', over: melon(false) }), melon2: () => front({ shut: 'happy', blush: true }, { arms: 'in', over: melon(true) }),
};
drawBuddy({ id: 'capybara', title: 'Biscuit the capybara', C, details: [C.pu, C.wh, C.line, C.no], FRAMES });
