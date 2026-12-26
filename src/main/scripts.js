// Scripted antics for the engine: the cat's butterfly chase, Captain Cram's stunts, the blob's wall scale + bounce spree and the ghost's wall-phase dash + swoop.
// Pure logic (no Electron): each factory returns a script { name, maxMs, init, update, cancel }
// that the engine runs in place of its normal brain (see Engine.startScript). All motion is
// confined to the display the pet is on; the engine cancels a script on drag/rescue/char swap.
'use strict';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sign = (v) => (v < 0 ? -1 : 1);
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// = the cat's walking speed in Engine.step (spd * 1.6)
const walkSpeed = (e) => e.baseSpeed * (e.settings.speed || 1) *
  (e.settings.personality === 'hyper' ? 1.5 : e.settings.personality === 'sleepy' ? 0.6 : 1) * 1.6;

// Minutes between special antics, driven by the Mischief slider (0..100): 100% ~1-2 min, 50% ~3-6, 25% (default) ~5-12, 0% ~20-30.
// The first one comes 30-60 s after startup / switching character.
const ANCHORS = [[0, 20, 30], [25, 5, 12], [50, 3, 6], [100, 1, 2]];
function anticRange(mis) {
  const m = clamp(Number.isFinite(+mis) ? +mis : 25, 0, 100);
  for (let i = 1; i < ANCHORS.length; i++) {
    const [m0, a0, b0] = ANCHORS[i - 1], [m1, a1, b1] = ANCHORS[i];
    if (m <= m1) { const k = (m - m0) / (m1 - m0); return [a0 + (a1 - a0) * k, b0 + (b1 - b0) * k]; }
  }
  return [ANCHORS[3][1], ANCHORS[3][2]];
}
const INTERVALS = { cat: anticRange(25), hero: anticRange(25), wizard: anticRange(25), panda: anticRange(25), owl: anticRange(25), dragon: anticRange(25), penguin: anticRange(25), fox: anticRange(25), octopus: anticRange(25), capybara: anticRange(25), spider: anticRange(25), robot: anticRange(25) };   // kept for callers that only want the default range
function nextAnticDelay(charId, R = Math.random, mis = 25) {
  const [a, b] = anticRange(mis);
  return Math.round((a + R() * (b - a)) * 60000);
}
const FIRST_MS = [30000, 60000];
// Planner: one random roll `u` per cycle, so a settings change recomputes from the time since the last antic
// (an already-due antic is never pushed back) instead of re-arming a full interval.
function createAnticPlanner(R = Math.random) {
  let base = 0, first = true, u = R(), f = R();
  return {
    reset(now) { base = now; first = true; u = R(); f = R(); },
    fired(now) { base = now; first = false; u = R(); },
    delay(now, mis) {
      const since = Math.max(0, now - base);
      const total = first ? FIRST_MS[0] + f * (FIRST_MS[1] - FIRST_MS[0]) : (() => { const [a, b] = anticRange(mis); return (a + u * (b - a)) * 60000; })();
      return Math.max(2000, Math.round(total - since));
    },
    isFirst: () => first,
  };
}

const ev = (e, type, data) => { if (e.hooks && e.hooks.event) e.hooks.event(type, data); };
const toy = (e, c) => { if (e.hooks && e.hooks.toy) e.hooks.toy(c); };

// ---------------------------------------------------------------- cat: butterfly chase
// alert/wiggle -> run after it (2.3x walk speed, walk cycle) -> pounce, near miss -> it flutters
// off the top -> happy -> sit.
function chase(R = Math.random) {
  let D, S, ws, toySize, ph, tx, ty, dir, turnT, spd, baseOff, t, phase, pt, fromX, fromY, aimX, exitX;
  const groundTop = (e) => e.floorAt(e.pos.x);
  const setPhase = (p, e, st) => { phase = p; pt = 0; e.setState(st, 1e9); };
  const moveToy = (e, dt) => {
    turnT -= dt;
    if (turnT <= 0) { if (R() < 0.4) dir = -dir; turnT = 0.7 + R() * 1.3; spd = ws * (0.55 + R() * 0.55); }
    tx += dir * spd * dt;
    const m = toySize;
    if (tx < D.x0 + m) { tx = D.x0 + m; dir = 1; } else if (tx > D.x1 - m) { tx = D.x1 - m; dir = -1; }
    const base = groundTop(e) + S * 0.5 - baseOff;
    ty = clamp(base + Math.sin(t * 7 + ph) * S * 0.28 + Math.sin(t * 2.3 + ph * 2) * S * 0.16, D.y0 + toySize * 0.6, D.y1 - toySize);
  };
  const sendToy = (e) => toy(e, { type: 'move', x: tx, y: ty, dir });
  return {
    name: 'chase', maxMs: 30000,
    init(e) {
      D = e.currentDisplay(); S = e.size; ws = walkSpeed(e); toySize = clamp(Math.round(S * 0.7), 48, 90);   // >= 48: Windows enforces a minimum window size
      t = 0; ph = R() * 6.28; baseOff = S * (0.75 + R() * 0.35); turnT = 1; spd = ws * 0.8;
      const cx = e.pos.x + S / 2, room = D.x1 - D.x0;
      dir = (cx - D.x0) < (D.x1 - cx) ? 1 : -1;               // towards the side with more room
      tx = clamp(cx + dir * room * (0.30 + R() * 0.2), D.x0 + toySize, D.x1 - toySize);
      ty = groundTop(e) + S * 0.5 - baseOff;
      e.facing = dir; setPhase('alert', e, 'alert');
      toy(e, { type: 'spawn', x: tx, y: ty, size: toySize, dir });
      ev(e, 'wiggle');
    },
    update(e, dt) {
      t += dt; pt += dt;
      if (phase !== 'pounce') e.pos.y = groundTop(e);
      if (phase === 'alert') {
        moveToy(e, dt); e.facing = sign(tx - (e.pos.x + S / 2)); sendToy(e);
        if (pt > 1.0) setPhase('run', e, 'run');
      } else if (phase === 'run') {
        moveToy(e, dt);
        const dx = tx - (e.pos.x + S / 2); e.facing = sign(dx);
        e.pos.x = clamp(e.pos.x + sign(dx) * Math.min(Math.abs(dx), ws * 2.3 * dt), D.x0, D.x1 - S);
        sendToy(e);
        if ((Math.abs(dx) < S * 0.75 && pt > 0.8) || pt > 9) {
          setPhase('pounce', e, 'pounce'); fromX = e.pos.x; fromY = groundTop(e); aimX = clamp(tx - S / 2, D.x0, D.x1 - S);
          ev(e, 'jump');
        }
      } else if (phase === 'pounce') {
        const T = 0.55, k = clamp(pt / T, 0, 1);
        e.pos.x = fromX + (aimX - fromX) * ease(k); e.pos.y = fromY - 4 * (S * 0.85) * k * (1 - k);
        turnT = 99; moveToy(e, dt);
        if (k > 0.45) { dir = -sign(tx - (fromX + S / 2)); spd = ws * 2.6; baseOff += S * 2.2 * dt; }   // darts away: a near miss
        sendToy(e);
        if (k >= 1) {
          e.pos.y = groundTop(e); ev(e, 'land', { vy: 520 });
          exitX = dir > 0 ? D.x1 + toySize : D.x0 - toySize; fromX = tx; fromY = ty; setPhase('watch', e, 'alert');
        }
      } else if (phase === 'watch') {                       // it flutters up and away; the cat watches it go
        const k = clamp(pt / 2.2, 0, 1);
        const x = fromX + (exitX - fromX) * ease(k) * 0.9;
        const y = fromY + (D.y0 - toySize * 1.5 - fromY) * ease(k) + Math.sin(pt * 9) * S * 0.12;
        toy(e, { type: 'move', x: clamp(x, D.x0 - toySize, D.x1 + toySize), y, dir });
        if (k > 0.8) toy(e, { type: 'fade', a: clamp(1 - (k - 0.8) / 0.2, 0, 1) });
        e.facing = sign(x - (e.pos.x + S / 2));
        if (pt > 2.3) { toy(e, { type: 'end' }); setPhase('happy', e, 'happy'); ev(e, 'happy'); }
      } else if (phase === 'happy') {
        if (pt > 1.8) setPhase('sit', e, 'sit');
      } else if (phase === 'sit') {
        if (pt > 1.8) return true;
      }
      e.pos.x = clamp(e.pos.x, D.x0, D.x1 - S);
      return false;
    },
  };
}

// ---------------------------------------------------------------- hero stunts
// (a) Hero landing: leaps off the top of the screen, re-enters, crash-lands (dust + squash).
function heroLanding(R = Math.random) {
  let D, S, phase, pt, v;
  const go = (p, e, s) => { phase = p; pt = 0; e.setState(s, 1e9); };
  return {
    name: 'landing', maxMs: 12000,
    init(e) { D = e.currentDisplay(); S = e.size; v = 0; go('crouch', e, 'crouch'); ev(e, 'squash', { a: 0.5 }); },
    update(e, dt) {
      pt += dt;
      if (phase === 'crouch') { if (pt > 0.4) { go('launch', e, 'fly'); v = 300; ev(e, 'launch'); } }
      else if (phase === 'launch') { v += 6000 * dt; e.pos.y -= v * dt; if (e.pos.y < D.y0 - S * 1.4) go('away', e, 'fly'); }
      else if (phase === 'away') {
        if (pt > 0.9) {
          e.pos.x = D.x0 + (D.x1 - D.x0 - S) * (0.15 + R() * 0.7); e.facing = R() < 0.5 ? -1 : 1;
          e.pos.y = D.y0 - S * 1.4; v = 0; go('dive', e, 'dive');
        }
      } else if (phase === 'dive') {
        v += 5200 * dt; e.pos.y += v * dt;
        const g = e.floorAt(e.pos.x);
        if (e.pos.y >= g) { e.pos.y = g; go('land', e, 'land'); ev(e, 'land', { vy: 1400 }); ev(e, 'dust'); }
      } else if (phase === 'land') {
        e.pos.y = e.floorAt(e.pos.x);
        if (pt > 1.0) { go('flex', e, 'flex'); ev(e, 'sparkle', { n: 6 }); }
      } else if (phase === 'flex') { e.pos.y = e.floorAt(e.pos.x); if (pt > 0.9) return true; }
      e.pos.x = clamp(e.pos.x, D.x0, D.x1 - S);
      return false;
    },
  };
}

