'use strict';
// Starting the app must never open the Shop & Settings window: only the buddy appears.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const launch = require('../src/main/launch');
const { ROOT } = require('./helpers');
const main = fs.readFileSync(path.join(ROOT, 'src', 'main', 'main.js'), 'utf8');

test('a second launch by the login entry does nothing at all, however late it comes', () => {
  for (const up of [0, 5000, 60000, 1e9]) assert.equal(launch.onSecondLaunch(['C:\\x\\Study Buddy.exe', '--hidden'], up), 'ignore');
});

test('a second launch during start-up shows the buddy only; later it is the user asking for the window', () => {
  assert.equal(launch.onSecondLaunch(['Study Buddy.exe'], 0), 'buddy');
  assert.equal(launch.onSecondLaunch(['Study Buddy.exe'], launch.STARTUP_QUIET_MS - 1), 'buddy');
  assert.equal(launch.onSecondLaunch(['Study Buddy.exe'], launch.STARTUP_QUIET_MS), 'window');
  assert.equal(launch.onSecondLaunch(undefined, 60000), 'window');
});

test('macOS: the activate event of the launch itself is ignored, a later Dock click opens the window', () => {
  assert.equal(launch.activateOpensWindow(500), false);
  assert.equal(launch.activateOpensWindow(4000), false); assert.equal(launch.activateOpensWindow(8000), true, 'a Dock click soon after the start');
  assert.equal(launch.activateOpensWindow(60000), true);
});

test('main.js: nothing in the ready handler opens the window, and the stale login entry is removed', () => {
  const ready = main.slice(main.indexOf("app.on('ready'"), main.indexOf("app.on('window-all-closed'"));
  assert.ok(ready.length > 500); assert.ok(!ready.includes('openSettings'));
  assert.ok(launch.STALE_LOGIN_NAMES.includes('electron.app.Study Buddy'));
  assert.ok(main.includes('openAtLogin: false, name'));
  assert.ok(!/second-instance', \(\) => \{ bringBuddyBack\(\); openSettings\(\)/.test(main));
});

test('main.js: a copy that finds the app already running stops before it touches the save', () => {
  const at = main.indexOf('if (!app.requestSingleInstanceLock()) { app.exit(0); return; }');
  assert.ok(at > 0); assert.ok(at < main.indexOf('store.load()')); assert.ok(at < main.indexOf("app.on('ready'"));
});

test('Start on login: switched off in Task Manager stays off after a restart; ticking it in our own settings switches it on', () => {
  const on = { name: 'com.chrishook.studybuddy', enabled: true }, off = { name: 'com.chrishook.studybuddy', enabled: false }, old = { name: 'electron.app.Study Buddy', enabled: false };
  assert.equal(launch.loginApproved([off]), false); assert.equal(launch.loginApproved([off, old]), false); assert.equal(launch.loginApproved([on]), true); assert.equal(launch.loginApproved([on, old]), true);
  assert.equal(launch.loginApproved([]), true, 'first run'); assert.equal(launch.loginApproved(undefined), true); assert.equal(launch.loginApproved([off], true), true, 'the user ticked it');
  assert.ok(/applyLoginItem\(enabled, true\);/.test(main) && main.includes('enabled: approved'));
});

test('the update popup never takes the keyboard and waits for a fresh fullscreen check', () => {
  const f = main.slice(main.indexOf('function showUpdatePopup'), main.indexOf("ipcMain.handle('update:check'"));
  assert.ok(f.includes('showInactive()') && !/\.show\(\)/.test(f)); assert.ok(f.includes('fsCheckedAt'));
});

test('shop tip: said on the first starts only, never again once the window was opened, not with speech off', () => {
  const w = launch.wantsShopTip; assert.equal(w({}), true); assert.equal(w({ shopTips: 2, settings: { speech: true } }), true); assert.equal(w({ shopTips: 3 }), false);
  assert.equal(w({ shopSeen: true }), false); assert.equal(w({ settings: { speech: false } }), false); assert.equal(w(null), false);
});

test('software graphics mode paints the pages on the CPU, and only that mode does', () => {
  const main = require('fs').readFileSync(require('path').join(__dirname, '../src/main/main.js'), 'utf8'), block = /if \(useSoftwareGL\) \{([\s\S]*?)\}/.exec(main)[1];
  assert.ok(block.includes("'swiftshader'") && block.includes("'disable-gpu-rasterization'")); assert.equal(main.split('disable-gpu-rasterization').length, 2);
});

test('a page may reload itself (graphics repair), but go nowhere else', () => {
  const m = launch.mayNavigate, home = 'file:///app/src/renderer/index.html?sat=fox';
  assert.equal(m(home, home), true); assert.equal(m(home, home + '#x'), true); assert.equal(m(home, 'https://example.com/'), false); assert.equal(m(home, 'file:///app/src/renderer/index.html?sat=owl'), false); assert.equal(m('', ''), false);
  const read = (f) => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8'), main = read('src/main/main.js'), app = read('src/renderer/app.js');
  assert.ok(/will-navigate[^\n]*mayNavigate/.test(main), 'the guard lets a reload through'); assert.ok(app.includes('location.reload()'));
  assert.ok(app.indexOf("'webglcontextlost'") < app.indexOf('new Jelly('), 'the loss is watched before the sprite is built');
});
