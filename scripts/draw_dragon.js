'use strict';
// Ember the baby dragon, drawn as flat vector shapes; scripts/pixelkit.js turns them into 72x72 pixel art.   node scripts/draw_dragon.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');

const C = { line: '#33122b', d: '#a02f6b', m: '#dd5490', l: '#ff8fb8', cr: '#ffe9b8', cs: '#f3c583', ho: '#fff3d6', hs: '#d9a566', wi: '#ffa04d', wd: '#d86a2b', pu: '#1d1020', wh: '#ffffff',
  f1: '#ffdf57', f2: '#ff9a2e', f3: '#f0532d', mo: '#7d1c43', pk: '#ff5f7e', rd: '#3f6fd1', rs: '#2a4a9a', pg: '#fff8e8', st: '#8a5a33', ma: '#fdf6ef', mt: '#d99a55' };

// ---- parts (72x72 box, feet on the bottom row, light from the top left)
const foot = (x, lift = 0) => g(el(x, 68.300, 5.600, 3.700, C.m) + el(x - .8, 67.300, 3.800, 2, C.l) + ln(`M${x - 2} 71 v-1.500 M${x + 1.500} 71 v-1.500`, C.ho, 1.300), `translate(0 ${-lift})`);
const BODY = 'M36 35 C46 35 51 45 51 55 C51 65 45 70 36 70 C27 70 21 65 21 55 C21 45 26 35 36 35 Z';
const belly = pa('M36 40 C42 40 45 47 45 55 C45 64 41 69 36 69 C31 69 27 64 27 55 C27 47 30 40 36 40 Z', C.cr) + ln('M28 51 h16 M27.500 57 h17 M29 63 h14', C.cs, 1.300);
const body = pa(BODY, C.m) + clip(`<path d="${BODY}"/>`, el(49, 60, 10, 16, C.d) + el(24, 50, 4, 9, C.l) + belly);
const tail = pa('M46 61 C52 66 58 66 60 62 L64.500 63.500 C62 71.500 53 72 45 69.500 Z', C.d) + pa('M64 54 L70 60.500 L65 67 L57.500 61.500 Z', C.cr) + pa('M70 60.500 L65 67 L61 64.200 Z', C.cs);
// bat wing on the left: k = up | fold | down
const WING = { up: ['M25 47 C18 40 12 26 11 7 C15 10 17 12 19 16 C13 14 7 14 2.500 17 C6 20 7 23 7 27 C4 28 2.500 31 2 35 C6 34 9 36 11 39 C10 42 10 45 11 48 C15 47 20 48 25 52 Z', 'M23 47 L11 8 M23 47 L3.500 17.500 M23 47 L3 34.500'],
  fold: ['M25 45 C19 41 13 34 10 26 C8 31 6 36 7 41 C5 43 5 47 6 50 C9 49 12 50 14 53 C17 51 21 51 25 53 Z', 'M23 47 L10 28 M23 47 L7 41 M22 48 L7 49'],
  down: ['M25 44 C18 40 10 39 2 42 C5 45 5 48 4 52 C7 52 9 54 9 57 C9 60 10 62 12 64 C14 60 17 58 20 58 C21 56 23 55 25 55 Z', 'M24 47 L3 42.500 M24 47 L5 52 M24 48 L12 62.500'] };
const wing = (side, k) => { const [d, bones] = WING[k], dark = side === 'r'; return g(pa(d, dark ? C.wd : C.wi) + ln(bones, C.d, 2) + ln(bones.split(' M')[0], dark ? C.d : C.m, 2.200), side === 'l' ? '' : 'translate(72 0) scale(-1 1)'); };
const wings = (k) => wing('l', k) + wing('r', k);
const arm = (side, pose) => { const s = side === 'l' ? '' : 'translate(72 0) scale(-1 1)', f = side === 'l' ? C.l : C.m;
  return g(pose === 'up' ? pa('M26 49 C20 47 16 42 15 37 C17 34 21 35 22 38 C24 41 27 43 29 45 Z', f) : pose === 'hold' ? pa('M23 48 C18 51 17 58 21 61 C24 62 26 60 26 57 C26 54 27 52 28 50 Z', f) : pa('M24 46 C20 49 19 55 21 59 C23 61 26 60 27 57 C28 53 28 50 28 47 Z', f), s); };
