'use strict';
// Desktop pranks: the desktop-icon gags on a 2-monitor desktop with different scaling.
const test = require('node:test');
const assert = require('node:assert/strict');
const { L, rig } = require('./mischief.rig');

// ---- the desktop-icon gags on a 2-monitor mixed-DPI desktop with a normal one-column icon layout (they used to be unplannable: domino needed a row of four icons)
function mixedRig(k, over = {}) {
  const bw = Math.round(1920 * k), bh = Math.round(1080 * k), P = (x, y, w, h) => [Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k)];
  const DP = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1032 }, scaleFactor: k, phys: L.R(0, 0, bw, bh) };
  const DS = { id: 2, bounds: { x: 1920, y: 0, width: 1536, height: 864 }, workArea: { x: 1920, y: 0, width: 1536, height: 824 }, scaleFactor: 1, phys: L.R(bw, 0, 1536, 864) };
  const r = rig(Object.assign({ sx: 700 }, over)), displays = [DP, DS];
  r.st.displays = displays; r.st.toDip = (q) => L.physToDip(q, displays); r.E.setWorld(displays.map((x) => ({ id: x.id, bounds: x.bounds, workArea: x.workArea })));
  r.ps.scan = () => ({ bar: [0, bh - Math.round(48 * k), bw, Math.round(48 * k)],
    items: [{ k: 'start', c: 'ToggleButton', n: '', r: P(562, 1032, 45, 48) }, ...[875, 919, 963, 1007, 1051, 1095].map((x) => ({ k: 'btn', c: 'Taskbar.TaskListButtonAutomationPeer', n: '', r: P(x, 1032, 44, 48) })),
      { k: 'tray', c: 'SystemTray.OmniButton', n: 'Clock', r: P(1841, 1032, 63, 48) }],
    desk: [0, 1, 2, 3, 4, 5].map((i) => P(10, 10 + i * 100, 75, 90)), fg: { h: 99, p: 'notepad', c: 'Notepad', z: 0, i: 0, r: P(300, 200, 900, 600) } });
  r.ps.fgR = P(300, 200, 900, 600);
  return r;
}
for (const id of ['moustache', 'domino', 'sled']) {
  for (const [k, onSecond] of [[1.5, false], [1.5, true]]) {
    test(`${id} plays on a mixed-DPI 2-monitor desktop (primary ${k * 100}%, second monitor 100%), sprite starting on the ${onSecond ? 'second' : 'primary'} monitor`, async () => {
      const r = mixedRig(k); try {
        if (onSecond) { r.E.pos = { x: 2600, y: 824 - 60 }; r.E.onFloor = true; r.E.setState('idle', 0); r.E.nextDecision = 1e15; r.E.lastChange = Date.now(); }
        const run = r.m.start({ only: id, force: true }); await r.untilGo(); await r.wait(150);
        assert.ok(r.E.script && r.E.script.name === 'mischief:' + id, 'the prank itself is running'); const sc = r.cls.scenes[0];
        assert.equal(sc.plan.id, id); assert.ok(Object.keys(sc.crops).length >= 1, 'icon crops were captured'); assert.ok(sc.ox >= 0 && sc.ox + sc.w <= 1920, 'overlay is on the primary display, where the desktop icons are');
        if (id === 'domino') assert.equal(sc.plan.mode, 'col', 'one column of icons: chain flip');
        r.m.stop(); const res = await run; assert.equal(res.reason, 'stopped'); assert.equal(r.cls.opened, r.cls.closed);
      } finally { r.done(); }
    });
  }
}
test('normal (unforced) selection on that desktop picks the icon gags often, and never reports no-target', async () => {
  let icon = 0, n = 0;
  for (let i = 0; i < 6; i++) {
    const rnd = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8][i], r = mixedRig(1.5, { rand: () => rnd, sx: 999 }); try {
      const run = r.m.start({}); await r.untilGo(); const id = r.cls.scenes[0].plan.id; n++; if (['moustache', 'domino', 'sled'].includes(id)) icon++;
      r.m.stop(); const res = await run; assert.ok(res.reason !== 'no-target');
    } finally { r.done(); }
  }
  assert.equal(n, 6); assert.ok(icon >= 2, 'icon gags were picked ' + icon + '/6 with a visible desktop');
});
