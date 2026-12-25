'use strict';
// Study timer (pomodoro): a pure state machine on the wall clock, no Electron, no timers of its own.
// main.js calls tick() every second while a block runs; everything is derived from now(), so nothing drifts.
// Time the PC spent ASLEEP does not count: if tick() finds a gap of more than SLEEP_GAP_MS since the last one, the
// block's end moves out by that gap (the countdown simply froze). A block used to complete on wake and pay its
// full bonus, so closing the lid for 25 minutes was a free session. A clock set backwards never lengthens a block.
const PRESETS = { '25/5': { focus: 25, brk: 5, long: 15, every: 4 }, '50/10': { focus: 50, brk: 10, long: 0, every: 0 } };
const STUDY_PAY = 4;          // a finished focus minute pays this many times what the buddies earn on their own in a minute, feeding not counted
const MIN = 60000;
const SLEEP_GAP_MS = 20000;   // ticks are 1 s apart: a gap this long means the PC slept (or the process was frozen)

// rate = Sparks per second the buddies earn WITHOUT their feed levels: feeding is cheap and has no end, so counting it here paid it back five times over
const perMinute = (rate) => Math.round(STUDY_PAY * 60 * Math.max(1, Number(rate) || 1));
const bonusFor = (minutes, rate) => Math.round(perMinute(rate) * minutes);
const pad = (n) => String(n).padStart(2, '0');
function fmt(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + pad(s % 60); }
const dayKey = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const prevDay = (key) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1, 12).getTime()); };

// ---- stats: { total, streak, lastDay, today, todayDay } (persisted in the save as `study`) ----
const EMPTY_STATS = { total: 0, streak: 0, lastDay: '', today: 0, todayDay: '' };
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
function recordSession(stats, day, bonus) {
  const s = { ...EMPTY_STATS, ...(isObj(stats) ? stats : {}) };   // everything else stored in `study` is carried over untouched
  const today = s.todayDay === day ? s.today + 1 : 1;
  const streak = s.lastDay === day ? Math.max(1, s.streak) : s.lastDay === prevDay(day) ? s.streak + 1 : 1;
  return { ...s, total: s.total + 1, streak, lastDay: day, today, todayDay: day, sparks: (Number(s.sparks) || 0) + (Number(bonus) || 0) };
}
// what to show on a given day: a stale "today" is 0, a streak that missed yesterday is 0
function viewStats(stats, day) {
  const s = { ...EMPTY_STATS, ...stats };
  return { total: s.total, today: s.todayDay === day ? s.today : 0, streak: (s.lastDay === day || s.lastDay === prevDay(day)) ? s.streak : 0 };
}

// ---- history + daily goal: stats.days = [{ day: 'YYYY-MM-DD', min, goal? }], oldest first; goal: true = that day's bonus has been paid ----
// The newest HISTORY_DAYS entries are kept, counted by entry and not by age, so a clock that jumps far ahead for a moment cannot wipe the history.
const HISTORY_DAYS = 60, GOAL_PAY = 50, GOAL_PAY_MAX = 200, DAY_MAX_MIN = 24 * 60;
// the bonus grows with the goal (50 Sparks per minute, up to 200 minutes), so a tiny goal is no trick to earn the full bonus
const goalBonusFor = (goal) => (goal > 0 ? Math.round(GOAL_PAY * Math.min(GOAL_PAY_MAX, goal)) : 0);
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const isDayKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
const minutesOf = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(DAY_MAX_MIN, Math.round(v * 100) / 100) : 0);
// a damaged save must never break the timer: unknown shapes are dropped, a day that appears twice is merged (a paid bonus always stays paid)
function cleanDays(days) {
  const by = new Map();
  for (const d of Array.isArray(days) ? days : []) {
    if (!isObj(d) || !isDayKey(d.day)) continue;
    const e = by.get(d.day) || { day: d.day, min: 0 }; e.min = Math.max(e.min, minutesOf(d.min)); if (d.goal === true) e.goal = true;
    if (e.min || e.goal) by.set(d.day, e);
  }
  return [...by.values()].sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-HISTORY_DAYS);
}
// A finished focus block: session stats, minutes of the day, and the goal bonus the first time that day's minutes reach the goal (0 = no goal).
// The paid mark lives in the day's own entry, so setting the clock away and back cannot pay the same day twice. A day too old to be kept pays nothing.
function recordFocus(stats, { day, minutes, bonus, goal }) {
  const s = recordSession(stats, day, bonus);
  let days = cleanDays(s.days); let e = days.find(d => d.day === day);
  if (!e) { e = { day, min: 0 }; days.push(e); }
  e.min = minutesOf(e.min + (Number(minutes) || 0)); days = days.sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-HISTORY_DAYS);
  const reached = goal > 0 && e.min >= goal && !e.goal && days.includes(e);
  const goalBonus = reached ? goalBonusFor(goal) : 0;
  if (reached) { e.goal = true; s.sparks += goalBonus; }
  return { stats: { ...s, days }, reached, goalBonus };
}
// the last n days for the Study tab, oldest first, today last
function viewHistory(stats, day, goal, n = 7) {
  const by = new Map(cleanDays(isObj(stats) ? stats.days : null).map(d => [d.day, d])), out = [];
  for (let i = 0, k = day; i < n; i++, k = prevDay(k)) {
    const [y, m, d] = k.split('-').map(Number), e = by.get(k) || { min: 0 };
    out.unshift({ day: k, label: i === 0 ? 'Today' : WEEKDAYS[new Date(y, m - 1, d, 12).getDay()], min: Math.floor(e.min), hit: goal > 0 && e.min >= goal });
  }
  const t = by.get(day) || { min: 0 }, best = Math.floor(Math.max(0, ...[...by.values()].map(d => d.min)));   // best day of the kept history (60 days)
  return { best, days: out, goal, today: Math.floor(t.min), reached: goal > 0 && t.min >= goal, paid: t.goal === true };
}

