'use strict';
// Badges (pure, no Electron): one-time milestones on the Study tab, each with a small Spark reward. Saved as study.badges = [id, ...] once earned, so a badge
// is paid once and stays, even when a streak ends or old days leave the history. Order here = order on the page.
const { cleanDays, viewStats } = require('./study');

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
// what each badge counts, from the save: s = whole save, all = how many buddies exist
const COUNT = {
  blocks: (s) => num((s.study || {}).total), streak: (s) => num((s.study || {}).streak),
  day: (s) => Math.floor(Math.max(0, ...cleanDays((s.study || {}).days).map(d => d.min))), goals: (s) => cleanDays((s.study || {}).days).filter(d => d.goal).length,
  buddies: (s) => (Array.isArray(s.owned) ? new Set(s.owned).size : 0),
};
const BADGES = [
  { id: 'block1', name: 'First step', text: 'Finish your first focus block', of: 'blocks', need: 1, pay: 1000 },
  { id: 'block10', name: 'Warmed up', text: 'Finish 10 focus blocks', of: 'blocks', need: 10, pay: 3000 },
  { id: 'block50', name: 'Bookworm', text: 'Finish 50 focus blocks', of: 'blocks', need: 50, pay: 10000 },
  { id: 'block200', name: 'Library legend', text: 'Finish 200 focus blocks', of: 'blocks', need: 200, pay: 30000 },
  { id: 'streak3', name: 'On a roll', text: 'Study 3 days in a row', of: 'streak', need: 3, pay: 3000 },
  { id: 'streak7', name: 'Whole week', text: 'Study 7 days in a row', of: 'streak', need: 7, pay: 10000 },
  { id: 'streak30', name: 'Unstoppable', text: 'Study 30 days in a row', of: 'streak', need: 30, pay: 30000 },
  { id: 'day120', name: 'Deep dive', text: 'Focus for 2 hours in one day', of: 'day', need: 120, pay: 5000, unit: 'min' },
  { id: 'goal1', name: 'Bullseye', text: 'Reach your daily goal', of: 'goals', need: 1, pay: 2000 },
  { id: 'goal10', name: 'Sharpshooter', text: 'Reach your daily goal on 10 days', of: 'goals', need: 10, pay: 15000 },
  { id: 'buddy3', name: 'Little gang', text: 'Have 3 buddies', of: 'buddies', need: 3, pay: 5000 },
  { id: 'buddyAll', name: 'Full house', text: 'Have every buddy', of: 'buddies', need: 'all', pay: 50000 },
];
const needOf = (b, all) => (b.need === 'all' ? all : b.need);
// a damaged save: unknown ids and doubles are dropped
const earned = (s) => { const raw = (s && s.study || {}).badges; return BADGES.filter(b => Array.isArray(raw) && raw.includes(b.id)).map(b => b.id); };
// badges that are due but not saved yet -> { fresh: [badge], ids: the whole list to save, sparks: what they pay together }
function check(s, all) {
  const have = earned(s), fresh = BADGES.filter(b => !have.includes(b.id) && COUNT[b.of](s) >= needOf(b, all));
  return { fresh, ids: [...have, ...fresh.map(b => b.id)], sparks: fresh.reduce((a, b) => a + b.pay, 0) };
}
// day = today: a streak that missed a day counts from 0 again, as in the study stats
function view(s, all, day) {
  const have = earned(s), streak = day ? num(viewStats((s && s.study) || {}, day).streak) : COUNT.streak(s), count = (of) => (of === 'streak' ? streak : COUNT[of](s)), list = BADGES.map(b => { const need = needOf(b, all), done = have.includes(b.id); return { id: b.id, kind: b.of, name: b.name, text: b.text, pay: b.pay, unit: b.unit || '', need, now: done ? need : Math.min(need, count(b.of)), done }; });
  return { list, done: have.length, of: list.length };
}
// what the buddy shows: the badge itself, or how many when several come at once (the first start after the update)
const cheer = (r) => (r.fresh.length === 1 ? 'Badge: ' + r.fresh[0].name + '!' : r.fresh.length + ' badges!') + ' +' + r.sparks.toLocaleString('en-US') + ' ⚡';
module.exports = { BADGES, check, view, cheer };
