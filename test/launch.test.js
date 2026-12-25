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
