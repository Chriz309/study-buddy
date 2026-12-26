'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('pop-ups take turns, stay inside the window and keep clear of a spoken line', () => {
  const app = read('src/renderer/app.js'), f = app.slice(app.indexOf('function popup('), app.indexOf('// cape / speed trail')); assert.ok(f.length > 300);
  let t = 1000; const timers = [], shown = [];   // the queue itself, run with a fake clock
  const run = new Function('Date', 'setTimeout', 'show', 'const POP_MS=850, POP_WAIT=3; let popFree=0, popWaiting=0; const showPop=show; ' + f.slice(0, f.indexOf('function showPop')) + ' return popup;')({ now: () => t }, (g, ms) => timers.push([t + ms, g]), (x) => shown.push([x, t]));
  for (const x of ['a', 'b', 'c', 'd', 'too many']) run(x); for (const [at, g] of timers) { t = at; g(); } assert.deepEqual(shown, [['a', 1000], ['b', 1850], ['c', 2700], ['d', 3550]]);
  t = 9000; run('later'); assert.deepEqual(shown.at(-1), ['later', 9000]); assert.ok(f.includes('innerWidth') && f.includes('speechEl'));
});