// (b) Patrol: takes off and flies across the display with a cape trail, lands on the far side.
function heroPatrol() {
  let D, S, phase, pt, dir, y0, cruiseY, xEnd, x0, t = 0, yDesc, ws;
  const go = (p, e, s) => { phase = p; pt = 0; e.setState(s, 1e9); };
  return {
    name: 'patrol', maxMs: 14000,
    init(e) {
      D = e.currentDisplay(); S = e.size; ws = walkSpeed(e);
      const cx = e.pos.x + S / 2; dir = (cx - D.x0) < (D.x1 - cx) ? 1 : -1; e.facing = dir;
      y0 = e.floorAt(e.pos.x); cruiseY = Math.max(D.y0 + 6, y0 - (D.y1 - D.y0) * 0.42);
      xEnd = dir > 0 ? D.x1 - S - 8 : D.x0 + 8;
      go('crouch', e, 'crouch'); ev(e, 'squash', { a: 0.4 });
    },
    update(e, dt) {
      pt += dt; t += dt;
      if (phase === 'crouch') { if (pt > 0.3) { go('rise', e, 'fly'); x0 = e.pos.x; ev(e, 'launch'); } }
      else if (phase === 'rise') {
        const k = clamp(pt / 0.6, 0, 1);
        e.pos.y = y0 + (cruiseY - y0) * ease(k); e.pos.x = x0 + dir * S * 0.4 * ease(k);
        if (k >= 1) go('cruise', e, 'fly');
      } else if (phase === 'cruise') {
        e.pos.x += dir * Math.max(420, ws * 3.2) * dt; e.pos.y = cruiseY + Math.sin(t * 5) * S * 0.1; e.facing = dir;
        if ((dir > 0 && e.pos.x >= xEnd) || (dir < 0 && e.pos.x <= xEnd)) { e.pos.x = xEnd; yDesc = e.pos.y; go('descend', e, 'fly'); }
      } else if (phase === 'descend') {
        const k = clamp(pt / 0.7, 0, 1), g = e.floorAt(e.pos.x);
        e.pos.y = yDesc + (g - yDesc) * k * k; e.pos.x += dir * 90 * (1 - k) * dt;
        if (k >= 1) { e.pos.y = g; go('land', e, 'land'); ev(e, 'land', { vy: 700 }); ev(e, 'dust'); }
      } else if (phase === 'land') { e.pos.y = e.floorAt(e.pos.x); if (pt > 0.6) return true; }
      e.pos.x = clamp(e.pos.x, D.x0, D.x1 - S);
      return false;
    },
  };
}

// (c) Power up: flexes, arcade sparkle, floating "+1 INT!".
function heroPowerUp() {
  let pt = 0, nextPulse = 0, second = false;
  return {
    name: 'powerup', maxMs: 6000,
    init(e) { e.setState('flex', 1e9); ev(e, 'sparkle', { n: 14 }); ev(e, 'popup', { text: '+1 INT!' }); },
    update(e, dt) {
      pt += dt; nextPulse -= dt;
      if (nextPulse <= 0) { nextPulse = 0.45; ev(e, 'pulse'); }
      if (!second && pt > 1.1) { second = true; ev(e, 'sparkle', { n: 8 }); }
      return pt > 2.6;
    },
  };
}

// ---------------------------------------------------------------- blob: wall scale
// Slides to the nearest side wall, scrambles up it, hangs there wobbling, lets go and drops with a splat.
function blobWallScale() {
  let D, S, phase, pt, edge, y0, topY, vy, t = 0;
  const go = (p, e, st) => { phase = p; pt = 0; e.setState(st, 1e9); };
  return {
    name: 'wallscale', maxMs: 24000,
    init(e) {
      D = e.currentDisplay(); S = e.size; y0 = e.floorAt(e.pos.x); vy = 0;
      const cx = e.pos.x + S / 2; edge = (cx - D.x0) < (D.x1 - cx) ? D.x0 : D.x1 - S;
      topY = Math.max(D.y0 + 8, y0 - (y0 - D.y0) * 0.6);
      e.facing = edge === D.x0 ? -1 : 1; go('run', e, 'walk'); ev(e, 'wiggle');
    },
    update(e, dt) {
      pt += dt; t += dt;
      if (phase === 'run') {
        const dx = edge - e.pos.x, sp = Math.max(260, e.baseSpeed * (e.settings.speed || 1) * 3.2);
        e.pos.y = y0 - Math.abs(Math.sin(t * 9)) * S * 0.12;
        e.pos.x += sign(dx) * Math.min(Math.abs(dx), sp * dt); e.facing = sign(dx);
        if (Math.abs(dx) < 2) { e.pos.x = edge; e.pos.y = y0; e.facing = edge === D.x0 ? 1 : -1; go('climb', e, 'climb'); }
      } else if (phase === 'climb') {
        e.pos.y -= Math.max(190, e.baseSpeed * (e.settings.speed || 1) * 2.6) * dt;
        if (e.pos.y <= topY) { e.pos.y = topY; go('hang', e, 'climb'); ev(e, 'squash', { a: 0.85 }); }
      } else if (phase === 'hang') {
        e.pos.y = topY + Math.sin(pt * 6) * S * 0.04;
        if (pt > 1.4) { go('drop', e, 'fall'); vy = 0; ev(e, 'say', { kind: 'idle' }); }
      } else if (phase === 'drop') {
        vy += 2300 * dt; e.pos.y += vy * dt;
        const g = e.floorAt(e.pos.x);
        if (e.pos.y >= g) { e.pos.y = g; go('splat', e, 'idle'); ev(e, 'land', { vy: 1300 }); ev(e, 'squash', { a: 0.55 }); ev(e, 'dust'); }
      } else if (phase === 'splat') {
        e.pos.y = e.floorAt(e.pos.x); if (pt > 1.1) { go('happy', e, 'happy'); ev(e, 'happy'); }
      } else if (phase === 'happy') { e.pos.y = e.floorAt(e.pos.x); if (pt > 1.0) return true; }
      e.pos.x = clamp(e.pos.x, D.x0, D.x1 - S);
      return false;
    },
  };
}

// ---------------------------------------------------------------- blob: bounce spree
// Six increasingly huge bounces across the screen with a squash on every landing and a sparkle finale.
function blobSpree() {
  let D, S, n, pt, dir, x0, tx, H, T, phase, y0;
  const BOUNCES = 6;
  const launch = (e) => {
    H = S * (0.9 + 0.38 * n); T = 0.5 + 0.07 * n; x0 = e.pos.x;
    if (dir > 0 && x0 >= D.x1 - S - S * 0.5) dir = -1; else if (dir < 0 && x0 <= D.x0 + S * 0.5) dir = 1;
    tx = clamp(x0 + dir * S * (1.2 + 0.3 * n), D.x0, D.x1 - S);
    pt = 0; ev(e, 'hop');
  };
  return {
    name: 'spree', maxMs: 16000,
    init(e) {
      D = e.currentDisplay(); S = e.size; n = 0; phase = 'air'; const cx = e.pos.x + S / 2; dir = (cx - D.x0) < (D.x1 - cx) ? 1 : -1; e.facing = dir;
      y0 = e.floorAt(e.pos.x); e.setState('fall', 1e9); ev(e, 'squash', { a: 0.6 }); launch(e);
    },
    update(e, dt) {
      pt += dt;
      if (phase === 'air') {
        const k = clamp(pt / T, 0, 1); e.pos.x = x0 + (tx - x0) * k; y0 = e.floorAt(e.pos.x); e.pos.y = y0 - 4 * H * k * (1 - k); e.facing = sign(tx - x0 || dir);
        if (k >= 1) {
          e.pos.y = y0; ev(e, 'land', { vy: 700 + 150 * n }); ev(e, 'squash', { a: 0.6 }); n++;
          if (n >= BOUNCES) { phase = 'end'; pt = 0; e.setState('happy', 1e9); ev(e, 'sparkle', { n: 12 }); ev(e, 'happy'); }
          else { phase = 'crouch'; pt = 0; e.setState('idle', 1e9); }
        }
      } else if (phase === 'crouch') {
        e.pos.y = e.floorAt(e.pos.x);
        if (pt > 0.12) { e.setState('fall', 1e9); phase = 'air'; launch(e); }
      } else if (pt > 1.3) return true;
      e.pos.x = clamp(e.pos.x, D.x0, D.x1 - S);
      return false;
    },
  };
}

// ---------------------------------------------------------------- ghost: wall-phase dash
// Zips to the nearest side, flickers into the wall, then streaks all the way across to the other side and fades back in.
function ghostWallPhase() {
  let D, S, phase, pt, dir, x0, y, xA, xB, t = 0, p2 = false;
  const go = (p) => { phase = p; pt = 0; };
  return {
    name: 'wallphase', maxMs: 12000, allowAir: true,
    init(e) {
      D = e.currentDisplay(); S = e.size; y = clamp(e.pos.y, D.y0 + 8, D.y1 - S - 8); x0 = e.pos.x;
      const cx = x0 + S / 2; dir = (cx - D.x0) < (D.x1 - cx) ? -1 : 1;   // towards the nearer wall
      xA = dir < 0 ? D.x0 : D.x1 - S; xB = dir < 0 ? D.x1 - S : D.x0;
      e.facing = dir; e.setState('idle', 1e9); go('dash1'); ev(e, 'wiggle');
    },
    update(e, dt) {
      pt += dt; t += dt;
      if (phase === 'dash1') {
        const k = clamp(pt / 0.6, 0, 1); e.pos.x = x0 + (xA - x0) * ease(k); e.pos.y = y + Math.sin(t * 8) * S * 0.05;
        if (k >= 1) { go('flicker'); ev(e, 'phase'); }
      } else if (phase === 'flicker') {
        e.pos.x = xA; e.pos.y = y; if (pt > 0.5 && !p2) { p2 = true; ev(e, 'phase'); }
        if (pt > 1.0) { go('dash2'); e.facing = -dir; }
      } else if (phase === 'dash2') {
        const k = clamp(pt / 0.9, 0, 1); e.pos.x = xA + (xB - xA) * ease(k); e.pos.y = y + Math.sin(t * 10) * S * 0.06;
        if (k >= 1) { go('settle'); ev(e, 'phase'); ev(e, 'sparkle', { n: 8 }); }
      } else if (phase === 'settle') { e.pos.x = xB; if (pt > 1.0) return true; }
      e.pos.x = clamp(e.pos.x, D.x0, D.x1 - S); e.pos.y = clamp(e.pos.y, D.y0, D.y1 - S);
      return false;
    },
  };
}

