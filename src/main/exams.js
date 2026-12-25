'use strict';
// Exam countdown (pure, no Electron): the rules of the list, the labels of the Study tab, and when and how the buddy may mention an exam.
// Saved as study.exams = [{ id, name, date: 'YYYY-MM-DD' }]. Names and dates are checked in src/shared/studyview.js, for a request and for a save alike.
const { EXAM, examName, examDate, examId } = require('../shared/studyview');
const TALK_DAYS = 14, TALK_GAP_MS = 3 * 3600 * 1000, SAY_NAME = 24;   // the speech text is about 24 characters wide
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const utc = (key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const daysUntil = (date, today) => Math.round((utc(date) - utc(today)) / 86400000);   // calendar days: a daylight saving change cannot shift it
const inWords = (days) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : days === -1 ? 'yesterday' : 'in ' + days + ' days');
const dayText = (date) => { const d = new Date(utc(date)); return WEEKDAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
const nextId = (list) => 'e' + (list.reduce((a, x) => Math.max(a, +x.id.slice(1)), 0) + 1);

// anything a damaged save can hold -> valid exams with unique ids, soonest first
function clean(raw) {
  const out = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    if (!x || typeof x !== 'object') continue;
    const name = examName(x.name), date = examDate(x.date); if (!name || !date) continue;
    const id = examId(x.id); out.push({ id: id && !out.some(o => o.id === id) ? id : nextId(out), name, date });
  }
  return out.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
// An exam stays (greyed out) on the day after it and is then gone from the list. Only change() drops it from the save, so a clock that is
// wrong for a moment hides exams but does not delete them.
const current = (raw, today) => clean(raw).filter(x => daysUntil(x.date, today) >= -1).slice(0, EXAM.max);

function view(raw, today) {
  const list = current(raw, today).map(x => { const days = daysUntil(x.date, today); return { ...x, days, past: days < 0, label: inWords(days), day: dayText(x.date) }; });
  return { list, today, full: list.length >= EXAM.max };
}
// a checked command from parseCommand -> { ok, exams } or { ok: false, reason }
function change(raw, cmd, today) {
  const list = current(raw, today), old = list.find(x => x.id === cmd.id);
  if (cmd.action === 'examAdd') {
    if (list.length >= EXAM.max) return { ok: false, reason: 'full' };
  } else if (!old) return { ok: false, reason: 'gone' };
  if (cmd.action === 'examRemove') return { ok: true, exams: list.filter(x => x !== old) };
  if (daysUntil(cmd.date, today) < 0 && !(old && old.date === cmd.date)) return { ok: false, reason: 'past' };   // a past exam may still be renamed
  const x = { id: old ? old.id : nextId(clean(raw)), name: cmd.name, date: cmd.date };
  return { ok: true, exams: clean([...list.filter(o => o !== old), x]) };
}

// ---- the buddy's friendly word ----
const nearest = (raw, today) => { const x = current(raw, today).find(e => daysUntil(e.date, today) >= 0); const days = x ? daysUntil(x.date, today) : 99; return days <= TALK_DAYS ? { ...x, days } : null; };
const shortName = (name) => { const a = Array.from(name); return a.length <= SAY_NAME ? name : a.slice(0, SAY_NAME - 1).join('').trim() + '\u2026'; };
const talk = (x) => ({ kind: x.days === 0 ? 'examToday' : x.days === 1 ? 'examTomorrow' : 'examSoon', vars: { exam: shortName(x.name), when: inWords(x.days) } });
// At most one line every three hours. saidAt = clock time of the last one (saved, so a restart does not forget it); up / saidUp = running time of the app,
// which a clock change cannot touch. 'reset' = the clock is now before the last line: start the three hours again from here.
function talkDue({ wall, up, saidAt, saidUp }) {
  const at = Number.isFinite(saidAt) ? saidAt : 0;
  if (at > wall) return 'reset';
  return wall - at >= TALK_GAP_MS && (saidUp == null || up - saidUp >= TALK_GAP_MS) ? 'yes' : 'wait';
}

module.exports = { TALK_DAYS, TALK_GAP_MS, daysUntil, inWords, dayText, clean, view, change, nearest, talk, talkDue };
