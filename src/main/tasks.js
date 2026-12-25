'use strict';
// To-do list of the Study tab (pure, no Electron). Saved as study.tasks = [{ id, name, done }], in the user's order; done = the day it was ticked off, '' = open.
// Names are checked in src/shared/studyview.js, for a request and for a save alike.
const { TASK, taskName, taskId, examDate } = require('../shared/studyview');

const nextId = (list) => 't' + (list.reduce((a, x) => Math.max(a, +x.id.slice(1)), 0) + 1);
// anything a damaged save can hold -> valid tasks with unique ids, open ones first, otherwise in their order
function clean(raw) {
  const out = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    if (!x || typeof x !== 'object') continue;
    const name = taskName(x.name), id = taskId(x.id); if (!name) continue;
    out.push({ id: id && !out.some(o => o.id === id) ? id : nextId(out), name, done: examDate(x.done) });
  }
  return [...out.filter(x => !x.done), ...out.filter(x => x.done)];
}
// A finished task stays, struck through, for the rest of its day. Only change() drops it from the save.
const current = (raw, today) => clean(raw).filter(x => !x.done || x.done === today);
const view = (raw, today) => { const list = current(raw, today), open = list.filter(x => !x.done).length; return { list, open, done: list.length - open, full: list.length >= TASK.max }; };
// a checked command from parseCommand -> { ok, tasks, finished } or { ok: false, reason }
function change(raw, cmd, today) {
  let list = current(raw, today); const x = list.find(o => o.id === cmd.id);
  if (cmd.action === 'taskAdd') {
    if (list.length >= TASK.max) { const old = list.filter(o => o.done).pop(); if (!old) return { ok: false, reason: 'full' }; list = list.filter(o => o !== old); }   // a full list gives up a finished task first
    return { ok: true, tasks: clean([...list, { id: nextId(clean(raw)), name: cmd.name, done: '' }]) };
  }
  if (!x) return { ok: false, reason: 'gone' };
  if (cmd.action === 'taskRemove') return { ok: true, tasks: list.filter(o => o !== x) };
  if (cmd.action === 'taskTop') return { ok: true, tasks: clean([x, ...list.filter(o => o !== x)]) };
  return { ok: true, finished: cmd.done && !x.done, tasks: clean(list.map(o => (o === x ? { ...o, done: cmd.done ? today : '' } : o))) };
}
module.exports = { clean, view, change };
