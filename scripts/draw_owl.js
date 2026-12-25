'use strict';
// Draws every frame of Hoot the owl as flat vector shapes, then samples them down to true 72x72 pixel art with one shared palette and a 1px
// outline, and writes src/renderer/art-owl.js plus graphify-out/owl-sheet.png (a contact sheet to look at).
//   node scripts/draw_owl.js        (needs playwright + chromium for the rasterising; run from anywhere)
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), N = 72, K = 10;   // frame size, samples per pixel

const C = { line: '#10232c', d: '#1d5f69', m: '#2c8a8a', l: '#48ada2', cr: '#fbefd6', cs: '#e8d0a4', am: '#ffb731', ad: '#dd8412', pu: '#17131d', wh: '#ffffff', bk: '#f08c2a', bd: '#c45f14',
  rd: '#b5394a', rs: '#7f2338', pg: '#fff8e8', wd: '#8a5a33', pk: '#f59aa0' };
const el = (cx, cy, rx, ry, f, t = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${t && `transform="${t}"`}/>`;
const pa = (d, f) => `<path d="${d}" fill="${f}"/>`;
const ln = (d, c, w = 1.2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const g = (inner, t) => `<g transform="${t}">${inner}</g>`;
let uid = 0;
const clip = (shape, inner) => { const id = 'c' + (++uid); return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${inner}</g>`; };

// ---- parts (72x72 box, feet on the bottom row, light from the top left)
const foot = (x, y, lift = 0) => pa(`M${x - 6} ${y - lift} q1 -4 4 -4 h4 q3 0 4 4 l-2 0 l-1.6 -1.6 l-1.4 1.6 h-2 l-1.4 -1.6 l-1.6 1.6 z`, C.bk) + ln(`M${x - 4.5} ${y - lift - .3} h9`, C.bd, 1);
const BODY = 'M36 19 C52 19 58 33 58 48 C58 62 49 69 36 69 C23 69 14 62 14 48 C14 33 20 19 36 19 Z';
const body = (belly = true) => pa(BODY, C.m) + clip(`<path d="${BODY}"/>`, el(54, 58, 18, 26, C.d) + el(33, 45, 20, 27, C.m) + el(21, 38, 5, 10, C.l, 'rotate(14 21 38)') +
  (belly ? el(36, 56, 13.5, 14.5, C.cs) + el(35, 55, 12.8, 14, C.cr) + ['28 50', '36 50', '44 50', '32 56', '40 56', '36 62'].map(p => { const [x, y] = p.split(' ').map(Number); return ln(`M${x - 2} ${y - 1} l2 2 l2 -2`, C.cs, 1.3); }).join('') : [0, 1, 2, 3].map(r => [0, 1, 2, 3, 4].map(i => ln(`M${18 + i * 9 + (r % 2) * 4} ${42 + r * 7} l2.5 2.5 l2.5 -2.5`, C.d, 1.4)).join('')).join('')));
const wing = (side, rot = 0, x = 0, y = 0) => { const s = side === 'l' ? 1 : -1, t = `translate(${side === 'l' ? 0 : 72} 0) scale(${s} 1) translate(${x} ${y}) rotate(${rot} 17 38)`;
  return g(pa('M18 34 C11 36 8 46 10 56 C11 61 15 61 17 57 C21 51 23 43 22 36 Z', side === 'l' ? C.l : C.m) + pa('M20 38 C17 42 14 51 14 59.5 C15 60 16.4 59 17 57 C21 51 23 43 22 36 Z', C.d) + ln('M13 47 l2.2 3 M12.4 52 l2 2.8', C.d, 1.2), t); };
