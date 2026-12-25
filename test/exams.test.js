// Exam countdown: the list, its labels, the request gate and the buddy's friendly word.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const X = require('../src/main/exams');
const SV = require('../src/shared/studyview');
const { ROOT } = require('./helpers');

const T = '2026-06-10';
const add = (raw, name, date, today = T) => X.change(raw, SV.parseCommand('examAdd', undefined, { name, date }), today);
const names = (raw, today = T) => X.view(raw, today).list.map(x => x.name);

test('the list is sorted by date and says today / tomorrow / in n days', () => {
  let l = []; for (const [n, d] of [['Physics', '2026-06-22'], ['Maths', '2026-06-10'], ['Chem', '2026-06-11'], ['Law', '2027-01-04']]) l = add(l, n, d).exams;
  const v = X.view(l, T).list; assert.deepEqual(v.map(x => [x.name, x.label]), [['Maths', 'today'], ['Chem', 'tomorrow'], ['Physics', 'in 12 days'], ['Law', 'in 208 days']]);
  assert.equal(v[2].day, 'Mon 22 Jun 2026'); assert.equal(new Set(v.map(x => x.id)).size, 4);
});
test('counting days is right over a daylight saving change, a leap day and the new year', () => {
  assert.equal(X.daysUntil('2026-03-30', '2026-03-28'), 2); assert.equal(X.daysUntil('2026-10-26', '2026-10-24'), 2);
  assert.equal(X.daysUntil('2028-03-01', '2028-02-28'), 2); assert.equal(X.daysUntil('2027-01-01', '2026-12-31'), 1);
});
test('an exam stays greyed out for one day, then it is gone', () => {
  const l = add([], 'Maths', T).exams;
  const y = X.view(l, '2026-06-11').list; assert.equal(y.length, 1); assert.equal(y[0].past, true); assert.equal(y[0].label, 'yesterday');
  assert.equal(X.view(l, '2026-06-12').list.length, 0);
  assert.deepEqual(X.change(l, { action: 'examAdd', name: 'New', date: '2026-07-01' }, '2026-06-12').exams.map(x => x.name), ['New'], 'the next change drops it from the save');
});
test('a clock that is wrong for a moment hides exams but does not delete them', () => {
  const l = add([], 'Maths', '2026-06-20').exams; assert.deepEqual(names(l, '2031-01-01'), []); assert.deepEqual(names(l, T), ['Maths']);
});
test('add, edit and remove: limits and reasons', () => {
  let l = []; for (let i = 0; i < 8; i++) l = add(l, 'E' + i, '2026-07-0' + (i + 1)).exams;
  assert.equal(X.view(l, T).full, true); assert.equal(add(l, 'Nine', '2026-07-09').reason, 'full');
  const id = X.view(l, T).list[2].id;
  const e = X.change(l, SV.parseCommand('examEdit', id, { name: 'Moved', date: '2026-06-12' }), T); assert.equal(e.ok, true); assert.equal(e.exams.length, 8); assert.equal(e.exams[0].name, 'Moved'); assert.equal(e.exams[0].id, id);
  const r = X.change(e.exams, SV.parseCommand('examRemove', id), T); assert.equal(r.exams.length, 7); assert.equal(X.change(r.exams, SV.parseCommand('examRemove', id), T).reason, 'gone');
  assert.equal(X.change(r.exams, SV.parseCommand('examEdit', 'e999', { name: 'x', date: '2026-07-01' }), T).reason, 'gone');
  assert.equal(add([], 'Old', '2026-06-09').reason, 'past'); assert.equal(X.change(l, SV.parseCommand('examEdit', id, { name: 'x', date: '2026-06-01' }), T).reason, 'past');
  const y = add([], 'Maths', T).exams; assert.equal(X.change(y, SV.parseCommand('examEdit', y[0].id, { name: 'Maths 1', date: T }), '2026-06-11').ok, true, 'yesterday\'s exam can be renamed');
});
test('the gate: names are one clean line of at most 40 characters, dates are real days, ids are ours', () => {
  const p = (name, date) => SV.parseCommand('examAdd', undefined, { name, date });
  assert.deepEqual(p('  Maths \n paper\t1 ', '2026-06-20'), { action: 'examAdd', name: 'Maths paper 1', date: '2026-06-20' });
  assert.equal(p('x'.repeat(100), '2026-06-20').name.length, 40); assert.equal(Array.from(p('\u{1F4DA}'.repeat(60), '2026-06-20').name).length, 40);
  assert.equal(p('a\u202Eb\u0000c', '2026-06-20').name, 'a b c'); assert.equal(p('<img src=x onerror=alert(1)>', '2026-06-20').name, '<img src=x onerror=alert(1)>', 'kept as plain text; the page never uses it as HTML');
  for (const n of ['', '   ', '\u200e', null, 5, {}, ['a']]) assert.equal(p(n, '2026-06-20'), null, String(n));
  for (const d of ['2026-02-30', '2026-13-01', '1999-01-01', '2101-01-01', '0202-06-01', '2026-6-1', '20-06-2026', '', null, 20260620, '2026-06-20T00:00']) assert.equal(p('x', d), null, String(d));
  for (const id of ['', 'e', '1', 'e1x', 'E1', '__proto__', 'constructor', null, 1, {}, 'e12345678901']) { assert.equal(SV.parseCommand('examRemove', id), null); assert.equal(SV.parseCommand('examEdit', id, { name: 'x', date: '2026-06-20' }), null); }
  for (const bad of [null, undefined, 'x', []]) assert.equal(SV.parseCommand('examAdd', undefined, bad), null);
});
test('a corrupt save gives a clean list', () => {
  for (const junk of [null, undefined, 'x', 5, {}, [null, 1, 'x', [], {}, { name: 'x' }, { name: 5, date: T }, { name: 'x', date: 'soon' }]]) { assert.deepEqual(X.view(junk, T).list, []); assert.equal(X.nearest(junk, T), null); assert.equal(add(junk, 'A', T).exams.length, 1); }
  const l = X.clean([{ id: 'e1', name: 'A', date: '2026-07-01' }, { id: 'e1', name: 'B', date: '2026-07-02' }, { id: '<b>', name: 'C', date: '2026-07-03', extra: 1 }]);
  assert.equal(new Set(l.map(x => x.id)).size, 3); assert.deepEqual(Object.keys(l[2]), ['id', 'name', 'date']);
  assert.equal(X.view(Array.from({ length: 50 }, (_, i) => ({ id: 'e' + i, name: 'n' + i, date: '2026-07-01' })), T).list.length, 8);
});
test('the buddy talks about the nearest exam of the next 14 days, never about a past one', () => {
  const l = [{ id: 'e1', name: 'Past', date: '2026-06-09' }, { id: 'e2', name: 'Far', date: '2026-06-25' }, { id: 'e3', name: 'Near', date: '2026-06-24' }];
  assert.equal(X.nearest(l, T).name, 'Near'); assert.equal(X.nearest(l.slice(0, 2), T), null); assert.equal(X.nearest([], T), null);
  assert.deepEqual(X.talk({ name: 'Near', days: 14 }), { kind: 'examSoon', vars: { exam: 'Near', when: 'in 14 days' } });
  assert.equal(X.talk({ name: 'Near', days: 1 }).kind, 'examTomorrow'); assert.equal(X.talk({ name: 'Near', days: 0 }).kind, 'examToday');
});
test('at most one exam line in three hours, whatever the clock or a restart does', () => {
  const H = 3600000, t = 1e12, g = (o) => X.talkDue({ wall: t, up: 10 * H, saidAt: undefined, saidUp: null, ...o });
  assert.equal(g({}), 'yes'); assert.equal(g({ saidAt: t - 3 * H + 1 }), 'wait'); assert.equal(g({ saidAt: t - 3 * H }), 'yes');
  assert.equal(g({ saidAt: t - 9 * H, saidUp: 9 * H }), 'wait', 'clock set forward: the running time still counts');
  assert.equal(g({ saidAt: t + 1 }), 'reset', 'clock set back: start again'); for (const junk of ['x', null, NaN, {}]) assert.equal(g({ saidAt: junk }), 'yes');
});
test('every exam line fits the bubble with the longest name and tells which exam and when', () => {
  const { EXTRA, MAX_LEN, fill } = require('../src/renderer/lines');
  for (const [k, days] of [['examSoon', 14], ['examTomorrow', 1], ['examToday', 0]]) {
    const { kind, vars } = X.talk({ name: 'W'.repeat(40), days }); assert.equal(kind, k); assert.ok(Array.from(vars.exam).length <= 24);
    for (const pool of Object.values(EXTRA[k])) for (const l of pool) {
      const s = fill(l, vars); assert.ok(s.length <= MAX_LEN, s.length + ': ' + s); assert.ok(s.includes(vars.exam) && !/[{}]/.test(s), s);
      assert.ok(k === 'examSoon' ? s.includes('in 14 days') : /today|tomorrow|day/i.test(s) || k === 'examToday', s);
      assert.ok(!/fail|panic|worr|only|hurry|behind|late\b/i.test(s), 'friendly: ' + s);
    }
  }
  assert.equal(fill('{exam} {nope} {constructor}', { exam: '$& <b>' }), '$& <b>  ');
});
test('exam names never become HTML, and the buddy is silent during a focus block', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'src/settings/study.js'), 'utf8'), at = ui.indexOf('// ---- exams:'); assert.ok(at > 0); assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(ui.slice(at, ui.indexOf('painters.push(draw)', at))));
  assert.ok(fs.readFileSync(path.join(ROOT, 'src/renderer/app.js'), 'utf8').includes('speechEl.textContent=SBLines.fill('));
  const main = fs.readFileSync(path.join(ROOT, 'src/main/main.js'), 'utf8'); assert.ok(main.includes("if (studyStatus().phase === 'focus') return 'study-focus';"));
});
