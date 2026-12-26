'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const B = require('../src/main/badges'), study = require('../src/main/study');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ALL = 12;
const save = (st, owned = ['blob']) => ({ sparks: 0, owned, study: st });

test('the list is sound: unique ids and names, rewards rise with the work, no dashes', () => {
  assert.equal(new Set(B.BADGES.map(b => b.id)).size, B.BADGES.length); assert.equal(new Set(B.BADGES.map(b => b.name)).size, B.BADGES.length);
  for (const b of B.BADGES) { assert.ok(b.pay > 0 && b.text && !/[\u2013\u2014]/.test(b.name + b.text), b.id); const next = B.BADGES.find(o => o.of === b.of && o.need > b.need); if (next) assert.ok(next.pay > b.pay, b.id); }
});
test('each badge comes exactly at its number, is paid once and stays', () => {
  assert.deepEqual(B.check(save({}), ALL).fresh, []); assert.deepEqual(B.check(save({ total: 9 }), ALL).ids, ['block1']); assert.deepEqual(B.check(save({ total: 10 }), ALL).ids, ['block1', 'block10']);
  const r = B.check(save({ total: 10, streak: 3, badges: ['block1'] }), ALL); assert.deepEqual(r.fresh.map(b => b.id), ['block10', 'streak3']); assert.equal(r.sparks, 6000);
  const after = save({ total: 11, streak: 1, badges: r.ids }); assert.equal(B.check(after, ALL).fresh.length, 0, 'a streak that ended keeps its badge, nothing is paid twice'); assert.equal(B.view(after, ALL).list.find(b => b.id === 'streak3').now, 3);
});
test('day, goal and buddy badges', () => {
  const days = Array.from({ length: 10 }, (_, i) => ({ day: '2026-11-' + String(i + 1).padStart(2, '0'), min: i ? 30 : 120, goal: true }));
  assert.deepEqual(B.check(save({ days: days.slice(0, 1) }), ALL).ids, ['day120', 'goal1']); assert.ok(B.check(save({ days }), ALL).ids.includes('goal10'));
  const own = Array.from({ length: ALL }, (_, i) => 'b' + i); assert.deepEqual(B.check(save({}, own.slice(1)), ALL).ids, ['buddy3']); assert.deepEqual(B.check(save({}, own), ALL).ids, ['buddy3', 'buddyAll']); assert.equal(B.check(save({}, ['a', 'a', 'a']), ALL).fresh.length, 0);
});
test('a finished block carries the badges along', () => {
  const r = study.recordFocus({ total: 1, badges: ['block1'] }, { day: '2026-12-26', minutes: 25, bonus: 100, goal: 0 }); assert.deepEqual(r.stats.badges, ['block1']);
});
test('a broken streak starts again on the page', () => {
  const s = save({ total: 5, streak: 5, lastDay: '2026-12-20', badges: ['block1', 'streak3'] }), now = (day) => B.view(s, ALL, day).list.find(b => b.id === 'streak7').now;
  assert.equal(now('2026-12-20'), 5); assert.equal(now('2026-12-21'), 5); assert.equal(now('2026-12-22'), 0);
});
test('damaged saves neither crash nor pay', () => {
  for (const s of [null, {}, { study: null }, { study: 5, owned: 7 }, { study: { total: 'many', streak: NaN, days: 'x', badges: 'block1' } }, { study: { total: -5, badges: [null, 'nope', '__proto__'] } }]) { const r = B.check(s || {}, ALL); assert.deepEqual([r.fresh.length, r.ids.length, r.sparks], [0, 0, 0]); assert.equal(B.view(s || {}, ALL).done, 0); }
});
test('what the buddy shows', () => {
  assert.equal(B.cheer(B.check(save({ total: 1 }), ALL)), 'Badge: First step! +1,000 ⚡'); assert.equal(B.cheer(B.check(save({ total: 10 }), ALL)), '2 badges! +4,000 ⚡');
});
test('wiring: paid together with saving them, checked after a block, a crank and at the start', () => {
  const main = read('src/main/main.js'), page = read('src/settings/study.js');
  assert.ok(/store\.set\(\{ sparks: [^\n]*r\.sparks[^\n]*badges: r\.ids/.test(main)); assert.ok(main.includes('awardBadges(r.reached ? 3200 : 1700)') && main.includes('awardBadges(7000)') && main.includes('setTimeout(awardBadges, 10000)'));
  assert.ok(page.includes('view.badges') && page.includes('id="stBdList"'));
});
