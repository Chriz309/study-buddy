'use strict';
// Regression: settings changed from the UI (settings:patch -> store.set) really reach buddy-save.json: the Mischief slider and
// Desktop mischief frequency survive a restart, and the throttled write lands within ~1 s.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');

function loadStore(dir) {
  const orig = Module._load;
  Module._load = function (req, ...a) { return req === 'electron' ? { app: { getPath: () => dir } } : orig.call(this, req, ...a); };
  try {
    delete require.cache[require.resolve('../src/main/store')];
    return require('../src/main/store');
  } finally { Module._load = orig; }
}

test('settings patches (mischief slider, desktop mischief frequency) are written to disk and reload', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-store-'));
  try {
    const store = loadStore(dir); store.load();
    assert.equal(store.get().settings.deskMischiefFreq, 'normal'); assert.equal(store.get().settings.mischief, 25);
    store.set({ settings: { mischief: 100 } }); store.set({ settings: { deskMischiefFreq: 'chaos' } });
    store.tick({ sparks: 12.5 });   // the 1 s sparks tick runs alongside
    await new Promise(r => setTimeout(r, 1300));   // the throttled write (SAVE_DELAY 1 s) must have happened without saveNow()
    const onDisk = JSON.parse(fs.readFileSync(path.join(dir, 'buddy-save.json'), 'utf8'));
    assert.equal(onDisk.settings.mischief, 100); assert.equal(onDisk.settings.deskMischiefFreq, 'chaos');
    const again = loadStore(dir); again.load();
    assert.equal(again.get().settings.mischief, 100); assert.equal(again.get().settings.deskMischiefFreq, 'chaos');
    assert.equal(again.get().settings.antics, true, 'untouched settings keep their defaults');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// migration -> v6 (0.7.1): desktop mischief is ON by default. Saves from before that have deskMischief null ("never chosen"): switch it on once.
// An explicit false (the user turned it off, or used "Stop mischief") must stay off.
function saveWith(dir, version, deskMischief) {
  const settings = deskMischief === undefined ? {} : { deskMischief };
  fs.writeFileSync(path.join(dir, 'buddy-save.json'), JSON.stringify({ version, sparks: 5, owned: ['blob'], active: 'blob', settings }));
}
test('migration v6: deskMischief null/missing -> true, explicit false stays false, explicit true stays true', () => {
  for (const [saved, want] of [[null, true], [undefined, true], [false, false], [true, true]]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-mig-'));
    try {
      saveWith(dir, 5, saved);
      const store = loadStore(dir); store.load();
      assert.equal(store.get().settings.deskMischief, want, 'saved ' + saved);
      assert.equal(store.get().version, 6);
      store.saveNow();
      const again = loadStore(dir); again.load();
      assert.equal(again.get().settings.deskMischief, want, 'after a second load, saved ' + saved);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
});
test('migration v6 runs once: a v6 save with null is left alone (and a later explicit false is never re-enabled)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-mig-'));
  try {
    saveWith(dir, 6, false);
    const store = loadStore(dir); store.load();
    assert.equal(store.get().settings.deskMischief, false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('a fresh install has desktop mischief on', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-mig-'));
  try { const store = loadStore(dir); store.load(); assert.equal(store.get().settings.deskMischief, true); assert.equal(store.get().version, 6); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('idle Sparks do not write the save every second; the next real change, or quitting, still saves them', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-store-'));
  try {
    const store = loadStore(dir); store.load(); const file = path.join(dir, 'buddy-save.json'); let writes = 0;
    store.setErrorHook(() => {}); const rename = fs.renameSync; fs.renameSync = (...a) => { writes++; return rename(...a); };
    try {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      for (let s = 1; s <= 120; s++) { store.tick({ sparks: s }); t.mock.timers.tick(1000); }
      assert.ok(writes >= 2 && writes <= 3, 'two minutes of ticks wrote ' + writes + ' times'); assert.equal(store.get().sparks, 120, 'memory is always current');
      store.tick({ sparks: 121 }); store.set({ active: 'blob' }); t.mock.timers.tick(1000); assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).sparks, 121, 'a real change saves within a second');
      store.tick({ sparks: 122 }); store.saveNow(); assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).sparks, 122, 'quit saves at once');
      const w = writes; t.mock.timers.tick(200000); assert.equal(writes, w, 'nothing pending after that');
    } finally { fs.renameSync = rename; t.mock.timers.reset(); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