// a wing held out to the side: up (k > 0) or down (k < 0)
const spread = (side, k) => { const t = side === 'l' ? '' : 'translate(72 0) scale(-1 1)', a = k > 0
  ? pa('M24 36 C18 30 12 20 8 8 C6 5 3.500 7 3.500 12 C1 12 .5 17 1.500 22 C0 24 .5 29 2.500 32 C2.500 36 5 39 8 41 C12 47 18 51 24 52 Z', C.l) + pa('M24 43 C16 39 8 30 4 15 C1 14 .5 18 1.500 22 C0 24 .5 29 2.500 32 C2.500 36 5 39 8 41 C12 47 18 51 24 52 Z', C.m) + pa('M24 47 C17 45 9 39 2.500 32 C2.500 36 5 39 8 41 C12 47 18 51 24 52 Z', C.d) + ln('M3 22 L9 27 M5 32 L12 36', C.d, 1.3)
  : pa('M22 34 C14 34 6 40 1.5 52 C0 56 3 56 5 54 C4 58 7 60 9.5 56.5 C9 61 12.5 61 14.5 57 C18 56 22 52 23 47 Z', C.l) + pa('M22 42 C16 42 9 47 5 54 C4 58 7 60 9.5 56.5 C9 61 12.5 61 14.5 57 C18 56 22 52 23 47 Z', C.d) + ln('M8 47 l-3 6 M14 45 l-4 9', C.m, 1.4); return g(a, t); };
const tail = (dy = 0) => pa(`M29 ${64 + dy} h14 l1.5 6.5 q-2 1 -4 -.5 q-2 2 -4.5 .3 q-2.5 1.700 -4.5 -.3 q-2 1.500 -4 .5 z`, C.d);
const eye = (x, y, o) => { if (o.shut) return ln(`M${x - 4.6} ${y + .5} q4.600 ${o.shut === 'happy' ? -5.500 : 4} 9.200 0`, C.pu, 2);
  const r = o.wide ? 7.6 : 7, p = o.wide ? 2.600 : 4.400, dx = o.look || 0; return el(x, y, r, r, C.ad) + el(x, y - .5, r - .7, r - .8, C.am) + el(x + dx, y, p, p + .2, C.pu) + `<rect x="${x + dx - (o.wide ? 2 : 3)}" y="${y - 3}" width="${o.wide ? 1.900 : 3}" height="${o.wide ? 1.900 : 3}" fill="${C.wh}"/>` + (o.half ? clip(el(x, y, r + .4, r + .4), `<rect x="${x - 9}" y="${y - 9}" width="18" height="8.500" fill="${C.l}"/>`) + ln(`M${x - 6.500} ${y - .5} h13`, C.d, 1.200) : ''); };
const HEAD = 'M36 11 C40 11 45 10 49 8.500 C53 7 57 3 59 2 C60.500 8 59 13 58 16 C61 21 61 31 57 36 C52 43 44 44 36 44 C28 44 20 43 15 36 C11 31 11 21 14 16 C13 13 11.500 8 13 2 C15 3 19 7 23 8.500 C27 10 32 11 36 11 Z';
// turn: -1..1 slides the face across the head (the head turns), back: no face at all
const head = (o = {}) => { const t = (o.turn || 0) * 11, sq = 1 - Math.abs(o.turn || 0) * 0.25, fx = (x) => 36 + t + (x - 36) * sq;
  let s = pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(58, 36, 16, 20, C.d) + el(33, 24, 23, 20, C.m) + pa('M12 1 C15 3 19 7 23 8.500 L18 16 Z', C.l) + pa('M60 1 C57 3 53 7 49 8.500 L55 17 Z', C.d) + el(29, 14, 11, 3.300, C.l, 'rotate(-6 29 14)') +
    (o.back ? [0, 1, 2].map(r => [0, 1, 2, 3].map(i => ln(`M${20 + i * 9 + (r % 2) * 4} ${20 + r * 7} l2.500 2.500 l2.500 -2.500`, C.d, 1.400)).join('')).join('')
      : el(fx(25.500), 28, 11.500 * sq, 11.800, C.cs) + el(fx(46.500), 28, 11.500 * sq, 11.800, C.cs) + el(fx(25), 27.300, 10.900 * sq, 11.200, C.cr) + el(fx(46), 27.300, 10.900 * sq, 11.200, C.cr) +
        pa(`M${fx(36)} 21 L${fx(30.500)} 13 L${fx(41.500)} 13 Z`, C.m)));
  if (!o.back) { const y = 27.500; s += eye(fx(26), y, o) + eye(fx(46), y, o) + (o.blush ? el(fx(19.500), 35.500, 2.800, 1.600, C.pk) + el(fx(52.500), 35.500, 2.800, 1.600, C.pk) : '') +
    pa(`M${fx(36) - 3.600} 31.500 q3.600 -3 7.200 0 q-.6 4.500 -3.600 7 q-3 -2.500 -3.600 -7 z`, C.bk) + pa(`M${fx(36) + .8} 30.300 q1.800 .2 2.800 1.200 q-.6 4.500 -3.600 7 z`, C.bd) + (o.open ? pa(`M${fx(36) - 2.600} 37 h5.200 l-2.600 4.500 z`, C.rs) : ''); }
  return s; };