// ---------------------------------------------------------------- ghost: spooky swoop loop
// Rises to the upper part of the screen, swirls round one and a half spooky loops, then glides back down.
function ghostSwoop() {
  let D, S, phase, pt, x0, y0, cx, cy, r, a0;
  const go = (p) => { phase = p; pt = 0; };
  const onCircle = (a) => ({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.7 });
  return {
    name: 'swoop', maxMs: 12000, allowAir: true,
    init(e) {
      D = e.currentDisplay(); S = e.size; x0 = e.pos.x; y0 = e.pos.y;
      r = clamp(Math.min(D.x1 - D.x0, D.y1 - D.y0) * 0.22, S * 0.6, S * 2.4);
      cx = clamp(x0 + S / 2, D.x0 + r + S / 2, D.x1 - r - S / 2); cy = clamp(D.y0 + (D.y1 - D.y0) * 0.35, D.y0 + r * 0.7 + S / 2, D.y1 - r * 0.7 - S / 2);
      a0 = Math.PI / 2;   // start at the bottom of the loop
      e.setState('idle', 1e9); go('rise'); ev(e, 'phase');
    },
    update(e, dt) {
      pt += dt;
      if (phase === 'rise') {
        const k = clamp(pt / 0.8, 0, 1), p = onCircle(a0);
        e.pos.x = x0 + (p.x - S / 2 - x0) * ease(k); e.pos.y = y0 + (p.y - S / 2 - y0) * ease(k);
        if (k >= 1) go('loop');
      } else if (phase === 'loop') {
        const k = clamp(pt / 2.8, 0, 1), a = a0 - k * Math.PI * 3, p = onCircle(a);   // 1.5 turns
        e.pos.x = p.x - S / 2; e.pos.y = p.y - S / 2; e.facing = sign(-Math.sin(a) || 1);
        if (k >= 1) { go('home'); x0 = e.pos.x; y0 = e.pos.y; ev(e, 'wiggle'); }
      } else if (phase === 'home') {
        const k = clamp(pt / 0.9, 0, 1), tx = cx - S / 2, ty = D.y0 + (D.y1 - D.y0) * 0.5;
        e.pos.x = x0 + (tx - x0) * ease(k); e.pos.y = y0 + (ty - y0) * ease(k);
        if (k >= 1) { go('end'); ev(e, 'phase'); }
      } else if (pt > 0.6) return true;
      e.pos.x = clamp(e.pos.x, D.x0, D.x1 - S); e.pos.y = clamp(e.pos.y, D.y0, D.y1 - S);
      return false;
    },
  };
}

// ---------------------------------------------------------------- wizard (Merlo): sprite-only spells
// Each spell is a list of timed steps { d seconds, st sprite state, on(e) once at the start, f(e, k 0..1, dt) every frame }.
// Self effects (shrink / rainbow / fade) ride the renderer's sc / hue / alpha path via e.mischief, always reset on cancel or done.
const wfx = (e, o) => { e.mischief = Object.assign({ sc: 1, hue: 0, alpha: 1, _w: 1 }, o); };
const wclear = (e) => { if (e.mischief && e.mischief._w) e.mischief = null; };
function spell(name, maxMs, plan, R = Math.random) {
  let D, S, steps, i, pt, ctx;
  const begin = (e) => { pt = 0; const s = steps[i]; e.setState(s.st, 1e9); if (s.on) s.on(e); };
  return {
    name, maxMs,
    init(e) {
      D = e.currentDisplay(); S = e.size;
      ctx = { D, S, e, y0: e.floorAt(e.pos.x), x0: e.pos.x, R, dir: (e.pos.x + S / 2 - D.x0) < (D.x1 - e.pos.x - S / 2) ? 1 : -1 };
      e.facing = ctx.dir; steps = plan(ctx); i = 0; begin(e);
    },
    update(e, dt) {
      pt += dt; const s = steps[i];
      if (s.f) s.f(e, clamp(pt / s.d, 0, 1), dt);
      if (pt >= s.d) { i++; if (i >= steps.length) return true; begin(e); }
      e.pos.x = clamp(e.pos.x, D.x0, D.x1 - S);
      return false;
    },
    cancel(e) { wclear(e); },
  };
}
const pace = (per) => { let a = 0; return (dt, fn) => { a += dt; if (a >= per) { a = 0; fn(); } }; };
const poof = (e) => { ev(e, 'sparkle', { n: 12 }); ev(e, 'dust'); };
const gnd = (e) => { e.pos.y = e.floorAt(e.pos.x); };

// levitate: raises itself ~1.5 sprite heights, hovers bobbing and drifting, floats gently back down.
function wizLevitate(R = Math.random) {
  return spell('levitate', 12000, (c) => {
    const { e, S, D } = c; const top = Math.max(D.y0 + 4, c.y0 - S * 1.5); let yh = top, xs = c.x0; const sp = pace(0.6);
    return [
      { d: 0.7, st: 'cast', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'Up we go!' }); }, f: gnd },
      { d: 1.6, st: 'fly', on: () => ev(e, 'launch'), f: (e, k, dt) => { e.pos.y = c.y0 + (top - c.y0) * ease(k); sp(dt, () => ev(e, 'sparkle', { n: 3 })); } },
      { d: 4.2, st: 'fly', on: () => { xs = e.pos.x; }, f: (e, k, dt) => { e.pos.y = top + Math.sin(k * 6 * Math.PI) * S * 0.08; e.pos.x = xs + c.dir * S * 1.2 * ease(k); sp(dt, () => ev(e, 'sparkle', { n: 3 })); } },
      { d: 2.0, st: 'fly', on: () => { yh = e.pos.y; }, f: (e, k, dt) => { e.pos.y = yh + (e.floorAt(e.pos.x) - yh) * ease(k); sp(dt, () => ev(e, 'sparkle', { n: 2 })); } },
      { d: 0.8, st: 'happy', on: () => { gnd(e); ev(e, 'land', { vy: 300 }); ev(e, 'dust'); }, f: gnd },
    ];
  }, R);
}

// potion: swigs a bottle, then a random self effect: shrink / rainbow / fade out / frog. Always ends normal.
const POTIONS = ['shrink', 'rainbow', 'invisible', 'frog'];
function wizPotion(R = Math.random) {
  const effect = POTIONS[Math.min(POTIONS.length - 1, Math.floor(R() * POTIONS.length))];
  const s = spell('potion', 12000, (c) => {
    const { e, S } = c; const sp = pace(0.35);
    const drink = { d: 1.3, st: 'drink', on: () => ev(e, 'popup', { text: 'Glug glug!' }), f: gnd };
    const end = { d: 0.9, st: 'happy', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'Ta-da!' }); }, f: gnd };
    const hop = (turn) => ({ d: 0.5, st: 'frog', on: () => { ev(e, 'hop'); if (turn) { c.dir = -c.dir; e.facing = c.dir; } c.hx = e.pos.x; }, f: (e, k) => { e.pos.x = c.hx + c.dir * S * 0.45 * k; e.pos.y = e.floorAt(e.pos.x) - 4 * S * 0.32 * k * (1 - k); } });
    const mid = {
      shrink: [
        { d: 0.6, st: 'surprised', on: () => ev(e, 'popup', { text: 'Squeak!' }), f: (e, k) => { gnd(e); wfx(e, { sc: 1 - 0.65 * ease(k) }); } },
        { d: 3.2, st: 'idle', f: (e, k, dt) => { gnd(e); wfx(e, { sc: 0.35 }); sp(dt, () => ev(e, 'sparkle', { n: 2 })); } },
        { d: 0.6, st: 'surprised', f: (e, k) => { gnd(e); wfx(e, { sc: 0.35 + 0.65 * ease(k) }); } }],
      rainbow: [
        { d: 4.5, st: 'happy', on: () => ev(e, 'popup', { text: 'Rainbow!' }), f: (e, k, dt) => { gnd(e); wfx(e, { hue: (k * 1080) % 360 }); sp(dt, () => ev(e, 'sparkle', { n: 3 })); } }],
      invisible: [
        { d: 0.7, st: 'surprised', on: () => ev(e, 'popup', { text: 'Where am I?' }), f: (e, k) => { gnd(e); wfx(e, { alpha: 1 - 0.85 * ease(k) }); } },
        { d: 2.8, st: 'idle', f: (e) => { gnd(e); wfx(e, { alpha: 0.15 }); } },
        { d: 0.3, st: 'surprised', on: () => poof(e), f: (e, k) => { gnd(e); wfx(e, { alpha: 0.15 + 0.85 * k }); } }],
      frog: [
        { d: 0.6, st: 'surprised', on: () => { poof(e); ev(e, 'popup', { text: 'Ribbit!' }); }, f: gnd },
        hop(false), hop(true),
        { d: 0.4, st: 'frog', f: gnd },
        { d: 0.4, st: 'surprised', on: () => poof(e), f: gnd }],
    }[effect];
    return [drink, ...mid, end];
  }, R);
  s.effect = effect; return s;
}

// blink: casts, poofs out, reappears a short hop away on the same display and floor, poofs back in.
function wizBlink(R = Math.random) {
  return spell('blink', 8000, (c) => {
    const { e, S, D } = c;
    return [
      { d: 1.0, st: 'cast', on: () => ev(e, 'popup', { text: 'Poof!' }), f: gnd },
      { d: 0.5, st: 'surprised', on: () => { poof(e); wfx(e, { alpha: 0 }); }, f: (e) => { gnd(e); wfx(e, { alpha: 0 }); } },
      { d: 1.4, st: 'idle', on: () => {
        const room = c.dir > 0 ? D.x1 - S - e.pos.x : e.pos.x - D.x0, dist = Math.min(room, S * (2 + c.R() * 3));
        e.pos.x += c.dir * dist; e.facing = -c.dir; gnd(e); }, f: (e) => { gnd(e); wfx(e, { alpha: 0 }); } },
      { d: 0.8, st: 'surprised', on: () => { poof(e); wclear(e); ev(e, 'popup', { text: 'Zap!' }); }, f: gnd },
      { d: 1.5, st: 'happy', f: gnd },
    ];
  }, R);
}

