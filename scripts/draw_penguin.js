'use strict';
// Pebble the penguin, drawn as flat vector shapes; scripts/pixelkit.js turns them into 72x72 pixel art.   node scripts/draw_penguin.js
const { el, pa, ln, g, clip, drawBuddy } = require('./pixelkit');

const C = { line: '#141a33', d: '#2a3566', m: '#3f51a0', l: '#6b82d6', wh: '#ffffff', w2: '#d9e4f7', w3: '#b3c4e6', or: '#ff9d2e', od: '#d9701c', ol: '#ffc65c', pu: '#0d1020', pk: '#ff9bb0', mo: '#8a2f3a',
  p1: '#aab3c4', p2: '#7d879c', p3: '#dfe5ef', ic: '#a9e6ff', i2: '#6cc4ee', rd: '#d9434f', rs: '#a42a3b', pg: '#fff8e8', gr: '#4fae6a', fi: '#ff8a5c' };

// ---- parts (72x72 box, feet on the bottom row, light from the top left)
const foot = (x, lift = 0) => g(pa(`M${x - 7} 71 C${x - 7} 66 ${x - 3} 65 ${x} 65 C${x + 4} 65 ${x + 7} 67 ${x + 7} 71 Z`, C.or) + pa(`M${x - 5} 68 C${x - 3} 66 ${x} 66 ${x + 2} 66.500 L${x} 68.500 Z`, C.ol) + ln(`M${x - 2.300} 71 v-2.300 M${x + 2.300} 71 v-2.300`, C.od, 1.300), `translate(0 ${-lift})`);
const BODY = 'M36 7 C50 7 55 17 55 29 C59 38 60 47 58 56 C56 66 47 69 36 69 C25 69 16 66 14 56 C12 47 13 38 17 29 C17 17 22 7 36 7 Z';
const FACE = 'M36 21 C39 14 50 15 50 26 C50 34 45 38 36 38 C27 38 22 34 22 26 C22 15 33 14 36 21 Z';
const TUM = 'M36 35 C46 35 51 44 51 53 C51 63 45 68 36 68 C27 68 21 63 21 53 C21 44 26 35 36 35 Z';
const tuft = ln('M35 8 C34 4 31 3 29 3.500 M37 8 C37 4 39 2 42 2.500', C.m, 2.400);
const eye = (x, y, o) => { if (o.shut) return ln(`M${x - 3.800} ${y + .5} q3.800 ${o.shut === 'happy' ? -5 : 3.600} 7.600 0`, C.pu, 2);
  return o.wide ? el(x, y, 4.600, 5.800, C.pu) + `<rect x="${x - 2.800}" y="${y - 3.800}" width="4" height="4" fill="${C.wh}"/>` : el(x, y, 3.600, 4.600, C.pu) + `<rect x="${x - 2.400}" y="${y - 3.400}" width="3" height="3" fill="${C.wh}"/>` + `<rect x="${x + .600}" y="${y + 1}" width="1.200" height="1.500" fill="${C.l}"/>` +
    (o.half ? clip(el(x, y, 4.600, 5.600), `<rect x="${x - 6}" y="${y - 7}" width="12" height="6" fill="${C.w2}"/>`) + ln(`M${x - 4} ${y - 1} h8`, C.pu, 1.400) : ''); };
