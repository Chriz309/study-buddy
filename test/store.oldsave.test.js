'use strict';
// The first start of another version keeps the save as the old version left it.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
function withStore(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-old-')), load = Module._load; let v = '1.0.0';
  Module._load = function (r, ...a) { return r === 'electron' ? { app: { getPath: () => dir, getVersion: () => v } } : load.call(this, r, ...a); };
  const start = (ver) => { v = ver; delete require.cache[require.resolve('../src/main/store')]; const s = require('../src/main/store'); s.load(); s.saveNow(); return s; };
  const olds = () => fs.readdirSync(dir).filter(f => f.includes('.from-')).sort();
  try { fn({ dir, start, olds, file: path.join(dir, 'buddy-save.json') }); } finally { Module._load = load; delete require.cache[require.resolve('../src/main/store')]; fs.rmSync(dir, { recursive: true, force: true }); }
}
test('an update keeps the old save byte for byte, once', () => withStore(({ dir, start, olds, file }) => {
  const raw = JSON.stringify({ version: 6, sparks: 77, owned: ['blob', 'cat'], active: 'cat', settings: {} }); fs.writeFileSync(file, raw);
  start('1.0.0'); assert.deepEqual(olds(), ['buddy-save.from-0.9.json']); assert.equal(fs.readFileSync(path.join(dir, olds()[0]), 'utf8'), raw);
  const s = start('1.0.0'); s.set({ sparks: 90 }); s.saveNow(); start('1.0.0'); assert.deepEqual(olds(), ['buddy-save.from-0.9.json'], 'same version: no more copies'); assert.equal(fs.readFileSync(path.join(dir, olds()[0]), 'utf8'), raw);
}));
test('only the newest three are kept, a new user gets none, and an odd version name stays inside the folder', () => withStore(({ dir, start, olds, file }) => {
  start('1.0.0'); assert.deepEqual(olds(), []);
  let t = Date.now() / 1000 - 1000; for (const v of ['1.1.0', '1.2.0', '1.3.0', '1.4.0']) { start(v); for (const f of olds()) if (f.includes(`from-1.${Number(v[2]) - 1}`)) fs.utimesSync(path.join(dir, f), t, t += 10); }
  assert.deepEqual(olds(), ['buddy-save.from-1.1.0.json', 'buddy-save.from-1.2.0.json', 'buddy-save.from-1.3.0.json']);
  const s = JSON.parse(fs.readFileSync(file)); s.savedBy = '../../x'; fs.writeFileSync(file, JSON.stringify(s)); start('1.5.0'); assert.ok(olds().includes('buddy-save.from-....x.json')); assert.ok(!fs.existsSync(path.join(dir, '../../x.json')));
}));
test('a save that cannot be read is no reason to fail, and nothing is copied', () => withStore(({ start, olds, file }) => { fs.writeFileSync(file, '{broken'); assert.equal(start('1.0.0').get().active, 'blob'); assert.deepEqual(olds(), []); }));
test('Moss the frog left the app: his owner gets one crank back, once, and a frog in front becomes Blob', () => withStore(({ start, file }) => {
  const { gumballPrice } = require('../src/shared/catalog');
  fs.writeFileSync(file, JSON.stringify({ version: 6, sparks: 500, owned: ['blob', 'frog', 'cat'], active: 'frog', levels: { frog: 3 }, settings: { showAll: true, hideBuddies: ['frog'] } }));
  const a = start('1.0.0').get(); assert.deepEqual(a.owned, ['blob', 'cat']); assert.equal(a.active, 'blob'); assert.equal(a.sparks, 500 + gumballPrice(['blob', 'cat']));
  const b = start('1.0.0').get(); assert.equal(b.sparks, a.sparks, 'paid once'); assert.deepEqual(b.owned, ['blob', 'cat']);
}));
