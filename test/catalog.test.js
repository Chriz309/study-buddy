'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const cat = require('../src/shared/catalog');
const devrun = require('../src/main/devrun');
const { ROOT } = require('./helpers');

test('Captain Cram is a real tier-2 unique character priced above the rest', () => {
  const h = cat.characterById('hero');
  assert.ok(h && h.implemented && h.tier === 2 && h.rarity === 'unique' && h.move === 'walk' && h.gait === 'step');
  assert.ok(h.cost > cat.characterById('cat').cost && h.name === 'Captain Cram');
  assert.ok(cat.RARITIES[h.rarity]);
});

test('Merlo is a legendary tier-3 walker in the gumball pool at legendary weight', () => {
  const w = cat.characterById('wizard');
  assert.ok(w && w.implemented && w.name === 'Merlo' && w.tier === 3 && w.rarity === 'legendary' && w.move === 'walk' && w.gait === 'step' && w.cost === 3000 && w.personality === 'wise');
  assert.ok(/portal/i.test(w.blurb) && /potion/i.test(w.blurb) && /fireball/i.test(w.blurb) && !/[–—]/.test(w.blurb));
  assert.ok(cat.rollPool(['blob']).some(c => c.id === 'wizard'));
  assert.equal(cat.RARITIES.legendary.weight, Math.min(...Object.values(cat.RARITIES).map(r => r.weight)));
});

test('gumball: every unowned buddy is in the pool from the first crank, any tier', () => {
  const ids = (o) => cat.rollPool(o).map(c => c.id).sort();
  assert.deepEqual(ids(['blob']), ['capybara', 'cat', 'dragon', 'fox', 'ghost', 'hero', 'octopus', 'owl', 'panda', 'penguin', 'robot', 'spider', 'wizard']);
  assert.deepEqual(ids(['blob', 'ghost']), ['capybara', 'cat', 'dragon', 'fox', 'hero', 'octopus', 'owl', 'panda', 'penguin', 'robot', 'spider', 'wizard']);
  assert.deepEqual(ids(['blob', 'capybara', 'cat', 'dragon', 'fox', 'ghost', 'hero', 'octopus', 'owl', 'panda', 'penguin', 'robot', 'spider', 'wizard']), []);
  assert.deepEqual(cat.lockedIds(['blob']), []);
});

test('every buddy has a known rarity', () => {
  for (const c of cat.CHARACTERS) { assert.ok(cat.RARITIES[c.rarity], c.id + ' rarity ' + c.rarity); }
});

test('gumball: picks are rarity-weighted, the unique hero can come out of the first crank but less often', () => {
  const pool = cat.rollPool(['blob']); const n = { ghost: 0, cat: 0, hero: 0, owl: 0, dragon: 0, penguin: 0, fox: 0, octopus: 0, spider: 0, capybara: 0, robot: 0, panda: 0, wizard: 0 };
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 20000; i++) n[cat.pickWeighted(pool, rand).id]++;
  const w = (id) => cat.RARITIES[cat.characterById(id).rarity].weight, sum = pool.reduce((a, c) => a + w(c.id), 0), rolls = Object.values(n).reduce((a, b) => a + b, 0);
  assert.ok(n.hero > rolls * w('hero') / sum * 0.8, 'hero shows up as often as its rarity says');   // a share, not a fixed count: every new buddy makes the others a little rarer
  assert.ok(n.hero < n.cat, 'but less often than an uncommon one');
  for (const id of Object.keys(n)) assert.ok(Math.abs(n[id] / rolls - w(id) / sum) < 0.015, id + ' should match its rarity: ' + JSON.stringify(n));
  assert.equal(cat.pickWeighted(pool, () => 0).id, pool[0].id); assert.equal(cat.pickWeighted(pool, () => 0.999999).id, pool[pool.length - 1].id);
});

test('defaults: antics on, desktop mischief on, version 6', () => { assert.equal(cat.DEFAULTS.settings.antics, true); assert.equal(cat.DEFAULTS.settings.deskMischief, true); assert.equal(cat.DEFAULTS.version, 6); });

// store.js needs Electron's `app`: stub it and point userData at a temp dir
function loadStoreWith(saveObj) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-test-'));
  if (saveObj !== undefined) fs.writeFileSync(path.join(dir, 'buddy-save.json'), typeof saveObj === 'string' ? saveObj : JSON.stringify(saveObj));
  const orig = Module._load;
  Module._load = function (req, ...a) { return req === 'electron' ? { app: { getPath: () => dir } } : orig.call(this, req, ...a); };
  try {
    const p = require.resolve('../src/main/store.js'); delete require.cache[p];
    const store = require(p); const st = store.load();
    return { store, st, dir };
  } finally { Module._load = orig; }
}