const beak = (o) => (o.open ? pa('M31.500 31 L40.500 31 L36 38.500 Z', C.mo) + pa('M33.500 35 L38.500 35 L36 38.500 Z', C.od) : pa('M31 31.500 L41 31.500 L36 36.500 Z', C.od)) + pa('M30.500 31.500 C32 27.500 40 27.500 41.500 31.500 C39 33 33 33 30.500 31.500 Z', C.or) + pa('M32.500 30.300 C33.500 28.900 36 28.700 37.500 29 L36 30.500 Z', C.ol);
// flipper on the left: rest | up | out | hold
const FLIP = { rest: ['M17 33 C10 38 6 47 8 56 C12 57 17 52 20 45 Z', C.m], up: ['M18 36 C11 33 6 25 5 15 C11 15 18 22 22 31 Z', C.m], out: ['M17 34 C10 34 3 38 0 45 C5 49 13 47 20 43 Z', C.m], hold: ['M15 42 C11 48 12 56 18 59 C22 61 26 60 26 56.500 C23 53 20 48 19 43 Z', C.m] };
const flip = (side, k) => { const [d] = FLIP[k]; return g((k === 'hold' ? `<path d="${d}" fill="${C.line}" stroke="${C.line}" stroke-width="2.200"/>` : '') + pa(d, side === 'l' ? C.m : C.d) + (side === 'l' && k !== 'hold' ? clip(`<path d="${d}"/>`, k === 'up' ? el(9, 18, 4, 8, C.l, 'rotate(-30 9 18)') : el(10, 44, 2.600, 8, C.l, 'rotate(20 10 44)')) : ''), side === 'l' ? '' : 'translate(72 0) scale(-1 1)'); };
const head = (o) => pa(FACE, C.wh) + clip(`<path d="${FACE}"/>`, el(44, 35, 9, 6, C.w2)) + (o.blush ? el(25, 31.500, 2.800, 1.700, C.pk) + el(47, 31.500, 2.800, 1.700, C.pk) : '') + eye(29, 25, o) + eye(43, 25, o) + beak(o);
const front = (h = {}, o = {}) => { const fl = o.arms || 'rest', inFront = fl === 'hold';
  return (o.feet === false ? '' : foot(27, o.lift) + foot(45, o.lift2 == null ? o.lift : o.lift2)) + (inFront ? '' : flip('l', fl) + flip('r', o.arm2 || fl)) + tuft +
    pa(BODY, C.m) + clip(`<path d="${BODY}"/>`, el(56, 46, 13, 30, C.d) + el(30, 11, 9, 3.400, C.l, 'rotate(-16 30 11)') + el(16.500, 47, 2, 9, C.l, 'rotate(6 16.500 47)') + pa(TUM, C.wh) + clip(`<path d="${TUM}"/>`, el(47, 60, 11, 15, C.w2) + el(39, 69, 14, 4, C.w3))) +
    g(head(h), `translate(0 ${o.hy || 0})`) + (o.over || '') + (inFront ? flip('l', fl) + flip('r', fl) : ''); };
const book = pa('M17 49 L36 53 L55 49 L55 65 L36 69 L17 65 Z', C.rd) + pa('M36 53 L55 49 L55 65 L36 69 Z', C.rs) + pa('M19 47.500 Q28 46.500 36 51 Q44 46.500 53 47.500 L53 51 Q44 50 36 55 Q28 50 19 51 Z', C.pg) + ln('M36 52 V68', C.line, 1.200) + ln('M26 56 v7 M22.500 59.500 h7 M23.500 57 l5 5 M28.500 57 l-5 5', C.ic, 1.300);
const stone = (y, s = 1) => g(pa('M-8 4 C-9 -2 -4 -6 1 -6 C7 -6 10 -1 9 4 C6 7 -5 7 -8 4 Z', C.p1) + pa('M-1 6 C6 6 9 4 9 2 C10 -1 8 -4 6 -5 C7 1 4 4 -1 6 Z', C.p2) + el(-2.500, -2.500, 3, 1.500, C.p3, 'rotate(-20)'), `translate(36 ${y}) scale(${s})`);

// side view, facing right
const side = (step) => { const B = 'M33 7 C46 6 51 15 51 25 C54 33 56 44 53 55 C50 66 43 69 34 69 C23 69 17 62 17 51 C17 41 20 34 21 27 C20 15 24 8 33 7 Z';
  return (step ? foot(25, 0) + foot(46, 2) : foot(33) + foot(39)) + g(pa('M20 56 C15 60 11 64 8 65 C12 69 20 69 26 66 Z', C.d) + ln('M33 8 C32 4 29 3 27 3.500 M35 8 C35 4 37 2 40 2.500', C.m, 2.400) + pa(B, C.m) +
    clip(`<path d="${B}"/>`, el(21, 60, 12, 16, C.d) + el(29, 11, 8, 3.200, C.l, 'rotate(-20 29 11)') + el(56, 54, 14, 20, C.wh) + el(55, 66, 14, 7, C.w2) + pa('M38 27 C37 17 45 14 51 17 L56 36 C47 40 40 36 38 27 Z', C.wh)) +
    pa('M49 24 C54 23 60 25 63 28 C60 31 54 32 49 31 Z', C.or) + pa('M49 28.500 L61.500 28.500 C59 31 54 32 49 31 Z', C.od) + eye(45, 23.500, {}) +
    g(pa('M29 34 C24 41 24 52 29 59 C35 57 38 48 37 38 Z', C.d) + pa('M29 35 C25 42 25 50 28.500 56.500 C33 54 35.500 46 35 38 Z', C.m) + ln('M28.500 40 q-1.500 6 0 11', C.l, 1.600), step ? 'rotate(16 32 36)' : ''), step ? 'translate(0 .200) scale(1 .955)' : 'translate(0 .100) scale(1 .975)'); };