// the gate used by antics, desktop mischief, chatter and the calm pose: only a RUNNING focus block is quiet
const isFocusing = (st) => !!st && st.phase === 'focus' && !st.paused;
const focusGate = (st) => (isFocusing(st) ? 'study-focus' : null);

function statusLine(st, view) {
  if (st.waiting) return 'Break is over: ready when you are';
  if (st.phase === 'idle') return 'Today: ' + view.today + (view.today === 1 ? ' session' : ' sessions');
  return (st.phase === 'focus' ? 'Focus' : st.long ? 'Long break' : 'Break') + ' ' + fmt(st.remainingMs) + (st.paused ? ' (paused)' : ' left');
}

// opts: { now, emit, autoNext, rate }. rate() = Sparks per second right now (sets the pay of a finished block). autoNext() = false: after a break the timer waits (status().waiting) until resume() or skip() starts the next focus block,
// so sessions are only counted for somebody who is there.
// start(key, { focusMs, breakMs }) replaces the block lengths (no long break): 'custom' needs them, dev runs use them on a preset.
function createStudy({ now = Date.now, emit = () => {}, autoNext = () => true, rate = () => 1 } = {}) {
  let phase = 'idle', paused = false, preset = null, cfg = null, endAt = 0, left = 0, total = 0, done = 0, isLong = false, seenAt = 0, waiting = false;
  const fire = (e) => { try { emit(e); } catch {} };
  function begin(p, ms, long) { phase = p; isLong = !!long; total = ms; endAt = now() + ms; seenAt = now(); left = ms; paused = waiting = false; fire({ type: 'phase', phase: p, long: isLong }); }
  const startFocus = () => begin('focus', cfg.focusMs, false);
  function startBreak() { const long = !!(cfg.longMs && cfg.every && done > 0 && done % cfg.every === 0); begin('break', long ? cfg.longMs : cfg.breakMs, long); }
  function finish() {   // the current block ran out
    if (phase === 'focus') {
      done++; const minutes = cfg.focusMs / MIN;
      fire({ type: 'focusComplete', minutes, bonus: bonusFor(minutes, rate()), cycle: done });
      startBreak();
    } else if (phase === 'break') {
      const go = !!autoNext(); if (!go) { waiting = true; left = 0; }
      fire({ type: 'breakComplete', waiting }); if (go) startFocus(); else fire({ type: 'waiting' });
    }
  }
  function remaining() { return phase === 'idle' || waiting ? 0 : paused ? left : Math.min(total, Math.max(0, endAt - now())); }
  return {
    start(key, over) {
      const own = key === 'custom' && over && over.focusMs > 0 && over.breakMs > 0, p = own ? { focus: 0, brk: 0, long: 0, every: 0 } : PRESETS[key]; if (!p) return false;
      preset = key; done = 0;
      cfg = { focusMs: (over && over.focusMs) || p.focus * MIN, breakMs: (over && over.breakMs) || p.brk * MIN, longMs: over ? 0 : p.long * MIN, every: over ? 0 : p.every };
      startFocus(); return true;
    },
    pause() { if (phase === 'idle' || paused || waiting) return false; left = remaining(); paused = true; fire({ type: 'paused' }); return true; },
    resume() { if (waiting) { startFocus(); return true; } if (phase === 'idle' || !paused) return false; endAt = now() + left; seenAt = now(); paused = false; fire({ type: 'resumed' }); return true; },
    stop() { if (phase === 'idle') return false; phase = 'idle'; paused = waiting = false; fire({ type: 'stopped' }); fire({ type: 'phase', phase: 'idle' }); return true; },
    skip() {   // skipping a focus block pays nothing; skipping a break starts the next focus
      if (phase === 'idle') return false;
      if (phase === 'focus') { done++; startBreak(); } else startFocus();
      return true;
    },
    tick() {
      if (phase === 'idle' || paused || waiting) return false;
      const t = now(), gap = t - seenAt; seenAt = t;
      if (gap > SLEEP_GAP_MS) { endAt += gap; fire({ type: 'slept', ms: gap }); }   // asleep: the countdown froze
      else if (gap < 0) endAt += gap;   // the clock was set back: the block does not get longer
      if (t >= endAt) { finish(); return true; }
      return false;
    },
    status() { return { phase, paused, waiting, remainingMs: remaining(), totalMs: total, long: isLong, preset, cycle: done }; },
  };
}

module.exports = { SLEEP_GAP_MS, PRESETS, STUDY_PAY, perMinute, bonusFor, fmt, dayKey, prevDay, recordSession, recordFocus, viewHistory, cleanDays, HISTORY_DAYS, GOAL_PAY, goalBonusFor, viewStats, isFocusing, focusGate, statusLine, createStudy, EMPTY_STATS };
