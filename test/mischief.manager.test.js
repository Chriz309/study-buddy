'use strict';
// Desktop pranks: when a prank must stop or may not start (the fake desktop is in mischief.rig.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { rig, D1 } = require('./mischief.rig');

// scripted cursor-near-target abort: restores within 250 ms (spec D), for several pranks
for (const id of ['tug', 'shock', 'manhole', 'trampoline', 'clock']) {
  test(`abort: cursor comes near the target ends "${id}" within 250 ms and removes the overlay`, async () => {
    const r = rig(); try {
      const run = r.m.start({ only: id, force: true }); await r.untilGo(); await r.wait(200);
      assert.equal(r.cls.opened - r.cls.closed, 1, 'overlay up while playing'); assert.ok(r.E.script && r.E.script.name === 'mischief:' + id);
      const t0 = Date.now(), tg = r.m.targets()[0]; r.st.cursor = { x: tg.x + tg.w / 2, y: tg.y + tg.h / 2 };
      const res = await run, dt = Date.now() - t0;
      assert.equal(res.status, 'aborted'); assert.equal(res.reason, 'cursor-near-target'); assert.ok(dt <= 250, `restored in ${dt} ms`);
      assert.equal(r.cls.opened, r.cls.closed, 'overlay window count back to baseline'); assert.equal(r.cls.probeStopped, 1, 'probe process released'); assert.equal(r.E.script, null, 'sprite script ended');
      assert.deepEqual(r.cls.fx[r.cls.fx.length - 1], null, 'clip / tilt cleared');
    } finally { r.done(); }
  });
}

test('abort: the cursor moving onto the area the sprite occupies', async () => {
  const r = rig(); try {
    const run = r.m.start({ only: 'tug', force: true }); await r.untilGo(); await r.wait(100);
    const t0 = Date.now(); r.st.cursor = { x: r.E.pos.x + 30, y: r.E.pos.y + 30 }; const res = await run;
    assert.equal(res.status, 'aborted'); assert.ok(['cursor-on-area', 'cursor-near-target'].includes(res.reason)); assert.ok(Date.now() - t0 <= 250); assert.equal(r.cls.opened, r.cls.closed);
  } finally { r.done(); }
});

test('abort: foreground window changed or moved', async () => {
  for (const change of [(ps) => { ps.fgH = 123; }, (ps) => { ps.fgR = [340, 200, 900, 600]; }]) {
    const r = rig(); try {
      const run = r.m.start({ only: 'tug', force: true }); await r.untilGo(); await r.wait(150); const t0 = Date.now(); change(r.ps); const res = await run;
      assert.equal(res.reason, 'foreground-changed'); assert.ok(Date.now() - t0 <= 250, 'within 250 ms'); assert.equal(r.cls.opened, r.cls.closed);
    } finally { r.done(); }
  }
});

test('abort: caret moved while the text prank runs (typing detected without any hook)', async () => {
  const r = rig(); r.ps.c = [400, 640, 2, 20]; try {
    const run = r.m.start({ only: 'text', force: true }); await r.untilGo(); await r.wait(300);
    assert.equal(r.E.script.name, 'mischief:text'); const t0 = Date.now(); r.ps.c = [409, 640, 2, 20]; const res = await run;
    assert.equal(res.status, 'aborted'); assert.equal(res.reason, 'caret-changed'); assert.ok(Date.now() - t0 <= 250, `restored in ${Date.now() - t0} ms`); assert.equal(r.cls.opened, r.cls.closed);
  } finally { r.done(); }
});

test('abort: sprite grabbed, Stop mischief, session lock, display change', async () => {
  const cases = [['sprite-grabbed', (r) => r.E.grab()], ['stopped', (r) => r.m.stop()], ['session-locked', (r) => { r.st.flags.locked = true; }],
    ['display-changed', (r) => { r.st.displays = [{ ...D1, bounds: { ...D1.bounds, width: 1280 } }]; }], ['suspended', (r) => { r.st.flags.suspended = true; }]];
  for (const [why, act] of cases) {
    const r = rig(); try {
      const run = r.m.start({ only: 'shock', force: true }); await r.untilGo(); await r.wait(120); const t0 = Date.now(); act(r); const res = await run;
      assert.equal(res.status, 'aborted', why); assert.ok(res.reason === why || res.reason === 'sprite-drag' && why === 'sprite-grabbed', why + ' got ' + res.reason);
      assert.ok(Date.now() - t0 <= 250, why + ' in ' + (Date.now() - t0)); assert.equal(r.cls.opened, r.cls.closed, why);
    } finally { r.done(); }
  }
});

test('abort: the probe going silent ends the prank (safe default)', async () => {
  const r = rig(); try {
    const run = r.m.start({ only: 'shock', force: true }); await r.untilGo(); await r.wait(100); r.ps.probeDead = true; const res = await run;
    assert.equal(res.reason, 'probe-lost'); assert.equal(r.cls.opened, r.cls.closed);
  } finally { r.done(); }
});