// on its belly, facing right: the slide
const slide = (o = {}) => { const B = 'M9 57 C9 48 18 44 30 44 C38 41 46 38 54 39 C64 40 70 46 70 54 C70 62 63 66 54 66 C46 69 34 70 24 70 C14 70 9 65 9 57 Z';
  return pa('M12 58 C6 54 3 50 1 51 C1 55 3 58 6 60 C3 61 1 63 1 66 C6 67 11 65 14 63 Z', C.or) + pa('M6 60 C3 61 1 63 1 66 C6 67 11 65 14 63 Z', C.od) + pa(B, C.m) +
    clip(`<path d="${B}"/>`, el(20, 50, 12, 4, C.l, 'rotate(-8 20 50)') + el(34, 72, 30, 9, C.wh) + el(28, 74, 22, 6.500, C.w2) + pa('M56 44 C64 42 72 46 72 54 C72 62 64 65 57 62 C52 58 51 48 56 44 Z', C.wh)) +
    pa('M66 53 C69 52 72 53 72 55.500 C72 58 69 59 66 58.500 Z', C.or) + pa('M66 56 h6 C72 58 69 59 66 58.500 Z', C.od) + eye(61, 52, o) + pa(o.back ? 'M40 48 C33 43 22 40 13 41 C16 48 26 54 38 56 Z' : 'M40 48 C35 40 26 34 16 32 C17 41 26 51 38 56 Z', C.d) + pa(o.back ? 'M39 48 C33 44 23 41.500 16 42 C19 47 27 52 37 54 Z' : 'M39 48 C34 41 27 36 19 34 C20 41 27 49 37 54 Z', C.m) + (o.over || ''); };
const rod = ln('M50 54 C58 40 63 24 69 14', C.od, 2.600) + ln('M69 14 V60', C.w2, 1.400) + el(69, 61, 2.600, 2.600, C.rd) + el(69, 59.500, 2, 1.200, C.wh), fish = (y) => g(pa('M-6 0 C-3 -5 4 -5 7 0 C4 5 -3 5 -6 0 Z M-5 0 L-10 -4 L-10 4 Z', C.fi) + el(4, -1, 1, 1, C.pu) + pa('M-3 2 C0 4 4 3.500 6 1 Z', C.ol), `translate(36 ${y}) scale(2)`);

const FRAMES = {
  idle: () => front(), blink: () => front({ shut: 'calm' }), happy: () => front({ shut: 'happy', open: true, blush: true }, { arms: 'up', lift: 1 }), surprised: () => front({ wide: true, open: true }, { arms: 'out', hy: -1 }),
  walk1: () => side(true), walk2: () => side(false), waddle1: () => g(front({}, { arms: 'out', lift2: 3 }), 'rotate(-6 36 70)'), waddle2: () => g(front({}, { arms: 'out', lift: 3, lift2: 0 }), 'rotate(6 36 70)'),
  sleep: () => front({ shut: 'calm' }, { hy: 4 }), read: () => front({ half: true }, { arms: 'hold', over: book, hy: 1 }), slide1: () => slide(), slide2: () => slide({ back: true, shut: 'happy' }),
  gift: () => front({ blush: true }, { arms: 'hold', over: stone(53, 1.55) }), fish: () => front({}, { arms: 'rest', arm2: 'out' }) + rod, snack: () => front({ shut: 'happy', open: true, blush: true }, { arms: 'hold', over: fish(50) }),
};
drawBuddy({ id: 'penguin', title: 'Pebble the penguin', C, details: [C.pu, C.wh, C.line], FRAMES });
