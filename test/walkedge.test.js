'use strict';
// "My capybara keeps walking into the side of the screen": a walk must always get somewhere, for every buddy that walks, on every monitor layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const { LAYOUTS, freshEngine } = require('./helpers');
const { CHARACTERS, sizeFor } = require('../src/shared/catalog');

const setup = (layout, c, size) => { const E = freshEngine(); E.init({ event() {}, state() {} }, 1000); E.setWorld(layout); E.setSize(size || sizeFor(c.id, 140)); E.settings = { speed: 1, personality: 'chill', mischief: 25 };
  E.moveType = 'walk'; E.gait = c.gait || 'hop'; E.pos = { x: 500, y: E.floorAt(500) }; E.onFloor = true; E.setState('idle', 0); return E; };
const walkers = CHARACTERS.filter((c) => c.move !== 'float');

test('the goal of a walk is always a place the sprite can reach', () => {
  const real = Math.random; try { for (const c of walkers) for (const r of [0, 0.5, 0.999999]) { const E = setup(LAYOUTS.single, c); E._now = 1000; Math.random = () => r; E.run('walk'); assert.ok(E.target >= E.world.x0 && E.target <= E.world.x1 - E.size, `${c.id}: goal ${E.target}`); } } finally { Math.random = real; }
});

for (const [name, layout] of Object.entries(LAYOUTS)) test(`nobody walks on the spot for more than a second and a half (${name})`, () => {
  for (const c of walkers) { const E = setup(layout, c); let t = 1000, ax = E.pos.x, at = t, worst = 0; for (const end = t + 12 * 60e3; t < end;) { t += 1000 / 60; E.tick(t); if (E.state !== 'walk' || Math.abs(E.pos.x - ax) > 3) { ax = E.pos.x; at = t; } else worst = Math.max(worst, t - at); } assert.ok(worst < 1500, `${c.id}: ${Math.round(worst)} ms`); }
});

test('a walk that is blocked gives up and rests instead of pushing against the edge', () => {
  for (const c of walkers) { const E = setup(LAYOUTS.single, c); E.nextDecision = Infinity; E.setState('walk', 1e9); E.target = E.pos.x + 600; const x = E.pos.x; let t = 1000; for (let i = 0; i < 120; i++) { t += 1000 / 60; E.tick(t); E.pos.x = x; } assert.notEqual(E.state, 'walk', c.id); assert.equal(E.target, null, c.id); }
});
