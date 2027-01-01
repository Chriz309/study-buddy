'use strict';
const { app, BrowserWindow, Tray, Menu, Notification, screen, ipcMain, nativeImage, shell, dialog, powerMonitor, desktopCapturer } = require('electron');
const path = require('path');
const fgProbe = require('./fgprobe');   // Windows foreground-window + fullscreen probe (one long-lived PowerShell)
const fsdetect = require('./fullscreen');   // pure: which displays are covered by a fullscreen app
const store = require('./store');
const engine = require('./engine');
const { CHARACTERS, CURRENCY, DEV_TOOLS, gumballPrice, RARITIES, PERSONALITIES, characterById, sizeFor, rollPool, lockedIds, tierUnlocked, pickWeighted, COSMETICS } = require('../shared/catalog');
const wardrobe = require('../shared/wardrobe');
const { cleanPatch } = require('../shared/settings');
const fs = require('fs');
const geo = require('../shared/geometry');
const watchdog = require('./watchdog');
const launch = require('./launch');               // pure: which launches may open the Shop & Settings window (never the start-up one)
const wake = require('./wake');                   // pure: when a wake signal should rebuild the windows
const pacing = require('./pacing');
const economy_ = require('./economy');           // idle-points maths (pure): rate, clock-safe tick, wake detection
const inputHealth = require('./inputhealth').createInputHealth();   // notices a pet that should take the mouse but does not
const scripts = require('./scripts');
const toy = require('./toy');
const { createRig } = require('./props');
const devrun = require('./devrun');
const study = require('./study');                 // pomodoro state machine (pure): see "study timer" below
const studyView_ = require('../shared/studyview');   // Study tab helpers (pure): command validation, labels, explainer copy
const whatsnew = require('../shared/whatsnew');   // the news card after an update
const badges = require('./badges');               // one-time milestones (pure): rules, rewards
const tasks = require('./tasks');                 // to-do list (pure): list rules
const exams = require('./exams');                 // exam countdown (pure): list rules, labels, when the buddy may mention one
const mlogic = require('./mischief/logic');       // desktop mischief (Windows overlay illusions): see src/main/mischief/
const { createManager } = require('./mischief/manager');
const { createHost } = require('./mischief/host');
const { createProbe, killAll: killProbes } = require('./mischief/probe');
const MGAGS = { G: require('./mischief/manager').G };   // every prank and big move, for the DEV menu
const { createCompanions, hideForLimit, MAX_SATS } = require('./companions');   // multi-pet mode: the other owned buddies roam in their own small windows (settings.showAll)

