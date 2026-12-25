'use strict';
// Dune the fennec fox, drawn as flat vector shapes; scripts/pixelkit.js turns them into 72x72 pixel art.   node scripts/draw_fox.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');

const C = { line: '#4a2418', d: '#c9853f', m: '#f0b45c', l: '#ffd98f', cr: '#fff6e2', c2: '#f2dcb8', ea: '#f59a8c', e2: '#d8705f', tp: '#7a4128', pu: '#2a1511', wh: '#ffffff', br: '#a35a2c', pk: '#ff9b8a', mo: '#8a2f3a', tg: '#ff8f9d',
  gr: '#2f9e8f', g2: '#217568', pg: '#fff8e8', gd: '#ffd23f', w1: '#c98a55', hd: '#e8c27a', h2: '#c99a4e' };

// ---- parts (72x72 box, paws on the bottom row, light from the top left)
const EAR = 'M22 30 C12 22 4 12 5 3 C15 4 26 11 32 22 Z', EARIN = 'M21 26 C14 20 9 13 9 7.500 C16 9 23 14 27 21 Z';
const ear = (side, k) => { const t = { up: '', down: 'rotate(-38 26 26)', perk: 'rotate(7 26 26)', back: 'rotate(-16 26 26)' }[k || 'up'];
  return g(g(pa(EAR, side === 'l' ? C.m : C.d) + pa(EARIN, C.ea) + clip(`<path d="${EARIN}"/>`, el(24, 24, 8, 5, C.e2)), t), side === 'l' ? '' : 'translate(72 0) scale(-1 1)'); };
const HEAD = 'M36 17 C49 17 57 24 58 33 C58 37 53 40 48 43 C44 46 40 47 36 47 C32 47 28 46 24 43 C19 40 14 37 14 33 C15 24 23 17 36 17 Z';
const CHEEK = 'M14 33 C18 31 26 32 30 37 C33 34 39 34 42 37 C46 32 54 31 58 33 C58 37 53 40 48 43 C44 46 40 47 36 47 C32 47 28 46 24 43 C19 40 14 37 14 33 Z';
const eye = (x, y, o) => { if (o.shut) return ln(`M${x - 4} ${y + .5} q4 ${o.shut === 'happy' ? -5 : 3.600} 8 0`, C.pu, 2);
  const r = o.wide ? [4.600, 5.600] : [3.800, 4.700]; return el(x, y, r[0], r[1], C.pu) + el(x, y + 2, r[0] - 1.200, r[1] - 2.400, C.br) + `<rect x="${x - 2.600}" y="${y - 3.500}" width="3" height="3" fill="${C.wh}"/>` +
    (o.half ? clip(el(x, y, 4.800, 5.700), `<rect x="${x - 6}" y="${y - 7}" width="12" height="6.200" fill="${C.d}"/>`) : ''); };
const snout = (o) => (o.open ? pa('M32.500 41 C33 46 39 46 39.500 41 Z', C.mo) + el(36, 43.500, 1.800, 1, C.tg) : ln('M32.500 41.500 L34.500 42.500 L36 41 L37.500 42.500 L39.500 41.500', C.br, 1.700)) + pa('M33 37 C34 35.700 38 35.700 39 37 C38.500 39.300 37 40.500 36 40.500 C35 40.500 33.500 39.300 33 37 Z', C.pu) + `<rect x="34.500" y="36.700" width="1.500" height="1" fill="${C.wh}"/>`;
const head = (o = {}) => g(ear('l', o.ears) + ear('r', o.earR || o.ears) + pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(29, 20, 11, 3.600, C.l, 'rotate(-10 29 20)') + el(58, 27, 7, 9, C.d) + pa(CHEEK, C.cr) + clip(`<path d="${CHEEK}"/>`, el(50, 46, 14, 7, C.c2))) +
  (o.blush ? el(21, 37.500, 3, 1.800, C.pk) + el(51, 37.500, 3, 1.800, C.pk) : '') + eye(27, 31, o) + eye(45, 31, o) + snout(o), `translate(0 ${o.hy || 0})`);
