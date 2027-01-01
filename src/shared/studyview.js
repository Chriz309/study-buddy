'use strict';
// Study tab helpers (pure, no electron, no DOM): clock + labels + which buttons are live, the validated command shape
// used by the IPC handler, and the explainer copy. Loaded by main (require) and by the settings page (window.StudyView).
(function (root) {
  const PRESET_KEYS = ['25/5', '50/10'];
  const ACTIONS = ['start', 'pause', 'resume', 'skip', 'stop'];
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const whole = (v, [min, max]) => (Number.isInteger(v) && v >= min && v <= max ? v : null);   // the number itself when it is a whole number in range, else null
  const api = {}, MORE = {};   // MORE: the requests of the features below, action -> (arg, extra) => command or null (see parseCommand)
  const pad = (n) => String(n).padStart(2, '0');
  const clock = (ms) => { const s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); };
  const phaseLabel = (st) => st && st.waiting ? 'Break over' : !st || st.phase === 'idle' ? 'Ready' : st.phase === 'focus' ? 'Focus' : st.long ? 'Long break' : 'Short break';
  // block dots for the 25/5 rhythm: how many focus blocks are finished in the current set of 4 (a long break shows all 4)
  function dots(st) {
    if (!st || st.phase === 'idle' || st.preset !== '25/5') return { done: 0, of: 4, show: false };
    const c = st.cycle || 0, inSet = st.phase === 'break' && st.long ? 4 : c % 4;
    return { done: inSet, of: 4, show: true, current: st.phase === 'focus' ? Math.min(4, inSet + 1) : 0 };
  }
  // ---- daily goal in focus minutes (0 = off), as remembered in the settings; damaged or missing: the default ----
  const GOAL = { range: [0, 960], def: 100 };
  function goalOf(settings) { const g = isObj(settings) ? whole(settings.studyGoal, GOAL.range) : null; return g == null ? GOAL.def : g; }
  MORE.goal = (minutes) => { const goal = whole(minutes, GOAL.range); return goal == null ? null : { action: 'goal', goal }; };
  Object.assign(api, { GOAL, goalOf });
  // which controls make sense right now
  function controls(st) {
    const idle = !st || st.phase === 'idle';
    return { start: idle, pause: !idle && !st.paused && !st.waiting, resume: !idle && !!(st.paused || st.waiting), skip: !idle && !st.waiting, stop: !idle };
  }
  // what the user typed in a number field -> a whole number in range; empty or nonsense -> the value it had before
  function clampNumber(text, range, was) {
    const n = String(text == null ? '' : text).trim() === '' ? NaN : Math.round(Number(text));
    return Number.isFinite(n) ? Math.min(range[1], Math.max(range[0], n)) : was;
  }
  // main-side validation of a renderer request: returns { action, ... } or null. Nothing the page sends is used unless it comes out of here.
  function parseCommand(action, arg, extra) {
    if (typeof action === 'string' && Object.hasOwn(MORE, action)) return MORE[action](arg, extra);
    if (!ACTIONS.includes(action)) return null;
    if (action === 'start') return PRESET_KEYS.includes(arg) ? { action, preset: arg } : null;
    return { action };
  }
  // ---- custom timer: the user's own block lengths in minutes ----
  const CUSTOM = { focus: [5, 120], brk: [1, 30], def: { focus: 40, brk: 8 } };
  // as remembered in the settings: anything missing, damaged or out of range becomes the default, so a bad save can never start a bad timer
  function customOf(settings) {
    const s = isObj(settings) ? settings : {}, f = whole(s.studyFocusMin, CUSTOM.focus), b = whole(s.studyBreakMin, CUSTOM.brk);
    return { focus: f == null ? CUSTOM.def.focus : f, brk: b == null ? CUSTOM.def.brk : b };
  }
  const lengths = (action) => (_arg, o) => {
    const focus = isObj(o) ? whole(o.focus, CUSTOM.focus) : null, brk = isObj(o) ? whole(o.brk, CUSTOM.brk) : null;
    return focus == null || brk == null ? null : { action, focus, brk };
  };
  MORE.custom = lengths('custom'); MORE.startCustom = lengths('startCustom');   // only remember { focus, brk } / remember and start
  Object.assign(api, { CUSTOM, customOf });

  const EXPLAINER = {
    title: 'What is the study timer?',
    intro: 'The Pomodoro method is a simple way to beat procrastination: work with full focus for a short block, then rest. Short blocks feel easy to start, and the breaks keep your brain fresh for the whole evening.',
    rhythm: [
      'Start 25 / 5: focus for 25 minutes, then a 5 minute short break. After 4 focus blocks you get a 15 minute long break.',
      'Start 50 / 10: focus for 50 minutes, then a 10 minute break. Great for deep work like past papers or long readings.',
      'Start custom: pick your own lengths, 5 to 120 minutes of focus and 1 to 30 minutes of break. There is no long break here.',
      'After a break the timer waits for you. In Settings you can let the next block start by itself.',
    ],
    buddyTitle: 'What your buddy does',
    buddy: [
      'Stays calm and quiet while you focus: no antics, no chatter, just reading or sitting beside you.',
      'Shows a small ring on the desktop so you can see the time left at a glance.',
      'Celebrates when a focus block ends and pays 4 times what your buddies earn on their own (feeding not counted), for every focus minute you finish.',
      'Cheers when you reach your daily goal, and pays a bonus the first time each day: 50 Sparks for every minute of your goal, up to 10000.',
      'If you stop a block early there is no bonus, so only stop when you really need to.',
      'Wishes you luck now and then once an exam in your list is 14 days away or less, but never during a focus block.',
    ],
    tipsTitle: 'Tips for a good block',
    tips: [
      'Put your phone away, out of reach.',
      'Pick one task for each block and put it at the top of your to-do list.',
      'Stand up, stretch and drink water on your breaks.',
    ],
    tray: 'The tray menu has the same controls: right-click the buddy icon and open Study timer.',
    trayMac: 'The menu bar has the same controls: click the buddy icon at the top of the screen and open Study timer.',
  };
  const allText = () => [EXPLAINER.title, EXPLAINER.intro, ...EXPLAINER.rhythm, EXPLAINER.buddyTitle, ...EXPLAINER.buddy, EXPLAINER.tipsTitle, ...EXPLAINER.tips, EXPLAINER.tray, EXPLAINER.trayMac];
  Object.assign(api, { PRESET_KEYS, ACTIONS, clock, phaseLabel, dots, controls, clampNumber, parseCommand, EXPLAINER, allText });

  // ---- exams: { id, name, date: 'YYYY-MM-DD' }; the list itself is kept by src/main/exams.js ----
  const EXAM = { max: 8, name: 40 };
  // a name as typed -> one clean line of at most `max` characters ('' = no usable name). Control characters and text-direction marks go; the rest is shown as plain text only.
  function oneLine(v, max) {
    if (typeof v !== 'string') return '';
    const s = v.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, max).join('').trim();
  }
  const examName = (v) => oneLine(v, EXAM.name);
  // a real calendar day between 2000 and 2100 -> itself, anything else -> ''
  function examDate(v) {
    const m = typeof v === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); if (!m || m[1] < 2000 || m[1] > 2100) return '';
    const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d.toISOString().slice(0, 10) === v ? v : '';
  }
  const examId = (v) => (typeof v === 'string' && /^e\d{1,9}$/.test(v) ? v : '');
  MORE.examAdd = (_id, o) => { const name = isObj(o) && examName(o.name), date = isObj(o) && examDate(o.date); return name && date ? { action: 'examAdd', name, date } : null; };
  MORE.examEdit = (id, o) => { const c = MORE.examAdd(id, o); return c && examId(id) ? { ...c, action: 'examEdit', id } : null; };
  MORE.examRemove = (id) => (examId(id) ? { action: 'examRemove', id } : null);
  // ---- to-do list: { id, name, done: '' or the day it was ticked off }; the list itself is kept by src/main/tasks.js ----
  const TASK = { max: 12, name: 60 };
  const taskName = (v) => oneLine(v, TASK.name), taskId = (v) => (typeof v === 'string' && /^t\d{1,9}$/.test(v) ? v : '');
  MORE.taskAdd = (_id, o) => { const name = isObj(o) && taskName(o.name); return name ? { action: 'taskAdd', name } : null; };
  MORE.taskDone = (id, o) => (taskId(id) && isObj(o) && typeof o.done === 'boolean' ? { action: 'taskDone', id, done: o.done } : null);
  MORE.taskTop = (id) => (taskId(id) ? { action: 'taskTop', id } : null);
  MORE.taskRemove = (id) => (taskId(id) ? { action: 'taskRemove', id } : null);
  // gumball machine: what is still missing for the next crank, in Sparks and in focus time (what the buddies earn meanwhile comes on top)
  const dur = (min) => { const m = Math.max(0, Math.floor(min)), h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : m + ' min'; };
  function toGo(missing, perMin) {
    const n = Math.max(1, Math.ceil(missing)), m = Math.max(1, Math.ceil(n / Math.max(1, perMin)));
    return n.toLocaleString() + (n === 1 ? ' Spark' : ' Sparks') + ' to go. That is about ' + (m < 60 ? m + (m === 1 ? ' minute' : ' minutes') : dur(m)) + ' of focus.';
  }
  Object.assign(api, { toGo, dur, EXAM, examName, examDate, examId, TASK, taskName, taskId });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StudyView = api;
})(typeof window !== 'undefined' ? window : this);
