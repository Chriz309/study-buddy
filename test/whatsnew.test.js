'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
const W = require('../src/shared/whatsnew'), cat = require('../src/shared/catalog');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('the news: short, plain, and the buddies it names exist', () => {
  assert.ok(W.NEWS.items.length <= 6); for (const [t, d] of W.NEWS.items) assert.ok(t.length <= 30 && d.length <= 130 && !/[\u2013\u2014]/.test(t + d), t);
  const names = /^(.*) are waiting/.exec(W.NEWS.items[0][1])[1].split(/, | and /); assert.equal(names.length, 9); for (const n of names) assert.ok(cat.CHARACTERS.some(c => c.name === n), n);
});
test('the card stays until it is dismissed, the hint comes once and not with speech off', () => {
  assert.equal(W.unread({}), true); assert.equal(W.unread({ newsSeen: '0.9' }), true); assert.equal(W.unread({ newsSeen: W.NEWS.id }), false); assert.equal(W.unread(null), false);
  assert.equal(W.wantsHint({}), true); assert.equal(W.wantsHint({ newsTold: W.NEWS.id }), false); assert.equal(W.wantsHint({ newsSeen: W.NEWS.id }), false); assert.equal(W.wantsHint({ settings: { speech: false } }), false);
});
test('a new user has no news, someone who updates has', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-news-')), load = Module._load; Module._load = function (r, ...a) { return r === 'electron' ? { app: { getPath: () => dir } } : load.call(this, r, ...a); };
  const fresh = () => { delete require.cache[require.resolve('../src/main/store')]; const s = require('../src/main/store'); s.load(); return s; };
  try {
    assert.equal(W.unread(fresh().get()), false);
    fs.writeFileSync(path.join(dir, 'buddy-save.json'), JSON.stringify({ version: 6, sparks: 5, owned: ['blob', 'cat'], active: 'cat', settings: {} })); const s = fresh(); assert.equal(W.unread(s.get()), true); assert.equal(s.get().sparks, 5);
    s.set({ newsSeen: W.NEWS.id }); s.saveNow(); assert.equal(W.unread(fresh().get()), false, 'remembered');
  } finally { Module._load = load; delete require.cache[require.resolve('../src/main/store')]; fs.rmSync(dir, { recursive: true, force: true }); }
});
test('wiring: the hint replaces the shop tip, the card can be dismissed', () => {
  const main = read('src/main/main.js'), page = read('src/settings/settings.js'); assert.ok(main.includes("kind: 'news', force: true") && main.includes("ipcMain.handle('news:seen'")); assert.ok(read('src/main/preload.js').includes("invoke('news:seen')"));
  assert.ok(/paintNews\(\);/.test(page) && page.includes('window.buddy.newsSeen()'));
});
test('the release page has the same news in words, without dashes', () => {
  const md = read('docs/releases/0.10.0.md'); assert.ok(!/[\u2013\u2014]/.test(md)); for (const n of ['Maple', 'Hoot', 'Ember', 'Pebble', 'Dune', 'Squiggle', 'Biscuit', 'Cog', 'Moss']) assert.ok(md.includes(n), n);
  assert.ok(read('.github/workflows/build.yml').includes('docs/releases/${V#v}.md'));
});
