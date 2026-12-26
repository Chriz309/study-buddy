// Tiny JSON store in the OS userData folder. No external deps.
//
// Crash-safe saving:
//  • Writes go to buddy-save.json.tmp, are flushed to disk, then swapped in with a
//    rename, so a crash / power cut mid-write can never leave a half-written save.
//  • buddy-save.json.bak keeps a recent known-good copy (refreshed every few minutes).
//  • The first start of another version keeps a copy of the save as the old one left it.
//  • If the save is ever unreadable, it's kept aside as buddy-save.corrupt-<time>.json
//    and the backup is loaded instead of silently resetting the student to zero.
//  • saveNow() writes immediately, used on quit, shutdown, sleep and before updates
//    (the old 300 ms delayed save meant the last changes were lost when quitting).
const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const { DEFAULTS, GUMBALL_COST, RETIRED_IDS, gumballPrice } = require('../shared/catalog');
const { cleanSettings } = require('../shared/settings');
const { normalizeCosmetics } = require('../shared/wardrobe');
const { NEWS } = require('../shared/whatsnew');

const FILE = () => path.join(app.getPath('userData'), 'buddy-save.json');
const BAK = () => FILE() + '.bak';
const TMP = () => FILE() + '.tmp';
const SAVE_DELAY = 1000;              // at most one disk write per second while running
const IDLE_SAVE = 45 * 1000;            // Sparks earned by just running: at most one write per 45 s (a write per second kept laptop disks awake all day)
const BACKUP_EVERY = 5 * 60 * 1000;   // refresh the .bak copy every 5 minutes

function deepMerge(base, over) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!over || typeof over !== 'object') return out;
  for (const k of Object.keys(over)) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) &&
        base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
      out[k] = deepMerge(base[k], over[k]);
    } else {
      out[k] = over[k];
    }
  }
  return out;
}

let state = JSON.parse(JSON.stringify(DEFAULTS));

// returns the parsed save, or null if missing; throws if present but unreadable
function readSave(file) {
  if (!fs.existsSync(file)) return null;
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not a save object');
  return parsed;
}

// The first start of another version keeps the save as that version left it (buddy-save.from-<version>.json, the newest three):
// going back to it loses nothing, not even things it does not know, like new costumes.
const KEEP_OLD = 3, OLD_SAVE = /^buddy-save\.from-.+\.json$/;
const version = () => (typeof app.getVersion === 'function' ? app.getVersion() : '');
function keepOldSave(saved) {
  const v = version(); if (!v || saved.savedBy === v) return;
  try {
    const dir = path.dirname(FILE()), from = typeof saved.savedBy === 'string' ? saved.savedBy.replace(/[^\w.-]/g, '').slice(0, 40) : '';
    fs.copyFileSync(FILE(), path.join(dir, `buddy-save.from-${from || '0.9'}.json`));
    const old = fs.readdirSync(dir).filter(f => OLD_SAVE.test(f)).map(f => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const o of old.slice(KEEP_OLD)) fs.unlinkSync(path.join(dir, o.f));
  } catch {}   // never stand in the way of starting
}

