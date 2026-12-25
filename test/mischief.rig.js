'use strict';
// The orchestration with a fake probe, host and engine clock: abort rules end a prank within 250 ms and always take the overlay down.
const assert = require('node:assert/strict');
const L = require('../src/main/mischief/logic');
const { createManager } = require('../src/main/mischief/manager');
const { freshEngine, LAYOUTS } = require('./helpers');

const D1 = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1032 }, scaleFactor: 1, phys: L.R(0, 0, 1920, 1080) };
const SCAN = (ps) => ps.scan ? ps.scan() : ({
  bar: [0, 1032, 1920, 48],
  items: [{ k: 'start', c: 'ToggleButton', n: '', r: [562, 1032, 45, 48] },
    ...[875, 919, 963, 1007, 1051, 1095].map(x => ({ k: 'btn', c: 'Taskbar.TaskListButtonAutomationPeer', n: '', r: [x, 1032, 44, 48] })),
    { k: 'tray', c: 'SystemTray.AccentButton', n: 'Network', r: [1749, 1032, 24, 48] }, { k: 'tray', c: 'SystemTray.OmniButtonCenter', n: 'Volume', r: [1777, 1032, 24, 48] },
    { k: 'tray', c: 'SystemTray.AccentButton', n: 'Power', r: [1805, 1032, 28, 48] }, { k: 'tray', c: 'SystemTray.OmniButton', n: 'Clock', r: [1841, 1032, 63, 48] }],
  desk: ps.desk || [], fg: { h: ps.fgH, p: 'notepad', c: 'Notepad', z: 0, i: 0, r: ps.fgR },
});

function rig(over = {}) {
  const E = freshEngine(), cls = { order: [], wentAt: 0, closed: 0, opened: 0, probeStarted: 0, probeStopped: 0, scenes: [], fx: [], emitted: [] };
  E.init({ event: () => {}, toy: () => {}, state: () => {} }, 1000); E.setWorld([{ id: 1, bounds: D1.bounds, workArea: D1.workArea }]); E.setSize(60); E.settings = { speed: over.speed || 8, personality: 'chill', mischief: 25 };   // speed 8: the walk-in to the start spot is quick here (the pace test below runs at speed 1)
  E.moveType = 'walk'; E.gait = 'step'; E.pos = { x: over.sx == null ? 700 : over.sx, y: 1032 - 60 }; E.vel = { x: 0, y: 0 }; E.onFloor = true; E.setState('idle', 0); E.nextDecision = 1e15; E.tick(Date.now()); E.lastChange = Date.now(); E.onFloor = true; E.setState('idle', 0); E.lastChange = Date.now();   // hold the random brain quiet (it would otherwise decide() because the fake clock is far from Date.now())
  const ps = { fgH: 99, fgR: [300, 200, 900, 600], c: null, s: null, v: null, probeDead: false, pw: false }, st = { cursor: { x: 1500, y: 300 }, flags: { userHidden: false, petShown: true, paused: false, stayPut: false, reduceMotion: false, locked: false, suspended: false, fullscreen: false }, displays: [D1], enabled: true };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const probe = {
    start() { cls.probeStarted++; return true; }, stop() { cls.probeStopped++; }, isAlive: () => true,
    async request(cmd) {
      await wait(ps.delay || 2); if (ps.probeDead) return null;
      if (cmd === 'scan') { cls.scans = (cls.scans || 0) + 1; cls.order.push('scan'); const sc = SCAN(ps); if (ps.shiftFromScan && cls.scans >= ps.shiftFromScan) for (const it of sc.items) if (it.k === 'tray') it.r = [it.r[0] - 28, ...it.r.slice(1)]; return Object.assign(sc, { pw: ps.pwFromScan && cls.scans >= ps.pwFromScan ? 1 : 0 }); }
      if (cmd === 'text') return { pw: ps.pw, l: [0, 1, 2, 3, 4, 5].map(i => [330, 250 + i * 26, 520, 20]) };
      return { fg: { h: ps.fgH, p: 'notepad', c: 'Notepad', z: 0, i: 0, r: ps.fgR }, c: ps.c, s: ps.s, v: [330, 250, 520, 20] };
    },
  };
  const host = {
    displays: () => st.displays, toDip: (r) => (st.toDip ? st.toDip(r) : r), count: () => (cls.opened - cls.closed > 0 ? 1 : 0), show() {}, go() { cls.wentAt = Date.now(); },
    async capture(display, crops) { cls.order.push('capture'); const o = {}; for (const k of Object.keys(crops)) o[k] = { rect: crops[k], png: 'data:,', padL: 8, padT: 8, padR: 8, padB: 8 }; return o; },
    openOverlay(display, scene, ready) { cls.opened++; cls.scenes.push(scene); setTimeout(ready, 3); }, close() { if (cls.opened > cls.closed) cls.closed++; },
  };
  if (over.spy) over.spy(host, cls);
  const m = createManager(Object.assign({
    platform: 'win32', now: Date.now, rand: () => 0.5, log: () => {}, engine: E, host, activity: L.createActivity(), settings: () => ({ enabled: st.enabled, freq: 'normal' }), flags: () => st.flags,
    makeProbe: () => probe, char: () => 'cat', cursor: () => st.cursor, emit: (t) => cls.emitted.push(t), setFx: (f) => cls.fx.push(f), sleep: wait,
    spriteBox: () => L.R(E.pos.x, E.pos.y, 60, 60), hidePet() {},
  }, over));
  const tk = setInterval(() => E.tick(Date.now()), 16);
  return { E, m, ps, st, cls, wait, done() { clearInterval(tk); }, async untilGo() { for (let i = 0; i < 3000 && !cls.wentAt; i++) await wait(5); assert.ok(cls.wentAt, 'prank started'); } };
}

module.exports = { L, createManager, freshEngine, LAYOUTS, D1, SCAN, rig };
