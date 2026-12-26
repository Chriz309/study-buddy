// Focus minutes per day, the daily goal and its bonus.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
const S = require('../src/main/study');
const SV = require('../src/shared/studyview');

// ---- history + daily goal ----
const block = (stats, day, minutes, goal = 100) => S.recordFocus(stats, { day, minutes, bonus: S.bonusFor(minutes), goal });
test('history: minutes add up per day, old stats are kept, and sessions still count', () => {
  const old = { total: 41, streak: 3, lastDay: '2026-06-09', today: 2, todayDay: '2026-06-09', sparks: 61500, somethingNewer: { a: 1 } };   // a 0.9.1 save has no `days`
  let r = block(old, '2026-06-10', 25); r = block(r.stats, '2026-06-10', 50);
  assert.deepEqual(r.stats.days, [{ day: '2026-06-10', min: 75 }]); assert.equal(r.reached, false);
  assert.equal(r.stats.total, 43); assert.equal(r.stats.streak, 4); assert.equal(r.stats.today, 2); assert.equal(r.stats.sparks, 61500 + 75 * 240); assert.deepEqual(r.stats.somethingNewer, { a: 1 });
  assert.equal(old.days, undefined, 'the input is not changed');
});
test('history keeps the newest 60 days, also across a clock that jumped far ahead for a moment', () => {
  let s = {}, day = '2026-01-01'; const next = (k) => { const [y, m, d] = k.split('-').map(Number); return S.dayKey(new Date(y, m - 1, d + 1, 12).getTime()); };
  for (let i = 0; i < 90; i++) { s = block(s, day, 25).stats; day = next(day); }
  assert.equal(s.days.length, S.HISTORY_DAYS); assert.equal(s.days[59].day, S.prevDay(day)); assert.equal(s.total, 90);
  s = block(s, '2031-01-01', 25).stats; s = block(s, day, 25).stats;
  assert.equal(s.days.length, 60); assert.equal(S.viewHistory(s, day, 100).days.filter(d => d.min).length, 7);
});
test('daily goal: 50 Sparks per goal minute, once, the moment the day reaches it; 0 turns it off', () => {
  let r = block({}, '2026-06-10', 50); assert.equal(r.reached, false); assert.equal(r.goalBonus, 0);
  r = block(r.stats, '2026-06-10', 50); assert.equal(r.reached, true); assert.equal(r.goalBonus, 5000); assert.equal(r.stats.sparks, 29000);
  r = block(r.stats, '2026-06-10', 50); assert.equal(r.reached, false); assert.equal(r.stats.sparks, 41000);
  r = block(r.stats, '2026-06-10', 50, 200); assert.equal(r.reached, false, 'a higher goal later that day does not pay again');
  r = block(r.stats, '2026-06-11', 120); assert.equal(r.reached, true, 'the next day pays again');
  assert.equal(block({}, '2026-06-10', 120, 0).reached, false);
});
test('daily goal: changing the clock never pays the same day twice', () => {
  let r = block({}, '2026-06-10', 100); assert.equal(r.reached, true);
  for (const [day, want] of [['2026-06-11', true], ['2026-06-10', false], ['2026-06-09', true], ['2026-06-11', false], ['2026-06-10', false], ['2026-06-09', false]]) { r = block(r.stats, day, 100); assert.equal(r.reached, want, day); }
  // even when 60 later days have pushed the paid day out of the history
  let s = r.stats; for (let i = 0; i < 60; i++) s = block(s, S.dayKey(new Date(2027, 0, 1 + i, 12).getTime()), 100).stats;
  assert.ok(!s.days.some(d => d.day === '2026-06-10')); assert.equal(block(s, '2026-06-10', 100).reached, false);
});
test('history survives a corrupt save', () => {
  for (const junk of [null, undefined, 'x', 7, [], { days: null }, { days: 'x' }, { days: { a: 1 } }, { days: [null, 1, 'x', [], { day: 5, min: 5 }, { day: '<b>', min: 5 }, { day: '2026-06-10' }, { day: '2026-06-10', min: -4 }, { day: '2026-06-10', min: 'x' }] }]) {
    const r = block(junk, '2026-06-10', 25); assert.deepEqual(r.stats.days, [{ day: '2026-06-10', min: 25 }], JSON.stringify(junk)); assert.equal(r.stats.total, 1);
    assert.equal(S.viewHistory(junk, '2026-06-10', 100).days.length, 7);
  }
  const two = S.cleanDays([{ day: '2026-06-10', min: 1e9 }, { day: '2026-06-10', min: 5, goal: true }, { day: '2026-06-01', min: 5, goal: 'yes' }]);
  assert.deepEqual(two, [{ day: '2026-06-01', min: 5 }, { day: '2026-06-10', min: 1440, goal: true }]);
});
test('viewHistory: seven days ending today, over a month end and a daylight saving change', () => {
  const v = S.viewHistory({ days: [{ day: '2026-02-27', min: 120 }, { day: '2026-03-02', min: 40.5, goal: true }, { day: '2026-02-01', min: 9 }, { day: '2030-01-01', min: 9 }] }, '2026-03-02', 100);
  assert.deepEqual(v.days.map(d => d.day), ['2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
  assert.deepEqual(v.days.map(d => d.label), ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Today']);
  assert.deepEqual(v.days.map(d => d.min), [0, 0, 0, 120, 0, 0, 40]); assert.deepEqual(v.days.map(d => d.hit), [false, false, false, true, false, false, false]);
  assert.equal(v.today, 40); assert.equal(v.reached, false); assert.equal(v.paid, true);
  assert.equal(S.viewHistory({ days: [{ day: '2026-03-02', min: 5 }] }, '2026-03-02', 0).reached, false);
});

test('daily goal: whole minutes from 0 to 960 pass the gate; a damaged setting is the default', () => {
  for (const g of [0, 5, 100, 960]) { assert.deepEqual(SV.parseCommand('goal', g), { action: 'goal', goal: g }); assert.equal(SV.goalOf({ studyGoal: g }), g); }
  for (const bad of [-1, 961, 1.5, NaN, Infinity, '100', null, undefined, {}, [], true]) { assert.equal(SV.parseCommand('goal', bad), null, String(bad)); assert.equal(SV.goalOf({ studyGoal: bad }), 100, String(bad)); }
  assert.equal(SV.goalOf(null), 100); assert.equal(require('../src/shared/catalog').DEFAULTS.settings.studyGoal, SV.GOAL.def);
  assert.ok(SV.allText().join(' ').includes(require('../src/main/study').GOAL_PAY + ' Sparks for every minute of your goal'));
});
function loadStore(dir) {
  const orig = Module._load;
  Module._load = function (req, ...a) { return req === 'electron' ? { app: { getPath: () => dir } } : orig.call(this, req, ...a); };
  try {
    delete require.cache[require.resolve('../src/main/store')];
    return require('../src/main/store');
  } finally { Module._load = orig; }
}

test('study: a 0.9.1 save (no history) keeps its stats, and the history survives a restart', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-study-')), S = require('../src/main/study');
  try {
    const old = { total: 12, streak: 2, lastDay: '2026-06-09', today: 1, todayDay: '2026-06-09', sparks: 18000 };
    fs.writeFileSync(path.join(dir, 'buddy-save.json'), JSON.stringify({ version: 6, sparks: 5, owned: ['blob'], active: 'blob', settings: {}, study: old }));
    const store = loadStore(dir); store.load(); assert.deepEqual(store.get().study, old); assert.equal(store.get().settings.studyGoal, 100);
    store.set({ study: S.recordFocus(store.get().study, { day: '2026-06-10', minutes: 50, bonus: 3000, goal: 50 }).stats }); store.saveNow();
    const again = loadStore(dir); again.load();
    assert.deepEqual(again.get().study.days, [{ day: '2026-06-10', min: 50, goal: true }]); assert.equal(again.get().study.total, 13); assert.equal(again.get().study.sparks, 23500);
    assert.equal(S.recordFocus(again.get().study, { day: '2026-06-10', minutes: 50, bonus: 3000, goal: 50 }).reached, false, 'a restart does not pay again');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the bonus grows with the goal, so a tiny goal is no shortcut; study pay does not count feed levels', () => {
  assert.deepEqual([0, 1, 100, 200, 960].map(S.goalBonusFor), [0, 50, 5000, 10000, 10000]); assert.equal(S.recordFocus({}, { day: '2026-06-10', minutes: 5, bonus: 0, goal: 1 }).goalBonus, 50);
  const main = require('fs').readFileSync(require('path').join(__dirname, '../src/main/main.js'), 'utf8');
  assert.ok(/rate: unfedRate/.test(main) && /unfedRate = \(\) => economy_\.sparkRate\(store\.get\(\)\.owned, null\)/.test(main));
  assert.ok(/if \(name && !store\.get\(\)\.settings\.reduceMotion/.test(main), 'no big antic after a block with Reduce motion on');
});

test('history knows the best day, and durations read well', () => {
  const days = [{ day: '2026-04-20', min: 130.5 }, { day: '2026-06-09', min: 40 }, { day: '2026-06-10', min: 25 }]; const h = S.viewHistory({ days }, '2026-06-10', 100);
  assert.equal(h.best, 130); assert.equal(h.today, 25); assert.equal(S.viewHistory({}, '2026-06-10', 100).best, 0);
  assert.deepEqual([0, 1, 59.9, 60, 130, 600].map(SV.dur), ['0 min', '1 min', '59 min', '1 h', '2 h 10 min', '10 h']);
});

test('chime: three sounds, quiet, never two on top of each other, no sound device is no problem', () => {
  const C = require('../src/renderer/chime'), log = [], param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime: (v) => log.push(v) });
  const ctx = { currentTime: 0, destination: {}, createOscillator: () => ({ frequency: {}, connect() {}, start() {}, stop() {} }), createGain: () => ({ gain: param(), connect() {} }) };
  assert.deepEqual(Object.keys(C.NOTES), ['focus', 'break', 'goal']); C._reset();
  assert.equal(C.play('focus', () => ctx, 1000), true); assert.ok(log.length && Math.max(...log) <= 0.12); assert.equal(C.play('break', () => ctx, 1800), false, 'too soon'); assert.equal(C.play('goal', () => ctx, 9000), true);
  for (const k of ['nope', 'constructor', undefined]) assert.equal(C.play(k, () => ctx, 99000), false);
  C._reset(); assert.equal(C.play('focus', () => { throw new Error('no device'); }, 1000), false);
  const main = require('fs').readFileSync(require('path').join(__dirname, '../src/main/main.js'), 'utf8'), html = require('fs').readFileSync(require('path').join(__dirname, '../src/renderer/index.html'), 'utf8');
  assert.ok(/if \(store\.get\(\)\.settings\.sound\) petEventOut\('chime'/.test(main)); assert.ok(html.indexOf('chime.js') > 0 && html.indexOf('chime.js') < html.indexOf('src="app.js"')); assert.equal(require('../src/shared/catalog').DEFAULTS.settings.sound, false, 'off until you want it');
});
test('chime: the sound device is let go after the last note, so the PC can go to sleep', () => {
  const C = require('../src/renderer/chime'), param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} }); let osc = [], off = 0, on = 0;
  const ctx = { currentTime: 0, state: 'suspended', resume() { on++; }, suspend() { off++; }, createGain: () => ({ gain: param(), connect() {} }), createOscillator: () => { const o = { frequency: {}, connect() {}, start() {}, stop() {} }; osc.push(o); return o; } };
  C._reset(); assert.equal(C.play('focus', () => ctx, 10000), true); assert.equal(on, 1); const first = osc; osc = [];
  first.slice(1).forEach(o => o.onended()); assert.equal(off, 0, 'one note still sounds');
  assert.equal(C.play('break', () => ctx, 20000), true); first[0].onended(); assert.equal(off, 0, 'a newer chime is playing'); osc.forEach(o => o.onended()); assert.equal(off, 1); C._reset();
});
