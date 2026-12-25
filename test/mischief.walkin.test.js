'use strict';
// Desktop pranks: privacy order, moved targets and walking to the start spot.
const test = require('node:test');
const assert = require('node:assert/strict');
const { L, D1, rig } = require('./mischief.rig');

test('privacy order: the desktop is looked at again right BEFORE the capture; a focused password field means no crop is ever taken', async () => {
  let r = rig(); try {
    const run = r.m.start({ only: 'shock', force: true }); await r.untilGo(); r.m.stop(); await run;
    const o = r.cls.order; assert.deepEqual(o.slice(0, 4), ['scan', 'scan', 'capture', 'scan'], 'scan, re-scan, capture, re-scan, then the overlay');
  } finally { r.done(); }
  r = rig(); r.ps.pwFromScan = 2; try {
    const res = await r.m.start({ only: 'shock', force: true });
    assert.deepEqual([res.status, res.reason], ['skipped', 'password-field']); assert.ok(!r.cls.order.includes('capture'), 'no screenshot of a password field'); assert.equal(r.cls.opened, 0);
  } finally { r.done(); }
  r = rig(); r.ps.pwFromScan = 3; try {
    const res = await r.m.start({ only: 'shock', force: true });
    assert.deepEqual([res.status, res.reason], ['skipped', 'password-field'], 'the after-capture check is kept'); assert.equal(r.cls.opened, 0);
  } finally { r.done(); }
  r = rig(); try {   // another app became foreground between the first scan and the re-scan
    const orig = r.m; r.ps.fgH = 99; const run = r.m.start({ only: 'shock', force: true }); await r.wait(4); r.ps.fgH = 5; const res = await run;
    assert.equal(res.status, 'skipped'); assert.ok(['foreground-changed'].includes(res.reason), res.reason); assert.ok(!r.cls.order.includes('capture') || res.reason === 'foreground-changed');
  } finally { r.done(); }
});

test('a target that moved between locating and opening the overlay (the tray shifted 28 px) is skipped', async () => {
  for (const n of [2, 3]) {
    const r = rig(); r.ps.shiftFromScan = n; try {
      const res = await r.m.start({ only: 'clock', force: true });
      assert.deepEqual([res.status, res.reason], ['skipped', 'target-moved'], 'scan #' + n); assert.equal(r.cls.opened, 0, 'no overlay'); assert.equal(r.cls.order.includes('capture'), n === 3, 'a re-scan before the capture stops it early');
    } finally { r.done(); }
  }
});

test('target on another display: the sprite is brought over to the target display instead of skipping, and ends on-screen', async () => {
  const D2 = { id: 2, bounds: { x: 1920, y: 0, width: 1536, height: 864 }, workArea: { x: 1920, y: 0, width: 1536, height: 824 }, scaleFactor: 1, phys: L.R(1920, 0, 1536, 864) };
  const r = rig(); try {
    r.st.displays = [D1, D2]; r.E.setWorld([D1, D2].map(x => ({ id: x.id, bounds: x.bounds, workArea: x.workArea })));
    r.E.pos = { x: 2500, y: 824 - 60 }; r.E.onFloor = true; r.E.setState('idle', 0); r.E.nextDecision = 1e15; r.E.lastChange = Date.now();
    const run = r.m.start({ only: 'tug', force: true }); await r.untilGo(); await r.wait(100);
    assert.ok(r.E.pos.x < 1920, 'prank plays on the primary display: ' + r.E.pos.x);
    const res = await run; assert.notEqual(res.reason, 'other-display'); assert.equal(r.cls.opened, r.cls.closed);
    await r.wait(1500); assert.ok(r.E.pos.x >= 0 && r.E.pos.x <= 3456 - 60 && r.E.pos.y >= 0 && r.E.pos.y <= 1080, 'sprite on-screen: ' + JSON.stringify(r.E.pos));
  } finally { r.done(); }
});

test('walk-in: before the overlay exists the sprite walks to the start spot at its normal walking pace (no fast lerp, no flight), then the prank starts', async () => {
  const r = rig({ sx: 400, speed: 1 }); try {
    const run = r.m.start({ only: 'tug', force: true }), xs = [], pts = []; let walking = 0, overlayEarly = 0;
    while (!r.cls.wentAt && xs.length < 3000) {
      await r.wait(8); const x = r.E.pos.x;
      if (r.cls.opened && r.E.script && r.E.script.name === 'mischief-walkin') overlayEarly++;
      if (xs.length && x !== xs[xs.length - 1] && r.E.state === 'walk') walking++;
      xs.push(x); pts.push([Date.now(), x]);
      if (r.cls.opened) break;
    }
    // speed over ~400 ms windows (single timer ticks are jittery on a busy machine, the pace is what matters)
    let max = 0; for (let i = 0, j = 0; i < pts.length; i++) { while (j < pts.length && pts[j][0] - pts[i][0] < 400) j++; if (j < pts.length) max = Math.max(max, Math.abs(pts[j][1] - pts[i][1]) / ((pts[j][0] - pts[i][0]) / 1000)); }
    await r.untilGo();
    const spans = xs.filter((x) => x > 405 && x < 990).length;
    assert.ok(spans > 150, 'it walked there visibly (' + spans + ' frames in between), not a jump');
    assert.ok(max <= 160, 'max speed while walking in ' + max.toFixed(0) + ' px/s <= walking bound 160 (cat walks at 128)');
    assert.ok(max >= 60, 'and it really moved at walking speed: ' + max.toFixed(0));
    assert.ok(walking > 100, 'in the walk state'); assert.equal(overlayEarly, 0, 'no overlay while it is still walking over');
    assert.ok(Math.abs(xs[xs.length - 1] - 999) < 20, 'arrived at the spot: ' + xs[xs.length - 1]);
    r.m.stop(); await run;
  } finally { r.done(); }
});
test('walk-in can be cancelled: grabbing the sprite, stop(), lock or a hidden pet while it walks over ends the prank without any overlay', async () => {
  const cases = [['sprite-grabbed', (r) => r.E.grab()], ['stopped', (r) => r.m.stop()], ['session-locked', (r) => { r.st.flags.locked = true; }], ['hidden', (r) => { r.st.flags.userHidden = true; }]];
  for (const [why, act] of cases) {
    const r = rig({ sx: 300, speed: 1 }); try {
      const run = r.m.start({ only: 'tug', force: true }); await r.wait(500); assert.equal(r.E.script && r.E.script.name, 'mischief-walkin', why + ': walking over'); act(r);
      const t0 = Date.now(), res = await run;
      assert.equal(res.status, 'skipped', why); assert.equal(res.reason, why, why); assert.ok(Date.now() - t0 < 400, why + ' stops quickly'); assert.equal(r.cls.opened, 0, why + ': no overlay'); assert.ok(!r.cls.order.includes('capture'), why + ': no capture');
      assert.ok(!r.E.script || r.E.script.name !== 'mischief-walkin', 'walk-in script released');
    } finally { r.done(); }
  }
});
