'use strict';
// Shared by the draw_*.js buddies: samples flat vector frames down to true 72x72 pixel art with one palette and a 1px outline, then writes
// src/renderer/art-<id>.js and graphify-out/<id>-sheet.png (a contact sheet to look at). Needs playwright + chromium for the rasterising.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), K = 10;   // samples per pixel

// little SVG helpers
const el = (cx, cy, rx, ry, f, t = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${t && `transform="${t}"`}/>`;
const pa = (d, f) => `<path d="${d}" fill="${f}"/>`;
const ln = (d, c, w = 1.2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const g = (inner, t) => `<g transform="${t}">${inner}</g>`;
let uid = 0;
const clip = (shape, inner) => { const id = 'c' + (++uid); return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${inner}</g>`; };

// C: { name: '#rrggbb' }, with C.line = the outline. details: colours of small marks that win a cell earlier than a plain majority. title: first line of the art file. NW x NH: frame size (72 x 72 unless a buddy needs room for its wings)
async function drawBuddy({ id, title, C, details, FRAMES, NW = 72, NH = 72 }) {
// ---- raster: majority colour per cell, snapped to the palette, 1px outline just outside the figure
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), PAL = Object.values(C).map(hex);
const near = new Map(), snap = (r, g2, b) => { const k = (r << 16) | (g2 << 8) | b; let v = near.get(k); if (v == null) { let bd = 1e9; PAL.forEach((p, i) => { const d = (p[0] - r) ** 2 + (p[1] - g2) ** 2 + (p[2] - b) ** 2; if (d < bd) { bd = d; v = i; } }); near.set(k, v); } return v; };
const DETAIL = new Set(details.map(h => PAL.findIndex(p => p.join() === hex(h).join())));   // small dark and white details win a cell earlier than a plain majority
function crc(b) { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; }
function png(w, h, rgba) { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw, { level: 9 })), ch('IEND', Buffer.alloc(0))]); }
function sample(px) { const W = NW * K, out = new Int16Array(NW * NH).fill(-1);
  for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) { const n = new Map(); let solid = 0;
    for (let j = 1; j < K; j += 2) for (let i = 1; i < K; i += 2) { const q = ((y * K + j) * W + x * K + i) * 4; if (px[q + 3] > 127) { solid++; const c = snap(px[q], px[q + 1], px[q + 2]); n.set(c, (n.get(c) || 0) + 1); } }
    if (solid < 12) continue; let best = -1, bn = -1; for (const [c, k] of n) { const v = k * (DETAIL.has(c) ? 1.5 : 1); if (v > bn) { bn = v; best = c; } } out[y * NW + x] = best; }
  const line = PAL.findIndex(p => p.join() === hex(C.line).join()), src = out.slice(), at = (x, y) => (x < 0 || y < 0 || x >= NW || y >= NH ? -1 : src[y * NW + x]);
  for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) { const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) < 0); if (src[y * NW + x] >= 0 && edge) out[y * NW + x] = line; }   // drawn on the figure's own rim, so nothing is cropped
  const rgba = new Uint8ClampedArray(NW * NH * 4); out.forEach((c, i) => { if (c >= 0) rgba.set([...PAL[c], 255], i * 4); }); return rgba; }

  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: NW * K, height: NH * K } }), keys = Object.keys(FRAMES), art = {}, sheets = [];
  for (const k of keys) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${NW * K}" height="${NH * K}" viewBox="0 0 ${NW} ${NH}" shape-rendering="crispEdges">${FRAMES[k]()}</svg>`;
    const data = await p.evaluate(async ([s, w, h]) => { const im = new Image(); im.src = 'data:image/svg+xml;base64,' + btoa(s); await im.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h).data; let o = ''; for (let i = 0; i < d.length; i += 32768) o += String.fromCharCode(...d.subarray(i, i + 32768)); return btoa(o); }, [svg, NW * K, NH * K]);
    const rgba = sample(Buffer.from(data, 'base64')); art[k] = 'data:image/png;base64,' + png(NW, NH, rgba).toString('base64'); sheets.push(rgba);
  }
  await b.close();
  fs.writeFileSync(path.join(ROOT, 'src/renderer/art-' + id + '.js'), '// ' + title + ': ' + NW + 'x' + NH + ' frames, generated by scripts/draw_' + id + '.js (do not edit by hand)\nwindow.' + id.toUpperCase() + '_ART = {\n' + keys.map(k => `  ${k}: "${art[k]}"`).join(',\n') + '\n};\n');
  const cols = 5, Z = 4, rows = Math.ceil(keys.length / cols), W = cols * NW * Z, H = rows * NH * Z, sh = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = Math.floor(y / (NH * Z)) * cols + Math.floor(x / (NW * Z)), i = ((Math.floor(y / Z) % NH) * NW + (Math.floor(x / Z) % NW)) * 4, s = sheets[f]; sh.set(s && s[i + 3] ? [s[i], s[i + 1], s[i + 2], 255] : [92, 104, 124, 255], (y * W + x) * 4); }
  fs.mkdirSync(path.join(ROOT, 'graphify-out'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'graphify-out/' + id + '-sheet.png'), png(W, H, sh)); console.log(keys.join(' '));
}
module.exports = { el, pa, ln, g, clip, drawBuddy };
