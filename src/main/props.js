// Things a buddy brings onto the desktop: the owl's branch, the spider's web and the thread it hangs from. Each is its own small window:
// transparent, always on top, never focusable, fully click-through (it never sees the mouse), drawn by src/renderer/prop.html.
// The engine only keeps plain data (engine.prop, engine.web, engine.line); a rig (one per buddy on screen) turns it into windows every frame.
'use strict';
const path = require('path');
const PAGE = path.join(__dirname, '..', 'renderer', 'prop.html'), PRELOAD = path.join(__dirname, 'prop-preload.js');
const LINE_W = 28, RETIRE_MS = { branch: 900, web: 700, line: 700 };
const px = (S) => Math.max(1, Math.round(S * 1.2 / 72 * 2) / 2);   // one art pixel of a 72 px buddy, in DIP (half steps, so the web matches the sprite)

function createRig({ BrowserWindow, engine: e, logError = () => {} }) {
  const live = {}, all = new Set();   // kind -> the prop on screen now; all = that plus the ones still fading out
  let veil = null, bump = false, shownAt = false;
  function open(kind, key, hello) {
    const p = { kind, key, win: null, ready: false, q: [], b: null, hello, timer: null, seen: null }, w = p.win = new BrowserWindow({ width: 32, height: 32, x: 0, y: 0, transparent: true, frame: false, resizable: false, movable: false,
      skipTaskbar: true, focusable: false, hasShadow: false, show: false, fullscreenable: false, minimizable: false, maximizable: false, type: process.platform === 'win32' ? undefined : 'panel',
      webPreferences: { preload: PRELOAD, backgroundThrottling: false, sandbox: true, contextIsolation: true } });
    w.setIgnoreMouseEvents(true); w.setAlwaysOnTop(true, 'screen-saver'); w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false, skipTransformProcessType: true });
    if (veil) w.setContentProtection(true);
    w.webContents.on('did-finish-load', () => { if (w.isDestroyed()) return; p.ready = true; w.webContents.send('prop', p.hello()); for (const m of p.q.splice(0)) w.webContents.send('prop', m);
      w.setOpacity(shownAt ? 1 : 0); w.showInactive(); if (p.b) setBounds(p, p.b, true); bump = true; });
    w.on('closed', () => { all.delete(p); clearTimeout(p.timer); if (live[kind] === p) delete live[kind]; });
    w.webContents.on('render-process-gone', () => kill(p));
    w.loadFile(PAGE); all.add(p); live[kind] = p; return p;
  }
  const kill = (p) => { clearTimeout(p.timer); all.delete(p); if (live[p.kind] === p) delete live[p.kind]; try { if (!p.win.isDestroyed()) p.win.destroy(); } catch {} };
  const send = (p, m) => { if (p.ready) { if (!p.win.isDestroyed()) p.win.webContents.send('prop', m); } else if (p.q.length < 200) p.q.push(m); };
  function setBounds(p, b, force) { if (![b.x, b.y, b.width, b.height].every(Number.isFinite)) return; const o = p.b; p.b = b;
    if (force || !o || o.x !== b.x || o.y !== b.y || o.width !== b.width || o.height !== b.height) p.win.setBounds(b); }   // always the full rect: moving between monitors of different scale rescales a window otherwise
  function retire(p) { if (live[p.kind] === p) delete live[p.kind]; send(p, { t: 'bye' }); clearTimeout(p.timer); p.timer = setTimeout(() => kill(p), RETIRE_MS[p.kind]); }

  const sync = {
    branch(o) { let p = live.branch; if (p && p.key !== o) { retire(p); p = null; } const S = o.S, u = px(S), W = Math.ceil(o.len + S * 0.35), H = Math.ceil(S * 1.5);
      if (!p) { p = open('branch', o, () => ({ t: 'branch', side: o.side, u, len: o.len, w: W, h: H, top: S * 0.75, seed: o.seed, k: o.k })); setBounds(p, { x: Math.round(o.side > 0 ? o.x : o.x - W), y: Math.round(o.y - S * 0.75), width: W, height: H }); }
      const now = [o.k, o.dip, o.shake].join(); if (p.seen !== now) { p.seen = now; send(p, { t: 'b', k: o.k, dip: o.dip, shake: o.shake }); } },
    web(w) { let p = live.web; if (p && p.key !== w) { retire(p); p = null; } const R = w.R + 6;
      const full = () => ({ t: 'web', side: w.side, u: px(w.S), w: R, h: R, bug: w.bug, threads: w.threads.map(t => [t.a, t.c, t.b, t.k]) });
      if (!p) { w.fx.length = 0; p = open('web', w, full); setBounds(p, { x: Math.round(w.side > 0 ? w.D.x0 : w.D.x1 - R), y: Math.round(w.D.y0), width: R, height: R }); }
      else if (w.stale) send(p, full());
      w.stale = false; if (!p.ready) w.fx.length = 0; else if (w.fx.length) send(p, { t: 'fx', list: w.fx.splice(0) });   // not loaded yet: the full picture it gets on load already has it all
      if (p.bug !== w.bug || w.bug && p.bugAt !== w.bug.rev) { p.bug = w.bug; p.bugAt = w.bug && w.bug.rev; send(p, { t: 'bug', bug: w.bug }); } },
    line(L) { let p = live.line; const D = e.currentDisplay(); if (p && p.key !== L) { if (p.key.cut) send(p, { t: 'cutline', y: p.key.cut - p.key.y0 }); retire(p); p = null; }
      if (!p) { p = open('line', L, () => ({ t: 'line', u: px(e.size), w: LINE_W, h: Math.ceil(D.y1 - L.y0) })); setBounds(p, { x: Math.round(L.x - LINE_W / 2), y: Math.round(L.y0), width: LINE_W, height: Math.ceil(D.y1 - L.y0) }); }
      const y = Math.round(e.pos.y + e.size * 0.12 - L.y0); if (p.seen !== y) { p.seen = y; send(p, { t: 'y', y }); } },
  };
  // visible: the buddy itself is on screen; veiled: a prank is taking its picture of the desktop. -> true when a new window came up (the buddy should go back on top)
  function frame(visible, veiled) {
    try {
      const want = { branch: e.prop, web: e.gait === 'web' ? e.web : null, line: e.gait === 'web' && !e.dragging ? e.line : null };
      if (veil !== !!veiled) { veil = !!veiled; for (const p of all) p.win.setContentProtection(veil); }
      if (shownAt !== !!visible) { shownAt = !!visible; for (const p of all) if (p.ready) p.win.setOpacity(shownAt ? 1 : 0); }
      for (const k of Object.keys(sync)) { if (want[k]) sync[k](want[k]); else if (live[k]) { const p = live[k]; if (k === 'line' && p.key.cut) send(p, { t: 'cutline', y: p.key.cut - p.key.y0 }); retire(p); } }
    } catch (err) { logError('props', err); destroy(); }
    const r = bump; bump = false; return r;
  }
  function onTop() { for (const p of all) { try { if (p.ready) p.win.setAlwaysOnTop(true, 'screen-saver'); } catch {} } }
  function destroy() { for (const p of [...all]) kill(p); }
  return { frame, destroy, onTop, count: () => all.size, windows: () => [...all].map(p => p.win) };
}
module.exports = { createRig, px };