test('skips silently: not Windows, disabled, cursor already near, password field, nothing to target', async () => {
  let r = rig({ platform: 'darwin' }); let res = await r.m.start({ only: 'tug', force: true }); r.done();
  assert.deepEqual([res.status, res.reason], ['skipped', 'not-windows']); assert.equal(r.cls.probeStarted, 0, 'no probe on other platforms'); assert.equal(r.cls.opened, 0);
  r = rig(); r.st.enabled = false; res = await r.m.start({}); r.done(); assert.equal(res.reason, 'disabled'); assert.equal(r.cls.probeStarted, 0);
  r = rig(); r.st.cursor = { x: 1010, y: 1050 }; res = await r.m.start({ only: 'tug', force: true }); r.done(); assert.deepEqual([res.status, res.reason], ['skipped', 'cursor-near-target']); assert.equal(r.cls.opened, 0, 'never even captured');
  r = rig(); r.ps.pw = true; res = await r.m.start({ only: 'text', force: true }); r.done(); assert.equal(res.status, 'skipped'); assert.equal(r.cls.opened, 0, 'password field: no overlay');
  r = rig(); r.ps.fgR = [0, 0, 1920, 1080]; res = await r.m.start({ only: 'peel', force: true }); r.done(); assert.equal(res.status, 'skipped', 'maximised/fullscreen window has no corner to peel');
  r = rig({ makeProbe: () => ({ start: () => true, stop() {}, request: async () => null }) }); res = await r.m.start({ only: 'tug', force: true }); r.done(); assert.equal(res.reason, 'probe-failed');
  assert.equal(r.cls.opened, 0);
});

test('the screenshot crop is taken BEFORE any overlay exists, and the overlay is closed + probe stopped at the end', async () => {
  const order = []; let r0 = null; const r = r0 = rig({ spy: (h) => { const c = h.capture, o = h.openOverlay, cl = h.close; h.capture = async (...a) => { order.push('capture'); return c(...a); }; h.openOverlay = (...a) => { order.push('overlay'); return o(...a); }; h.close = () => { order.push('close'); return cl(); }; } });
  try {
    const run = r.m.start({ only: 'shock', force: true }); await r.untilGo(); r.m.stop(); await run;
    assert.deepEqual(order.slice(0, 2), ['capture', 'overlay']); assert.equal(order[order.length - 1], 'close');
    const sc = r.cls.scenes[0]; assert.ok(sc.crops.ic && /^data:/.test(sc.crops.ic.png), 'crop travels as an in-memory data URL'); assert.equal(r.cls.probeStopped, 1);
  } finally { r.done(); }
});

test('only one prank at a time, and nothing is scheduled while disabled', async () => {
  const r = rig(); try {
    const run = r.m.start({ only: 'shock', force: true }); await r.wait(5); assert.equal((await r.m.start({ only: 'tug', force: true })).reason, 'running');
    await r.untilGo(); r.m.stop(); await run; r.st.enabled = false; r.m.schedule(); assert.equal(r.m.isRunning(), false);
  } finally { r.done(); }
});

test('prep can be stopped: stop(), lock, suspend, fullscreen, grab, disabled or a moved sprite during the 3-5 s preparation never open an overlay', async () => {
  const cases = [['stopped', (r) => r.m.stop()], ['session-locked', (r) => { r.st.flags.locked = true; }], ['suspended', (r) => { r.st.flags.suspended = true; }], ['fullscreen', (r) => { r.st.flags.fullscreen = true; }],
    ['sprite-grabbed', (r) => { r.E.dragging = true; }], ['sprite-moved', (r) => { r.E.pos.x += 80; }], ['quit', (r) => r.m.stop('quit')]];
  for (const [why, act] of cases) {
    const r = rig({ sx: 999 }); r.ps.delay = 60; try {   // sx 999: already standing at the tug's start spot, so no walk-in is under way
      const run = r.m.start({ only: 'tug', force: true }); await r.wait(90); act(r); const res = await run;
      assert.equal(res.status, 'skipped', why); assert.equal(res.reason, why === 'quit' ? 'quit' : why, why); assert.equal(r.cls.opened, 0, why + ': no overlay'); assert.ok(!r.cls.order.includes('capture') || why === 'x', why + ': checked before the capture');
    } finally { r.done(); }
  }
  const r = rig({ sx: 999 }); r.ps.delay = 60; r.st.enabled = true; try { const run = r.m.start({ only: 'tug' }); await r.wait(90); r.st.enabled = false; const res = await run; assert.equal(res.reason, 'disabled'); assert.equal(r.cls.opened, 0); } finally { r.done(); }
});