const horn = (x, s) => g(pa('M-3.500 4 C-5 -1 -4.500 -6 -7.500 -10 C-1 -9 4 -4 4 2 Z', C.ho) + pa('M0 4 C0 -2 -3 -7 -7.500 -10 C-1 -9 4 -4 4 2 Z', C.hs), `translate(${x} 11) scale(${s} 1)`);
const fin = (s) => g(pa('M20 27 C13 24 8 24 4.500 20 C5 25 6 27 8.500 29 C7 30 6 32 6 35 C11 35 17 35 21 33 Z', s > 0 ? C.wi : C.wd), s > 0 ? '' : 'translate(72 0) scale(-1 1)');
const eye = (x, y, o) => { if (o.shut) return ln(`M${x - 3.800} ${y + .5} q3.800 ${o.shut === 'happy' ? -5 : 3.600} 7.600 0`, C.pu, 2);
  const r = o.wide ? 5.600 : 4.700, w = o.wide ? 2.800 : 3; return (o.wide ? el(x, y, 5.300, 6.300, C.wh) + el(x, y, 2.500, 3, C.pu) : el(x, y, 4, 5.200, C.pu) + `<rect x="${x - 2.600}" y="${y - 3.600}" width="${w}" height="${w}" fill="${C.wh}"/>` + `<rect x="${x + .800}" y="${y + 1.200}" width="1.200" height="1.500" fill="${C.l}"/>`) + (o.half ? clip(el(x, y, r, r + 1), `<rect x="${x - 7}" y="${y - 8}" width="14" height="7" fill="${C.l}"/>`) + ln(`M${x - 4.500} ${y - .800} h9`, C.d, 1.200) : ''); };
const HEAD = 'M36 8 C47 8 55 15 55 25 C55 36 47 42 36 42 C25 42 17 36 17 25 C17 15 25 8 36 8 Z';
const head = (o = {}) => (o.fins === false ? '' : fin(1) + fin(-1)) + horn(26, 1) + horn(46, -1) + pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(50, 36, 14, 14, C.d) + el(34, 24, 18, 16, C.m) + el(28, 13, 9, 3.400, C.l, 'rotate(-18 28 13)') + pa('M36 5 L40 14 L36 18 L32 14 Z', C.d) + el(36.500, 35.500, 13.500, 7.500, C.cs) + el(35.800, 34.500, 12.800, 7, C.cr)) +
  eye(27, 24.500, o) + eye(45, 24.500, o) + el(33, 31.500, 1.100, 1, C.mo) + el(39, 31.500, 1.100, 1, C.mo) + (o.blush ? el(20.500, 31, 2.800, 1.700, C.pk) + el(51.500, 31, 2.800, 1.700, C.pk) : '') +
  (o.open ? pa('M31 35 h10 q-.5 5.500 -5 5.500 q-4.500 0 -5 -5.500 z', C.mo) + el(36, 39.200, 2.600, 1.500, C.pk) + pa('M32 35 h2.400 l-1.200 2.300 z M37.600 35 h2.400 l-1.200 2.300 z', C.wh) : ln('M31.500 36 q2.200 2 4.500 0 q2.300 2 4.500 0', C.mo, 1.300));
const front = (h, o = {}) => (o.wings === false ? '' : wings(o.wings || 'fold')) + tail + (o.feet === false ? '' : foot(28, o.lift) + foot(44, o.lift)) + body + (o.arms === 'none' ? '' : arm('l', o.arms) + arm('r', o.arms)) + g(head(h), `translate(0 ${o.hy || 0})`) + (o.over || '');
const book = pa('M17 50 L36 54 L55 50 L55 66 L36 70 L17 66 Z', C.rd) + pa('M36 54 L55 50 L55 66 L36 70 Z', C.rs) + pa('M19 48.500 Q28 47.500 36 52 Q44 47.500 53 48.500 L53 52 Q44 51 36 56 Q28 51 19 52 Z', C.pg) + ln('M36 53 V69', C.line, 1.200) + pa('M26 57 l2 3 l3 .500 l-2.200 2 l.5 3 l-3.300 -1.500 l-2.800 .8 l.8 -3 l-1.800 -2.500 l3 0 z', C.f1);

