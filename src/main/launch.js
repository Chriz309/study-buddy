'use strict';
// What a launch means (pure, no Electron). Study Buddy starts silently: only the buddy appears. The Shop & Settings window
// opens when the user asks for it (tray, double-click on the buddy, or opening the app again while it is already running).
//
// Why this needs rules: v0.9.1 set a Windows app id, and Electron names the "start on login" registry entry after that id.
// Everyone who updated kept the entry with the old name too, so Windows started the app twice at login, and the second
// launch opened the window. The old entry is removed (STALE_LOGIN_NAMES) and a background launch never opens anything.
const fs = require('fs');
const HIDDEN_ARG = '--hidden';                                  // passed by our own login entry
const STARTUP_QUIET_MS = 15000;                                 // a second launch this soon after the first is start-up noise, not a request
const STALE_LOGIN_NAMES = ['electron.app.Study Buddy'];         // names Electron used before the app id was set

const isBackgroundLaunch = (argv) => Array.isArray(argv) && argv.includes(HIDDEN_ARG);

// A second copy was started while this one runs. 'ignore' = do nothing, 'buddy' = show the buddy, 'window' = buddy + Shop & Settings.
function onSecondLaunch(argv, uptimeMs) {
  if (isBackgroundLaunch(argv)) return 'ignore';
  return uptimeMs < STARTUP_QUIET_MS ? 'buddy' : 'window';
}
// macOS raises "activate" for the launch itself (within the first moments) as well as for a click on the Dock icon. There is no second copy at
// login there, so the quiet time is short: someone who starts the app and clicks its icon again wants the window.
const MAC_QUIET_MS = 5000;
const activateOpensWindow = (uptimeMs) => uptimeMs >= MAC_QUIET_MS;

// Start on login may have been switched off in Task Manager. Windows keeps that apart from the entry itself, and re-registering the
// entry (done on every start) would silently switch it back on. items = getLoginItemSettings().launchItems. true = register as enabled.
function loginApproved(items, byUser) {
  if (byUser || !Array.isArray(items) || !items.length) return true;   // ticked in our own settings, or never registered before
  return items.some(i => i && i.enabled !== false);
}

// The window never opens by itself, so the buddy says how to open it: after the first starts, until it has been opened once.
const SHOP_TIPS = 3;
const wantsShopTip = (s) => !!s && s.shopSeen !== true && (Number(s.shopTips) || 0) < SHOP_TIPS && !(s.settings && s.settings.speech === false);

// Software graphics: a small flag file remembers that this PC could not draw with its graphics card. First line = the app version that found out
// (another version tries the card once more), or 'always' (written by hand) to stay in software mode for good.
const softwareGLNote = (version, webgl) => 'v' + version + '\nWebGL was "' + webgl + '" on ' + new Date().toISOString() + '\n';
function keepSoftwareGL(file, version) {
  try {
    if (!fs.existsSync(file)) return false;
    const first = fs.readFileSync(file, 'utf8').split('\n')[0].trim(); if (first === 'always' || first === 'v' + version) return true;
    fs.unlinkSync(file); return false;
  } catch { return true; }   // there, but unreadable or locked: stay on the safe side
}

// A page may load itself again (the buddy window does that to rebuild its graphics after a driver reset or sleep), but never go anywhere else.
const bare = (u) => String(u || '').split('#')[0];
const mayNavigate = (from, to) => !!bare(from) && bare(from) === bare(to);

module.exports = { mayNavigate, wantsShopTip, SHOP_TIPS, softwareGLNote, keepSoftwareGL, loginApproved, HIDDEN_ARG, STARTUP_QUIET_MS, STALE_LOGIN_NAMES, isBackgroundLaunch, onSecondLaunch, activateOpensWindow };