// study: sits with the spellbook, +1 WIS, a page sparkle now and then.
function wizStudy(R = Math.random) {
  return spell('study', 10000, (c) => {
    const { e } = c; let a = 0;
    return [
      { d: 1.8, st: 'read', on: () => ev(e, 'say', { kind: 'study' }), f: gnd },
      { d: 1.2, st: 'read', on: () => { ev(e, 'popup', { text: '+1 WIS' }); ev(e, 'sparkle', { n: 6 }); }, f: gnd },
      { d: 3.4, st: 'read', f: (e, k, dt) => { gnd(e); a += dt; if (a > 1.4) { a = 0; ev(e, 'sparkle', { n: 3 }); } } },
      { d: 0.9, st: 'happy', on: () => ev(e, 'sparkle', { n: 6 }), f: gnd },
    ];
  }, R);
}

// starshow: mini fireworks of coloured stars above the hat, then a bow.
function wizStarshow(R = Math.random) {
  return spell('starshow', 8000, (c) => {
    const { e } = c; const burst = () => ({ d: 0.65, st: 'cast2', on: () => ev(e, 'burst', { n: 14 }), f: gnd });
    return [
      { d: 0.7, st: 'cast2', on: () => ev(e, 'popup', { text: 'Abracadabra!' }), f: gnd },
      burst(), burst(), burst(), burst(),
      { d: 1.3, st: 'happy', on: () => { ev(e, 'burst', { n: 24 }); ev(e, 'popup', { text: 'Ta-da!' }); }, f: gnd },
    ];
  }, R);
}

// ---------------------------------------------------------------- Maple (red panda): same step framework as the spells
// teatime: a warm cup, a few quiet sips, a happy stretch.
function pandaTea(R = Math.random) {
  return spell('teatime', 11000, (c) => {
    const { e } = c; const sip = (d) => ({ d, st: 'tea', f: gnd });
    return [
      { d: 1.6, st: 'tea', on: () => ev(e, 'popup', { text: 'Tea time!' }), f: gnd },
      sip(1.6), { d: 1.4, st: 'tea', on: () => ev(e, 'popup', { text: 'Sluuurp' }), f: gnd }, sip(1.8),
      { d: 1.2, st: 'happy', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'Ahh!' }); }, f: gnd },
    ];
  }, R);
}

// tumble: curls into a stripy ball, rolls towards the roomy side and back again, then sits up dizzy. The ball turns exactly as far as it travels.
function pandaTumble(R = Math.random) {
  return spell('tumble', 12000, (c) => {
    const { e, S, D } = c, r = S * 0.42;
    // the curled frame is an oval (35 x 27 px half extents) in the middle of its 72 px canvas, drawn 1.2x: its lowest point depends on the angle, keep that on the floor
    const sink = (deg) => { const a = deg * Math.PI / 180; return (36 - Math.hypot(35 * Math.sin(a), 27 * Math.cos(a))) / 72 * 1.2 * S; };
    const room = c.dir > 0 ? D.x1 - S - c.x0 : c.x0 - D.x0, dist = Math.min(room, S * (4 + c.R() * 3)), secs = clamp(dist / (S * 2.6), 0.9, 2.6);
    let from = c.x0, turn = 0; const puff = pace(0.25);
    const roll = (dir) => ({ d: secs, st: 'ball', on: () => { from = e.pos.x; e.facing = dir; }, f: (e, k, dt) => {
      const dx = dir * dist * ease(k); e.pos.x = clamp(from + dx, D.x0, D.x1 - S);
      turn = (dx / r) * 180 / Math.PI; e.pos.y = e.floorAt(e.pos.x) + sink(turn); wfx(e, { rot: turn }); if (k > 0.1 && k < 0.9) puff(dt, () => ev(e, 'dust')); } });
    const settle = (d) => ({ d, st: 'ball', on: () => { c.r0 = ((turn + 180) % 360 + 360) % 360 - 180; }, f: (e, k) => { const a = c.r0 * (1 - ease(k)); e.pos.y = e.floorAt(e.pos.x) + sink(a); wfx(e, { rot: a }); } });
    return [
      { d: 0.5, st: 'happy', on: () => ev(e, 'popup', { text: 'Wheee!' }), f: gnd },
      roll(c.dir), settle(0.35), roll(-c.dir), settle(0.45),
      { d: 0.9, st: 'surprised', on: () => { wclear(e); gnd(e); ev(e, 'land', { vy: 260 }); ev(e, 'popup', { text: 'Dizzy...' }); }, f: gnd },
      { d: 0.9, st: 'happy', on: () => ev(e, 'sparkle', { n: 6 }), f: gnd },
    ];
  }, R);
}

// bookworm: settles down with a book and gets so into it that the hearts and sparkles come out.
function pandaBook(R = Math.random) {
  return spell('bookworm', 10000, (c) => {
    const { e } = c; const p = pace(1.3);
    return [
      { d: 1.8, st: 'read', on: () => ev(e, 'say', { kind: 'study' }), f: gnd },
      { d: 3.6, st: 'read', f: (e, k, dt) => { gnd(e); p(dt, () => ev(e, 'sparkle', { n: 3 })); } },
      { d: 0.8, st: 'surprised', on: () => ev(e, 'popup', { text: 'Plot twist!' }), f: gnd },
      { d: 1.4, st: 'read', f: gnd },
      { d: 0.9, st: 'happy', on: () => ev(e, 'sparkle', { n: 8 }), f: gnd },
    ];
  }, R);
}

// ---------------------------------------------------------------- Hoot (owl)
// flyby: takes off, flaps across to the roomy side in long dips, turns round and lands where it started.
function owlFlyby(R = Math.random) {
  return spell('flyby', 14000, (c) => {
    const { e, S, D } = c, top = Math.max(D.y0 + 4, c.y0 - S * (1.8 + c.R() * 1.4));
    const room = c.dir > 0 ? D.x1 - S - c.x0 : c.x0 - D.x0, dist = Math.min(room, S * (5 + c.R() * 4)), secs = clamp(dist / (S * 2.2), 1.2, 3.4);
    const dip = (k) => Math.sin(k * Math.PI * 3) ** 2 * Math.min(S * 0.45, (c.y0 - top) * 0.3);
    let xs = c.x0, ys = top;
    return [
      { d: 0.6, st: 'surprised', on: () => ev(e, 'popup', { text: 'Wings ready!' }), f: gnd },
      { d: 1.0, st: 'fly', on: () => { ev(e, 'launch'); ev(e, 'dust'); }, f: (e, k) => { e.pos.y = c.y0 + (top - c.y0) * ease(k); } },
      { d: secs, st: 'fly', on: () => { xs = e.pos.x; }, f: (e, k) => { e.pos.x = xs + c.dir * dist * ease(k); e.pos.y = top + dip(k); } },
      { d: secs, st: 'fly', on: () => { xs = e.pos.x; e.facing = -c.dir; }, f: (e, k) => { e.pos.x = xs - c.dir * dist * ease(k); e.pos.y = top + dip(k); } },
      { d: 1.2, st: 'fly', on: () => { ys = e.pos.y; }, f: (e, k) => { e.pos.y = ys + (e.floorAt(e.pos.x) - ys) * ease(k); } },
      { d: 0.8, st: 'happy', on: () => { gnd(e); ev(e, 'land', { vy: 200 }); ev(e, 'dust'); ev(e, 'popup', { text: 'Hoo-ray!' }); }, f: gnd },
    ];
  }, R);
}

// branch: a branch grows out of the nearest screen edge; it flies up, sits there for a while, and the branch goes back in.
function owlBranch(R = Math.random) {
  return spell('branch', 18500, (c) => {
    const { e, S, D } = c, side = c.x0 + S / 2 - D.x0 < D.x1 - c.x0 - S / 2 ? 1 : -1, len = Math.min(S * 2.3, (D.x1 - D.x0) * 0.5), hi = D.y0 + S * 1.25, lo = Math.max(hi, D.y1 - S * 1.9);
    const top = hi + (lo - hi) * (0.2 + c.R() * 0.4), px = clamp((side > 0 ? D.x0 + len * 0.6 : D.x1 - len * 0.6) - S / 2, D.x0, D.x1 - S), py = Math.max(D.y0, top - S * 0.985);
    const b = { side, x: side > 0 ? D.x0 : D.x1, y: top, len, S, k: 0, dip: 0, shake: 0, seed: 1 + ((c.R() * 1e6) | 0) }, dist = Math.hypot(px - c.x0, py - c.y0), secs = clamp(dist / (S * 3), 1.3, 2.4);
    let x1 = c.x0, t = 0; const sit = (e, k, dt) => { t += dt || 0; b.dip = S * 0.05 + Math.sin(t * 10) * Math.exp(-t * 2.6) * S * 0.09; e.pos.x = px; e.pos.y = Math.max(D.y0, py + b.dip * 0.5); };
    return [
      { d: 1.5, st: 'teach', on: () => { e.facing = -side; e.prop = b; ev(e, 'popup', { text: 'Grow, little branch!' }); }, f: (e, k) => { gnd(e); b.k = ease(k); } },
      { d: secs, st: 'fly', on: () => { ev(e, 'launch'); ev(e, 'dust'); e.facing = px < c.x0 ? -1 : 1; }, f: (e, k) => { const u = ease(k); e.pos.x = c.x0 + (px - c.x0) * u; e.pos.y = Math.max(D.y0, c.y0 + (py - c.y0) * Math.min(1, u * 1.15) - Math.sin(u * Math.PI) * S * 0.3 * (1 - u) + Math.max(0, u * 1.15 - 1) * 0); } },
      { d: 1.5, st: 'idle', on: () => { t = 0; b.shake = 1; e.facing = side; ev(e, 'squash', { a: 0.2 }); }, f: sit },
      { d: 1.5, st: 'happy', on: () => ev(e, 'popup', { text: 'Best seat here!' }), f: sit },
      { d: 0.5, st: 'turn', f: sit }, { d: 0.9, st: 'back', f: sit }, { d: 0.5, st: 'turn', on: () => { e.facing = -side; }, f: sit },
      { d: 1.2, st: 'idle', f: sit }, { d: 2.4, st: 'sleep', f: sit },
      { d: 0.8, st: 'surprised', on: () => { t = 0; b.shake = 2; ev(e, 'popup', { text: 'Hoo! Awake!' }); }, f: sit },
      { d: 1.2, st: 'idle', f: sit },
      { d: secs * 0.9, st: 'fly', on: () => { b.shake = 3; ev(e, 'launch'); x1 = clamp(px + side * S * 2.2, D.x0, D.x1 - S); e.facing = side; }, f: (e, k) => { b.dip = 0; b.k = 1 - ease(clamp(k * 1.6 - 0.6, 0, 1)); const u = ease(k), y1 = e.floorAt(x1); e.pos.x = px + (x1 - px) * u; e.pos.y = Math.max(D.y0, py + (y1 - py) * u - Math.sin(k * Math.PI) * S * 0.2); } },
      { d: 0.8, st: 'happy', on: () => { e.prop = null; gnd(e); ev(e, 'land', { vy: 180 }); ev(e, 'dust'); }, f: gnd },
    ];
  }, R);
}