// side view (faces right): x = how far left the body sits, so that a flame fits in front of it
const side = (o = {}) => { const B = 'M31 36 C41 35 46 44 46 54 C46 64 41 69 32 69 C22 69 16 63 16 54 C16 45 21 37 31 36 Z', up = o.step ? 0 : 1.200, H = 'M35 9 C46 8 52 15 53 22 C58 23 63 26 63 31 C63 37 56 40 48 40 C44 42 40 42 36 42 C25 42 18 35 18 25 C18 15 25 9 35 9 Z';
  return g(g((o.fire ? pa('M26 60 C22 66 18 67 17 63 L13 63.500 C13 70 20 73 29 69 Z', C.d) + pa('M15 55 L20.500 60.500 L16 66.500 L9.500 62 Z', C.cr) : pa('M24 58 C16 66 9 66 7 59 C6 55 7 52 9 51 L6 47 C1 50 0 55 2 61 C5 71 17 73 27 68 Z', C.d) + pa('M11 40 L15 49 L6.500 53.500 L2 45 Z', C.cr) + pa('M15 49 L6.500 53.500 L4.300 49.300 Z', C.cs)) +
    pa(B, C.m) + clip(`<path d="${B}"/>`, el(24, 63, 15, 12, C.d) + el(33, 48, 14, 16, C.m) + el(44, 55, 9, 14, C.cs) + el(44.500, 54, 8.500, 13.500, C.cr) + ln('M37 50 h10 M36.500 56 h11 M38 62 h9', C.cs, 1.300)) +
    g(pa(WING.up[0], C.wi) + ln(WING.up[1], C.d, 2) + ln('M23 47 L11 8', C.m, 2.200), o.fire ? 'translate(14 21) scale(.6)' : 'translate(4 12) scale(.82)') + pa('M36 47 C41 48 45 51 47 54 C46 57 43 57 41 55 C38 54 35 53 34 51 Z', C.l) +
    g((o.fire ? '' : pa('M22 30 C15 27 11 27 7 23 C8 28 9 30 11.500 32 C10 33 9 35 9 38 C14 38 19 38 24 36 Z', C.wi)) + horn(30, 1) + pa(H, C.m) + clip(`<path d="${H}"/>`, el(26, 40, 16, 10, C.d) + el(36, 24, 17, 14, C.m) + el(32, 13.500, 9, 3.300, C.l, 'rotate(-10 32 13)') + el(57, 34, 13, 8, C.cs) + el(57, 33, 13, 7.500, C.cr)) + horn(42, .9) +
      eye(43.500, 24, o) + el(58.500, 28.500, 1.200, 1, C.mo) + (o.fire ? pa('M50 33 Q57 31 63 31 Q60 40 52 39 Z', C.mo) : ln('M50 35.500 q5 1.800 9 -.5', C.mo, 1.300)), `translate(${o.fire ? -1 : 2} 0)`), `translate(0 ${up})`) +
    (o.step ? foot(25) + foot(41, 3) : foot(29) + foot(37)), `translate(${o.x || 0} 0)`) + (o.over || ''); };
const flame = (big) => big ? pa('M46 36 C52 28 58 34 62 27 C62 31 66 31 71 29 C68 33 70 35 71 38 C67 38 67 41 68 45 C63 41 58 45 54 41 C51 41 48 39 46 36 Z', C.f3) + pa('M46 36 C52 31 58 35 62 31.500 C63 34 65 34 67 34 C65 36 65 38 64 40 C60 38 56 41 53 39 C50 39 48 38 46 36 Z', C.f2) + pa('M47 36 C52 33.500 56 35 60 34.500 C59 37 55 38 52 37.500 Z', C.f1)
  : pa('M46 36 C50 31 55 34 58 30 C59 34 62 34 64 34 C61 37 61 39 60 42 C56 39 51 41 46 36 Z', C.f3) + pa('M46.500 36 C51 33 55 35 58 33.500 C58 36 57 38 56 39 C52 38 49 38 46.500 36 Z', C.f1);
const mallow = (done) => ln('M51 64 L64 45', C.line, 4) + ln('M51 64 L64 45', C.st, 1.800) + pa('M59 36.500 h10.500 q2 0 2 2 v8 q0 2 -2 2 h-10.500 q-2 0 -2 -2 v-8 q0 -2 2 -2 z', C.line) + pa('M60 38 h8.500 q1.500 0 1.500 1.500 v6 q0 1.500 -1.500 1.500 h-8.500 q-1.500 0 -1.500 -1.500 v-6 q0 -1.500 1.500 -1.500 z', done ? C.mt : C.ma) + (done ? pa('M60 38 h8.500 q1.500 0 1.500 1.500 v1.500 h-11.500 v-1.500 q0 -1.500 1.500 -1.500 z', C.hs) + ln('M61.500 44 h1.500 M66 42.500 h1.500', C.st, 1.300) : pa('M58.500 44 h11.500 v1.500 q0 1.500 -1.500 1.500 h-8.500 q-1.500 0 -1.500 -1.500 z', C.cr));

const FRAMES = {
  idle: () => front({}), blink: () => front({ shut: 'calm' }), happy: () => front({ shut: 'happy', open: true, blush: true, fins: false }, { arms: 'up', wings: 'up' }), surprised: () => front({ wide: true, open: true }, { wings: 'down', hy: -1 }),
  walk1: () => side({ step: true }), walk2: () => side({}), fly1: () => front({ fins: false }, { wings: 'up', lift: 1 }), fly2: () => front({}, { wings: 'down', lift: 1 }),
  sleep: () => front({ shut: 'calm' }, { hy: 7, arms: 'hold' }), read: () => front({ half: true }, { hy: 1, arms: 'none', over: book + el(18, 58, 3.500, 5, C.l) + el(54, 58, 3.500, 5, C.m) }),
  fire1: () => side({ x: -12, fire: true, over: g(flame(false), 'translate(1 0)') }), fire2: () => side({ x: -12, fire: true, shut: 'happy', over: g(flame(true), 'translate(1 0)') }),
  roast: () => front({}, { over: mallow(false) + el(51, 60, 3.500, 3.500, C.m) }), munch: () => front({ shut: 'happy', blush: true }, { over: mallow(true) + el(51, 60, 3.500, 3.500, C.m) }),
};
drawBuddy({ id: 'dragon', title: 'Ember the baby dragon', C, details: [C.pu, C.wh, C.line, C.mo], FRAMES });