const book = () => pa('M13 49 L36 53 L59 49 L59 67 L36 71 L13 67 Z', C.rd) + pa('M36 53 L59 49 L59 67 L36 71 Z', C.rs) + pa('M15.500 47 Q27 46 36 51 Q45 46 56.500 47 L56.500 51 Q45 50 36 55 Q27 50 15.500 51 Z', C.pg) + ln('M36 52 V70', C.line, 1.200) + ln('M20 57 l10 1.800 M20 61 l10 1.800', C.rs, 1.200);
const feet = foot(28, 71.500) + foot(44, 71.500);

// side view for walking (faces right)
const side = (step) => { const B = 'M33 20 C48 20 55 34 54 49 C53 62 45 68 35 68 C24 68 17 62 17 49 C17 34 21 20 33 20 Z', up = step ? 0 : 1.500;
  return g(pa('M22 56 L8 66 L10 69.500 L15 69 L17 71 L27 66 Z', C.d) + pa(B, C.m) + clip(`<path d="${B}"/>`, el(26, 62, 20, 16, C.d) + el(35, 46, 18, 20, C.m) + el(52, 54, 9, 16, C.cs) + el(53, 53, 8.500, 15.500, C.cr) + ln('M46 50 l2 2 l2 -2 M47 57 l2 2 l2 -2', C.cs, 1.300)) +
    pa('M34 38 C25 38 19 46 17 60 C17 63 21 63 24 60 C32 58 38 50 39 43 Z', C.l) + pa('M37 44 C31 50 24 55 17 60 C17 63 21 63 24 60 C32 58 38 50 39 43 Z', C.d) + ln('M25 50 l1.500 4 M30 47 l1.500 4', C.d, 1.200) +
    g(pa(HEAD, C.m) + clip(`<path d="${HEAD}"/>`, el(18, 38, 16, 18, C.d) + el(40, 24, 24, 19, C.m) + pa('M12 1 C15 3 19 7 23 8.500 L18 16 Z', C.d) + pa('M60 1 C57 3 53 7 49 8.500 L55 17 Z', C.l) + el(40, 14, 10, 3.200, C.l, 'rotate(5 40 14)') + el(50, 28, 12.500, 12, C.cs) + el(50.500, 27.300, 12, 11.300, C.cr)) +
      eye(46.500, 27.500, { look: 1 }) + pa('M57 29 Q63 29 65 34 Q61 38 58 37 Q55 33 57 29 Z', C.bk) + pa('M58 34 L65 34 Q61 38 58 37 Z', C.bd), 'translate(4 0) scale(.94)'), `translate(0 ${up})`) + (step ? foot(27, 71.500, 0) + foot(45, 71.500, 3.500) : foot(33, 71.500, 0) + foot(39, 71.500, 0)); };
const front = (h, o = {}) => (o.tail === false ? '' : tail()) + (o.feet === false ? '' : feet) + body(o.belly !== false) + (o.wings || wing('l') + wing('r')) + g(head(h), `translate(0 ${o.hy || 0})`) + (o.over || '');

const FRAMES = {
  idle: () => front({}), blink: () => front({ shut: 'calm' }), happy: () => front({ shut: 'happy', open: true, blush: true }, { wings: spread('l', 1) + spread('r', 1) }),
  surprised: () => front({ wide: true, open: true }, { wings: wing('l', 28, 2, -1) + wing('r', 28, 2, -1), hy: -1 }),
  walk1: () => side(true), walk2: () => side(false),
  fly1: () => g(front({}, { wings: spread('l', 1) + spread('r', 1) }), 'translate(0 -1)'), fly2: () => g(front({}, { wings: spread('l', -1) + spread('r', -1), }), 'translate(0 -1)'),
  sleep: () => front({ shut: 'calm' }, { hy: 6 }), read: () => front({ half: true }, { feet: true, hy: 1, over: book() + g(el(13.500, 58, 4.500, 6.500, C.l) + el(14.500, 60, 3.300, 4.800, C.d), '') + g(el(58.500, 58, 4.500, 6.500, C.m) + el(58, 60, 3.300, 4.800, C.d), '') }),
  turn1: () => front({ turn: 0.9 }), turn2: () => front({ back: true }), teach: () => front({ half: false, look: 1.500 }, { wings: wing('l') + spread('r', 1) + ln('M63 17 L70 1.500', C.line, 4) + ln('M63 17 L69.700 2', C.wd, 1.600) }),
};