function load() {
  let saved = null;
  try { saved = readSave(FILE()); if (saved) keepOldSave(saved); }
  catch {
    // unreadable main save: keep it for inspection, fall back to the backup
    try { fs.copyFileSync(FILE(), path.join(path.dirname(FILE()), `buddy-save.corrupt-${Date.now()}.json`)); } catch {}
  }
  if (!saved) { try { saved = readSave(BAK()); } catch { saved = null; } }
  state = saved ? deepMerge(DEFAULTS, saved) : JSON.parse(JSON.stringify(DEFAULTS));
  if (!saved) state.newsSeen = NEWS.id;   // a new user: everything is new, nothing is news
  if (!Array.isArray(state.owned)) state.owned = ['blob'];
  state.cosmetics = normalizeCosmetics(state.cosmetics);   // Wardrobe: the old empty `{}` becomes { owned: [], equipped: {} }; junk and stale ids are dropped
  // a buddy that left the app: its owner gets the price of one crank back, which is exactly what drawing another one costs now
  for (const id of RETIRED_IDS) if (state.owned.includes(id)) { state.owned = state.owned.filter(x => x !== id); state.sparks = (Number.isFinite(state.sparks) ? state.sparks : 0) + gumballPrice(state.owned); save(); }
  // guarantee the default character is always owned
  if (!state.owned.includes('blob')) state.owned.unshift('blob');

  // migration → v3: the gumball machine replaces the old test-unlock-all.
  // Put every non-Blob buddy back into the machine so they can be adopted by
  // cranking it, and make sure there's enough for at least one crank.
  if (!state.version || state.version < 3) {
    state.owned = ['blob'];
    state.active = 'blob';
    state.version = 3;
    save();
  }

  // migration → v4 (v0.5.2): "Start on login" is now ON by default. Switch it on ONCE
  // for every existing user; if they turn it off again afterwards, that choice sticks.
  if (state.version < 4) {
    state.settings = { ...state.settings, startOnBoot: true };
    state.version = 4;
    save();
  }
  // migration → v5 (v0.6): adds Captain Cram + the `antics` setting. Nothing to rewrite: new
  // characters live in the catalog (existing `owned`/`active` stay valid) and new settings are
  // filled in from DEFAULTS by the merge above. Just stamp the version.
  if (state.version < 5) { state.version = 5; save(); }
  // migration → v6 (v0.7.1): desktop mischief is now ON by default. A save from before has deskMischief null ("never chosen", which used to mean off
  // in public builds): switch it on ONCE. An explicit false (the user turned it off, or used "Stop mischief") is left alone.
  if (state.version < 6) {
    if (state.settings.deskMischief == null) state.settings = { ...state.settings, deskMischief: true };
    state.version = 6;
    save();
  }
  if (version()) state.savedBy = version();
  state.settings = cleanSettings(state.settings);   // after the migrations: they look at values as they were saved
  // an unknown active character (e.g. a save from a newer build) falls back to Blob
  if (!state.owned.includes(state.active)) state.active = 'blob';
  return state;
}

let lastBackup = 0, onError = null, loggedOk = false;
// optional hook (dev builds only, set from main.js): (kind, code, path) - error code and file path only, never contents
function setErrorHook(fn) { onError = typeof fn === 'function' ? fn : null; }
const note = (kind, e, f) => { if (onError) { try { onError(kind, (e && e.code) || 'ERR', f); } catch {} } };
function writeNow() {
  if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }   // this write covers it
  const file = FILE(), tmp = TMP();
  const data = JSON.stringify(state, null, 2);
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    // keep a recent known-good copy before replacing the main file
    if (Date.now() - lastBackup > BACKUP_EVERY && fs.existsSync(file)) {
      try { readSave(file); fs.copyFileSync(file, BAK()); lastBackup = Date.now(); } catch {}
    }
    fs.renameSync(tmp, file);   // atomic swap (replaces the old file on Windows/macOS too)
    if (!loggedOk) { loggedOk = true; note('write-ok', null, file); }
  } catch (e) {
    note('write-failed', e, file);
    // e.g. antivirus briefly locking the file: fall back to a direct write
    try { fs.writeFileSync(file, data); if (!loggedOk) { loggedOk = true; note('write-ok-fallback', null, file); } } catch (e2) { note('write-fallback-failed', e2, file); }
  }
}

let saveTimer = null, idleTimer = null;
// schedule a write (throttled: changes within the next second are batched together)
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; writeNow(); }, SAVE_DELAY);
}
// write immediately (quit / shutdown / sleep / before installing an update)
function saveNow() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  writeNow();
}

function get() { return state; }
function set(patch) { state = deepMerge(state, patch); save(); return state; }
// for the idle Sparks tick only: change memory now, write lazily. Everything the user does goes through set() and is on disk within a second.
function tick(patch) { state = deepMerge(state, patch); if (!saveTimer && !idleTimer) idleTimer = setTimeout(() => { idleTimer = null; writeNow(); }, IDLE_SAVE); return state; }
function replace(next) { state = next; save(); return state; }

module.exports = { setErrorHook, load, save, saveNow, get, set, tick, replace, IDLE_SAVE };