// the tail curls up on the right
const TAIL = 'M44 67 C56 70 68 64 69 53 C70 45 65 39 60 39 C61 45 58 51 50 55 Z', TIP = 'M69 53 C70 45 65 39 60 39 C60.500 43 60 46 57.500 49 C61 50 66 51 69 53 Z';
const tail = (t = '') => g(pa(TAIL, C.m) + clip(`<path d="${TAIL}"/>`, el(54, 69, 16, 7, C.d) + el(62, 55, 3, 7, C.l, 'rotate(30 62 55)')) + pa(TIP, C.tp), t);
const paw = (x, y = 69) => el(x, y, 5, 3, C.cr) + ln(`M${x - 1.500} ${y + 2.500} v-1.800 M${x + 1.500} ${y + 2.500} v-1.800`, C.w1, 1);
const BODY = 'M36 42 C46 42 51 52 51 61 C51 68 46 71 36 71 C26 71 21 68 21 61 C21 52 26 42 36 42 Z';
// arms: rest | up | hold
const arm = (side, k) => g(k === 'up' ? pa('M25 58 C16 57 9 53 6 47 C9 43 13 43 16 46 L27 49 Z', side === 'l' ? C.m : C.d) + el(8, 46.500, 3.800, 3.600, C.cr) : pa('M23 47 C18 51 18 58 24 60 C28 61 31 59 30 56 L28 48 Z', side === 'l' ? C.m : C.d) + el(28, 58, 3.600, 3, C.cr), side === 'l' ? '' : 'translate(72 0) scale(-1 1)');
const front = (h = {}, o = {}) => { const a = o.arms || 'rest';
  return tail(o.tail) + pa(BODY, C.m) + clip(`<path d="${BODY}"/>`, el(51, 58, 8, 16, C.d) + el(24, 57, 2.500, 8, C.l) + pa('M36 42 C43 44 45 53 43 60 C41 66 31 66 29 60 C27 53 29 44 36 42 Z', C.cr) + el(42, 58, 4, 9, C.c2)) +
    (a === 'up' ? arm('l', 'up') + arm('r', 'up') : '') + paw(28) + paw(44) + (a === 'rest' ? pa('M29.500 52 L34 52 L34 68 L29.500 68 Z', C.m) + pa('M38 52 L42.500 52 L42.500 68 L38 68 Z', C.d) + paw(31.500) + paw(40.500) : '') + head(h) + (o.over || '') + (a === 'hold' ? arm('l', 'hold') + arm('r', 'hold') : ''); };
const book = pa('M17 52 L36 56 L55 52 L55 67 L36 71 L17 67 Z', C.gr) + pa('M36 56 L55 52 L55 67 L36 71 Z', C.g2) + pa('M19 50.500 Q28 49.500 36 54 Q44 49.500 53 50.500 L53 54 Q44 53 36 58 Q28 53 19 54 Z', C.pg) + ln('M36 55 V70', C.line, 1.200) + el(26.500, 62, 3, 3, C.gd);

// side view, facing right. legs: list of [x, lift, back?]
const leg = (x, lift, far) => pa(`M${x - 3} 54 L${x + 3} 54 L${x + 2.500} ${68 - lift} L${x - 2.500} ${68 - lift} Z`, far ? C.d : C.m) + el(x + .800, 69 - lift, 4, 2.600, far ? C.c2 : C.cr);
const STAIL = 'M20 54 C10 54 2 48 2 38 C2 31 7 26 13 27 C12 33 15 41 24 46 Z', STIP = 'M2 38 C2 31 7 26 13 27 C12.500 30 13 33 14 36 C10 35 6 36 2 38 Z';
const SHEAD = 'M35 28 C37 20 47 17 54 20 C58 22 60 27 61 30 L69 34 C70 36 68 38 65 39 C60 42 50 43 43 41 C37 39 34 34 35 28 Z';
const sideHead = (o = {}) => g(pa('M52 22 C52 13 50 6 45 2 C40 7 39 16 41 24 Z', C.d) + pa('M44 25 C42 15 36 7 28 4 C27 13 30 23 37 30 Z', C.m) + pa('M40.500 23 C38 16 35 11 31 8.500 C31 15 33 21 37 26 Z', C.ea) + pa(SHEAD, C.m) + clip(`<path d="${SHEAD}"/>`, el(45, 21, 7, 2.600, C.l, 'rotate(-14 45 21)') + pa('M36 38 C44 32 52 34 58 34 L70 34 L70 46 L36 46 Z', C.cr) + el(52, 43, 12, 3, C.c2)) + el(67.500, 34, 2.400, 2, C.pu) + eye(54, 28.500, o) + (o.open ? pa('M58 39 C60 42 64 42 65 38.500 Z', C.mo) : ''), o.t || '');
const SBODY = 'M18 50 C18 43 26 40 36 40 C46 40 52 44 52 51 C52 58 46 61 36 61 C24 61 18 58 18 50 Z';
const side = (legs, o = {}) => g(g(pa(STAIL, C.m) + clip(`<path d="${STAIL}"/>`, el(18, 54, 12, 5, C.d) + el(8, 41, 2.500, 7, C.l, 'rotate(-20 8 41)')) + pa(STIP, C.tp), o.tail || '') + legs.filter(l => l[2]).map(l => leg(...l)).join('') + pa(SBODY, C.m) + clip(`<path d="${SBODY}"/>`, el(30, 42, 12, 2.500, C.l) + el(36, 62, 18, 5, C.cr) + el(18, 56, 6, 7, C.d)) +
  legs.filter(l => !l[2]).map(l => leg(...l)).join('') + pa('M42 38 C50 38 55 42 54 50 C50 54 44 52 42 46 Z', C.cr) + sideHead(o), o.all || '');
