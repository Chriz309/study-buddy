'use strict';
// shared fixtures for the tests
const path = require('path');
const ROOT = path.join(__dirname, '..');
// SB_ENGINE lets you point the same tests at an older engine.js (e.g. the pre-fix one) to see them fail
const ENGINE_PATH = process.env.SB_ENGINE || path.join(ROOT, 'src', 'main', 'engine.js');

const disp = (id, x, y, w, h, taskbar = 40) => ({ id, bounds: { x, y, width: w, height: h }, workArea: { x, y, width: w, height: h - taskbar } });
const LAYOUTS = {
  single: [disp(1, 0, 0, 1920, 1080)],
  dual: [disp(1, 0, 0, 1920, 1080), disp(2, 1920, 0, 1920, 1080)],
  // second monitor smaller and offset downwards: leaves dead space above/below
  offset: [disp(1, 0, 0, 1920, 1080), disp(2, 1920, 400, 1280, 720)],
  // monitor to the left at negative coordinates, shorter than the primary
  leftNeg: [disp(1, 0, 0, 1920, 1080), disp(2, -1280, 200, 1280, 800)],
  // small gap between monitors
  gap: [disp(1, 0, 0, 1920, 1080), disp(2, 2100, 0, 1920, 1080)],
};

function freshEngine() {
  delete require.cache[require.resolve(ENGINE_PATH)];
  const E = require(ENGINE_PATH);
  // the module is a singleton: reset what the tests touch
  E.hooks = {}; E.script = null; E.dragging = false; E.parachute = false; E._chuteRolled = false; E._wrapping = false; E.target = null;
  E._wantClimb = E._peeking = false; E._climbStopY = null; E.ledge = null; E.recent = []; E.vel = { x: 0, y: 0 }; E.facing = 1;
  return E;
}

// run `ms` of 60fps ticks; calls probe(engine, t) after each tick
function run(E, ms, probe, start = 1000, step = 1000 / 60) {
  let now = start;
  for (let t = 0; t < ms; t += step) { now += step; E.tick(now); if (probe) probe(E, t); }
  return now;
}

// seeded RNG so a failing run is reproducible
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// minimal PNG reader for the generated sprite frames (8-bit, any colour type Pillow writes, no interlace) -> { w, h, data: RGBA }
function decodePng(buf) {
  const zlib = require('zlib'); let p = 8, w, h, type, pal, trns; const idat = [];
  while (p < buf.length) { const n = buf.readUInt32BE(p), k = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + n); p += 12 + n;
    if (k === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; if (d[8] !== 8 || d[12]) throw new Error('unsupported PNG'); }
    else if (k === 'PLTE') pal = d; else if (k === 'tRNS') trns = d; else if (k === 'IDAT') idat.push(d); }
  const bpp = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], raw = zlib.inflateSync(Buffer.concat(idat)), st = w * bpp, px = Buffer.alloc(st * h), data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, r = 0; y < h; y++) { const f = raw[r++]; for (let x = 0; x < st; x++) {
    const a = x >= bpp ? px[y * st + x - bpp] : 0, b = y ? px[(y - 1) * st + x] : 0, c = x >= bpp && y ? px[(y - 1) * st + x - bpp] : 0;
    const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
    px[y * st + x] = raw[r++] + (f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0); } }
  for (let i = 0; i < w * h; i++) { const q = i * bpp, v = type === 3 ? [pal[px[q] * 3], pal[px[q] * 3 + 1], pal[px[q] * 3 + 2], trns && px[q] < trns.length ? trns[px[q]] : 255]
    : type === 6 ? px.subarray(q, q + 4) : type === 2 ? [px[q], px[q + 1], px[q + 2], 255] : type === 4 ? [px[q], px[q], px[q], px[q + 1]] : [px[q], px[q], px[q], 255]; data.set(v, i * 4); }
  return { w, h, data };
}
function decodeArt(file, name) {
  const win = {}; new Function('window', require('fs').readFileSync(path.join(ROOT, 'src', 'renderer', file), 'utf8'))(win);
  return Object.fromEntries(Object.entries(win[name]).map(([k, v]) => [k, decodePng(Buffer.from(v.split(',')[1], 'base64'))]));
}

module.exports = { decodePng, decodeArt, ROOT, ENGINE_PATH, LAYOUTS, disp, freshEngine, run, rng };