// headspin: the head goes all the way round, twice, while the body stands still.
function owlHeadspin(R = Math.random) {
  return spell('headspin', 9000, (c) => {
    const { e } = c, pose = (st, d, dir) => ({ d, st, on: () => { if (dir) e.facing = dir; }, f: gnd }), a = c.dir;
    const round = (d) => [pose('turn', d, a), pose('back', d), pose('turn', d, -a), pose('sit', d, a)];
    return [
      { d: 0.9, st: 'sit', on: () => ev(e, 'popup', { text: 'Watch this' }), f: gnd },
      ...round(0.34), ...round(0.2),
      { d: 1.0, st: 'surprised', on: () => ev(e, 'popup', { text: 'Hoo!' }), f: gnd },
      { d: 1.2, st: 'happy', on: () => ev(e, 'sparkle', { n: 8 }), f: gnd },
    ];
  }, R);
}

// lecture: pointer out, one good study tip, a neat little proof.
const LECTURES = [['2 + 2 = 4', 'Always!'], ['E = mc²', 'Magnifique!'], ['H2O', 'Drink some!'], ['a² + b² = c²', 'Ta-da!'], ['Rest = progress', 'Truly!']];
function owlLecture(R = Math.random) {
  return spell('lecture', 11000, (c) => {
    const { e } = c, [head, end] = LECTURES[Math.floor(c.R() * LECTURES.length) % LECTURES.length];
    return [
      { d: 1.8, st: 'teach', on: () => ev(e, 'popup', { text: 'Ahem!' }), f: gnd },
      { d: 3.0, st: 'teach', on: () => ev(e, 'say', { kind: 'study' }), f: gnd },
      { d: 1.8, st: 'teach', on: () => { ev(e, 'popup', { text: head }); ev(e, 'sparkle', { n: 4 }); }, f: gnd },
      { d: 1.3, st: 'happy', on: () => { ev(e, 'popup', { text: end }); ev(e, 'sparkle', { n: 8 }); }, f: gnd },
    ];
  }, R);
}

// ---------------------------------------------------------------- Squiggle (octopus). Floats, so every antic plays where it hovers.
const floating = (s) => Object.assign(s, { allowAir: true });
const hover = (c, amp = 0.05) => { const y = c.e.pos.y; let t = 0; return (e, k, dt) => { t += dt || 0; e.pos.y = clamp(y + Math.sin(t * 2.4) * c.S * amp, c.D.y0, c.D.y1 - c.S); }; };

// ---------------------------------------------------------------- Bobbin (spider)
// bobbin's own frame: hangs from a thread (engine.line, drawn by props.js). The cursor can snip it: it drops, a new thread catches it.
function webDangle(R = Math.random) {
  let D, S, x0, y0, low, t, ph, from, fell, sway;
  const hang = (e) => { const s = (t * 5 | 0) % 2 ? 'hang2' : 'hang1'; if (e.state !== s) e.setState(s, 1e9); };
  const go = (p, e) => { ph = p; t = 0; from = e.pos.y; };
  return floating({ name: 'dangle', maxMs: 18000,
    init(e) { D = e.currentDisplay(); S = e.size; x0 = e.pos.x; y0 = e.pos.y; low = clamp(y0 + (D.y1 - S - y0) * (0.45 + R() * 0.25), y0, D.y1 - S - 4); fell = 0; sway = R() < 0.5 ? -1 : 1; e.setState('happy', 1e9); ev(e, 'popup', { text: 'Going down!' }); go('look', e); },
    update(e, dt) { t += dt; const cut = e._cut && e._cut.line || e.line && e.line.cut;
      if (cut && ph !== 'fall') { e.line = null; fell++; wclear(e); e.setState('surprised', 1e9); ev(e, 'popup', { text: fell > 1 ? 'Not again!' : 'Snip?!' }); go('fall', e); }
      const top = () => { if (!e.line) e.line = { x: e.pos.x + S / 2, y0: D.y0 }; };
      if (ph === 'look') { if (t > 0.7) go('down', e); }
      else if (ph === 'down') { top(); const k = Math.min(1, t / 2.6), b = k < 1 ? 0 : Math.sin((t - 2.6) * 9) * Math.exp(-(t - 2.6) * 4) * S * 0.12; e.pos.y = clamp(from + (low - from) * ease(k) + b, D.y0, D.y1 - S); hang(e); if (t > 3.5) { go('swing', e); ev(e, 'say', { kind: 'idle' }); } }
      else if (ph === 'swing') { top(); const a = Math.sin(t * 2.2) * Math.min(1, t * 1.5) * Math.min(1, Math.max(0, 3.4 - t) * 2) * sway; e.setState('hang1', 1e9); wfx(e, { rot: a * 13 }); if (t > 3.4) { wclear(e); go('up', e); } }
      else if (ph === 'fall') { e.pos.y = Math.min(D.y1 - S, from + 700 * t * t); if (t > 0.32 || e.pos.y >= D.y1 - S) { top(); e.setState('hang1', 1e9); ev(e, 'squash', { a: 0.3 }); go('catch', e); } }
      else if (ph === 'catch') { top(); e.pos.y = clamp(from + Math.sin(t * 9) * Math.exp(-t * 4) * S * 0.2, D.y0, D.y1 - S); if (t > 1) { ev(e, 'popup', { text: 'Phew!' }); go('up', e); } }
      else if (ph === 'up') { top(); const k = Math.min(1, t / 2.2); e.pos.y = from + (y0 - from) * ease(k); hang(e); if (k >= 1) { e.line = null; e.setState('happy', 1e9); go('end', e); } }
      else if (t > 0.8) return true;
      return false; },
    cancel(e) { wclear(e); e.line = null; } });
}
// back to the middle of the web first, if it is somewhere else
const toWeb = (c, q) => { const { e } = c; let a, b; return { d: 1.1, st: 'walk', on: () => { a = { ...e.pos }; b = e.webAt(q || e.ensureWeb().home); e.facing = b.x < a.x ? -1 : 1; }, f: (e, k) => { const u = ease(k); e.pos.x = a.x + (b.x - a.x) * u; e.pos.y = a.y + (b.y - a.y) * u; } }; };
// harp: plays its own web, thread by thread
function webHarp(R = Math.random) {
  return floating(spell('harp', 12000, (c) => { const { e } = c; e.ensureWeb(); const beat = pace(0.26); let n = 0;
    const play = (st) => ({ d: 0.78, st, f: (e, k, dt) => beat(dt, () => { const w = e.ensureWeb(), on = w.threads.filter(t => t.k >= 1); if (on.length) w.fx.push({ t: 'pluck', id: on[(c.R() * on.length) | 0].id }); if (n++ % 3 === 0) ev(e, 'popup', { text: ['La la', 'Pling', 'Plonk', 'Twang'][(c.R() * 4) | 0] }); ev(e, 'squash', { a: 0.06 }); }) });
    return [toWeb(c), { d: 0.5, st: 'happy' }, play('spin1'), play('spin2'), play('spin1'), play('spin2'), play('spin1'), play('spin2'), { d: 1.2, st: 'happy', on: () => { ev(e, 'sparkle', { n: 7 }); ev(e, 'popup', { text: 'Encore?' }); e.ensureWeb().fx.push({ t: 'shine' }); } }];
  }, R));
}
// bug: something small flies into the web. It is wrapped up with a bow, and then let go.
function webBug(R = Math.random) {
  const s = floating(spell('bug', 16000, (c) => { const { e } = c, w = e.ensureWeb(), at = [w.R * (0.62 + c.R() * 0.1), w.R * (0.16 + c.R() * 0.12)], put = (b) => { const W = e.ensureWeb(); W.bug = b && { ...b, rev: (W.bug ? W.bug.rev : 0) + 1 }; };
    return [toWeb(c),
      { d: 1.5, st: 'idle', f: (e, k) => put({ x: w.R * 1.0 + (at[0] - w.R) * k, y: w.R * 0.55 + (at[1] - w.R * 0.55) * k + Math.sin(k * 14) * 10 * (1 - k), st: 'fly' }) },
      { d: 0.8, st: 'surprised', on: () => { put({ x: at[0], y: at[1], st: 'stuck' }); w.fx.push({ t: 'pluck', id: 0 }); ev(e, 'popup', { text: 'A bug!' }); } },
      toWeb(c, [at[0] - c.S * 0.62, at[1] + c.S * 0.45]),
      { d: 0.7, st: 'spin1' }, { d: 0.7, st: 'spin2' }, { d: 0.6, st: 'spin1' },
      { d: 1.5, st: 'happy', on: () => { put({ x: at[0], y: at[1], st: 'wrapped' }); ev(e, 'sparkle', { n: 5 }); ev(e, 'popup', { text: 'Debugged!' }); } },
      { d: 1.3, st: 'happy', on: () => ev(e, 'popup', { text: 'Off you go!' }), f: (e, k) => put({ x: at[0] + w.R * 0.32 * k, y: at[1] + w.R * 0.3 * k + Math.sin(k * 16) * 8, st: 'fly' }) },
      { ...toWeb(c), st: 'walk' }];
  }, R)), cancel = s.cancel;
  return Object.assign(s, { cancel(e) { cancel(e); if (e.web) e.web.bug = null; } });
}