test('migration: an existing v4 save loads unchanged (owned, active, names, sparks, settings) and gains the new defaults', () => {
  const old = { version: 4, sparks: 12345.5, active: 'cat', owned: ['blob', 'ghost', 'cat'], levels: { cat: 3 }, names: { cat: 'Mittens' }, colors: { cat: 'grey' },
    settings: { size: 110, speed: 1.4, personality: 'hyper', mischief: 60, startOnBoot: false, stayPut: true, reduceMotion: true } };
  const { st, dir } = loadStoreWith(old);
  try {
    assert.equal(st.version, 6);
    assert.deepEqual(st.owned, ['blob', 'ghost', 'cat']); assert.equal(st.active, 'cat'); assert.equal(st.sparks, 12345.5);
    assert.deepEqual(st.names, { cat: 'Mittens' }); assert.deepEqual(st.levels, { cat: 3 }); assert.deepEqual(st.colors, { cat: 'grey' });
    assert.equal(st.settings.size, 110); assert.equal(st.settings.speed, 1.4); assert.equal(st.settings.startOnBoot, false); assert.equal(st.settings.stayPut, true);
    assert.equal(st.settings.antics, true, 'new setting defaults on');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('migration: a save that names an unknown/unowned active buddy falls back to Blob; corrupt or missing saves give defaults', () => {
  let r = loadStoreWith({ version: 5, owned: ['blob'], active: 'mystery', settings: {} });
  try { assert.equal(r.st.active, 'blob'); } finally { fs.rmSync(r.dir, { recursive: true, force: true }); }
  r = loadStoreWith('{ not json');
  try { assert.deepEqual(r.st.owned, ['blob']); assert.equal(r.st.version, 6); } finally { fs.rmSync(r.dir, { recursive: true, force: true }); }
  r = loadStoreWith(undefined);
  try { assert.equal(r.st.settings.antics, true); } finally { fs.rmSync(r.dir, { recursive: true, force: true }); }
});

test('devrun.parse', () => {
  assert.deepEqual(devrun.parse('unlock:hero@1500; chase@3000;flick:2500,-2500@500;bogus;quit@9000'), [
    { cmd: 'flick', arg: '2500,-2500', at: 500 }, { cmd: 'unlock', arg: 'hero', at: 1500 }, { cmd: 'chase', arg: '', at: 3000 }, { cmd: 'quit', arg: '', at: 9000 }]);
  assert.deepEqual(devrun.parse(''), []);
});

test('hero art: all frames the renderer asks for exist as 40x40 PNGs', () => {
  const sandbox = { window: {} };
  new Function('window', fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'art-hero.js'), 'utf8'))(sandbox.window);
  const art = sandbox.window.HERO_ART;
  const need = ['idle', 'idle2', 'idle_blink', 'idle2_blink', 'walk1', 'walk2', 'walk3', 'walk4', 'fly', 'flex', 'land', 'happy', 'sleep'];
  for (const k of need) {
    assert.ok(art[k], 'frame ' + k);
    const buf = Buffer.from(art[k].replace(/^data:image\/png;base64,/, ''), 'base64');
    assert.equal(buf.readUInt32BE(16), 40); assert.equal(buf.readUInt32BE(20), 40);
    assert.equal(buf.subarray(1, 4).toString(), 'PNG');
  }
});

test('renderer wiring: every state the engine/scripts emit has a pose for both antic characters', () => {
  const app = fs.readFileSync(path.join(ROOT, 'src', 'renderer', 'app.js'), 'utf8');
  for (const st of ['run', 'pounce', 'happy', 'fly', 'dive', 'flex', 'land', 'crouch']) assert.ok(new RegExp("case '" + st + "'").test(app), 'poseFor handles ' + st);
});

test('sizeFor: Blob reads one size step smaller (its M is the old S), others unchanged', () => {
  const { sizeFor } = require('../src/shared/catalog');
  assert.ok(Math.abs(sizeFor('blob', 110) - 72) <= 2, String(sizeFor('blob', 110)));
  assert.equal(sizeFor('cat', 110), 110); assert.equal(sizeFor('wizard', 72), 72); assert.equal(sizeFor('nope', 50), 50);
});

test('crank price: a whole number for every collection, never cheaper with more buddies, never above the ceiling or the 0.9.1 price', () => {
  const ids = cat.IMPLEMENTED_IDS; let last = 0;
  for (let n = 0; n <= ids.length; n++) { const p = cat.gumballPrice(ids.slice(0, n)); assert.ok(Number.isInteger(p) && p > 0, n + ': ' + p); assert.ok(p >= last && p <= cat.GUMBALL_MAX && p <= 300000 * 1.6 ** Math.max(0, n - 1)); last = p; }
  assert.equal(cat.gumballPrice(['blob']), cat.GUMBALL_COST); assert.equal(cat.gumballPrice(['blob', 'cat']), 180000); assert.equal(cat.gumballPrice(['blob', 'gone', 'cat']), 180000); assert.equal(cat.gumballPrice(null), cat.GUMBALL_COST);
});

test('main.js only takes names from the catalogue that exist there (a missing one is silently undefined)', () => {
  const m = require('fs').readFileSync(require('path').join(__dirname, '../src/main/main.js'), 'utf8'), names = /const \{([^}]*)\} = require\('\.\.\/shared\/catalog'\)/.exec(m)[1].split(',').map(s => s.split(':')[0].trim()).filter(Boolean);
  assert.ok(names.length > 5); for (const n of names) assert.notEqual(cat[n], undefined, n);
});