// --- dev mode (STUDYBUDDY_DEV=1): tray test items, a scripted command run and a log file. Off in
// normal use; it also keeps test runs from registering a login item (see applyLoginItem).
// Dev mode is ON only for (a) a dedicated dev build (flag baked in at build time, see electron-builder.dev.yml;
// public builds never have it) or (b) an UNPACKAGED run with STUDYBUDDY_DEV=1. The env var is ignored in any packaged build.
const DEV_BUILD = require('../../package.json').studyBuddyDevBuild === true;
const DEV = require('../shared/devmode').isDevMode({ devBuildFlag: DEV_BUILD, isPackaged: app.isPackaged, env: process.env });
const economy = require('../shared/devmode').createEconomy(DEV);   // dev builds: infinite Sparks
const TOOLTIP = DEV_BUILD ? 'Study Buddy DEV BUILD' : 'Study Buddy';
// the dev build keeps its own save/profile and single-instance lock so it can run beside the live app without touching its data
if (DEV_BUILD) { try { app.setPath('userData', require('path').join(app.getPath('appData'), 'Study Buddy Dev')); } catch {} }
// dev builds always log to <userData>/dev.log (ids and reasons only: never screen contents or text); STUDYBUDDY_DEV_LOG overrides the path
const DEV_LOG = DEV ? (process.env.STUDYBUDDY_DEV_LOG || require('path').join(app.getPath('userData'), 'dev.log')) : null;
const DEV_LOG_MAX = 200 * 1024; let devLogWrites = 0;
function devLog(...a) {
  const line = new Date().toISOString() + ' ' + a.map(x => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ');
  if (DEV_LOG) { try {
    if (devLogWrites++ % 25 === 0) { try { if (fs.statSync(DEV_LOG).size > DEV_LOG_MAX) fs.renameSync(DEV_LOG, DEV_LOG + '.1'); } catch {} }   // rotate at ~200 KB (one previous file kept)
    fs.appendFileSync(DEV_LOG, line + '\n'); } catch {} }
  if (DEV) console.log(line);
}
if (DEV) store.setErrorHook((kind, code, file) => devLog('store ' + kind + ' ' + code + ' ' + file));
function logError(where, e) {
  const msg = where + ': ' + (e && e.stack || e);
  try { console.error(msg); } catch {}
  if (DEV) devLog('ERROR', msg);
}
// An uncaught exception in main used to pop Electron's modal error box and could freeze the
// pet loop; log it and keep going (every timer below is also wrapped).
process.on('uncaughtException', (e) => logError('uncaughtException', e));
process.on('unhandledRejection', (e) => logError('unhandledRejection', e));

const ASSETS = path.join(__dirname, '..', '..', 'assets');
const INDEX = path.join(__dirname, '..', 'renderer', 'index.html');
const isDev = !app.isPackaged;
const DRIVE_URL = 'https://drive.google.com/drive/folders/1vPoKKqMPH1ZbTRkgT_10apMRS_mb3W7c';
const IS_MAC = process.platform === 'darwin';
// macOS can't self-install updates without a paid Apple Developer ID signature,
// so on Mac we announce the new version and open the download page instead.
const RELEASES_URL = 'https://github.com/Chriz309/study-buddy/releases/latest';

let petWin = null;          // ONE small sprite-sized window that moves (not a full-screen overlay)
let settingsWin = null;
let tray = null;
let grabOff = null;         // {dx,dy} cursor offset while dragging
let dragStartAt = 0, dragPingAt = 0;   // drag heartbeat (see watchdog)
let update = { status: 'idle', info: null };

// Keep the software WebGL fallback (SwiftShader). Newer Chromium (Electron 32+) no longer
// falls back automatically when a PC's graphics driver is blocklisted, old laptops, some
// lab PCs, VMs, which would leave the pet invisible. It's flagged "unsafe" only for
// untrusted websites; Study Buddy only ever loads its own local pages.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

// Software-graphics safety net. If a PC's graphics process can't start (broken driver,
// remote desktop, some VMs) Electron 31 quietly fell back to software rendering, but
// newer Electron doesn't, the pet would be invisible. We detect that once after start-up,
// remember it in a small flag file and relaunch in software mode (and stay in it on that PC).
const SOFTWARE_GL_FLAG = path.join(app.getPath('userData'), 'use-software-graphics');
// The mode is tried again once after every app update (a repaired driver or a newer Electron may have cured it): the flag holds the version it was set by.
const useSoftwareGL = launch.keepSoftwareGL(SOFTWARE_GL_FLAG, app.getVersion());
if (useSoftwareGL) { app.commandLine.appendSwitch('use-gl', 'angle'); app.commandLine.appendSwitch('use-angle', 'swiftshader');
  app.commandLine.appendSwitch('disable-gpu-rasterization'); }   // SwiftShader paints page tiles over old content without clearing them: cards in the window turned grey bit by bit. The page is painted by the CPU instead, WebGL stays
function checkGraphicsOnce() {
  if (useSoftwareGL) return;
  let webgl = '';
  try { webgl = String((app.getGPUFeatureStatus() || {}).webgl || ''); } catch { return; }
  if (!webgl || webgl.startsWith('enabled')) return;
  try { require('fs').writeFileSync(SOFTWARE_GL_FLAG, launch.softwareGLNote(app.getVersion(), webgl)); } catch { return; }
  try { store.saveNow(); } catch {}
  app.relaunch(); app.exit(0);
}

const startedAt = Date.now();
const uptime = () => Date.now() - startedAt;
// The losing copy stops HERE. app.quit() alone let it carry on through 'ready': it loaded the save, showed a second buddy for a moment and wrote the save back over the running copy's.
if (!app.requestSingleInstanceLock()) { app.exit(0); return; }
app.on('second-instance', (_e, argv) => {
  const what = launch.onSecondLaunch(argv, uptime()); devLog('second launch', what);
  if (what === 'ignore') return;
  bringBuddyBack(); if (what === 'window') openSettings();
});

// Every window shows its own local page and nothing else: no page may open a window or lead one somewhere else.
app.on('web-contents-created', (_e, wc) => { wc.setWindowOpenHandler(() => ({ action: 'deny' })); wc.on('will-navigate', (e) => { if (!launch.mayNavigate(wc.getURL(), e.url)) e.preventDefault(); }); });

// --- single moving pet window -------------------------------------------
let userHidden = false;   // user hid the buddy via the tray/GUI

// Window box around the sprite: room above for the parachute, speech bubble and
// food-drop; sprite sits near the bottom-centre. All in DIP.
function petBox(M) {
  const Wd = Math.max(Math.round(M * 1.6), 240);
  const Ht = Math.max(Math.round(M * 2.45), 210);
  const localX = Math.round((Wd - M) / 2);
  const localY = Ht - Math.round(M * 0.22) - M;   // sprite top within the window
  return { Wd, Ht, localX, localY };
}
// Click-through WITHOUT forwarding: forward:true installs a global mouse hook on Windows and the window then
// answers every mouse move with its own (arrow) cursor, which fought the I-beam / link cursors of the app underneath
// and made the pointer flicker and stutter. We never need forwarded moves: the loop polls the global cursor and
// decides itself when to capture the mouse (see setPetInteractive).
function clickThrough(w) { w.setIgnoreMouseEvents(true); }
function createPetWindow() {
  if (petWin && !petWin.isDestroyed()) return;
  const { Wd, Ht } = petBox(engine.size);
  petWin = new BrowserWindow({
    width: Wd, height: Ht, x: 0, y: 0,
    transparent: true, frame: false, resizable: false, movable: false,
    skipTaskbar: true, focusable: false, hasShadow: false, show: false, fullscreenable: false,
    type: process.platform === 'win32' ? undefined : 'panel',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  petWin._interactive = false; petWin._localX = 0; petWin._localY = 0; petWin._shown = true;
  petWin.setAlwaysOnTop(true, 'screen-saver');
  petWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  clickThrough(petWin);
  petWin.loadFile(INDEX);
  // show once so the window exists; after this we only fade opacity, never hide()
  const me = petWin;
  petWin.once('ready-to-show', () => { if (petWin !== me || me.isDestroyed()) return; me.showInactive(); applyVisibility(); me.webContents.send('state', fullState()); });
  petWin.on('closed', () => { if (petWin === me) petWin = null; });   // a rebuilt window must not be cleared by the old one closing
  petWin.on('session-end', () => { try { store.saveNow(); } catch {} });   // Windows logoff / shutdown
  // A crashed / hung / failed-to-load renderer leaves a transparent window that draws nothing
  // (the "sprite stopped responding" look). Reload it; if it keeps dying, rebuild the window.
  const wc = petWin.webContents;
  wc.on('did-finish-load', () => { if (petWin) petWin._interactive = null; });   // fresh page: re-apply the mouse style on the next frame
  wc.on('render-process-gone', (_e, d) => { logError('pet renderer gone', JSON.stringify(d)); reloadPetSoon(); });
  wc.on('unresponsive', () => { logError('pet renderer unresponsive', ''); reloadPetSoon(); });
  // code -3 = ABORTED (a navigation superseded by another): not a failure
  wc.on('did-fail-load', (_e, code, desc, url, isMain) => { if (isMain && code !== -3) { logError('pet did-fail-load', code + ' ' + desc); reloadPetSoon(); } });
}
// Reload loops are capped: exponential back-off, then give up (the tray keeps working; "Bring buddy back" retries).
const reloadGov = require('../shared/backoff').createGovernor({ base: 1000, max: 30000, cap: 5 });
let _reloadPending = false, petGaveUp = false;
function reloadPetSoon() {
  if (_reloadPending) return;
  const r = reloadGov.next(Date.now());
  if (r.give) {
    petGaveUp = true; logError('pet window', 'giving up after repeated renderer failures');
    const w = petWin; petWin = null; try { if (w && !w.isDestroyed()) w.destroy(); } catch {}
    if (tray) tray.setToolTip(TOOLTIP + ' (graphics problem: use "Bring buddy back" to retry)');
    return;
  }
  _reloadPending = true;
  setTimeout(() => {
    _reloadPending = false;
    if (!petWin || petWin.isDestroyed()) return;
    try {
      if (r.attempt >= 4) { const w = petWin; petWin = null; w.destroy(); createPetWindow(); }   // reloads keep failing: fresh window
      else petWin.webContents.reload();
      if (petWin) petWin._shown = null;
    } catch (e) { logError('reloadPet', e); }
  }, r.delay);
}
// visible unless the user hid it, or the sprite's RECT touches a display covered by a fullscreen app (not just its centre)
function petShouldShow() { return !userHidden && !spriteTouchesFullscreen() && !petBoxTouchesFullscreen(); }
// the window box holds the speech bubble and can overhang the sprite: a bubble must not poke onto a movie from the neighbouring monitor
function petBoxTouchesFullscreen() {
  if (!fsDisplays.size) return false;
  const { Wd, Ht, localX, localY } = petBox(engine.size);
  for (const d of screen.getAllDisplays()) if (fsDisplays.has(d.id) && geo.overlapArea(engine.pos.x - localX, engine.pos.y - localY, Wd, Ht, d.bounds) > 0) return true;
  return false;
}
function spriteTouchesFullscreen() {
  if (!fsDisplays.size) return false;
  for (const d of screen.getAllDisplays()) if (fsDisplays.has(d.id) && geo.overlapArea(engine.pos.x, engine.pos.y, engine.size, engine.size, d.bounds) > 0) return true;
  return false;
}
// Toggle visibility WITHOUT hide()/show(): on Windows that cycle resets the
// transparent/click-through window styles and left the pet un-clickable after
// exiting fullscreen. Instead we fade opacity + drop topmost so it neither shows
// nor interferes, while the window (and its mouse styles) stay intact.
function applyVisibility() {
  if (!petWin || petWin.isDestroyed()) return;
  const vis = petShouldShow();
  if (petWin._shown === vis) return;
  petWin._shown = vis;
  try {
    if (vis) {
      petWin.setOpacity(1); petWin.setAlwaysOnTop(true, 'screen-saver');
      clickThrough(petWin); petWin._interactive = null; petWin._topAt = 0;
    } else {
      clickThrough(petWin); petWin._interactive = false; petWin.setAlwaysOnTop(false); petWin.setOpacity(0);
      resetInteraction(); engine.cancelScript('hidden');   // a drag/antic must not keep running (or resume) behind a hidden window
      if (petWin.webContents && !petWin.webContents.isDestroyed()) petWin.webContents.send('pet', { show: false });
    }
  } catch {}
}
function showBuddy() { userHidden = false; if (!petWin || petWin.isDestroyed()) createPetWindow(); applyVisibility(); scheduleAntic(); }
function hideBuddy() { userHidden = true; applyVisibility(); }
function overlaysVisible() { return !userHidden; }

// The engine's world: every display, except the ones a fullscreen app covers (so the sprite never roams onto them).
// If every display is covered the full list stays (the sprite is hidden and idle then, see loopOnce).
function worldDisplays() { const all = screen.getAllDisplays(), free = all.filter(d => !fsDisplays.has(d.id)); return free.length ? free : all; }
function syncWorld() { engine.setWorld(worldDisplays()); companions.onDisplaysChanged(); }
function allDisplaysFullscreen() { const all = screen.getAllDisplays(); return all.length > 0 && all.every(d => fsDisplays.has(d.id)); }

// --- engine loop (60fps): tick, route pet to its monitor, manage mouse capture
function startEngine() {
  const s = store.get().settings;
  engine.init({
    state: () => {},                       // state is sent every frame in the pet packet
    event: (type, data) => {
      if (type === 'pet') store.set({ sparks: +(store.get().sparks + 1).toFixed(3) });
      if (type === 'say' && studyFocusing()) return;   // chatter is off during a focus block (study lines are sent directly, not through the engine)
      if (petWin && !petWin.isDestroyed()) petWin.webContents.send('petEvent', Object.assign({ type }, data || {}));
    },
    toy: (cmd) => { try { toy.handle(cmd); } catch (e) { logError('toy', e); } },   // chase toy lives in its own window
  }, Date.now());
  engine.pos = { x: 0, y: 0 };
  syncWorld();
  // start somewhere sensible on the primary
  const pb = screen.getPrimaryDisplay().workArea;
  engine.pos = { x: pb.x + pb.width * 0.4, y: pb.y + pb.height - engine.size };
  syncEngineSettings(); syncActiveChar();

  let calmSkip = 0, motion = { x: NaN, y: NaN, until: 0 };
  setInterval(() => { try { loopOnce(); } catch (e) { logError('engine loop', e); } }, 1000 / 60);
  function loopOnce() {
    if (!petWin || petWin.isDestroyed()) return;
    try { companions.frame(Date.now()); } catch (e) { logError('companions', e); }   // no-op unless multi-pet mode created satellites
    if (fsDisplays.size && allDisplaysFullscreen()) { applyVisibility(); if (propRig) propRig.frame(false, false); return; }   // every display is covered: hidden and idle, nothing moves
    // CPU saver: when the pet is resting (sitting / idle / asleep, not being dragged
    // or carried along) run this loop at 20fps instead of 60. Anything that moves
    //, walking, falling, jumping, climbing, dragging, still gets the full 60fps.
    // A floating ghost has vel == 0 even while it drifts, so calm also needs real motion to have stopped (pacing.js);
    // otherwise a slowly drifting ghost was drawn at 20fps and stepped between whole pixels.
    const now = Date.now();
    const calm = pacing.isCalm(engine, !!grabOff, now, motion.until);
    if (calm && (++calmSkip % 3)) return;
    if (!calm) calmSkip = 0;
    const cur = devCur || screen.getCursorScreenPoint();
    engine.setCursor({ x: cur.x, y: cur.y }); mischiefActivity.note(cur.x, cur.y, now);   // the only per-frame cost of desktop mischief: one EMA update
    if (grabOff && engine.dragging) engine.dragTo(cur.x - grabOff.dx + engine.size / 2, cur.y - grabOff.dy + engine.size / 2);
    engine.tick(now);
    motion = pacing.trackMotion(motion, engine.pos, now);
    if (fsDisplays.size && spriteTouchesFullscreen()) moveOffFullscreen();   // it wandered or was dropped onto a covered display
    applyVisibility();
    if (!propRig) propRig = createRig({ BrowserWindow, engine, logError });
    if (propRig.frame(petWin._shown, !!(mischief && mischief.isRunning()))) petWin._topAt = 0;     // the branch, the web: a new one came up, so the buddy goes back in front of it
    if (!engine.script && toy.isActive()) toy.destroy();     // never leave the toy window behind
    if (petWin._shown) { positionPetWindow(); sendPet(); setPetInteractive(cur); keepOnTop(); }
  }
}
let propRig = null, devCur = null;   // devCur: a pretend cursor for scripted dev runs
function positionPetWindow() {
  try {
    if (!petWin || petWin.isDestroyed()) return;
    const { Wd, Ht, localX, localY } = petBox(engine.size);
    let x = Math.round(engine.pos.x - localX), y = Math.round(engine.pos.y - localY);
    if (![x, y, Wd, Ht].every(Number.isFinite)) return;
    // clamp to a sane integer range so an out-of-range value can never trip the
    // native setBounds/setPosition ("conversion failure") and crash main.
    x = Math.max(-32000, Math.min(32000, x)); y = Math.max(-32000, Math.min(32000, y));
    const w = Math.max(1, Math.min(32000, Wd)), h = Math.max(1, Math.min(32000, Ht));
    const b = petWin.getBounds();
    petWin._localX = localX; petWin._localY = localY; petWin._want = { x, y, width: w, height: h };
    petWin._fx = pacing.subpixel(engine.pos.x - localX, x); petWin._fy = pacing.subpixel(engine.pos.y - localY, y);   // sub-pixel remainder, drawn by the renderer
    if (b.width !== w || b.height !== h) { petWin.setBounds({ x, y, width: w, height: h }); petWin._interactive = null; }   // a resize / DPI rescale can drop the mouse style: re-apply it next frame
    else if (b.x !== x || b.y !== y) petWin.setPosition(x, y);
  } catch (e) { /* transient bad value, skip this frame rather than crash */ }
}
let _lastPx = null, _lastPt = 0, _vx = 0, _lastPy = null, _vy = 0;
function sendPet() {
  // horizontal speed (DIP/s, smoothed) so the renderer can lock the walk cycle to distance
  const now = Date.now();
  if (_lastPx != null && now > _lastPt) { const v = (engine.pos.x - _lastPx) / ((now - _lastPt) / 1000); if (Number.isFinite(v)) _vx += (v - _vx) * 0.3; }
  if (_lastPy != null && now > _lastPt) { const v = (engine.pos.y - _lastPy) / ((now - _lastPt) / 1000); if (Number.isFinite(v)) _vy += (v - _vy) * 0.3; }   // the octopus leans into its strokes
  _lastPx = engine.pos.x; _lastPy = engine.pos.y; _lastPt = now;
  const mf = engine.mischief;   // set only while a mischief script runs: clip line (peeking out of the taskbar) and tilt
  petWin.webContents.send('pet', { show: true, x: petWin._localX, y: petWin._localY, fx: petWin._fx || 0, fy: petWin._fy || 0, size: engine.size, state: engine.state, facing: engine.facing, vx: Math.round(_vx), vy: Math.round(_vy),
    clip: mf && mf.clipY != null ? Math.round(mf.clipY - (engine.pos.y - petWin._localY)) : null, rot: mf && mf.rot ? Math.round(mf.rot) : 0,
    sc: mf && Number.isFinite(mf.sc) ? Math.max(0.3, Math.min(1, mf.sc)) : 1, hue: mf && Number.isFinite(mf.hue) ? Math.round(mf.hue) : 0, alpha: mf && Number.isFinite(mf.alpha) ? Math.max(0, Math.min(1, mf.alpha)) : 1 });
}
// The window captures the mouse only while the cursor is over the pet (or it is being dragged). The native call is made
// ONLY when that state changes, or when something that can silently drop the style happened (resize / DPI change,
// display change, wake from sleep, page reload, watchdog finding a drifted window): each of those sets
// petWin._interactive = null, which forces one re-apply on the next frame. No timer: re-applying forwarding on a
// timer re-installed the Windows mouse hook every half second (cursor flicker, mouse stutter).
function setPetInteractive(cur) {
  if (!petWin || petWin.isDestroyed() || !petWin._shown) return;
  const want = !!(engine.dragging || engine.hitTest(cur.x, cur.y, pacing.hitPad(engine.size, petWin._interactive === true)));
  if (petWin._interactive !== want) {
    petWin._interactive = want;
    if (want) petWin.setIgnoreMouseEvents(false); else clickThrough(petWin);
  }
  checkInputHealth(cur, want);
}
// keep the pet above other windows; Windows can silently drop topmost. The flag is a cheap getter (checked ~2x/s);
// the z-order bump (which also covers being buried under another topmost window) runs every ~6s.
function keepOnTop() {
  const now = Date.now();
  if (now - (petWin._topChk || 0) < 500 && petWin._topAt !== 0) return;
  petWin._topChk = now;
  try {
    if (!petWin.isAlwaysOnTop()) petWin.setAlwaysOnTop(true, 'screen-saver');
    if (now - (petWin._topAt || 0) >= 6000) { petWin._topAt = now; if (propRig) propRig.onTop(); petWin.setAlwaysOnTop(true, 'screen-saver'); if (petWin.moveTop) petWin.moveTop(); }
  } catch {}
}
// Self-heal for "the buddy is there but cannot be clicked": the window is interactive and the cursor is moving over it, yet the
// page reports no mouse events (Windows dropped the mouse style, or something else sits on top). Re-apply the style and the
// z-order; if that keeps failing, rebuild the window (rate limited in inputhealth.js).
let _hcCur = null;
function checkInputHealth(cur, overPet) {
  const moved = !!_hcCur && (_hcCur.x !== cur.x || _hcCur.y !== cur.y); _hcCur = { x: cur.x, y: cur.y };
  if (!moved || petWin._interactive !== true || !overPet) { inputHealth.sample(Date.now(), { interactive: petWin._interactive, overPet, moved, blocked: false }); return; }
  const a = inputHealth.sample(Date.now(), { interactive: true, overPet: true, moved: true, blocked: cursorOverOtherWindow(cur) });
  if (!a) return;
  devLog('input health:', a);
  if (a === 'reapply') {
    try { petWin.setContentProtection(false); petWin.setIgnoreMouseEvents(true); petWin.setIgnoreMouseEvents(false); petWin.setAlwaysOnTop(true, 'screen-saver'); if (petWin.moveTop) petWin.moveTop(); } catch {}
  } else if (a === 'recreate') {
    logError('input health', 'pet window stopped receiving the mouse; rebuilding it');
    rebuildPetWindow();
  }
}
// one of our own normal windows (settings, update popup) under the cursor: the pet is legitimately not getting the mouse
function cursorOverOtherWindow(cur) {
  try {
    return BrowserWindow.getAllWindows().some(w => w !== petWin && !w.isDestroyed() && w.isVisible() && w.isFocusable()
      && (b => cur.x >= b.x && cur.x < b.x + b.width && cur.y >= b.y && cur.y < b.y + b.height)(w.getBounds()));
  } catch { return false; }
}
function rebuildPetWindow() {
  const old = petWin; petWin = null;
  try { if (old && !old.isDestroyed()) old.destroy(); } catch {}
  resetInteraction();
  createPetWindow();
}
// Multi-pet mode (settings.showAll && more than one buddy owned): one satellite window per other owned buddy. Nothing exists otherwise.
const companions = createCompanions({
  BrowserWindow, createRig, screen, store, characterById, petBox, fullState: () => fullState(), worldDisplays: () => worldDisplays(), cursor: () => devCur || screen.getCursorScreenPoint(),
  lead: () => ({ pos: engine.pos, size: engine.size }), leadActor: () => ({ id: store.get().active, engine, shown: !!(petWin && !petWin.isDestroyed() && petWin._shown) }), indexPath: INDEX, preloadPath: path.join(__dirname, 'preload.js'), softwareGL: useSoftwareGL,
  gates: () => { const mr = !!(mischief && mischief.isRunning()); return { userHidden, fsDisplays, leadBusy: !!engine.script || mr, leadSpeaking: engine.isSpeaking(Date.now()), focus: studyFocusing(), mischiefRunning: mr }; },
  log: (...a) => devLog(...a), logError,
});
ipcMain.on('pet:seen', (_e, a) => { const sat = a && a.sat && companions.get(a.sat); if (sat) sat.seen(); else inputHealth.seen(); });   // the renderer got a mouse event: input works
function syncEngineSettings() {
  const s = store.get().settings;
  const focus = studyFocusing();   // a running study focus block holds the buddy in place (calm, no antics)
  engine.setSettings({ speed: s.speed, personality: s.personality, mischief: s.mischief, stayPut: !!s.stayPut || focus, focus, reduceMotion: !!s.reduceMotion });
  if (s.antics === false) engine.cancelScript('settings');
  engine.setSize(sizeFor(store.get().active, s.size));
}
let _lastActive = null;
// Change the main buddy and / or the collection; with a full desktop the buddies that are out stay out (companions.js hideForLimit).
function setBuddies(patch) {
  const before = store.get(), hide = hideForLimit(before, { ...before, ...patch }, useSoftwareGL, (id) => !!characterById(id));
  store.set(hide ? { ...patch, settings: { hideBuddies: hide } } : patch);
}
function syncActiveChar() {
  const id = store.get().active, c = characterById(id);
  if (id !== _lastActive) { engine.cancelScript('char'); _lastActive = id; anticPlanner.reset(Date.now()); devLog('character', id); }
  engine.setMoveType(c && c.move ? c.move : 'walk'); engine.setGait(c && c.gait ? c.gait : 'hop'); engine.setSize(sizeFor(id, store.get().settings.size));
  scheduleAntic();
  companions.sync();   // the lead changed: the old lead becomes a satellite, the new lead's satellite goes
}

// --- window awareness + fullscreen detection ---------------------------------
// ONE probe (fgprobe.js) per poll returns the foreground window, the shell's notification state and the z-ordered window list, all in
// physical pixels. fullscreen.js decides which displays a fullscreen app covers; the foreground rect also gives the engine a "ledge".
// Fails safe: any error/uncertainty -> no ledge; a failed probe HOLDS the last fullscreen state (capped at ~2 minutes, see fullscreen.createTracker).
const OWN_PIDS = new Set([process.pid]);
const fsTracker = fsdetect.createTracker();
let fgBusy = false;
let fsDisplays = new Set();   // display ids currently covered by a fullscreen app
let pendingPopup = null;      // { version }: an update popup that is waiting for the fullscreen app to go away
let fsCheckedAt = 0, popupAskedAt = 0;   // last successful fullscreen check; when a waiting popup asked for a fresh one
const sameIds = (a, b) => a.size === b.size && [...a].every(id => b.has(id));
function physDisplays() {     // physical-pixel rect per display, so a window rect compares directly with it on any DPI mix
  return screen.getAllDisplays().map(d => {
    let r = d.bounds; try { r = screen.dipToScreenRect(null, d.bounds); } catch {}
    return { id: d.id, rect: { x: r.x, y: r.y, w: r.width, h: r.height } };
  });
}
function pollForeground() {
  try {
    if (process.platform !== 'win32') { engine.setLedge(null); return; }
    if (userHidden && !pendingPopup) { engine.setLedge(null); return; }   // nothing on screen: don't spawn the probe
    if (fgBusy) return;
    const aware = store.get().settings.windowAware;
    fgBusy = true;
    fgProbe.query((stdout) => {
      fgBusy = false;
      try {
        const p = stdout ? fsdetect.parseProbe(stdout) : null;
        if (!p) { engine.setLedge(null); setFullscreen(fsTracker.update(null, Date.now())); return; }   // failed probe: hold the last state
        fsCheckedAt = Date.now();
        setFullscreen(fsTracker.update(fsdetect.fullscreenDisplays({ windows: p.windows, displays: physDisplays(), ns: p.ns, fg: p.fg, ownPids: OWN_PIDS }), Date.now()));
        engine.setLedge(aware ? ledgeFor(p.fg) : null);
      } catch { engine.setLedge(null); }
    });
  } catch { fgBusy = false; engine.setLedge(null); }
}
// perch on a normal floating foreground window's top edge (DIP). null = no ledge.
function ledgeFor(fg) {
  if (!fg || fsdetect.SHELL_CLASSES.has((fg.cls || '').trim())) return null;
  const dr = screen.screenToDipRect(null, { x: fg.rect.x, y: fg.rect.y, width: fg.rect.w, height: fg.rect.h });   // converts the whole rect: the corner trick breaks on mixed DPI
  const x0 = dr.x, y0 = dr.y, x1 = dr.x + dr.width, y1 = dr.y + dr.height, w = dr.width, h = dr.height;
  const d = screen.getDisplayNearestPoint({ x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2) });
  if (fsDisplays.has(d.id)) return null;
  const wa = d.workArea;
  const coversWork = (x0 <= wa.x + 4 && x1 >= wa.x + wa.width - 4 && y0 <= wa.y + 4);
  const normal = w > 220 && h > 120 && y0 > wa.y + 48 && y0 < wa.y + wa.height - 80 && !coversWork;
  return normal ? { x0: x0 + 8, x1: x1 - 8, y: y0 } : null;
}
// a new set of fullscreen displays: log it, silence everything that must not run over a movie, keep the sprite on a free display
function setFullscreen(next) {
  if (sameIds(next, fsDisplays)) return;
  fsDisplays = next;
  devLog('fullscreen', { displays: [...next] });   // display ids only
  if (next.size) stopFullscreenActivity();
  moveOffFullscreen();
  syncWorld();
  applyVisibility();
  if (!next.size && pendingPopup) { const v = pendingPopup.version; pendingPopup = null; showUpdatePopup(v); }
}
// antics, the chase toy, pranks and their overlays stop at once; an update popup that is already up goes away and comes back later
function stopFullscreenActivity() {
  try { engine.cancelScript('fullscreen'); } catch {}
  try { toy.destroy(); } catch {}
  try { if (mischief) mischief.stop('fullscreen'); } catch {}
  if (updatePopupWin && !updatePopupWin.isDestroyed()) { pendingPopup = { version: updatePopupVersion }; closeUpdatePopup(); }
}
// if the sprite is on (or touches) a covered display and another display is free, move it across while it is hidden
function moveOffFullscreen() {
  if (!fsDisplays.size || !spriteTouchesFullscreen()) return;
  const free = screen.getAllDisplays().filter(d => !fsDisplays.has(d.id));
  if (!free.length) return;   // all covered: stays hidden where it is
  syncWorld();
  const cur = screen.getCursorScreenPoint();
  engine.rescue(geo.homePosition(engine.size, free, cur));
  resetInteraction();
  devLog('sprite moved off the fullscreen display');
}

// --- settings / shop window ---------------------------------------------
function shopTip(tries = 0) {
  try {
    const s = store.get(), news = whatsnew.wantsHint(s); if (!news && !launch.wantsShopTip(s)) return;
    if (examQuiet()) { if (tries < 20) setTimeout(shopTip, 15000, tries + 1); return; }   // hidden, busy, already talking or studying: a little later
    if (news) { petEventOut('say', { kind: 'news', force: true }); store.set({ newsTold: whatsnew.NEWS.id }); return; }   // says how to open the window too, so no tip as well
    petEventOut('say', { kind: 'shopTip', force: true }); store.set({ shopTips: (Number(s.shopTips) || 0) + 1 });
  } catch (e) { logError('shop tip', e); }
}
function openSettings() {
  if (store.get().shopSeen !== true) store.set({ shopSeen: true });
  if (settingsWin) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 1040, height: 720, minWidth: 760, minHeight: 560, title: 'Study Buddy',
    backgroundColor: '#0a0e19', show: false,
    icon: path.join(ASSETS, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  settingsWin.setMenuBarVisibility(false);
  settingsWin.loadFile(path.join(__dirname, '..', 'settings', 'settings.html'));
  settingsWin.once('ready-to-show', () => settingsWin.show());
  settingsWin.on('closed', () => { settingsWin = null; });
}

// --- broadcast state (settings window + overlays for size/speech/etc) ----
function fullState() {
  const s = store.get();
  const pool = rollPool(s.owned).map(c => c.id);
  return { ...s, lockedIds: lockedIds(s.owned), catalog: CHARACTERS, currency: CURRENCY, rarities: RARITIES, personalities: PERSONALITIES,
    cosmeticCatalog: COSMETICS, rate: sparkRate(), gumballCost: gumballCost(), gumballPool: pool, buddyHidden: userHidden,
    news: whatsnew.unread(s) ? whatsnew.NEWS : null, study: studyView(), softwareGL: useSoftwareGL, desktopIds: companions.outIds(), maxExtras: MAX_SATS, devTools: DEV_TOOLS, infiniteSparks: economy.infinite, mischiefOn: mischiefEnabled(), update, platform: process.platform, appVersion: app.getVersion() };
}
function pushState() {
  const payload = fullState();
  for (const w of [petWin, settingsWin]) if (w && !w.isDestroyed()) w.webContents.send('state', payload);
  companions.broadcast('state', payload);
}

// --- economy -------------------------------------------------------------
// every owned buddy's feed level counts (the Care text always said "your whole collection earns faster"; only the active one used to)
function sparkRate() { const s = store.get(); return economy_.sparkRate(s.owned, s.levels); }
const unfedRate = () => economy_.sparkRate(store.get().owned, null);   // what study pay is based on
let lastTick = Date.now();
// The tick pays for at most a few seconds: a sleeping PC (timers frozen for hours) or a clock change used to pay, or take away, the whole gap.
setInterval(() => { const now = Date.now(); const gap = now - lastTick; lastTick = now;
  if (economy_.looksLikeWake(gap)) onWake('timer-gap');   // also catches sleeps that never raise a powerMonitor event (Modern Standby)
  const s = store.get(); if (!s.settings.paused) store.tick({ sparks: economy_.earn(s.sparks, sparkRate(), gap) }); }, 1000);
setInterval(() => { const s = store.get(); for (const w of [petWin, settingsWin]) if (w && !w.isDestroyed()) w.webContents.send('sparks', s.sparks); }, 1000);

// --- tray ----------------------------------------------------------------
function buildTray() {
  let img = nativeImage.createFromPath(path.join(ASSETS, 'tray.png'));
  if (IS_MAC) {
    // the menu bar is ~22pt tall: a raw 32px image shows huge. Use 16px @1x + 32px @2x.
    const small = nativeImage.createFromPath(path.join(ASSETS, 'tray16.png'));
    if (!small.isEmpty() && !img.isEmpty()) {
      const mac = nativeImage.createEmpty();
      mac.addRepresentation({ scaleFactor: 1, buffer: small.toPNG() });
      mac.addRepresentation({ scaleFactor: 2, buffer: img.toPNG() });
      img = mac;
    } else if (!img.isEmpty()) img = img.resize({ width: 16, height: 16 });
  }
  tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img);
  tray.setToolTip(TOOLTIP); refreshTrayMenu();
  tray.on('click', () => openSettings());
  tray.on('right-click', () => refreshTrayMenu());   // the study status line (and the dev status line) are rebuilt each time the menu opens
}
function devStatusLine() {
  const sec = (ms) => (ms == null ? '-' : '~' + Math.round(ms / 1000) + 's');
  const pn = mischief && mischiefEnabled() ? mischief.nextInMs() : null;
  const freq = store.get().settings.deskMischiefFreq || 'normal';
  return 'next antic ' + sec(anticDueAt ? Math.max(0, anticDueAt - Date.now()) : null) + ' / next prank ' + sec(pn) + ' (' + (mischiefChaos ? 'chaos' : freq) + ')';
}
function refreshTrayMenu() {
  if (!tray) return; const s = store.get(); const shown = overlaysVisible();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Shop & Settings…', click: () => openSettings() },
    { label: '📂  Open the Drive', click: () => shell.openExternal(DRIVE_URL) },
    { type: 'separator' },
    { label: s.settings.paused ? '▶  Resume idle points' : '⏸  Pause idle points', click: () => toggle('paused') },
    { label: shown ? '🙈  Hide buddy' : '👋  Show buddy', click: () => { if (shown) hideBuddy(); else showBuddy(); refreshTrayMenu(); } },
    { label: '🧲  Bring buddy back', click: () => bringBuddyBack() },
    { label: 'Show all my buddies', type: 'checkbox', checked: !!s.settings.showAll, enabled: s.owned.length > 1, click: (mi) => applySettingsPatch({ showAll: mi.checked }) },
    studyMenu(),
    { label: 'Start on login', type: 'checkbox', checked: s.settings.startOnBoot, click: (mi) => setStartOnBoot(mi.checked) },
    { type: 'separator' },
    { label: 'About', click: () => openSettings() },
    ...(process.platform === 'win32' ? [{ label: 'Stop mischief', enabled: mischiefEnabled(), click: () => stopMischief() }] : []),
    ...(DEV ? [{ type: 'separator' }, { label: devStatusLine(), enabled: false }, { label: 'DEV: unlock every buddy', click: () => devUnlock('all') }, { label: 'DEV: unlock Captain Cram', click: () => devUnlock('hero') }, { label: 'DEV: unlock Pib (cat)', click: () => devUnlock('cat') },
      { label: 'DEV: cat chase', click: () => devTrigger('chase') }, { label: 'DEV: hero landing', click: () => devTrigger('landing') },
      { label: 'DEV: hero patrol', click: () => devTrigger('patrol') }, { label: 'DEV: hero power up', click: () => devTrigger('powerup') },
      { label: 'DEV: unlock Merlo (wizard)', click: () => devUnlock('wizard') }, ...['levitate', 'potion', 'blink', 'study', 'starshow'].map(n => ({ label: 'DEV: wizard ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Maple (red panda)', click: () => devUnlock('panda') }, ...scripts.ANTIC_NAMES.panda.map(n => ({ label: 'DEV: red panda ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Hoot (owl)', click: () => devUnlock('owl') }, ...scripts.ANTIC_NAMES.owl.map(n => ({ label: 'DEV: owl ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Bobbin (spider)', click: () => devUnlock('spider') }, ...scripts.ANTIC_NAMES.spider.map(n => ({ label: 'DEV: spider ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Squiggle (octopus)', click: () => devUnlock('octopus') }, ...scripts.ANTIC_NAMES.octopus.map(n => ({ label: 'DEV: octopus ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Biscuit (capybara)', click: () => devUnlock('capybara') }, ...scripts.ANTIC_NAMES.capybara.map(n => ({ label: 'DEV: capybara ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Cog (robot)', click: () => devUnlock('robot') }, ...scripts.ANTIC_NAMES.robot.map(n => ({ label: 'DEV: robot ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Dune (fox)', click: () => devUnlock('fox') }, ...scripts.ANTIC_NAMES.fox.map(n => ({ label: 'DEV: fox ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Pebble (penguin)', click: () => devUnlock('penguin') }, ...scripts.ANTIC_NAMES.penguin.map(n => ({ label: 'DEV: penguin ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: unlock Ember (dragon)', click: () => devUnlock('dragon') }, ...scripts.ANTIC_NAMES.dragon.map(n => ({ label: 'DEV: dragon ' + n, click: () => devTrigger(n) })),
      { label: 'DEV: mischief', submenu: [...Object.keys(MGAGS.G).map(id => ({ label: MGAGS.G[id].label, click: () => devPrank(id) })), { type: 'separator' },
        { label: 'chaos: a prank every 30-90 s', type: 'checkbox', checked: mischiefChaos, click: (mi) => { mischiefChaos = mi.checked; if (mischief) mischief.setChaos(mischiefChaos); devLog('mischief chaos', mischiefChaos); } }] }] : []),
    { label: 'Quit Study Buddy', click: () => { app.isQuiting = true; app.quit(); } },
  ]));
}
function toggle(key) { const s = store.get(); store.set({ settings: { [key]: !s.settings[key] } }); pushState(); refreshTrayMenu(); }

function setStartOnBoot(enabled) {
  store.set({ settings: { startOnBoot: enabled } });
  applyLoginItem(enabled, true);
  pushState(); refreshTrayMenu();
}
// Never register a login item from an unpackaged / dev-mode run: it would point Windows at
// electron.exe (or a temp build) and survive the test session.
function applyLoginItem(enabled, byUser) {
  if (!app.isPackaged || DEV) return;
  let approved = true;
  if (process.platform === 'win32') try { approved = launch.loginApproved(app.getLoginItemSettings({ args: [launch.HIDDEN_ARG] }).launchItems, byUser); } catch {}
  try { app.setLoginItemSettings({ openAtLogin: enabled, enabled: approved, args: [launch.HIDDEN_ARG] }); } catch {}
  // remove the entry an older version left behind under another name: it started the app a second time at login
  if (process.platform === 'win32') for (const name of launch.STALE_LOGIN_NAMES) { try { app.setLoginItemSettings({ openAtLogin: false, name }); } catch {} }
}

// --- auto update ---------------------------------------------------------
const UPDATE_RECHECK_MS = 4 * 3600 * 1000, UPDATE_RETRY_MS = 15 * 60 * 1000;
let _updater = null;          // the electron-updater instance (once initialised)
let _installing = false;      // guard so we only trigger the install once
let _promptOpen = false;      // guard so we only show the restart dialog once

let updatePopupWin = null, updatePopupVersion = '';

// Quit everything and let NSIS swap in the new version, then relaunch.
function installUpdateNow() {
  if (IS_MAC) { try { closeUpdatePopup(); } catch {} shell.openExternal(RELEASES_URL); return; }
  if (_installing || !_updater) return;
  _installing = true;
  app.isQuiting = true;
  try { store.saveNow(); } catch {}
  try { closeUpdatePopup(); } catch {}
  try { companions.destroyAll(); } catch {}
  try { if (petWin && !petWin.isDestroyed()) petWin.destroy(); } catch {}
  try { if (settingsWin && !settingsWin.isDestroyed()) settingsWin.destroy(); } catch {}
  // isSilent = true (no installer wizard), isForceRunAfter = true (reopen after).
  setTimeout(() => { try { _updater.quitAndInstall(true, true); } catch { app.quit(); } }, 150);
}

function closeUpdatePopup() {
  if (updatePopupWin && !updatePopupWin.isDestroyed()) updatePopupWin.destroy();
  updatePopupWin = null;
}

// A small on-screen toast (bottom-right of the primary screen) that appears even
// when only the sprite is visible, no need to open Settings.
function showUpdatePopup(version) {
  if (_installing) return;
  if (fsDisplays.size) { pendingPopup = { version }; devLog('update popup waits for the fullscreen app'); return; }   // never over a movie / game
  // while the buddy is hidden nothing is polled, so 'no fullscreen app' may be hours old: let one fresh check run first (pollForeground), for at most 20 s
  if (process.platform === 'win32' && Date.now() - fsCheckedAt > 5000) {
    if (!popupAskedAt) popupAskedAt = Date.now();
    if (Date.now() - popupAskedAt < 20000) { pendingPopup = { version }; setTimeout(() => { if (pendingPopup && !fsDisplays.size) showUpdatePopup(pendingPopup.version); }, 2000); return; }
  }
  popupAskedAt = 0;
  pendingPopup = null; updatePopupVersion = version;
  if (updatePopupWin && !updatePopupWin.isDestroyed()) { updatePopupWin.showInactive(); return; }
  const wa = screen.getPrimaryDisplay().workArea;
  const W = 360, H = 168;
  updatePopupWin = new BrowserWindow({
    width: W, height: H, x: wa.x + wa.width - W - 18, y: wa.y + wa.height - H - 18,
    frame: false, transparent: true, resizable: false, movable: false, skipTaskbar: true,
    alwaysOnTop: true, hasShadow: false, show: false, fullscreenable: false, focusable: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  updatePopupWin.setAlwaysOnTop(true, 'screen-saver');
  updatePopupWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  updatePopupWin.loadFile(path.join(__dirname, '..', 'settings', 'update-popup.html'), { search: 'v=' + encodeURIComponent(version || '') + (IS_MAC ? '&mac=1' : '') });
  const uw = updatePopupWin;
  uw.once('ready-to-show', () => { if (!uw.isDestroyed()) uw.showInactive(); });   // shown without taking the keyboard from whatever is being typed
  uw.on('closed', () => { if (updatePopupWin === uw) updatePopupWin = null; });
}

// registered in every build (an unpackaged or dev build has no updater: the button then simply reports 'up to date')
ipcMain.handle('update:check', () => { try { if (_updater) _updater.checkForUpdates().catch(() => {}); else { update = { status: 'current', info: null }; pushState(); } } catch {} return true; });
ipcMain.handle('update:install', () => { installUpdateNow(); return true; });
ipcMain.on('update:later', () => { closeUpdatePopup(); });
function initUpdates() {
  if (isDev || DEV_BUILD) return; let autoUpdater;   // the dev build never checks for updates
  try { autoUpdater = require('electron-updater').autoUpdater; } catch { return; }
  _updater = autoUpdater;
  autoUpdater.autoDownload = !IS_MAC;              // Mac: unsigned apps can't self-install
  autoUpdater.autoInstallOnAppQuit = !IS_MAC;      // also install if the app is simply quit (Windows)
  autoUpdater.on('checking-for-update', () => { update = { status: 'checking', info: null }; pushState(); });
  autoUpdater.on('update-available', (i) => {
    if (IS_MAC) { update = { status: 'manual', info: { version: i.version } }; pushState(); showUpdatePopup(i.version); return; }
    update = { status: 'available', info: { version: i.version } }; pushState();
  });
  autoUpdater.on('update-not-available', () => { update = { status: 'current', info: null }; pushState(); });
  autoUpdater.on('error', (e) => { update = { status: 'error', info: { message: String(e && e.message || e) } }; pushState(); });
  autoUpdater.on('update-downloaded', (i) => {
    update = { status: 'downloaded', info: { version: i && i.version } }; pushState();
    if (tray && tray.displayBalloon) tray.displayBalloon({ title: 'Study Buddy', content: `Update ${i && i.version || ''} downloaded, ready to install.` });
    showUpdatePopup(i && i.version);          // on-screen toast, no need to open settings
  });
  setTimeout(() => { try { autoUpdater.checkForUpdatesAndNotify(); } catch {} }, 4000);
  // The app lives in the tray for weeks (start on login, laptops sleep instead of rebooting): look again every few hours, and soon after a failed check.
  const recheck = () => { if (_installing || update.status === 'downloaded' || update.status === 'manual') return; try { autoUpdater.checkForUpdates().catch(() => {}); } catch {} };
  const again = () => { recheck(); setTimeout(again, UPDATE_RECHECK_MS).unref(); }; setTimeout(again, UPDATE_RECHECK_MS).unref();   // a re-armed timeout, not another interval
  autoUpdater.on('error', () => { setTimeout(recheck, UPDATE_RETRY_MS).unref(); });
}

// --- IPC -----------------------------------------------------------------
ipcMain.handle('state:get', () => fullState());
ipcMain.handle('news:seen', () => { store.set({ newsSeen: whatsnew.NEWS.id }); pushState(); return true; });
ipcMain.handle('settings:patch', (_e, patch) => applySettingsPatch(patch));
function applySettingsPatch(patch) {
  patch = cleanPatch(patch); if (!Object.keys(patch).length) return fullState();   // unknown settings and impossible values stop here
  if (patch.sound === true && !store.get().settings.sound) petEventOut('chime', { kind: 'focus' });   // switched on: let it be heard once
  store.set({ settings: patch }); if (DEV) devLog('settings', Object.keys(patch).map(k => k + '=' + patch[k]).join(' '));
  if ('startOnBoot' in patch) setStartOnBoot(patch.startOnBoot);
  if ('showAll' in patch || 'hideBuddies' in patch) companions.sync();
  syncEngineSettings(); pushState(); refreshTrayMenu(); scheduleAntic(); if (mischief) { if (!mischiefEnabled()) mischief.stop('stopped'); mischief.refresh(); } return fullState();
}
// (the old direct 'buddy:unlock' purchase is gone: buddies only come out of the gumball machine)
// Each buddy you already own makes the next crank pricier: catalog.js gumballPrice.
const gumballCost = () => gumballPrice(store.get().owned);
// Gumball machine: spend Sparks for a random buddy you don't own yet.
ipcMain.handle('buddy:roll', () => {
  const s = store.get();
  const pool = rollPool(s.owned);                                            // every unowned buddy, any tier
  if (pool.length === 0) return { ok: false, reason: 'complete' };          // owns everything available
  const cost = gumballCost();
  if (!economy.canAfford(s.sparks, cost)) return { ok: false, reason: 'poor', cost };
  const got = pickWeighted(pool, Math.random);                               // rarity-weighted
  setBuddies({ sparks: economy.after(s.sparks, cost), owned: [...s.owned, got.id], active: got.id });
  syncActiveChar(); pushState();
  showHatch(got.id, got.name, got.rarity);   // egg-hatch reveal on the desktop
  awardBadges(7000);   // shown once the egg is gone
  const left = rollPool(store.get().owned).length;
  return { ok: true, got: got.id, name: got.name, rarity: got.rarity, emoji: got.id, remaining: left, sparks: store.get().sparks };
});
// --- egg-hatch reveal window --------------------------------------------
let hatchWin = null;
function showHatch(id, name, rarity) {
  try { if (hatchWin && !hatchWin.isDestroyed()) hatchWin.destroy(); } catch {}
  const wa = screen.getPrimaryDisplay().workArea; const W = 460, H = 460;
  hatchWin = new BrowserWindow({
    width: W, height: H, x: Math.round(wa.x + (wa.width - W) / 2), y: Math.round(wa.y + (wa.height - H) / 2),
    transparent: true, frame: false, resizable: false, movable: false, skipTaskbar: true,
    alwaysOnTop: true, hasShadow: false, show: false, fullscreenable: false, focusable: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  hatchWin.setAlwaysOnTop(true, 'screen-saver');
  hatchWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  hatchWin.loadFile(path.join(__dirname, '..', 'settings', 'reveal.html'),
    { search: `id=${encodeURIComponent(id)}&name=${encodeURIComponent(name || '')}&rarity=${encodeURIComponent(rarity || '')}` });
  const hw = hatchWin;   // every callback below is tied to THIS window: a second crank within 9 s used to lose its reveal to the first one's timer
  hw.once('ready-to-show', () => { if (!hw.isDestroyed()) hw.show(); });
  hw.on('closed', () => { if (hatchWin === hw) hatchWin = null; });
  setTimeout(() => { try { if (!hw.isDestroyed()) hw.destroy(); } catch {} }, 9000);  // safety
}
ipcMain.on('hatch:done', () => { try { if (hatchWin && !hatchWin.isDestroyed()) hatchWin.destroy(); } catch {} });

// --- DEV-ONLY testing tools (gated by DEV_TOOLS; absent in public builds) ---
ipcMain.handle('dev:addSparks', () => { if (!DEV_TOOLS) return fullState(); const s = store.get(); store.set({ sparks: +(s.sparks + 500000).toFixed(3) }); pushState(); return fullState(); });
ipcMain.handle('dev:sell', (_e, id) => {
  if (!DEV_TOOLS) return fullState();
  const s = store.get(); if (id === 'blob' || !s.owned.includes(id)) return fullState();
  const owned = s.owned.filter(x => x !== id);
  const active = (s.active === id) ? 'blob' : s.active;
  store.set({ owned, active }); syncActiveChar(); pushState(); return fullState();
});

// Wardrobe: buy a cosmetic with Sparks (the economy keeps dev builds infinite), equip/unequip per buddy and slot. Validation lives in shared/wardrobe.js.
// store.replace (not set): set() deep-merges, which could never remove an unequipped slot.
ipcMain.handle('cosmetic:buy', (_e, id) => {
  const r = wardrobe.buyCosmetic(store.get(), id, economy);
  if (r.ok) { store.replace({ ...store.get(), ...r.patch }); pushState(); }
  return r.ok ? { ok: true, sparks: store.get().sparks } : { ok: false, reason: r.reason, cost: r.cost };
});
ipcMain.handle('cosmetic:equip', (_e, charId, slot, id) => {
  const r = wardrobe.equipCosmetic(store.get(), charId, slot, id);
  if (r.ok) { store.replace({ ...store.get(), ...r.patch }); pushState(); }
  return r.ok ? { ok: true } : { ok: false, reason: r.reason };
});
ipcMain.handle('buddy:setActive', (_e, id) => { const s = store.get(); if (s.owned.includes(id)) { setBuddies({ active: id }); syncActiveChar(); pushState(); } return fullState(); });
ipcMain.handle('buddy:rename', (_e, id, name) => {
  const s = store.get(); if (!s.owned.includes(id)) return fullState();
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 18);
  store.set({ names: { ...s.names, [id]: clean } }); pushState(); return fullState();
});
ipcMain.handle('buddy:setColor', (_e, id, val) => {
  const s = store.get(); if (!s.owned.includes(id)) return fullState();
  // numeric hue (blob/ghost) is clamped; a named coat key (cat: ginger/grey/…) stored as-is
  let v = val;
  if (typeof val === 'number' || (typeof val === 'string' && /^\d+$/.test(val))) v = Math.max(0, Math.min(360, Math.round(Number(val))));
  store.set({ colors: { ...s.colors, [id]: v } }); pushState(); return fullState();
});
function feedCost(level) { return 50 * (level + 1); }
ipcMain.handle('buddy:feed', (_e, id) => {
  const s = store.get(); if (!s.owned.includes(id)) return { ok: false, reason: 'unowned' };
  const cur = (s.levels && s.levels[id]) || 0; const cost = feedCost(cur);
  if (!economy.canAfford(s.sparks, cost)) return { ok: false, reason: 'poor', cost };
  store.set({ sparks: economy.after(s.sparks, cost), levels: { ...s.levels, [id]: cur + 1 } }); pushState();
  // tell the pet to react happily
  if (petWin && !petWin.isDestroyed()) petWin.webContents.send('petEvent', { type: 'fed' });
  return { ok: true, level: cur + 1, sparks: store.get().sparks, next: feedCost(cur + 1) };
});

// pet input from the pet window. Dragging is driven by the GLOBAL cursor in the
// engine loop (the window moves with the pet, so local coords would feed back),
// so we just record the grab offset here.
// pet:* messages from a satellite window carry {sat:id}; no argument = the lead, exactly as before
const satOf = (a) => (a && a.sat ? companions.get(a.sat) : null);
ipcMain.on('pet:grab', (_e, a) => { const sat = satOf(a); if (sat) return sat.grab(); const c = screen.getCursorScreenPoint(); grabOff = { dx: c.x - engine.pos.x, dy: c.y - engine.pos.y }; dragStartAt = dragPingAt = Date.now(); engine.grab(); });
ipcMain.on('pet:drag', () => {});                       // no-op: loop drives drag from the global cursor
ipcMain.on('pet:dragPing', (_e, a) => { const sat = satOf(a); if (sat) return sat.dragPing(); dragPingAt = Date.now(); });   // renderer heartbeat while it believes a drag is live
ipcMain.on('pet:release', (_e, a) => { const sat = satOf(a); if (sat) return sat.release(); if (engine.dragging) engine.release(); grabOff = null; dragPingAt = 0; });
ipcMain.on('pet:tap', (_e, a) => { const sat = satOf(a); if (sat) return sat.tap(); engine.petted(); });
ipcMain.on('pet:speaking', (_e, ms, a) => { const sat = satOf(a); if (sat) return sat.speaking(ms); engine.holdForSpeech(Date.now(), Number(ms)); });   // a speech line is showing: stand still until it is gone

ipcMain.handle('study:cmd', (_e, action, arg, extra) => { const r = studyCommand(action, arg, extra); return { ok: r === true, reason: typeof r === 'string' ? r : '', study: studyView() }; });
ipcMain.on('app:openSettings', () => openSettings());
ipcMain.on('app:toggle', (_e, key) => toggle(key));
ipcMain.on('app:hideBuddy', () => { hideBuddy(); refreshTrayMenu(); pushState(); });
ipcMain.on('app:showBuddy', () => { showBuddy(); refreshTrayMenu(); pushState(); });
ipcMain.on('app:openEmail', () => shell.openExternal('mailto:christopherblairhook@gmail.com'));
ipcMain.on('app:openDrive', () => shell.openExternal(DRIVE_URL));
ipcMain.on('app:openWhatsApp', () => shell.openExternal('https://wa.me/27729633580'));
ipcMain.on('app:quit', () => { app.isQuiting = true; app.quit(); });

// --- recovery: watchdog + "Bring buddy back" -------------------------------------
// Drop any half-finished drag (the renderer lost its pointerup, crashed, or the window was hidden mid-drag).
function resetInteraction() {
  grabOff = null; dragPingAt = 0;
  try { engine.forceRelease(); } catch (e) { logError('forceRelease', e); }
  if (petWin && !petWin.isDestroyed() && !petWin.webContents.isDestroyed()) { try { petWin.webContents.send('petEvent', { type: 'resetInput' }); } catch {} }
}
function reassertWindowStyles() {
  if (!petWin || petWin.isDestroyed() || !petWin._shown) return;
  petWin._interactive = null; petWin._topAt = 0;            // next tick re-applies click-through / interactive and the z-order
  try { petWin.setAlwaysOnTop(true, 'screen-saver'); if (petWin.moveTop) petWin.moveTop(); } catch {}
}
function runWatchdog() {
  try {
    const alive = !!(petWin && !petWin.isDestroyed());
    const now = Date.now();
    const acts = watchdog.assess({
      hasWindow: alive, userHidden, shown: alive && petWin._shown !== false,
      winBounds: alive ? petWin.getBounds() : null, wantBounds: alive ? petWin._want : null,
      dragging: engine.dragging, dragPingAge: now - dragPingAt, dragAge: now - dragStartAt,
      scripted: !!engine.script, wrapping: !!engine._wrapping, pos: engine.pos, size: engine.size, displays: engine.displays,
    });
    for (const a of acts) {
      if (a === 'recreateWindow') { if (petGaveUp) continue; logError('watchdog', 'pet window missing; recreating'); createPetWindow(); }
      else if (a === 'rescue') { devLog('watchdog: sprite off-screen, rescuing', engine.pos); engine.rescue(); resetInteraction(); }
      else if (a === 'releaseDrag') { devLog('watchdog: stuck drag released'); resetInteraction(); }
      else if (a === 'fixBounds') { try { petWin.setBounds(petWin._want); devLog('watchdog: window bounds re-applied'); } catch {} }
      else if (a === 'reassertMouse') { petWin._interactive = null; }
      else if (a === 'reassertTop') { petWin._topAt = 0; }
    }
  } catch (e) { logError('watchdog', e); }
}
function refreshAfterWake() {
  try { syncWorld(); reassertWindowStyles(); runWatchdog(); } catch (e) { logError('wake', e); }
}
// Back from sleep / lock / a frozen process. Users reported a buddy that is visible but cannot be clicked or dragged after the PC slept, and it
// cannot be reproduced on demand: Windows can drop the window's mouse style, its GPU surface or its place in the z-order while asleep, and the
// in-place re-asserts above do not always bring them back. So the windows are REBUILT once per wake (fresh window, fresh renderer, fresh styles),
// the foreground probe is restarted (its pipe can be stale) and the interaction state starts clean. Several wake signals arrive together
// (resume, unlock-screen, the timer gap): one rebuild serves them all (wake.js).
let _wakeT = null, _wakeAt = 0;
function onWake(why) {
  if (_wakeT || app.isQuiting) return;
  const t0 = Date.now(); if (wake.tooSoon(t0, _wakeAt)) { setTimeout(refreshAfterWake, 800); return; }
  _wakeAt = t0; devLog('wake', why);
  _wakeT = setTimeout(() => {
    _wakeT = null;
    try {
      lastTick = Date.now();
      try { fgProbe.restart(); } catch {} fgBusy = false;
      syncWorld();
      if (petWin && !petWin.isDestroyed() && !petGaveUp) rebuildPetWindow();
      try { companions.rebuildWindows(); } catch (e) { logError('wake companions', e); }
      inputHealth.seen();
      runWatchdog();
    } catch (e) { logError('wake', e); }
  }, wake.SETTLE_MS);
}
// Tray item: recentre the sprite on the screen the mouse is on and reset all interaction state.
function bringBuddyBack() {
  try {
    userHidden = false;
    if (petGaveUp) { petGaveUp = false; reloadGov.reset(); if (tray) tray.setToolTip(TOOLTIP); }   // manual retry
    if (!petWin || petWin.isDestroyed()) createPetWindow();
    syncWorld();
    toy.destroy();
    engine.rescue(geo.homePosition(engine.size, engine.displays, screen.getCursorScreenPoint()));
    resetInteraction();
    companions.forEach((sat, i) => { const h = geo.homePosition(sat.engine.size, sat.engine.displays, screen.getCursorScreenPoint()); sat.rescue({ x: h.x + (i % 2 ? -1 : 1) * sat.engine.size * 1.3 * (1 + (i >> 1)), y: h.y }); });
    petWin._shown = null; petWin._want = null; applyVisibility(); reassertWindowStyles();
    refreshTrayMenu(); pushState(); scheduleAntic();
  } catch (e) { logError('bringBuddyBack', e); }
}

// --- antics: the cat's butterfly chase / Captain Cram's stunts ---------------------------------
// ONE scheduled timeout (re-armed after each firing); nothing runs between antics.
let anticTimer = null, anticDueAt = 0;
const anticPlanner = scripts.createAnticPlanner(Math.random); anticPlanner.reset(Date.now());
const anticCharId = () => { const id = store.get().active; return scripts.ANTIC_NAMES[id] ? id : null; };
// delay undefined: recompute from the time since the last antic (a settings change never pushes a due antic back)
function scheduleAntic(delay) {
  clearTimeout(anticTimer); anticTimer = null; anticDueAt = 0;
  const id = anticCharId();
  if (!id || !store.get().settings.antics) return;
  const d = delay == null ? anticPlanner.delay(Date.now(), store.get().settings.mischief) : delay;
  anticDueAt = Date.now() + d; anticTimer = setTimeout(onAnticTimer, d); if (DEV) devLog('antic scheduled in ' + Math.round(d / 1000) + 's (' + id + ')');
}
// null = OK to play now; otherwise why not. A merely walking sprite is settled first; scripts, drags, sleep, jumps and climbs count as busy.
function anticBlocked() {
  const s = store.get().settings;
  if (!petWin || petWin.isDestroyed() || userHidden || !petWin._shown) return 'hidden';
  if (fsDisplays.size) return 'fullscreen';   // any covered display: no antics anywhere
  if (study.focusGate(studyStatus())) return 'study-focus';
  if (s.stayPut || s.reduceMotion || s.paused || !s.antics) return 'quiet';
  engine.settle();
  return engine.canStartScript(true) ? null : 'busy';
}
function onAnticTimer() {
  anticTimer = null; anticDueAt = 0;
  try {
    const why = anticBlocked();
    if (!why) { const ok = startAntic(); if (ok) anticPlanner.fired(Date.now()); scheduleAntic(ok ? undefined : 5000); }
    else { if (DEV) devLog('antic skipped: ' + why); scheduleAntic(why === 'busy' ? 1500 : 30000); }   // busy: a settled sprite is a hop from idle; otherwise look again in 30 s
  } catch (e) { logError('antic timer', e); scheduleAntic(10000); }
}
function startAntic(name) {
  const id = anticCharId(); if (!id) return false;
  const sc = scripts.makeScript(id, name); if (!sc) return false;
  const ok = engine.startScript(sc, Date.now());
  devLog('antic ' + (ok ? 'played' : 'skipped') + ' ' + id + ' ' + sc.name + (ok ? '' : ' (not-started)'));
  return ok;
}

// --- study timer (pomodoro) ----------------------------------------------------------------------
// The state machine is src/main/study.js (pure, wall clock). Here: tray menu, tick, calm focus (engine stayPut + no antics/mischief/chatter), celebration, stats.
const studyTimer = study.createStudy({ now: Date.now, autoNext: () => store.get().settings.studyAuto === true, rate: unfedRate, emit: (e) => { try { onStudyEvent(e); } catch (err) { logError('study event', err); } } });
const studyStatus = () => studyTimer.status();
const studyFocusing = () => study.isFocusing(studyStatus());
const studyParts = {}, studyDo = {};   // each study feature below adds its part of the Study tab's data (name -> () => data) and its commands (action -> (command) => true, or a short reason why not)
const studyView = () => ({ ...studyStatus(), stats: { ...study.viewStats(store.get().study, study.dayKey(Date.now())), perMin: study.perMinute(unfedRate()), goalBonus: study.goalBonusFor(studyGoal()), sparks: Math.floor(Number((store.get().study || {}).sparks) || 0) },
  ...Object.fromEntries(Object.entries(studyParts).map(([k, f]) => [k, f()])) });
const STUDY_CELEBRATE = { wizard: 'starshow', hero: 'powerup', cat: 'chase', panda: 'tumble', owl: 'headspin', dragon: 'soar', penguin: 'slide', fox: 'zoomies', octopus: 'juggle', spider: 'harp', capybara: 'oranges', robot: 'dance' };   // each character's best antic; others get sparkles + a happy squish
function studySay(kind) { petEventOut('say', { kind, force: true }); }
// daily goal + the last 7 days
const studyGoal = () => studyView_.goalOf(store.get().settings);
studyParts.history = () => study.viewHistory(store.get().study, study.dayKey(Date.now()), studyGoal());
studyDo.goal = (c) => { store.set({ settings: { studyGoal: c.goal } }); pushState(); return true; };
// The buddy is hidden behind fullscreen apps (lecture videos, PDFs) and can be hidden by hand: the end of a block must still reach the user.
// A normal system notification (Windows itself holds it back during presentations / Do Not Disturb). Off with settings.studyNotify = false.
let studyNote = null;
function studyNotify(title, body, onClick) {
  try { if (store.get().settings.studyNotify === false || !Notification.isSupported()) return; const n = new Notification({ title, body, icon: path.join(ASSETS, 'icon.png'), silent: !!store.get().settings.sound });   // our own chime rings instead of the system sound
    if (onClick) { studyNote = n; n.on('click', () => { try { onClick(); } catch (e) { logError('notify click', e); } }); }   // kept: a collected notification loses its click
    n.show(); } catch (e) { logError('notify', e); }
}
const studyChime = (kind) => { if (store.get().settings.sound) petEventOut('chime', { kind }); };
function sendStudy() { const st = studyStatus(); for (const w of [petWin, settingsWin]) if (w && !w.isDestroyed()) w.webContents.send('study', st); companions.broadcast('study', st); }   // the extra buddies read along
// Pop-ups first, one after the other (Sparks, daily goal, badge), then the spoken line: all at once they covered each other.
function studyCelebrate(bonus, goalBonus, badge) {
  petEventOut('popup', { text: '+' + bonus + ' ⚡' });
  setTimeout(() => { if (!studyFocusing()) studySay(goalBonus ? 'studyGoal' : 'studyDone'); }, 1700 + (goalBonus ? 1500 : 0) + (badge ? 1700 : 0));
  if (goalBonus) setTimeout(() => { petEventOut('popup', { text: 'Daily goal! +' + goalBonus + ' ⚡' }); petEventOut('burst', { n: 18 }); }, 1500);   // after the first pop-up has faded
  const name = STUDY_CELEBRATE[store.get().active]; let ok = false;
  if (name && !store.get().settings.reduceMotion && !fsDisplays.size && !userHidden && petWin && petWin._shown) { try { engine.settle(); ok = engine.canStartScript(true) && startAntic(name); } catch (e) { logError('study celebrate', e); } }
  if (!ok) { petEventOut('sparkle', { n: 14 }); petEventOut('happy'); }
}
function onStudyEvent(e) {
  if (e.type === 'focusComplete') {
    const s = store.get();
    const r = study.recordFocus(s.study, { day: study.dayKey(Date.now()), minutes: e.minutes, bonus: e.bonus, goal: studyGoal() });
    store.set({ sparks: +(s.sparks + e.bonus + r.goalBonus).toFixed(3), study: r.stats });
    const badge = awardBadges(r.reached ? 3200 : 1700);   // after the Sparks pop-ups have faded
    setImmediate(() => { try { studyCelebrate(e.bonus, r.goalBonus, badge); } catch (err) { logError('study celebrate', err); } });   // after the break has begun, so the buddy is free to play
    studyChime(r.reached ? 'goal' : 'focus');
    if (r.reached) studyNotify('Daily goal reached', '+' + e.bonus + ' Sparks, and ' + r.goalBonus + ' more for your goal. Time for a break.');
    else studyNotify('Focus block done', '+' + e.bonus + ' Sparks. Time for a break.');
    return;
  }
  if (e.type === 'breakComplete') { studySay('studyBreak'); studyChime('break'); if (e.waiting) studyNotify('Break is over', 'Click here to start the next focus block.', () => { if (studyStatus().waiting) studyCommand('resume'); });
    else studyNotify('Break is over', 'The next focus block has started.'); return; }
  if (e.type === 'slept') { devLog('study: timer held for ' + Math.round(e.ms / 1000) + ' s of sleep'); return; }
  if (e.type === 'stopped') { studySay('studyStop'); return; }
  syncEngineSettings();   // phase / pause / resume: re-evaluate calm mode
  if (studyFocusing() && engine.state === 'sleep') engine.setState('idle', 300);   // a nap that spans the start of focus ends now
  if (studyFocusing()) { try { if (mischief) { mischief.stop('study-focus'); mischief.refresh(); } } catch {} }
  else if (mischief) { try { mischief.refresh(); } catch {} }
  if (tray && !petGaveUp) tray.setToolTip(studyStatus().phase === 'idle' ? TOOLTIP : TOOLTIP + ' | ' + study.statusLine(studyStatus(), studyView().stats));
  sendStudy(); pushState(); refreshTrayMenu(); armStudyTick();
}
function startStudy(key, over) { if (studyTimer.start(key, over)) studySay('studyStart'); }
// the one place the tray and the settings Study tab both go through (the renderer's request is validated first)
function studyCommand(action, arg, extra) {
  const c = studyView_.parseCommand(action, arg, extra); if (!c) return false;
  if (studyDo[c.action]) return studyDo[c.action](c);
  if (c.action === 'start') { startStudy(c.preset); return true; }
  return !!studyTimer[c.action]();
}
// custom lengths: remembered in the settings; the Study tab and the tray start a timer with them
const studyCustom = () => studyView_.customOf(store.get().settings);
studyParts.custom = studyCustom;
studyDo.custom = (c) => { store.set({ settings: { studyFocusMin: c.focus, studyBreakMin: c.brk } }); pushState(); refreshTrayMenu(); return true; };
studyDo.startCustom = (c) => { studyDo.custom(c); startStudy('custom', { focusMs: c.focus * 60000, breakMs: c.brk * 60000 }); return true; };
const studyCustomItem = () => { const c = studyCustom(); return { label: 'Start custom (' + c.focus + ' / ' + c.brk + ')', click: () => studyCommand('startCustom', undefined, studyCustom()) }; };
// No always-on interval: a one-second timeout that is armed only while a block is running (and re-arms itself). It advances the clock
// (also finishing a block that ended while the PC slept) and refreshes the ring + tooltip.
let studyTickT = null;
function armStudyTick() { const st = studyStatus(); if (!studyTickT && st.phase !== 'idle' && !st.paused && !st.waiting) studyTickT = setTimeout(studyTick, 1000); }
function studyTick() {
  studyTickT = null;
  try {
    studyTimer.tick();
    const st = studyStatus(); if (st.phase !== 'idle') { sendStudy(); if (tray && !petGaveUp) tray.setToolTip(TOOLTIP + ' | ' + study.statusLine(st, studyView().stats)); }
  } catch (e) { logError('study tick', e); }
  armStudyTick();
}
function studyMenu() {
  const st = studyStatus(), idle = st.phase === 'idle';
  return { label: 'Study timer', submenu: [
    { label: study.statusLine(st, studyView().stats), enabled: false }, { type: 'separator' },
    { label: 'Start 25 / 5', click: () => studyCommand('start', '25/5') }, { label: 'Start 50 / 10', click: () => studyCommand('start', '50/10') },
    studyCustomItem(),
    { label: st.waiting ? 'Start next block' : st.paused ? 'Resume' : 'Pause', enabled: !idle, click: () => studyCommand(st.paused || st.waiting ? 'resume' : 'pause') },
    { label: 'Skip', enabled: !idle && !st.waiting, click: () => studyCommand('skip') }, { label: 'Stop', enabled: !idle, click: () => studyCommand('stop') },
  ] };
}
// DEV run: pomo:<minutes> = that many minutes of focus and of break (pomo:1 = 1 + 1), pomo:s<seconds> (pomo:s10), pomo:25/5, pomo:50/10, pomo:pause|resume|skip|stop
function devStudy(arg) {
  const a = String(arg || '1'), m = /^s(\d+)$/.exec(a), n = /^\d+(\.\d+)?$/.exec(a);
  if (a === 'pause') studyTimer.pause(); else if (a === 'resume') studyTimer.resume(); else if (a === 'skip') studyTimer.skip(); else if (a === 'stop') studyTimer.stop();
  else if (study.PRESETS[a]) startStudy(a);
  else if (m || n) { const ms = m ? +m[1] * 1000 : +a * 60000; startStudy('25/5', { focusMs: ms, breakMs: ms }); }
}

// --- badges: checked after a focus block, after a crank and once at the start (people who used the app before badges existed get theirs then)
studyParts.badges = () => badges.view(store.get(), CHARACTERS.length, study.dayKey(Date.now()));
function awardBadges(showAfter = 0) {
  const s = store.get(), r = badges.check(s, CHARACTERS.length); if (!r.fresh.length) return false;
  store.set({ sparks: +(s.sparks + r.sparks).toFixed(3), study: { badges: r.ids } }); pushState(); if (DEV) devLog('badges', r.fresh.map(b => b.id).join(' '), '+' + r.sparks);
  setTimeout(() => { petEventOut('popup', { text: badges.cheer(r) }); petEventOut('burst', { n: 16 }); }, showAfter);
  return true;
}
// --- to-do list: the first open task is shown under the timer; ticking one off makes the buddy happy (quietly while a block runs)
studyParts.tasks = () => tasks.view((store.get().study || {}).tasks, examDay());
studyDo.taskAdd = studyDo.taskDone = studyDo.taskTop = studyDo.taskRemove = (c) => {
  const r = tasks.change((store.get().study || {}).tasks, c, examDay()); if (!r.ok) return r.reason;
  store.set({ study: { tasks: r.tasks } }); pushState();
  if (r.finished) { petEventOut('popup', { text: 'Done!' }); if (!studyFocusing()) petEventOut('happy'); }
  return true;
};
// --- exams: the list of the Study tab, and a friendly word about the nearest one now and then ------------------
const examDay = () => study.dayKey(Date.now()), savedExams = () => (store.get().study || {}).exams;
studyParts.exams = () => exams.view(savedExams(), examDay());
studyDo.examAdd = studyDo.examEdit = studyDo.examRemove = (c) => {
  const r = exams.change(savedExams(), c, examDay()); if (!r.ok) return r.reason;
  store.set({ study: { exams: r.exams } }); pushState(); return true;
};
const EXAM_CHECK_MS = 10 * 60000, EXAM_CHANCE = 0.3;   // looked at every 10 minutes; when a line is due it comes at a random one of those looks
let examSaidUp = null, examSeenDay = '';
// null = the buddy may talk about an exam now, otherwise why not
function examQuiet() {
  const s = store.get().settings;
  if (studyStatus().phase === 'focus') return 'study-focus';   // a paused block counts as well
  if (s.speech === false || s.chatter === 0 || s.paused) return 'quiet';
  if (userHidden || fsDisplays.size || !petWin || petWin.isDestroyed() || !petWin._shown) return 'hidden';
  if (engine.script || engine.dragging || engine.state === 'sleep' || engine.isSpeaking(Date.now()) || (mischief && mischief.isRunning())) return 'busy';
  return null;
}
function examTalk(chance) {
  const next = exams.nearest(savedExams(), examDay()); if (!next) return 'none';
  const why = examQuiet(); if (why) return why;
  const wall = Date.now(), up = process.uptime() * 1000, due = exams.talkDue({ wall, up, saidAt: (store.get().study || {}).examSaidAt, saidUp: examSaidUp });
  if (due === 'reset') store.set({ study: { examSaidAt: wall } });   // the clock was set back: wait three hours from here
  if (due !== 'yes') return due;
  if (Math.random() >= chance) return 'later';
  petEventOut('say', exams.talk(next)); examSaidUp = up; store.set({ study: { examSaidAt: wall } }); return 'said';
}
function examTick() {
  try {
    const day = examDay(); if (examSeenDay && examSeenDay !== day) pushState(); examSeenDay = day;   // past midnight: "tomorrow" is now "today" in an open window
    examTalk(EXAM_CHANCE);
  } catch (e) { logError('exam tick', e); }
  setTimeout(examTick, EXAM_CHECK_MS);
}
setTimeout(examTick, EXAM_CHECK_MS);

// --- desktop mischief ----------------------------------------------------------------------------
// ON by default for everyone since 0.7.1 (store migration v6; an explicit false stays off). Overlay illusions only: see src/main/mischief/manager.js.
const mischiefActivity = mlogic.createActivity();
let devDuring = null;
let mischief = null, mischiefHost = null, mischiefChaos = false, mfFlags = { locked: false, suspended: false }, devCursor = null, devAbortAt = 0;
function mischiefEnabled() { if (process.platform !== 'win32') return false; const v = store.get().settings.deskMischief; return v == null ? true : !!v; }
function petEventOut(type, data) { if (petWin && !petWin.isDestroyed()) petWin.webContents.send('petEvent', Object.assign({ type }, data || {})); }
function initMischief() {
  if (process.platform !== 'win32') return;   // other platforms: nothing is created, nothing is requested
  mischiefHost = createHost({ BrowserWindow, desktopCapturer, screen, getPetWin: () => petWin });
  mischief = createManager({
    platform: process.platform, now: Date.now, rand: Math.random, log: (...a) => devLog(...a), engine, host: mischiefHost, activity: mischiefActivity,
    settings: () => ({ enabled: mischiefEnabled() && !studyFocusing(), freq: store.get().settings.deskMischiefFreq || 'normal' }),
    flags: () => { const s = store.get().settings; return { userHidden, petShown: !!(petWin && !petWin.isDestroyed() && petWin._shown), paused: !!s.paused, stayPut: !!s.stayPut, reduceMotion: !!s.reduceMotion, othersBusy: companions.anyBusy(), fullscreen: fsDisplays.size > 0, locked: mfFlags.locked, suspended: mfFlags.suspended }; },
    holdBrain: (ms) => { engine.nextDecision = Math.max(engine.nextDecision || 0, Date.now() + ms); }, makeProbe: () => createProbe(), char: () => store.get().active, tint: () => Number((store.get().colors || {})[store.get().active]) || 0, cursor: () => devCursor || screen.getCursorScreenPoint(),
    emit: petEventOut, setFx: (fx) => { engine.mischief = fx; }, sleep: (ms) => new Promise(r => setTimeout(r, ms)),
    spriteBox: () => mlogic.R(engine.pos.x, engine.pos.y - engine.size * 0.3, engine.size, engine.size * 1.3),
    // keep the buddy ON SCREEN but out of the capture (Windows 10 2004+ WDA_EXCLUDEFROMCAPTURE): no blink right before a gag
    excludePet: (on) => { try { if (petWin && !petWin.isDestroyed()) { petWin.setContentProtection(!!on); if (!on) petWin._interactive = null; } } catch {} },   // re-apply the mouse style after the toggle
    hidePet: (on) => { try { if (petWin && !petWin.isDestroyed()) petWin.setOpacity(on ? 0 : (petWin._shown ? 1 : 0)); } catch {} },
    onGo: () => { if (devDuring) devDuring(); },
    onResult: (r) => { if (r.status === 'aborted' && devAbortAt) { devLog('ABORT-LATENCY', r.id, r.reason, (Date.now() - devAbortAt) + 'ms'); devAbortAt = 0; } },
  });
  ipcMain.on('mischief:ready', () => mischiefHost._ready());
  ipcMain.on('mischief:error', (_e, m) => mischiefHost._error(m));
  const stopNow = (why) => { if (mischief) mischief.stop(why); };
  try {
    powerMonitor.on('lock-screen', () => { mfFlags.locked = true; stopNow('session-locked'); }); powerMonitor.on('unlock-screen', () => { mfFlags.locked = false; });
    powerMonitor.on('suspend', () => { mfFlags.suspended = true; stopNow('suspended'); }); powerMonitor.on('resume', () => { mfFlags.suspended = false; });
  } catch {}
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, () => stopNow('display-changed'));
  mischief.schedule();
}
function stopMischief() {   // tray "Stop mischief": end the current prank right now and switch the feature off
  if (mischief) mischief.stop('stopped');
  store.set({ settings: { deskMischief: false } }); if (mischief) mischief.schedule(); pushState(); refreshTrayMenu();
}
function devPrank(id) {
  if (!DEV || !mischief) return;
  engine.cancelScript('dev'); resetInteraction(); engine.speakingUntil = 0; engine.setLedge(null); engine.pos.y = engine.floorAt(engine.pos.x); engine.onFloor = true; engine.vel.x = engine.vel.y = 0; engine.setState('idle', 1000);
  devLog('dev prank', id); return mischief.start({ only: id, force: true }).then((r) => { devLog('dev prank result', id, r && r.status, (r && r.reason) || '', { script: engine.script && engine.script.name, state: engine.state, speaking: engine.isSpeaking(Date.now()), onFloor: engine.onFloor, ledge: engine.onLedge() }); return r; });
}
// DEV: prove a prank restores the screen. Captures the target area (sprite hidden) before and after, compares in memory, logs the numbers. Nothing is saved.
async function devVerify(id) {
  if (!DEV || !mischief) return;
  const wins0 = BrowserWindow.getAllWindows().length, disp = mischiefHost.displays()[0], whole = mlogic.R(disp.bounds.x, disp.bounds.y, disp.bounds.width, disp.bounds.height);
  const grab = async () => { mischief.hidePetForVerify(true); await new Promise(r => setTimeout(r, 120)); const p = await mischiefHost.pixels(disp, whole); mischief.hidePetForVerify(false); return p; };
  // system state must not change either: notification state (2 = a fullscreen app is running, which turns on Do Not Disturb) and the tray layout
  const sp = createProbe(); sp.start();
  const sample = async () => { const s = await sp.request('scan', 5000); return s && { ns: s.ns, tray: (s.items || []).filter(i => i.k === 'tray').map(i => i.r.join(',')).join('|') }; };
  const sBefore = await sample(); let sDuring = null; devDuring = () => { setTimeout(async () => { sDuring = await sample(); }, 1800); };
  const before = await grab(); const res = await devPrank(id);
  await new Promise(r => setTimeout(r, 2200));   // sprite falls back to the floor
  const sAfter = await sample(); sp.stop(); devDuring = null;
  const after = await grab(), rects = (res && res.rects) || [];
  const cmp = mlogic.compareRegions(before, after, rects.length ? rects : [whole], disp);
  const sysOk = !!(sBefore && sDuring && sAfter && sBefore.ns === sDuring.ns && sBefore.ns === sAfter.ns && sBefore.tray === sDuring.tray && sBefore.tray === sAfter.tray);
  devLog('VERIFY', id, JSON.stringify({ ok: res && res.status === 'played' ? (cmp.mean < 0.001 && sysOk) : null, dims: [before && before.w, before && before.h, after && after.w, after && after.h, before && before.data && before.data.length], result: res && res.status, reason: res && res.reason, meanDiff: +cmp.mean.toFixed(5), pctChanged: +cmp.pct.toFixed(3), maxChannel: cmp.max, system: { nsBefore: sBefore && sBefore.ns, nsDuring: sDuring && sDuring.ns, nsAfter: sAfter && sAfter.ns, trayStable: !!(sBefore && sDuring && sAfter && sBefore.tray === sDuring.tray && sBefore.tray === sAfter.tray), trayBefore: sBefore && sBefore.tray, trayDuring: sDuring && sDuring.tray }, overlaysBefore: wins0, overlaysAfter: BrowserWindow.getAllWindows().length }));
}

// --- dev helpers (STUDYBUDDY_DEV=1 only) -------------------------------------------------------
function devUnlock(id) {
  if (!DEV) return;
  const s = store.get();
  if (id === 'all') { setBuddies({ owned: [...new Set([...s.owned, ...CHARACTERS.filter(c => c.implemented).map(c => c.id)])] }); syncActiveChar(); companions.sync(); pushState(); devLog('dev unlocked', store.get().owned.length); return; }
  if (!characterById(id)) return;
  setBuddies({ owned: s.owned.includes(id) ? s.owned : [...s.owned, id], active: id });
  syncActiveChar(); pushState(); devLog('dev unlocked', id);
}
function devTrigger(name) {
  if (!DEV) return false;
  const want = Object.keys(scripts.ANTIC_NAMES).find(id => scripts.ANTIC_NAMES[id].includes(name)); if (!want) return false;
  if (store.get().active !== want) devUnlock(want);
  if (userHidden) showBuddy();
  engine.cancelScript('dev'); resetInteraction();
  engine.target = null; engine._wantClimb = engine._peeking = false; engine.parachute = false;
  engine.pos.y = engine.floorAt(engine.pos.x); engine.onFloor = true; engine.vel.x = engine.vel.y = 0; engine.setState('idle', 1000);
  return startAntic(name);
}
function devSnapshot(tag) {
  const wins = BrowserWindow.getAllWindows().map(w => ({ id: w.id, vis: w.isVisible(), focusable: w.isFocusable(), focused: w.isFocused(), b: w.getBounds() }));
  devLog('SNAP', tag, { state: engine.state, script: engine.script && engine.script.name, pos: { x: Math.round(engine.pos.x), y: Math.round(engine.pos.y) }, dragging: engine.dragging,
    interactive: petWin && petWin._interactive, shown: petWin && petWin._shown, toy: toy._info(), windows: wins.length, focusedWin: BrowserWindow.getFocusedWindow() && BrowserWindow.getFocusedWindow().id });
}
function startDevRun() {
  const plan = devrun.parse(process.env.STUDYBUDDY_DEV_RUN || '');
  for (const step of plan) setTimeout(() => {
    try {
      devLog('DEV step', step.cmd, step.arg || '');
      switch (step.cmd) {
        case 'unlock': devUnlock(step.arg); break;
        case 'do': devLog('started:', devTrigger(step.arg)); break;   // do:<antic>, any buddy's antic by name
        case 'chase': case 'landing': case 'patrol': case 'powerup': case 'levitate': case 'potion': case 'blink': case 'study': case 'starshow': devLog('started:', devTrigger(step.cmd)); break;
        case 'snap': devSnapshot(step.arg || ''); break;
        case 'exam': devLog('exam talk:', examTalk(1)); break;   // the real path and every gate, only without the dice
        case 'pomo': devStudy(step.arg); break;   // "pomo:1@2000" = 1 min focus + 1 min break; see devStudy
        case 'flick': { // simulate a hard throw: grab, then release with a given velocity ("vx,vy")
          const [vx, vy] = (step.arg || '2500,-2500').split(',').map(Number);
          engine.cancelScript('dev'); engine.grab(); engine.vel.x = vx; engine.vel.y = vy; engine.release(); break; }
        case 'grab': engine.grab(); grabOff = { dx: engine.size / 2, dy: engine.size / 2 }; dragStartAt = dragPingAt = Date.now(); break;
        case 'release': engine.release(); grabOff = null; break;
        case 'cur': { const [x, y] = (step.arg || '').split(',').map(Number); devCur = Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null; break; }
        case 'fps': for (const w of BrowserWindow.getAllWindows()) if (/overlay\.html/.test(w.webContents.getURL())) w.webContents.executeJavaScript(`new Promise(r => { const g = []; let p = 0, t0 = 0; const f = (t) => { if (p) g.push(t - p); else t0 = t; p = t; if (t - t0 < 4000) requestAnimationFrame(f); else { g.sort((a, b) => a - b); r({ frames: g.length, median: +g[g.length >> 1].toFixed(1), p95: +g[Math.floor(g.length * 0.95)].toFixed(1), worst: +g[g.length - 1].toFixed(1) }); } }; requestAnimationFrame(f); })`).then(r => devLog('FPS', r)).catch(() => {}); break;   // frame gaps (ms) of a running prank, over 4 s
        case 'props': devLog('PROPS', { n: propRig && propRig.count(), web: engine.web && { spun: engine.web.threads.filter(t => t.k >= 1).length, of: engine.web.threads.length, snips: engine.web.snips }, prop: engine.prop && engine.prop.kind, line: !!engine.line, state: engine.state, pos: [Math.round(engine.pos.x), Math.round(engine.pos.y)] }); companions.forEach((sat) => devLog('PROPS sat', sat.id, { shown: sat.shown, n: sat.rig && sat.rig.count(), web: sat.engine.web && sat.engine.web.threads.filter(t => t.k >= 1).length, snips: sat.engine.web && sat.engine.web.snips, prop: sat.engine.prop && sat.engine.prop.kind, state: sat.engine.state, pos: [Math.round(sat.engine.pos.x), Math.round(sat.engine.pos.y)] })); break;
        case 'satdo': { const [id, n] = (step.arg || '').split(','), sat = companions.get(id); if (sat) { sat.engine.settle(); sat.engine.speakingUntil = 0; devLog('sat can start', { onFloor: sat.engine.onFloor, state: sat.engine.state, script: sat.engine.script && sat.engine.script.name, ledge: sat.engine.onLedge() }); devLog('sat started', id, n, sat.engine.startScript(scripts.makeScript(id, n), Date.now())); } break; }   // an extra buddy's antic
        case 'bringback': bringBuddyBack(); break;
        case 'prank': devPrank(step.arg); break;
        case 'set': { const [k, v] = (step.arg || '').split('='); if (k) applySettingsPatch({ [k]: /^-?[0-9]+(\.[0-9]+)?$/.test(v) ? +v : v === 'true' ? true : v === 'false' ? false : v }); break; }
        case 'fsstat': devLog('FSSTAT', { fs: [...fsDisplays], shown: petWin && petWin._shown, opacity: petWin && !petWin.isDestroyed() ? petWin.getOpacity() : null, interactive: petWin && petWin._interactive, pos: { x: Math.round(engine.pos.x), y: Math.round(engine.pos.y) },
          script: engine.script && engine.script.name, anticBlocked: anticBlocked(), prankBlocked: mischief ? mischief.blocked(false) : 'no-manager', world: engine.displays.map(d => d.id), probeAlive: fgProbe._test.state().alive }); break;
        case 'pair': devLog('pair', step.arg, companions.force(step.arg)); break;   // pair:meet | spook | zap | rescue (needs showAll and the right buddies)
        case 'antic': onAnticTimer(); break;                                  // the real scheduled path (gates included), not the forced dev trigger
        case 'prankgo': if (mischief) mischief.start({}).then(r => devLog('prankgo', r && r.status, r && r.reason)); break;   // real path: respects every gate
        case 'mstop': if (mischief) mischief.stop('stopped'); break;
        case 'mchaos': mischiefChaos = true; if (mischief) mischief.setChaos(true); break;
        case 'mnear': { const r = mischief && mischief.targets(); if (r && r[0]) { devAbortAt = Date.now(); devCursor = { x: Math.round(r[0].x + r[0].w / 2), y: Math.round(r[0].y + r[0].h / 2) }; } break; }
        case 'mfar': devCursor = null; break;
        case 'mverify': devVerify(step.arg).catch((e) => logError('mverify', e)); break;
        case 'mdown': case 'mmove': case 'mup': { // dev: synthesize pointer events straight into the pet renderer ("dx,dy[,held]" relative to the sprite)
          const [dx = 0, dy = 0, held = 0] = (step.arg || '').split(',').map(Number);
          if (!petWin || petWin.isDestroyed()) break;
          const dbg = petWin.webContents.debugger; if (!dbg.isAttached()) dbg.attach('1.3');   // CDP gives real `buttons` state, like a physical mouse
          dbg.sendCommand('Input.dispatchMouseEvent', { type: step.cmd === 'mdown' ? 'mousePressed' : step.cmd === 'mup' ? 'mouseReleased' : 'mouseMoved',
            x: Math.round(petWin._localX + engine.size / 2 + dx), y: Math.round(petWin._localY + engine.size / 2 + dy), button: step.cmd === 'mmove' && !held ? 'none' : 'left',
            buttons: held || step.cmd === 'mdown' ? 1 : 0, clickCount: step.cmd === 'mmove' ? 0 : 1, pointerType: 'mouse' }).catch((e) => devLog('cdp', String(e)));
          break; }
        case 'shot': { // dev: save the pet window (and the toy) as PNGs next to the log
          const dir = path.dirname(DEV_LOG || path.join(app.getPath('userData'), 'x'));
          if (petWin && !petWin.isDestroyed()) petWin.webContents.capturePage().then(i => fs.writeFileSync(path.join(dir, 'shot-' + (step.arg || 'pet') + '.png'), i.toPNG())).catch(() => {});
          if (propRig) propRig.windows().forEach((w, n) => w.webContents.capturePage().then(i => fs.writeFileSync(path.join(dir, 'shot-' + (step.arg || 'pet') + '-prop' + n + '.png'), i.toPNG())).catch(() => {}));
          toy._capture().then(i => { if (i) fs.writeFileSync(path.join(dir, 'shot-' + (step.arg || 'pet') + '-toy.png'), i.toPNG()); }).catch(() => {});
          break; }
        case 'offscreen': engine.pos.x = engine.world.x1 + 5000; engine.pos.y = engine.world.y0 - 5000; break;   // simulate a lost sprite
        case 'quit': app.isQuiting = true; app.quit(); break;
      }
    } catch (e) { logError('dev step ' + step.cmd, e); }
  }, step.at);
}
// DEV: pipe every window's console + crashes into the log
if (DEV) app.on('web-contents-created', (_e, wc) => {
  wc.on('console-message', (...a) => { const ev = a[0]; const level = ev && ev.level != null ? ev.level : a[1]; const msg = ev && ev.message != null ? ev.message : a[2];
    devLog('renderer[' + level + ']', msg); });
  wc.on('render-process-gone', (_e2, d) => devLog('ERROR render-process-gone', d));
});

// --- lifecycle -----------------------------------------------------------
let relayoutTimer = null;
function relayout() {
  clearTimeout(relayoutTimer);
  relayoutTimer = setTimeout(() => {
    try {
      const ids = new Set(screen.getAllDisplays().map(d => d.id));          // forget fullscreen flags of unplugged monitors
      fsDisplays = fsTracker.forget(ids);
      syncWorld(); moveOffFullscreen(); applyVisibility(); runWatchdog();
      if (petWin && !petWin.isDestroyed()) { petWin._interactive = null; petWin._topAt = 0; }   // monitors changed (DPI / layout): re-apply mouse style + z-order once
    } catch (e) { logError('relayout', e); }
  }, 300);
}

// Electron's default menu gives every window DevTools (Ctrl+Shift+I), reload and zoom shortcuts, which also let anyone edit their Sparks.
// Windows / Linux: no menu at all (copy / paste in text fields still work). macOS needs an app + edit menu for Cmd+Q and Cmd+C/V.
function setAppMenu() {
  if (DEV) return;   // dev runs keep the default menu (DevTools)
  try { Menu.setApplicationMenu(IS_MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null); } catch (e) { logError('menu', e); }
}
app.on('ready', () => {
  setAppMenu();
  try { if (process.platform === 'win32' && app.isPackaged) app.setAppUserModelId('com.chrishook.studybuddy'); } catch {}   // notifications show under the app's own name
  store.load();
  applyLoginItem(store.get().settings.startOnBoot);
  startEngine();
  createPetWindow();
  buildTray();
  initUpdates(); setTimeout(shopTip, 6000); setTimeout(awardBadges, 10000);
  // save immediately when the PC sleeps or shuts down (laptops often die asleep)
  try { for (const ev of ['suspend', 'shutdown', 'lock-screen']) powerMonitor.on(ev, () => { try { store.saveNow(); } catch {} }); } catch {}
  // after sleep / unlock / RDP the OS can drop topmost + the click-through style and reshuffle displays
  try { for (const ev of ['resume', 'unlock-screen']) powerMonitor.on(ev, () => onWake(ev)); } catch {}
  screen.on('display-added', relayout);
  screen.on('display-removed', relayout);
  screen.on('display-metrics-changed', relayout);
  setInterval(pollForeground, 1500);
  setInterval(runWatchdog, 2500);       // self-healing: off-screen sprite, stuck drag, drifted window, lost click-through/topmost
  scheduleAntic();
  initMischief();
  if (DEV) { devLog('userData', app.getPath('userData'), 'dev', DEV, 'infiniteSparks', economy.infinite); startDevRun(); }
  setTimeout(checkGraphicsOnce, 6000);   // see "Software-graphics safety net" at the top  // window-awareness / fullscreen poll (Windows), gentler on CPU
});
app.on('window-all-closed', () => { /* keep running in tray */ });
app.on('activate', () => { if (launch.activateOpensWindow(uptime())) openSettings(); });   // macOS: clicking the Dock icon opens Shop & Settings; the launch itself does not
app.on('before-quit', () => { app.isQuiting = true; clearTimeout(anticTimer); try { companions.destroyAll(); } catch {} try { if (mischief) mischief.stop('quit'); if (mischiefHost) mischiefHost.close(); killProbes(); } catch {} try { toy.destroy(); } catch {} try { if (propRig) propRig.destroy(); } catch {} try { fgProbe.stop(); } catch {} store.saveNow(); });