// ink: startled by nothing at all, vanishes in a cloud and jets off to come out somewhere else.
function octoInk(R = Math.random) {
  return floating(spell('ink', 12000, (c) => {
    const { e, S, D } = c, y0 = e.pos.y, room = c.dir > 0 ? D.x1 - S - c.x0 : c.x0 - D.x0, to = c.x0 + c.dir * Math.min(room, S * (2.5 + c.R() * 2)), y1 = clamp(y0 + (c.R() - 0.5) * S * 1.5, D.y0 + 4, D.y1 - S - 4), bob = hover(c), fizz = pace(0.12);
    return [
      { d: 0.8, st: 'surprised', on: () => ev(e, 'popup', { text: 'Eek!' }), f: bob }, { d: 0.4, st: 'ink1', on: () => { ev(e, 'squash', { a: 0.4 }); ev(e, 'dust'); }, f: bob },
      { d: 1.3, st: 'ink2', on: () => ev(e, 'dust'), f: (e, k) => { bob(e, k, 0); wfx(e, { alpha: k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4 }); } },
      { d: 0.9, st: 'fly', f: (e, k) => { e.pos.x = c.x0 + (to - c.x0) * ease(k); e.pos.y = y0 + (y1 - y0) * ease(k); wfx(e, { alpha: 0 }); } },
      { d: 0.7, st: 'ink2', on: () => ev(e, 'dust'), f: (e, k, dt) => { wfx(e, { alpha: Math.min(1, k * 2) }); fizz(dt, () => ev(e, 'sparkle', { n: 1 })); } },
      { d: 0.5, st: 'ink1', on: () => { wclear(e); ev(e, 'dust'); } },
      { d: 1.6, st: 'happy', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'Over here!' }); } },
    ];
  }, R));
}

// bubbles: puffs its cheeks, blows a stream of small ones, then one far too big one. It pops.
function octoBubbles(R = Math.random) {
  return floating(spell('bubbles', 13000, (c) => {
    const { e } = c, bob = hover(c, 0.05), fizz = pace(0.22);
    return [
      { d: 0.8, st: 'puff1', on: () => ev(e, 'popup', { text: 'Deep breath...' }), f: bob },
      { d: 1.8, st: 'puff2', f: (e, k, dt) => { bob(e, k, dt); fizz(dt, () => ev(e, 'bubbles', { n: 2 })); } },
      { d: 0.7, st: 'puff1', on: () => ev(e, 'squash', { a: 0.3 }), f: bob },
      { d: 2.4, st: 'puff2', on: () => ev(e, 'bubbles', { big: true, ms: 2400 }), f: bob },
      { d: 0.7, st: 'surprised', on: () => { ev(e, 'popup', { text: 'Pop!' }); ev(e, 'squash', { a: 0.25 }); }, f: bob },
      { d: 1.4, st: 'happy', on: () => ev(e, 'bubbles', { n: 6 }), f: bob },
    ];
  }, R));
}

// lap: a proper swim. A wide figure of eight through the open water, strokes and all.
function octoLap(R = Math.random) {
  return floating(spell('lap', 16000, (c) => {
    const { e, S, D } = c, y0 = e.pos.y, room = c.dir > 0 ? D.x1 - S - c.x0 : c.x0 - D.x0, rx = Math.min(room / 2, S * (3 + c.R() * 1.5)), up = y0 - D.y0 - 4, down = D.y1 - S - 4 - y0, ry = Math.min(S * 1.3, Math.max(up, down)), sy = up >= down ? -1 : 1, bob = hover(c);
    let px = c.x0; return [
      { d: 0.6, st: 'happy', on: () => ev(e, 'popup', { text: 'Swim time!' }), f: bob },
      { d: clamp(rx * 7 / (S * 2.2), 5, 10), st: 'fly', on: () => { ev(e, 'bubbles', { n: 5 }); ev(e, 'launch'); px = e.pos.x; }, f: (e, k) => { const a = ease(k) * Math.PI * 2, x = c.x0 + c.dir * rx * (1 - Math.cos(a)), y = clamp(y0 + sy * ry * Math.sin(a) ** 2 * (0.6 + 0.4 * Math.sin(a * 2)), D.y0 + 4, D.y1 - S - 4); if (Math.abs(x - px) > 0.4) e.facing = x > px ? 1 : -1; px = x; e.pos.x = x; e.pos.y = y; } },
      { d: 1.4, st: 'happy', on: () => { ev(e, 'bubbles', { n: 6 }); ev(e, 'popup', { text: 'Personal best!' }); }, f: bob },
    ];
  }, R));
}

// juggle: three balls, three rounds, each one quicker. The last catch is a close call.
function octoJuggle(R = Math.random) {
  return floating(spell('juggle', 13000, (c) => {
    const { e } = c, bob = hover(c, 0.04), round = (d) => ['jug1', 'jug2', 'jug3'].map((st) => ({ d, st, f: bob }));
    return [
      { d: 0.9, st: 'happy', on: () => ev(e, 'popup', { text: 'Watch this!' }), f: bob },
      ...[0.26, 0.26, 0.2, 0.2, 0.15, 0.15, 0.15, 0.15].flatMap(round),
      { d: 0.7, st: 'surprised', on: () => ev(e, 'popup', { text: 'Whoops...' }), f: bob }, ...round(0.24),
      { d: 1.4, st: 'happy', on: () => { ev(e, 'sparkle', { n: 12 }); ev(e, 'popup', { text: 'Ta-da!' }); }, f: bob },
    ];
  }, R));
}

// multitask: two notebooks, one mug, a spare pencil. Then a well-earned sit.
function octoMultitask(R = Math.random) {
  return floating(spell('multitask', 12000, (c) => {
    const { e } = c, bob = hover(c, 0.03), scribble = (n) => Array.from({ length: n }, (_, i) => ({ d: 0.34, st: i % 2 ? 'busy2' : 'busy1', f: bob }));
    return [
      { d: 0.5, st: 'busy1', on: () => ev(e, 'popup', { text: 'Four jobs, easy.' }), f: bob }, ...scribble(8),
      { d: 0.5, st: 'busy1', on: () => { ev(e, 'popup', { text: '+4 pages' }); ev(e, 'sparkle', { n: 6 }); }, f: bob }, ...scribble(8),
      { d: 1.4, st: 'happy', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'All done!' }); }, f: bob },
    ];
  }, R));
}

// ---------------------------------------------------------------- Biscuit (capybara). In no hurry at all.
// bath: a hot tub, a towel, one orange floating by.
function capyBath(R = Math.random) {
  return spell('bath', 14000, (c) => {
    const { e } = c, soak = (n) => Array.from({ length: n }, (_, i) => ({ d: 0.85, st: i % 2 ? 'tub2' : 'tub1', f: gnd }));
    return [
      { d: 0.5, st: 'happy', on: () => ev(e, 'popup', { text: 'Bath time.' }), f: gnd }, { d: 0.6, st: 'tub1', on: () => { ev(e, 'land', { vy: 260 }); ev(e, 'dust'); }, f: gnd }, ...soak(4),
      { d: 0.85, st: 'tub2', on: () => ev(e, 'popup', { text: 'Aaah.' }), f: gnd }, ...soak(4), { d: 1.4, st: 'happy', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'All soft now.' }); }, f: gnd },
    ];
  }, R);
}

// oranges: one, two, three on the head. They wobble. Biscuit does not.
function capyOranges(R = Math.random) {
  return spell('oranges', 12000, (c) => {
    const { e } = c, put = (n) => ({ d: 1.1, st: 'orange' + n, on: () => { ev(e, 'squash', { a: 0.18 }); ev(e, 'popup', { text: ['One.', 'Two.', 'Three.'][n - 1] }); }, f: gnd });
    return [
      { d: 0.6, st: 'idle', f: gnd }, put(1), put(2), put(3), ...Array.from({ length: 6 }, (_, i) => ({ d: 0.3, st: i % 2 ? 'orange3' : 'wobble', f: gnd })),
      { d: 1.2, st: 'orange3', on: () => ev(e, 'popup', { text: 'Steady.' }), f: gnd }, { d: 1.5, st: 'happy', on: () => { ev(e, 'sparkle', { n: 12 }); ev(e, 'popup', { text: 'Balance!' }); }, f: gnd },
    ];
  }, R);
}

// melon: a slice of watermelon, eaten with great care.
function capyMelon(R = Math.random) {
  return spell('melon', 12000, (c) => {
    const { e } = c, chew = (n) => Array.from({ length: n }, (_, i) => ({ d: 0.45, st: 'melon2', on: () => { if (i % 2 === 0) ev(e, 'squash', { a: 0.1 }); }, f: gnd }));
    return [
      { d: 1.8, st: 'melon1', on: () => ev(e, 'popup', { text: 'Oh. Melon.' }), f: gnd }, { d: 0.6, st: 'melon2', on: () => ev(e, 'popup', { text: 'Crunch.' }), f: gnd }, ...chew(5),
      { d: 1.0, st: 'melon1', f: gnd }, ...chew(4), { d: 1.4, st: 'happy', on: () => { ev(e, 'sparkle', { n: 6 }); ev(e, 'popup', { text: 'Good melon.' }); }, f: gnd },
    ];
  }, R);
}

// ---------------------------------------------------------------- Cog (robot)
// dance: the face becomes an equaliser.
function cogDance(R = Math.random) {
  return spell('dance', 11000, (c) => {
    const { e } = c, beat = (n) => Array.from({ length: n }, (_, i) => ({ d: 0.34, st: i % 2 ? 'dance2' : 'dance1', on: () => ev(e, 'squash', { a: 0.16 }), f: gnd }));
    return [
      { d: 0.7, st: 'boot2', on: () => ev(e, 'popup', { text: 'Party mode: on.' }), f: gnd }, ...beat(8), { d: 0.34, st: 'dance1', on: () => ev(e, 'popup', { text: 'Beep boop beep!' }), f: gnd }, ...beat(9),
      { d: 1.5, st: 'happy', on: () => { ev(e, 'sparkle', { n: 12 }); ev(e, 'popup', { text: 'Dance complete.' }); }, f: gnd },
    ];
  }, R);
}

// scan: a green line runs over the screen. The verdict is always kind.
function cogScan(R = Math.random) {
  const verdict = ['1 human. Great.', 'Snacks: needed.', '99% clever.'][Math.floor(R() * 3) % 3];
  return spell('scan', 10000, (c) => {
    const { e } = c, sweep = (n) => Array.from({ length: n }, (_, i) => ({ d: 0.45, st: i % 2 ? 'scan2' : 'scan1', f: gnd }));
    return [
      { d: 0.45, st: 'scan1', on: () => ev(e, 'popup', { text: 'Scanning...' }), f: gnd }, ...sweep(8).slice(1), { d: 0.9, st: 'surprised', on: () => { ev(e, 'squash', { a: 0.2 }); ev(e, 'popup', { text: 'Found!' }); }, f: gnd },
      { d: 1.8, st: 'happy', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: verdict }); }, f: gnd },
    ];
  }, R);
}

