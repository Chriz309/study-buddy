// Study timer: the user's own block lengths.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/main/study');
const SV = require('../src/shared/studyview');

const MIN = 60000;
function rig() {
  let t = new Date(2026, 5, 10, 9, 0, 0).getTime(); const ev = [];
  const st = S.createStudy({ now: () => t, emit: (e) => ev.push(e) });
  // adv = awake time: the clock moves in steps of at most 10 s with a tick each (main.js ticks every second). jump = the PC slept: one big gap, then a tick.
  const adv = (ms) => { let hit = false; do { const d = Math.min(ms, 10000); t += d; ms -= d; if (st.tick()) hit = true; } while (ms > 0); return hit; };
  return { st, ev, adv, jump: (ms) => { t += ms; return st.tick(); }, types: (ty) => ev.filter(e => e.type === ty) };
}

test('custom lengths: own focus and break, no long break, 240 Sparks per minute (4 times the idle rate); refused without lengths', () => {
  const r = rig(); assert.equal(r.st.start('custom'), false); assert.equal(r.st.start('custom', { focusMs: 0, breakMs: MIN }), false); assert.equal(r.st.status().phase, 'idle');
  assert.ok(r.st.start('custom', { focusMs: 40 * MIN, breakMs: 8 * MIN })); assert.equal(r.st.status().preset, 'custom');
  for (let i = 0; i < 5; i++) { r.adv(40 * MIN); assert.equal(r.st.status().remainingMs, 8 * MIN); assert.equal(r.st.status().long, false); r.adv(8 * MIN); }
  assert.deepEqual([...new Set(r.types('focusComplete').map(e => e.bonus))], [40 * 240]);
});

test('custom lengths: only whole minutes in range pass the gate, nothing else is trusted', () => {
  assert.deepEqual(SV.parseCommand('startCustom', undefined, { focus: 45, brk: 12 }), { action: 'startCustom', focus: 45, brk: 12 });
  assert.deepEqual(SV.parseCommand('custom', undefined, { focus: 5, brk: 30, extra: 1 }), { action: 'custom', focus: 5, brk: 30 });
  for (const bad of [undefined, null, 'x', [], {}, { focus: 45 }, { focus: 4, brk: 5 }, { focus: 121, brk: 5 }, { focus: 25, brk: 0 }, { focus: 25, brk: 31 },
    { focus: '25', brk: 5 }, { focus: 25.5, brk: 5 }, { focus: NaN, brk: 5 }, { focus: Infinity, brk: 5 }]) {
    assert.equal(SV.parseCommand('startCustom', undefined, bad), null, JSON.stringify(bad)); assert.equal(SV.parseCommand('custom', undefined, bad), null, JSON.stringify(bad));
  }
  assert.deepEqual(SV.parseCommand('start', '25/5', { focus: 1, brk: 1 }), { action: 'start', preset: '25/5' }, 'a preset ignores lengths');
  assert.equal(SV.parseCommand('start', 'custom', { focus: 45, brk: 12 }), null);
});
test('custom lengths from a damaged save fall back to the default; typed text is put in range', () => {
  assert.deepEqual(SV.customOf({ studyFocusMin: 90, studyBreakMin: 15 }), { focus: 90, brk: 15 });
  for (const junk of [null, undefined, 'x', {}, { studyFocusMin: '<b>', studyBreakMin: -1 }, { studyFocusMin: 1e9, studyBreakMin: null }]) assert.deepEqual(SV.customOf(junk), SV.CUSTOM.def);
  assert.deepEqual(SV.customOf({ studyFocusMin: 90, studyBreakMin: 'x' }), { focus: 90, brk: SV.CUSTOM.def.brk });
  const D = require('../src/shared/catalog').DEFAULTS.settings; assert.deepEqual({ focus: D.studyFocusMin, brk: D.studyBreakMin }, SV.CUSTOM.def);
  const f = (t) => SV.clampNumber(t, SV.CUSTOM.focus, 40);
  assert.deepEqual([f('45'), f('44.6'), f('999'), f('1'), f('-3'), f(''), f('abc'), f(null)], [45, 45, 120, 5, 5, 40, 40, 40]);
});
test('the explainer names the real limits', () => {
  const all = SV.allText().join('\n');
  assert.ok(all.includes(SV.CUSTOM.focus.join(' to ') + ' minutes of focus') && all.includes(SV.CUSTOM.brk.join(' to ') + ' minutes of break'));
});
