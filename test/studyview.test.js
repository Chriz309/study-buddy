'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const SV = require('../src/shared/studyview');

test('clock formats mm:ss and clamps', () => {
  assert.equal(SV.clock(25 * 60000), '25:00'); assert.equal(SV.clock(61000), '01:01'); assert.equal(SV.clock(999), '00:01');
  assert.equal(SV.clock(-5), '00:00'); assert.equal(SV.clock(undefined), '00:00'); assert.equal(SV.clock(3600000), '60:00');
});
test('phase labels and block dots', () => {
  assert.equal(SV.phaseLabel({ phase: 'idle' }), 'Ready'); assert.equal(SV.phaseLabel({ phase: 'focus' }), 'Focus');
  assert.equal(SV.phaseLabel({ phase: 'break', long: false }), 'Short break'); assert.equal(SV.phaseLabel({ phase: 'break', long: true }), 'Long break');
  assert.equal(SV.dots({ phase: 'idle' }).show, false); assert.equal(SV.dots({ phase: 'focus', preset: '50/10', cycle: 0 }).show, false);
  assert.deepEqual(SV.dots({ phase: 'focus', preset: '25/5', cycle: 2 }), { done: 2, of: 4, show: true, current: 3 });
  assert.equal(SV.dots({ phase: 'break', long: true, preset: '25/5', cycle: 4 }).done, 4);
});
test('controls are enabled per state', () => {
  assert.deepEqual(SV.controls({ phase: 'idle' }), { start: true, pause: false, resume: false, skip: false, stop: false });
  assert.deepEqual(SV.controls({ phase: 'focus', paused: false }), { start: false, pause: true, resume: false, skip: true, stop: true });
  assert.equal(SV.controls({ phase: 'focus', paused: true }).resume, true);
});
test('parseCommand validates the action and the preset on the main side', () => {
  assert.deepEqual(SV.parseCommand('start', '25/5'), { action: 'start', preset: '25/5' }); assert.deepEqual(SV.parseCommand('stop'), { action: 'stop' });
  for (const bad of [['start', '1/1'], ['start'], ['start', '__proto__'], ['nope'], ['tick'], [undefined], ['constructor']]) assert.equal(SV.parseCommand(...bad), null, bad.join());
  for (const k of SV.PRESET_KEYS) assert.ok(require('../src/main/study').PRESETS[k], k + ' is a real preset');
});
test('explainer copy has no em or en dashes and mentions the key facts', () => {
  const all = SV.allText().join('\n'); assert.ok(!/[–—]/.test(all));
  assert.ok(/4 times/.test(all) && all.includes(require('../src/main/study').GOAL_PAY + ' Sparks') && /25/.test(all) && /50/.test(all) && /15 minute/.test(all) && /tray/i.test(all));
  for (const f of ['src/settings/study.js', 'src/shared/studyview.js']) assert.ok(!/[–—]/.test(fs.readFileSync(f, 'utf8')), f);
});
test('study tab is wired: nav button, section, scripts, preload and main handler', () => {
  const html = fs.readFileSync('src/settings/settings.html', 'utf8');
  assert.ok(html.includes('data-tab="study"') && html.includes('id="study"') && html.includes('study.js') && html.includes('studyview.js'));
  const tabOrder = ['buddies', 'customise', 'study', 'settings', 'about'].map(t => html.indexOf('data-tab="' + t + '"'));
  assert.ok(tabOrder.every((x, i) => x > 0 && (i === 0 || x > tabOrder[i - 1])) && !html.includes('id="studyStats"'), 'five sections in order');
  assert.ok(fs.readFileSync('src/main/preload.js', 'utf8').includes("'study:cmd'") && fs.readFileSync('src/main/main.js', 'utf8').includes("ipcMain.handle('study:cmd'"));
});

test('next crank: Sparks and focus time still to go', () => {
  const V = require('../src/shared/studyview'), n = (v) => v.toLocaleString();
  assert.equal(V.toGo(76000, 240), n(76000) + ' Sparks to go. That is about 5 h 17 min of focus.'); assert.equal(V.toGo(0.2, 240), '1 Sparks to go. That is about 1 minute of focus.'.replace('1 Sparks', '1 Spark'));
  assert.equal(V.toGo(240 * 120, 240), n(28800) + ' Sparks to go. That is about 2 h of focus.'); assert.equal(V.toGo(500, 0), n(500) + ' Sparks to go. That is about 8 h 20 min of focus.');
  const page = require('fs').readFileSync(require('path').join(__dirname, '../src/settings/settings.js'), 'utf8'); assert.ok(page.includes('StudyView.toGo(') && page.includes('crank.hidden = pool.length === 0'));
  const html = require('fs').readFileSync(require('path').join(__dirname, '../src/settings/settings.html'), 'utf8'); assert.ok(html.indexOf('shared/studyview.js') > 0 && html.indexOf('shared/studyview.js') < html.indexOf('src="settings.js"'), 'loaded first: the first paint may come before later scripts');
});