// update: 12%, 99%, oops. Then all is well.
function cogUpdate(R = Math.random) {
  return spell('update', 13000, (c) => {
    const { e } = c, say = (d, st, text, more) => ({ d, st, on: () => { ev(e, 'popup', { text }); if (more) more(); }, f: gnd });
    return [
      say(1.2, 'idle', 'Update found.', () => { e.facing = 1; }), say(1.4, 'boot1', '12%'), say(1.6, 'boot2', '99%'), { d: 1.0, st: 'boot2', f: gnd }, say(1.6, 'error', 'Oops.', () => { ev(e, 'shake', { ms: 400, amp: 4 }); ev(e, 'dust'); }),
      { d: 0.8, st: 'boot1', f: gnd }, { d: 0.8, st: 'boot2', f: gnd }, say(1.6, 'happy', 'Now 2% cuter!', () => ev(e, 'sparkle', { n: 12 })),
    ];
  }, R);
}

// ---------------------------------------------------------------- Dune (fennec fox)
// pounce: hears something under the taskbar, leaps in a high arc and lands nose first.
function foxPounce(R = Math.random) {
  return spell('pounce', 12000, (c) => {
    const { e, S, D } = c, to = clamp(c.x0 + c.dir * S * 2.4, D.x0, D.x1 - S), high = Math.min(S * 1.7, c.y0 - D.y0 - 4);
    return [
      { d: 1.5, st: 'listen', on: () => ev(e, 'popup', { text: '...?' }), f: gnd }, { d: 0.5, st: 'surprised', f: gnd },
      ...[0, 1].map(() => ({ d: 0.22, st: 'listen', on: () => { e.facing = c.dir; ev(e, 'squash', { a: 0.22 }); }, f: gnd })),
      { d: 0.95, st: 'leap', on: () => { ev(e, 'launch'); ev(e, 'dust'); }, f: (e, k) => { e.pos.x = c.x0 + (to - c.x0) * k; e.pos.y = e.floorAt(e.pos.x) - high * 4 * k * (1 - k); wfx(e, { rot: c.dir * (k * 100 - 30) * Math.min(1, k * 4) }); } },
      { d: 0.45, st: 'dig1', on: () => { wclear(e); gnd(e); ev(e, 'land', { vy: 320 }); ev(e, 'dust'); }, f: gnd }, { d: 0.3, st: 'dig2', f: gnd }, { d: 0.3, st: 'dig1', f: gnd }, { d: 0.3, st: 'dig2', f: gnd },
      { d: 1.2, st: 'peek', on: () => ev(e, 'popup', { text: 'Got it!' }), f: gnd },
      { d: 1.2, st: 'happy', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'Just a crumb.' }); }, f: gnd },
    ];
  }, R);
}

// dig: digs a hole, has a look round from inside, and comes up with treasure.
function foxDig(R = Math.random) {
  return spell('dig', 12000, (c) => {
    const { e } = c, scoop = (n) => Array.from({ length: n }, (_, i) => ({ d: 0.24, st: i % 2 ? 'dig2' : 'dig1', on: () => { if (i % 2 === 0) ev(e, 'dust'); }, f: gnd }));
    return [
      { d: 0.6, st: 'listen', on: () => ev(e, 'popup', { text: 'Sniff sniff' }), f: gnd }, ...scoop(8),
      { d: 1.1, st: 'peek', on: () => ev(e, 'popup', { text: 'Not here...' }), f: gnd }, ...scoop(6),
      { d: 1.0, st: 'peek', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'Treasure!' }); }, f: gnd },
      { d: 1.2, st: 'happy', on: () => ev(e, 'sparkle', { n: 6 }), f: gnd },
    ];
  }, R);
}

// zoomies: far too much energy. Three laps, each one shorter, then a proud sit.
function foxZoomies(R = Math.random) {
  return spell('zoomies', 12000, (c) => {
    const { e, S, D } = c, room = Math.min(c.dir > 0 ? D.x1 - S - c.x0 : c.x0 - D.x0, S * 5), puff = pace(0.18); let from = c.x0;
    const dash = (dir, far) => ({ d: clamp(room * far / (S * 5), 0.4, 1.1), st: 'run', on: () => { from = e.pos.x; e.facing = dir; }, f: (e, k, dt) => {
      e.pos.x = clamp(from + dir * room * far * ease(k), D.x0, D.x1 - S); gnd(e); e.pos.y -= Math.abs(Math.sin(k * Math.PI * 4)) * S * 0.12; if (k < 0.8) puff(dt, () => ev(e, 'dust')); } });
    return [
      { d: 0.6, st: 'surprised', on: () => ev(e, 'popup', { text: 'Zoomies!' }), f: gnd },
      ...[1, 0.8, 0.6].flatMap((far) => [dash(c.dir, far), dash(-c.dir, far)]),
      { d: 0.7, st: 'listen', on: () => gnd(e), f: gnd }, { d: 1.2, st: 'happy', on: () => { ev(e, 'sparkle', { n: 10 }); ev(e, 'popup', { text: 'Phew!' }); }, f: gnd },
    ];
  }, R);
}

// ---------------------------------------------------------------- Pebble (penguin)
// waddle on the spot: left foot, right foot
const waddle = (n) => Array.from({ length: n }, (_, i) => ({ d: 0.22, st: i % 2 ? 'waddler' : 'waddlel', f: gnd }));
// slide: a run-up, flops onto the belly, shoots across the floor, turns round and slides back.
function penguinSlide(R = Math.random) {
  return spell('slide', 12000, (c) => {
    const { e, S, D } = c, dist = Math.min(c.dir > 0 ? D.x1 - S - c.x0 : c.x0 - D.x0, S * (4 + c.R() * 3)), secs = clamp(dist / (S * 2.8), 0.8, 2.4), puff = pace(0.16);
    let from = c.x0;
    // fast at first, then the ice runs out: k -> 1 - (1 - k)^2
    const glide = (dir, st) => ({ d: secs, st, on: () => { from = e.pos.x; e.facing = dir; ev(e, 'launch'); }, f: (e, k, dt) => {
      e.pos.x = clamp(from + dir * dist * (1 - (1 - k) * (1 - k)), D.x0, D.x1 - S); gnd(e); if (k < 0.7) puff(dt, () => ev(e, 'dust')); } });
    return [
      ...waddle(4), { d: 0.4, st: 'happy', on: () => ev(e, 'popup', { text: 'Belly slide!' }), f: gnd },
      { d: 0.25, st: 'slide', on: () => { e.facing = c.dir; ev(e, 'land', { vy: 300 }); }, f: gnd }, glide(c.dir, 'slide'), { d: 0.5, st: 'slideb', f: gnd },
      glide(-c.dir, 'slideb'), { d: 0.35, st: 'slide', f: gnd },
      { d: 1.1, st: 'happy', on: () => { gnd(e); ev(e, 'sparkle', { n: 10 }); ev(e, 'popup', { text: 'Again! Again!' }); }, f: gnd },
    ];
  }, R);
}

// pebble: walks off, comes back with the perfect pebble and gives it to you.
function penguinPebble(R = Math.random) {
  return spell('pebble', 14000, (c) => {
    const { e, S, D } = c, dist = Math.min(c.dir > 0 ? D.x1 - S - c.x0 : c.x0 - D.x0, S * 1.8), go = (from, to) => (e, k) => { e.pos.x = clamp(from + (to - from) * k, D.x0, D.x1 - S); gnd(e); }, far = c.x0 + c.dir * dist;
    return [
      { d: 1.8, st: 'walk', on: () => { e.facing = c.dir; }, f: go(c.x0, far) },
      { d: 0.8, st: 'surprised', on: () => ev(e, 'popup', { text: 'Ooh!' }), f: gnd },
      { d: 1.1, st: 'gift', on: () => ev(e, 'sparkle', { n: 6 }), f: gnd },
      { d: 1.8, st: 'walk', on: () => { e.facing = -c.dir; }, f: go(far, c.x0) },
      { d: 2.2, st: 'gift', on: () => ev(e, 'popup', { text: 'For you!' }), f: gnd },
      ...waddle(4), { d: 0.9, st: 'happy', on: () => ev(e, 'sparkle', { n: 8 }), f: gnd },
    ];
  }, R);
}

// fishing: waits very patiently, feels a tug, and has lunch.
function penguinFishing(R = Math.random) {
  return spell('fishing', 12000, (c) => {
    const { e } = c;
    return [
      { d: 2.6, st: 'fish', on: () => ev(e, 'popup', { text: 'Shh...' }), f: gnd }, { d: 0.35, st: 'fish', on: () => ev(e, 'squash', { a: 0.2 }), f: gnd },
      { d: 0.8, st: 'surprised', on: () => ev(e, 'popup', { text: 'A bite!' }), f: gnd }, { d: 0.6, st: 'fish', on: () => ev(e, 'squash', { a: 0.35 }), f: gnd },
      { d: 2.0, st: 'snack', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'Lunch!' }); }, f: gnd },
      { d: 0.9, st: 'happy', on: () => ev(e, 'popup', { text: 'Yum!' }), f: gnd },
    ];
  }, R);
}

// ---------------------------------------------------------------- Ember (the dragon). The big moves across the screen are in src/mischief/dragon.js
// toast: takes out a marshmallow, breathes on it (a little too much), enjoys it.
function dragonToast(R = Math.random) {
  return spell('toast', 12000, (c) => {
    const { e } = c;
    return [
      { d: 1.7, st: 'roast', on: () => ev(e, 'popup', { text: 'Snack time!' }), f: gnd },
      { d: 0.8, st: 'inhale', f: gnd }, { d: 0.25, st: 'spark', f: gnd }, { d: 1.6, st: 'fire', on: () => ev(e, 'squash', { a: 0.25 }), f: gnd }, { d: 0.3, st: 'spark', f: gnd },
      { d: 1.8, st: 'munch', on: () => { ev(e, 'sparkle', { n: 6 }); ev(e, 'popup', { text: 'Golden brown!' }); }, f: gnd },
      { d: 1.5, st: 'happy', on: () => { ev(e, 'sparkle', { n: 8 }); ev(e, 'popup', { text: 'Yum!' }); }, f: gnd },
    ];
  }, R);
}

