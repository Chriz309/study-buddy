'use strict';
// To-do list of the Study tab: list rules, checked commands, damaged saves, and the wiring.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const T = require('../src/main/tasks'), V = require('../src/shared/studyview');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), DAY = '2026-06-10', NEXT = '2026-06-11';
const add = (raw, name, day = DAY) => T.change(raw, V.parseCommand('taskAdd', undefined, { name }), day);
const run = (raw, action, id, extra, day = DAY) => T.change(raw, V.parseCommand(action, id, extra), day);

test('only clean commands get through', () => {
  const p = V.parseCommand; assert.deepEqual(p('taskAdd', undefined, { name: '  Read\n ch 4 ' }), { action: 'taskAdd', name: 'Read ch 4' }); assert.equal(p('taskAdd', 0, { name: 'x'.repeat(99) }).name.length, 60);
  for (const bad of [undefined, null, {}, { name: 5 }, { name: ' \u202e ' }, 'x']) assert.equal(p('taskAdd', undefined, bad), null);
  for (const id of ['', 'e1', 't', 't1x', '__proto__', 1, null]) for (const a of ['taskTop', 'taskRemove', 'taskDone']) assert.equal(p(a, id, { done: true }), null, a + id);
  assert.equal(p('taskDone', 't1', { done: 'yes' }), null); assert.deepEqual(p('taskDone', 't1', { done: false }), { action: 'taskDone', id: 't1', done: false });
});
test('add, tick, untick, do first, remove', () => {
  let l = add(undefined, 'A').tasks; l = add(l, 'B').tasks; l = add(l, 'C').tasks; assert.deepEqual(l.map(x => x.id + x.name), ['t1A', 't2B', 't3C']);
  const top = run(l, 'taskTop', 't3').tasks; assert.deepEqual(top.map(x => x.name), ['C', 'A', 'B']);
  const r = run(top, 'taskDone', 't3', { done: true }); assert.equal(r.finished, true); assert.deepEqual(r.tasks.map(x => x.name), ['A', 'B', 'C']); assert.equal(r.tasks[2].done, DAY);
  assert.equal(run(r.tasks, 'taskDone', 't3', { done: true }).finished, false, 'one cheer per task'); assert.deepEqual(T.view(r.tasks, DAY), { list: r.tasks, open: 2, done: 1, full: false });
  assert.equal(run(r.tasks, 'taskDone', 't3', { done: false }).tasks[2].done, ''); assert.deepEqual(run(r.tasks, 'taskRemove', 't1').tasks.map(x => x.name), ['B', 'C']); assert.equal(run(l, 'taskRemove', 't9').reason, 'gone');
});
test('finished tasks are gone the next day, open ones stay', () => {
  const l = run(add(add([], 'A').tasks, 'B').tasks, 'taskDone', 't1', { done: true }).tasks; assert.deepEqual(T.view(l, NEXT).list.map(x => x.name), ['B']); assert.equal(l.length, 2, 'looking changes nothing'); assert.deepEqual(add(l, 'C', NEXT).tasks.map(x => x.id), ['t2', 't3']);
});
test('a full list refuses, unless a finished task can make room', () => {
  let l = []; for (let i = 0; i < V.TASK.max; i++) l = add(l, 'n' + i).tasks; assert.equal(add(l, 'more').reason, 'full'); assert.equal(T.view(l, DAY).full, true);
  l = run(l, 'taskDone', 't5', { done: true }).tasks; const r = add(l, 'more'); assert.equal(r.tasks.length, V.TASK.max); assert.ok(r.tasks.some(x => x.name === 'more') && !r.tasks.some(x => x.id === 't5'));
});
test('damaged saves become a valid list', () => {
  for (const raw of [null, 5, 'x', {}, [null, 3, 'a', {}, { name: '' }]]) assert.deepEqual(T.clean(raw), []);
  const l = T.clean([{ id: 't1', name: 'A', done: 'soon' }, { id: 't1', name: 'B' }, { id: '<b>', name: 'C', done: DAY, extra: 1 }]); assert.deepEqual(l, [{ id: 't1', name: 'A', done: '' }, { id: 't2', name: 'B', done: '' }, { id: 't3', name: 'C', done: DAY }]);
});
test('wiring: main keeps the list, the page shows names as plain text and the first open task under the timer', () => {
  const main = read('src/main/main.js'), page = read('src/settings/study.js'), part = page.slice(page.indexOf('// ---- to-do list'), page.indexOf('// ---- exams: the list is redrawn'));
  assert.ok(main.includes('studyDo.taskAdd = studyDo.taskDone = studyDo.taskTop = studyDo.taskRemove')); assert.ok(main.includes("if (!studyFocusing()) petEventOut('happy')"), 'quiet during focus');
  assert.ok(part.length > 500 && !/innerHTML/.test(part)); assert.ok(/\$\('#stSub'\)\.textContent = /.test(page) && page.includes("'Now: ' + firstTask()"));
});
