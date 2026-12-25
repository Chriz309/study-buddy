'use strict';
// The Windows probe helper (src/main/fgprobe.js): static properties of the script, plus a real run on Windows.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { execFile } = require('child_process');
const probe = require('../src/main/fgprobe');
const fsd = require('../src/main/fullscreen');

test('the probe is per-monitor DPI aware (v2) and asks the shell for the notification state', () => {
  const { CS, LOOP, ONE_SHOT } = probe._test;
  assert.ok(/SetThreadDpiAwarenessContext\(new System\.IntPtr\(-4\)\)/.test(CS), 'physical pixels on every monitor');
  assert.ok(CS.includes('SHQueryUserNotificationState') && CS.includes('EnumWindows') && CS.includes('DwmGetWindowAttribute(h, 13'), 'notification state, z-order walk, cloaked');
  assert.ok(!CS.includes("'"), 'no single quote inside the PowerShell single-quoted string');
  for (const cmd of [LOOP, ONE_SHOT]) assert.ok(cmd.includes('[Win.U]::Snap()'), 'the long-lived loop and the one-shot fallback run the same helper');
});
test('the probe reads geometry, class names and process ids only', () => {
  const { CS } = probe._test;
  for (const bad of ['GetWindowText', 'SendMessage', 'PostMessage', 'SetForegroundWindow', 'SetWindowPos', 'ShowWindow', 'SendInput', 'ReadProcessMemory']) assert.ok(!CS.includes(bad), bad);
});
test('main.js: no fgEmpty un-hide, whole-rect DIP conversion for ledges, update popup waits, antics blocked on any fullscreen display', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'main.js'), 'utf8');
  assert.ok(!main.includes('fgEmpty') && !main.includes('clearFullscreen'), 'two failed probes no longer un-hide the sprite');
  assert.ok(main.includes('screen.screenToDipRect(null,') && !main.includes('screenToDipPoint'), 'no corner conversion');
  assert.ok(/if \(fsDisplays\.size\) \{ pendingPopup = \{ version \}/.test(main), 'update popup deferral');
  assert.ok(main.includes("if (fsDisplays.size) return 'fullscreen';"), 'antics blocked on any covered display');
  assert.ok(main.includes('mischief.stop(\'fullscreen\')'), 'a running prank stops at once');
});

test('Windows: a real probe run parses, has windows and a notification state', { skip: process.platform !== 'win32' }, async () => {
  const out = await new Promise((resolve) => execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', probe._test.ONE_SHOT], { timeout: 20000, windowsHide: true },
    (err, so) => resolve(err ? null : String(so).trim())));
  const p = fsd.parseProbe(out);
  assert.ok(p, 'probe output parses: ' + String(out).slice(0, 200));
  assert.ok(p.windows.length > 0 && Number.isFinite(p.ns));
  assert.ok(p.windows.every(w => w.rect.w >= 100 && w.rect.h >= 100 && w.visible && !w.iconic));
});

test('a helper that exits late does not take its replacement down with it (no leftover process per wake)', { skip: process.platform === 'win32' && 'uses a stand-in helper script' }, async () => {
  const os = require('os'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-probe-')), cmd = path.join(dir, 'helper');
  fs.writeFileSync(cmd, '#!' + process.execPath + "\nprocess.stdin.on('data',(d)=>process.stdout.write(String(d).trim()+'#ok\\n'));process.stdin.on('end',()=>setTimeout(()=>process.exit(0),250));\n", { mode: 0o755 });
  const wait = (ms) => new Promise(r => setTimeout(r, ms)), P = probe._test;
  try {
    assert.ok(P.start(cmd)); await wait(150); probe.restart(); assert.equal(P.state().alive, false);
    assert.ok(P.start(cmd)); await wait(700);   // the first one exits in here
    assert.equal(P.state().alive, true, 'the replacement is still the current helper'); assert.equal(P.state().fails, 0, 'and it did not count as a crash');
  } finally { probe.restart(); await wait(400); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('after three slow starts the fallback answers, and the long-lived helper is tried again (at most once per 5 minutes)', () => {
  const P = probe._test, ok = (_c, _a, _o, cb) => cb(null, '0,0,10,10|X|1|0|'); probe.restart(); let now = 1e9;
  P.setFails(3); P.oneShot(() => {}, now, ok); assert.equal(P.state().fails, 0, 'PowerShell works: back to the helper');
  P.setFails(3); now += 60000; P.oneShot(() => {}, now, ok); assert.equal(P.state().fails, 3, 'not again so soon');
  now += 5 * 60000; P.oneShot(() => {}, now, ok); assert.equal(P.state().fails, 0);
  P.setFails(3); now += 6 * 60000; P.oneShot(() => {}, now, (_c, _a, _o, cb) => cb(new Error('blocked'))); assert.equal(P.state().fails, 3, 'a failed fallback changes nothing'); probe.restart();
});