// loop: takes off, flies a full loop-the-loop (head over tail) towards the roomy side and lands a little dizzy.
function dragonLoop(R = Math.random) {
  return spell('loop', 12000, (c) => {
    const { e, S, D } = c, up = Math.max(D.y0 + 4, c.y0 - S * 0.9), r = clamp((up - D.y0 - 4) / 2, 0, S * 1.3), run = S * 1.2;
    let xs = c.x0, ys = c.y0; const glow = pace(0.12), spin = (k) => ({ x: xs + c.dir * r * Math.sin(k * Math.PI * 2), y: up - r * (1 - Math.cos(k * Math.PI * 2)) });
    return [
      { d: 0.5, st: 'happy', on: () => ev(e, 'popup', { text: 'Watch me!' }), f: gnd },
      { d: 1.2, st: 'fly', on: () => { ev(e, 'launch'); ev(e, 'dust'); }, f: (e, k) => { e.pos.x = c.x0 + c.dir * run * ease(k); e.pos.y = c.y0 + (up - c.y0) * ease(k); } },
      { d: 1.5, st: 'fly', on: () => { xs = e.pos.x; }, f: (e, k, dt) => { const p = spin(ease(k)); e.pos.x = p.x; e.pos.y = p.y; wfx(e, { rot: -c.dir * 360 * ease(k) }); glow(dt, () => ev(e, 'sparkle', { n: 2 })); } },
      { d: 1.2, st: 'fly', on: () => { wclear(e); xs = e.pos.x; ys = e.pos.y; e.facing = -c.dir; }, f: (e, k) => { e.pos.x = xs + (c.x0 - xs) * ease(k); e.pos.y = ys + (e.floorAt(e.pos.x) - ys) * ease(k); } },
      { d: 0.9, st: 'surprised', on: () => { gnd(e); ev(e, 'land', { vy: 240 }); ev(e, 'popup', { text: 'Woah...' }); }, f: gnd },
      { d: 0.9, st: 'happy', on: () => ev(e, 'sparkle', { n: 10 }), f: gnd },
    ];
  }, R);
}

// hiccups: three small ones, one big one.
function dragonHiccups(R = Math.random) {
  return spell('hiccups', 10000, (c) => {
    const { e } = c, hic = (text, st, d) => [{ d: 0.55, st: 'sit', f: gnd }, { d, st, on: () => { ev(e, 'squash', { a: 0.35 }); ev(e, 'popup', { text }); }, f: gnd }];
    return [
      { d: 0.5, st: 'surprised', f: gnd }, ...hic('Hic!', 'spark', 0.4), ...hic('Hic!', 'spark', 0.4), { d: 0.7, st: 'inhale', f: gnd }, ...hic('HIC!', 'fire', 1.3),
      { d: 1.1, st: 'surprised', on: () => ev(e, 'popup', { text: 'Oops' }), f: gnd },
      { d: 0.9, st: 'happy', on: () => ev(e, 'sparkle', { n: 6 }), f: gnd },
    ];
  }, R);
}

// soar: a real flight. Up, out across the desktop on slow wing beats with a swoop in the middle, round, a dive, and a landing that shakes the floor.
function dragonSoar(R = Math.random) {
  return spell('soar', 19000, (c) => {
    const { e, S, D } = c, top = Math.max(D.y0 + 6, c.y0 - S * (2.6 + c.R() * 1.6)), room = c.dir > 0 ? D.x1 - S - c.x0 : c.x0 - D.x0, dist = Math.min(room, S * (8 + c.R() * 5)), secs = clamp(dist / (S * 2.6), 1.4, 4.2);
    let xs = c.x0, ys = c.y0; const trail = pace(0.09), swoop = Math.min(S * 1.1, (c.y0 - top) * 0.45), slope = (k) => Math.cos(k * Math.PI * 2 - Math.PI / 2);
    const leg = (dir) => ({ d: secs, st: 'fly', on: () => { xs = e.pos.x; e.facing = dir; }, f: (e, k, dt) => { e.pos.x = xs + dir * dist * ease(k); e.pos.y = top + Math.sin(k * Math.PI) ** 2 * swoop; wfx(e, { rot: dir * 16 * slope(k) * Math.min(1, k * 6, (1 - k) * 6) }); trail(dt, () => ev(e, 'sparkle', { n: 1 })); } });
    return [
      { d: 0.7, st: 'proud', on: () => ev(e, 'popup', { text: 'Take off!' }), f: gnd },
      { d: 1.1, st: 'fly', on: () => { ev(e, 'launch'); ev(e, 'dust'); }, f: (e, k) => { e.pos.y = c.y0 + (top - c.y0) * ease(k); wfx(e, { rot: -c.dir * 24 * Math.sin(Math.PI * k) }); } },
      leg(c.dir), leg(-c.dir),
      { d: 0.55, st: 'dive', on: () => { ys = e.pos.y; xs = e.pos.x; }, f: (e, k) => { e.pos.y = ys + (e.floorAt(e.pos.x) - ys) * k * k; wfx(e, { rot: 0 }); } },
      { d: 0.6, st: 'surprised', on: () => { wclear(e); gnd(e); ev(e, 'land', { vy: 1000 }); ev(e, 'dust'); ev(e, 'burst', { n: 12 }); }, f: gnd },
      { d: 1.3, st: 'proud', on: () => ev(e, 'popup', { text: 'King of the skies!' }), f: gnd },
    ];
  }, R);
}

// roar: fills its chest until it glows, then lets the whole street know.
function dragonRoar(R = Math.random) {
  return spell('roar', 9000, (c) => {
    const { e, S } = c, x0 = c.x0; let q = 0;
    return [
      { d: 1.0, st: 'inhale', on: () => ev(e, 'squash', { a: 0.2 }), f: gnd },
      { d: 1.5, st: 'roar', on: () => { ev(e, 'popup', { text: 'RAAAWR!' }); ev(e, 'squash', { a: 0.6 }); ev(e, 'burst', { n: 14 }); }, f: (e, k, dt) => { q += dt; gnd(e); e.pos.x = clamp(x0 + Math.sin(q * 70) * S * 0.02 * (1 - k), c.D.x0, c.D.x1 - S); } },
      { d: 1.3, st: 'fire', on: () => { e.pos.x = x0; }, f: gnd },
      { d: 0.5, st: 'surprised', on: () => ev(e, 'smoke', { ms: 1200 }), f: gnd },
      { d: 1.2, st: 'proud', on: () => ev(e, 'popup', { text: 'Did you hear that?' }), f: gnd },
    ];
  }, R);
}

const ANTICS = { cat: { chase }, hero: { landing: heroLanding, patrol: heroPatrol, powerup: heroPowerUp },
  blob: { wallscale: blobWallScale, spree: blobSpree }, ghost: { wallphase: ghostWallPhase, swoop: ghostSwoop },
  wizard: { levitate: wizLevitate, potion: wizPotion, blink: wizBlink, study: wizStudy, starshow: wizStarshow },
  panda: { teatime: pandaTea, tumble: pandaTumble, bookworm: pandaBook },
  owl: { branch: owlBranch, flyby: owlFlyby, headspin: owlHeadspin, lecture: owlLecture },
  dragon: { soar: dragonSoar, loop: dragonLoop, roar: dragonRoar, toast: dragonToast, hiccups: dragonHiccups },
  penguin: { slide: penguinSlide, pebble: penguinPebble, fishing: penguinFishing },
  fox: { pounce: foxPounce, dig: foxDig, zoomies: foxZoomies },
  spider: { dangle: webDangle, harp: webHarp, bug: webBug },
  octopus: { ink: octoInk, juggle: octoJuggle, multitask: octoMultitask, bubbles: octoBubbles, lap: octoLap },
  capybara: { bath: capyBath, oranges: capyOranges, melon: capyMelon },
  robot: { dance: cogDance, scan: cogScan, update: cogUpdate } };
const ANTIC_NAMES = { cat: ['chase'], hero: ['landing', 'patrol', 'powerup'], blob: ['wallscale', 'spree'], ghost: ['wallphase', 'swoop'], wizard: ['levitate', 'potion', 'blink', 'study', 'starshow'], panda: ['teatime', 'tumble', 'bookworm'], spider: ['dangle', 'harp', 'bug'], owl: ['branch', 'flyby', 'headspin', 'lecture'], dragon: ['soar', 'loop', 'roar', 'toast', 'hiccups'], penguin: ['slide', 'pebble', 'fishing'], fox: ['pounce', 'dig', 'zoomies'], octopus: ['ink', 'juggle', 'multitask', 'bubbles', 'lap'], capybara: ['bath', 'oranges', 'melon'], robot: ['dance', 'scan', 'update'] };
// the hero flies a lot: patrol is the favourite
const ANTIC_WEIGHTS = { hero: { patrol: 0.55, landing: 0.28, powerup: 0.17 }, wizard: { levitate: 0.25, potion: 0.3, blink: 0.15, study: 0.15, starshow: 0.15 }, panda: { teatime: 0.35, tumble: 0.4, bookworm: 0.25 }, spider: { dangle: 0.4, harp: 0.3, bug: 0.3 }, owl: { branch: 0.4, flyby: 0.25, headspin: 0.2, lecture: 0.15 }, dragon: { soar: 0.36, loop: 0.2, roar: 0.18, toast: 0.16, hiccups: 0.1 }, penguin: { slide: 0.45, pebble: 0.3, fishing: 0.25 }, fox: { pounce: 0.45, dig: 0.25, zoomies: 0.3 }, octopus: { ink: 0.2, juggle: 0.2, multitask: 0.15, bubbles: 0.25, lap: 0.2 }, capybara: { bath: 0.35, oranges: 0.4, melon: 0.25 }, robot: { dance: 0.4, scan: 0.35, update: 0.25 } };
// name optional (weighted random pick); returns null for characters with no antics
function makeScript(charId, name, R = Math.random) {
  const set = ANTICS[charId]; if (!set) return null;
  const keys = Object.keys(set); let pick = name && set[name] ? name : null;
  if (!pick) {
    const w = ANTIC_WEIGHTS[charId]; let r = R() * keys.reduce((a, k) => a + (w ? w[k] : 1), 0);
    pick = keys[keys.length - 1];
    for (const k of keys) { r -= (w ? w[k] : 1); if (r <= 0) { pick = k; break; } }
  }
  return set[pick](R);
}

module.exports = { nextAnticDelay, anticRange, createAnticPlanner, makeScript, chase, heroLanding, heroPatrol, heroPowerUp, blobWallScale, blobSpree, ghostWallPhase, ghostSwoop, wizLevitate, wizPotion, wizBlink, wizStudy, wizStarshow, INTERVALS, ANTIC_NAMES, walkSpeed };
