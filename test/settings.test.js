'use strict';
// Shop & Settings window: what a setting may be, and that the page can be used with a keyboard and a screen reader.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { cleanPatch, cleanSettings } = require('../src/shared/settings');
const { DEFAULTS } = require('../src/shared/catalog');
const launch = require('../src/main/launch');
const { ROOT } = require('./helpers');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('settings changes: only known settings with a possible value get through', () => {
  assert.deepEqual(cleanPatch({ size: 110, speech: false, personality: 'hyper' }), { size: 110, speech: false, personality: 'hyper' });
  assert.deepEqual(cleanPatch({ size: 1e9, speed: -3, mischief: 250 }), { size: 400, speed: 0.2, mischief: 100 });
  assert.deepEqual(cleanPatch({ size: null, speed: 'fast', speech: 'yes', personality: 'evil', deskMischiefFreq: 7, nope: 1, __proto__: { paused: true }, constructor: 1, hideBuddies: 'cat' }), {});
  assert.deepEqual(cleanPatch({ size: NaN, chatter: Infinity }), {}); assert.deepEqual(cleanPatch({ hideBuddies: ['cat', 'cat', 5, null] }), { hideBuddies: ['cat'] });
  for (const bad of [null, undefined, 5, 'x', [1]]) assert.deepEqual(cleanPatch(bad), {});
});

test('a damaged save gets sensible settings back, good ones and unknown ones stay', () => {
  assert.deepEqual(cleanSettings(DEFAULTS.settings), DEFAULTS.settings);
  const s = cleanSettings({ size: null, speed: '2', personality: 'sleepy', speech: false, hideBuddies: null, fromTheFuture: 3 });
  assert.equal(s.size, DEFAULTS.settings.size); assert.equal(s.speed, 1); assert.equal(s.personality, 'sleepy'); assert.equal(s.speech, false); assert.deepEqual(s.hideBuddies, []); assert.equal(s.fromTheFuture, 3);
  assert.notEqual(s.hideBuddies, DEFAULTS.settings.hideBuddies, 'its own list'); assert.deepEqual(cleanSettings(null), DEFAULTS.settings);
});

test('every value the settings page and the tray offer is accepted as it is', () => {
  const page = read('src/settings/settings.js');
  for (const m of page.matchAll(/rowRange\('[^']*', '[^']*', '(\w+)', ([\d.]+), ([\d.]+)/g)) for (const v of [+m[2], +m[3]]) assert.deepEqual(cleanPatch({ [m[1]]: v }), { [m[1]]: v });
  for (const m of /const SIZES = \[(.*?)\];/.exec(page)[1].matchAll(/v: (\d+)/g)) assert.deepEqual(cleanPatch({ size: +m[1] }), { size: +m[1] });
  for (const m of page.matchAll(/rowToggle\('[^']*', '[^']*', '(\w+)'\)/g)) assert.deepEqual(cleanPatch({ [m[1]]: true }), { [m[1]]: true }, m[1]);
});

test('software graphics: remembered for this version, tried again after an update, "always" stays', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sb-gl-')), 'flag'), put = (t) => fs.writeFileSync(f, t);
  assert.equal(launch.keepSoftwareGL(f, '1.0.0'), false);
  put(launch.softwareGLNote('1.0.0', 'disabled')); assert.equal(launch.keepSoftwareGL(f, '1.0.0'), true);
  assert.equal(launch.keepSoftwareGL(f, '1.0.1'), false); assert.equal(fs.existsSync(f), false, 'the old note is gone');
  put('WebGL was "disabled_off" on 2026\n'); assert.equal(launch.keepSoftwareGL(f, '1.0.0'), false, 'a note from before versions were kept: one more try');
  put('always\n'); assert.equal(launch.keepSoftwareGL(f, '9.9.9'), true);
});

test('accessibility: controls have names, the open tab is announced, contact details are buttons, small text is readable', () => {
  const page = read('src/settings/settings.js'), html = read('src/settings/settings.html'), css = read('src/settings/settings.css');
  assert.ok(/type="range" data-set="\$\{key\}" aria-label=/.test(page)); assert.ok(/<select data-set="\$\{key\}" aria-label=/.test(page)); assert.ok(page.includes("'aria-current', 'page'"));
  for (const id of ['mail', 'wa']) assert.ok(new RegExp('<button type="button" class="mail" id="' + id + '"').test(html)); assert.ok(!/double-click/i.test(html));
  const col = (n) => [1, 3, 5].map(i => parseInt(new RegExp('--' + n + ':#(\\w{6})').exec(css)[1].slice(i - 1, i + 1), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = (n) => { const [r, g, b] = col(n); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const t of ['text', 'dim', 'mute']) for (const bg of ['bg0', 'bg1', 'bg2', 'bg3']) { const c = (lum(t) + 0.05) / (lum(bg) + 0.05); assert.ok(c >= 4.5, `${t} on ${bg}: ${c.toFixed(2)}`); }
});