// curled up asleep, tail over the nose
const CURL = 'M8 60 C8 48 20 42 36 42 C54 42 66 49 66 60 C66 68 56 71 37 71 C17 71 8 68 8 60 Z';
const sleep = () => pa(CURL, C.m) + clip(`<path d="${CURL}"/>`, el(40, 44, 16, 3, C.l) + el(62, 66, 14, 12, C.d)) + g(head({ shut: 'calm', ears: 'back' }), 'translate(-3 24) rotate(-4 36 36)') + pa('M66 58 C68 68 56 73 40 71 C32 70 28 67 28 64 C36 68 50 66 56 56 Z', C.m) + pa('M40 71 C32 70 28 67 28 64 C32 66 36 66.500 41 66 Z', C.tp);
// diving into sand: hind half and tail stick out
const sand = (w = 1) => pa(`M${36 - 30 * w} 71 C${36 - 22 * w} 60 ${36 - 10 * w} 57 36 57 C${36 + 10 * w} 57 ${36 + 22 * w} 60 ${36 + 30 * w} 71 Z`, C.hd) + el(30, 62, 9 * w, 2, C.pg, 'rotate(-10 30 62)') + pa(`M36 71 C${36 + 8 * w} 66 ${36 + 18 * w} 65 ${36 + 27 * w} 67 L${36 + 30 * w} 71 Z`, C.h2);
const RUMP = 'M20 62 C19 50 26 43 36 43 C46 43 53 50 52 62 Z', legsUp = (k) => pa(RUMP, C.m) + clip(`<path d="${RUMP}"/>`, el(50, 56, 9, 14, C.d) + el(28, 47, 6, 2.500, C.l, 'rotate(-28 28 47)')) + pa('M21 60 C15 57 11 52 10 46 L16 44 C18 49 23 52 28 53 Z', C.m) + el(12.500, 44 + k, 4, 3.400, C.cr) + pa('M51 60 C57 57 61 52 62 46 L56 44 C54 49 49 52 44 53 Z', C.d) + el(59.500, 47 - k, 4, 3.400, C.cr);
const upTail = (t) => g(pa('M31 58 C22 48 20 32 28 20 C32 14 39 13 42 17 C36 24 37 40 42 54 Z', C.m) + clip('<path d="M31 58 C22 48 20 32 28 20 C32 14 39 13 42 17 C36 24 37 40 42 54 Z"/>', el(26, 38, 2.500, 12, C.l)) + pa('M28 20 C32 14 39 13 42 17 C40 20 38.500 24 38 28 C35 24 31 22.500 26 24 Z', C.tp), t);

const FRAMES = {
  idle: () => front(), blink: () => front({ shut: 'calm' }), listen: () => front({ ears: 'perk', earR: 'back' }), happy: () => front({ shut: 'happy', open: true, blush: true, ears: 'perk' }, { arms: 'up', tail: 'rotate(-6 46 66)' }), surprised: () => front({ wide: true, open: true, ears: 'perk', hy: -1 }),
  walk1: () => side([[26, 0], [47, 0], [31, 3, true], [42, 3, true]]), walk2: () => side([[31, 3], [43, 3], [26, 0, true], [48, 0, true]], { all: 'translate(0 -1)' }),
  leap: () => g(pa('M22 52 L10 60 L7 66 L13 66 L28 60 Z', C.d) + el(9, 66, 4, 2.600, C.c2) + pa('M44 54 L58 58 L64 56 L64 51 L48 48 Z', C.d) + el(64, 53, 3.400, 3, C.c2) + side([], { t: 'translate(1 0) rotate(-8 45 30)', tail: 'rotate(18 20 50)' }) + pa('M21 50 L14 62 L13 68 L19 68 L31 58 Z', C.m) + el(15.500, 68, 4, 2.600, C.cr) + pa('M42 56 L55 63 L61 62 L61 57 L49 50 Z', C.m) + el(61, 59.500, 3.400, 3, C.cr), 'translate(0 1)'),
  sleep, read: () => front({ half: true, ears: 'back', hy: 1 }, { arms: 'hold', over: book }), sad: () => front({ half: true, ears: 'down' }),
  dig1: () => legsUp(0) + upTail('translate(2 -6) rotate(-6 36 50)') + sand(1), dig2: () => legsUp(3) + upTail('translate(1 -6) rotate(12 36 50)') + sand(1.1), peek: () => g(ear('l', 'perk') + ear('r', 'perk') + pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(29, 20, 11, 3.600, C.l, 'rotate(-10 29 20)') + el(58, 27, 7, 9, C.d) + pa(CHEEK, C.cr)) + eye(27, 31, { wide: true }) + eye(45, 31, { wide: true }), 'translate(0 22)') + sand(1.05),
};
drawBuddy({ id: 'fox', title: 'Dune the fennec fox', C, details: [C.pu, C.wh, C.line], FRAMES });
