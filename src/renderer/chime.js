/* A soft chime when a focus block or a break ends (Settings > "Chime when a block ends", off by default). Synthesised, no sound files.
   Each note: [start in s, frequency in Hz, length in s]. Rising = well done, two calm notes = back to work, the goal gets a small fanfare. */
(function (root) {
  'use strict';
  const NOTES = {
    focus: [[0, 523.25, 0.9], [0.16, 659.25, 0.9], [0.32, 783.99, 1.4]],
    break: [[0, 659.25, 0.8], [0.24, 587.33, 1.3]],
    goal: [[0, 523.25, 0.7], [0.13, 659.25, 0.7], [0.26, 783.99, 0.7], [0.42, 1046.5, 1.7]],
  };
  const PEAK = 0.11;
  let ctx = null, last = -1e9, run = 0;
  // -> true when the notes were scheduled. make / now are only given by the tests.
  function play(kind, make, now) {
    const notes = Object.hasOwn(NOTES, kind) ? NOTES[kind] : null, t = now == null ? Date.now() : now;
    if (!notes || t - last < 1500) return false;
    try {
      ctx = ctx || (make ? make() : new root.AudioContext()); if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      const t0 = ctx.currentTime + 0.05, mine = ++run; let left = notes.length * 2;
      for (const [at, hz, len] of notes) for (const [mul, vol] of [[1, 1], [2, 0.25]]) {   // the octave above, quieter, gives it a bell-like edge
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz * mul;
        g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(PEAK * vol, t0 + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        o.connect(g); g.connect(ctx.destination);
        o.onended = () => { if (--left === 0 && mine === run && ctx && ctx.suspend) ctx.suspend(); };   // an open sound device keeps Windows from going to sleep by itself: close it after the last note
        o.start(t0 + at); o.stop(t0 + at + len + 0.05);
      }
      last = t; return true;
    } catch (e) { return false; }   // no sound device: the notification and the buddy still tell
  }
  const api = { NOTES, PEAK, play, _reset: () => { ctx = null; last = -1e9; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Chime = api;
})(typeof window !== 'undefined' ? window : this);