// ---- raster: majority colour per cell, snapped to the palette, 1px outline just outside the figure
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), PAL = Object.values(C).map(hex);
const near = new Map(), snap = (r, g2, b) => { const k = (r << 16) | (g2 << 8) | b; let v = near.get(k); if (v == null) { let bd = 1e9; PAL.forEach((p, i) => { const d = (p[0] - r) ** 2 + (p[1] - g2) ** 2 + (p[2] - b) ** 2; if (d < bd) { bd = d; v = i; } }); near.set(k, v); } return v; };
const DETAIL = new Set([C.pu, C.wh, C.line].map(h => PAL.findIndex(p => p.join() === hex(h).join())));   // small dark and white details win a cell earlier than a plain majority
function crc(b) { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; }
function png(w, h, rgba) { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw, { level: 9 })), ch('IEND', Buffer.alloc(0))]); }
function sample(px) { const W = N * K, out = new Int16Array(N * N).fill(-1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = new Map(); let solid = 0;
    for (let j = 1; j < K; j += 2) for (let i = 1; i < K; i += 2) { const q = ((y * K + j) * W + x * K + i) * 4; if (px[q + 3] > 127) { solid++; const c = snap(px[q], px[q + 1], px[q + 2]); n.set(c, (n.get(c) || 0) + 1); } }
    if (solid < 12) continue; let best = -1, bn = -1; for (const [c, k] of n) { const v = k * (DETAIL.has(c) ? 1.5 : 1); if (v > bn) { bn = v; best = c; } } out[y * N + x] = best; }
  const line = PAL.findIndex(p => p.join() === hex(C.line).join()), src = out.slice(), at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : src[y * N + x]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) < 0); if (src[y * N + x] >= 0 && edge) out[y * N + x] = line; }   // drawn on the figure's own rim, so nothing is cropped
  const rgba = new Uint8ClampedArray(N * N * 4); out.forEach((c, i) => { if (c >= 0) rgba.set([...PAL[c], 255], i * 4); }); return rgba; }

(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: N * K, height: N * K } }), keys = Object.keys(FRAMES), art = {}, sheets = [];
  for (const k of keys) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${N * K}" height="${N * K}" viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges">${FRAMES[k]()}</svg>`;
    const data = await p.evaluate(async ([s, w]) => { const im = new Image(); im.src = 'data:image/svg+xml;base64,' + btoa(s); await im.decode(); const c = document.createElement('canvas'); c.width = c.height = w; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, w).data; let o = ''; for (let i = 0; i < d.length; i += 32768) o += String.fromCharCode(...d.subarray(i, i + 32768)); return btoa(o); }, [svg, N * K]);
    const rgba = sample(Buffer.from(data, 'base64')); art[k] = 'data:image/png;base64,' + png(N, N, rgba).toString('base64'); sheets.push(rgba);
  }
  await b.close();
  fs.writeFileSync(path.join(ROOT, 'src/renderer/art-owl.js'), '// Hoot the owl: 72x72 frames, generated by scripts/draw_owl.js (do not edit by hand)\nwindow.OWL_ART = {\n' + keys.map(k => `  ${k}: "${art[k]}"`).join(',\n') + '\n};\n');
  const cols = 5, Z = 4, rows = Math.ceil(keys.length / cols), W = cols * N * Z, H = rows * N * Z, sh = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = Math.floor(y / (N * Z)) * cols + Math.floor(x / (N * Z)), i = ((Math.floor(y / Z) % N) * N + (Math.floor(x / Z) % N)) * 4, s = sheets[f]; sh.set(s && s[i + 3] ? [s[i], s[i + 1], s[i + 2], 255] : [92, 104, 124, 255], (y * W + x) * 4); }
  fs.mkdirSync(path.join(ROOT, 'graphify-out'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'graphify-out/owl-sheet.png'), png(W, H, sh)); console.log(keys.join(' '));
})();
