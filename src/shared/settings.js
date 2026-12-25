'use strict';
// What a setting may be. Used for every change that comes from a window (settings:patch) and once when the save is loaded, so a damaged or
// hand-edited value (size: null, speed: "fast") can never reach the engine. Pure: no Electron.
const { DEFAULTS, PERSONALITIES } = require('./catalog');

const RANGE = { size: [16, 400], speed: [0.2, 3], mischief: [0, 100], chatter: [0, 1], studyGoal: [0, 960], studyFocusMin: [1, 240], studyBreakMin: [1, 120] };
const ONE_OF = { personality: PERSONALITIES, deskMischiefFreq: ['rare', 'normal', 'chaos'] };
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

// the value itself when it is fine (numbers are pulled into range), otherwise undefined
function cleanValue(key, v) {
  if (!Object.hasOwn(DEFAULTS.settings, key)) return undefined;
  if (RANGE[key]) return typeof v === 'number' && Number.isFinite(v) ? Math.min(RANGE[key][1], Math.max(RANGE[key][0], v)) : undefined;
  if (ONE_OF[key]) return ONE_OF[key].includes(v) ? v : undefined;
  if (key === 'hideBuddies') return Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string'))].slice(0, 100) : undefined;
  return typeof v === typeof DEFAULTS.settings[key] ? v : undefined;
}
// a change request: only known settings with a sensible value get through
function cleanPatch(patch) {
  const out = {};
  if (isObj(patch)) for (const k of Object.keys(patch)) { const v = cleanValue(k, patch[k]); if (v !== undefined) out[k] = v; }
  return out;
}
// the settings of a save: a bad value goes back to its default; settings this version does not know are kept for the version that does
function cleanSettings(saved) {
  const out = { ...DEFAULTS.settings, ...(isObj(saved) ? saved : {}) };
  for (const k of Object.keys(DEFAULTS.settings)) { const v = cleanValue(k, out[k]), d = DEFAULTS.settings[k]; out[k] = v !== undefined ? v : Array.isArray(d) ? d.slice() : d; }
  return out;
}
module.exports = { cleanPatch, cleanSettings, cleanValue };
