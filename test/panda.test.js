'use strict';
// Table-driven buddies (Maple the red panda, Hoot the owl, Ember the dragon, Pebble the penguin, Dune the fox, Squiggle the octopus, Biscuit the capybara, Cog the robot, Moss the frog): antics finish cleanly, every state they use has a frame, and the art contract holds.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const geo = require('../src/shared/geometry');
const cat = require('../src/shared/catalog');
const scripts = require('../src/main/scripts');
const { ROOT, LAYOUTS, freshEngine, run, rng, decodeArt } = require('./helpers');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const app = read('src/renderer/app.js');
const POSE = new Function('return ' + /const SPRITE_POSE=(\{[\s\S]*?\n  \});?/.exec(app)[1])();
const BUDDIES = { panda: { file: 'art-panda.js', art: 'PANDA_ART', size: 72 }, owl: { file: 'art-owl.js', art: 'OWL_ART', size: 72 }, dragon: { file: 'art-dragon.js', art: 'DRAGON_ART', size: 72 }, penguin: { file: 'art-penguin.js', art: 'PENGUIN_ART', size: 72 }, fox: { file: 'art-fox.js', art: 'FOX_ART', size: 72 }, octopus: { file: 'art-octopus.js', art: 'OCTOPUS_ART', size: 72, float: true }, capybara: { file: 'art-capybara.js', art: 'CAPYBARA_ART', size: 72 }, robot: { file: 'art-robot.js', art: 'ROBOT_ART', size: 72 }, frog: { file: 'art-frog.js', art: 'FROG_ART', size: 72 } };
const S = 100;
function setup(layout, pos, float) {
  const E = freshEngine(), log = { events: [], states: new Set() };
  E.init({ event: (t, d) => log.events.push([t, d]), toy: () => {}, state: (s) => log.states.add(s) }, 1000);
  E.setWorld(layout); E.setSize(S); E.settings = { speed: 1, personality: 'chill', mischief: 25 }; E.moveType = float ? 'float' : 'walk'; E.gait = 'step';
  E.pos = { ...pos }; E.vel = { x: 0, y: 0 }; E.onFloor = !float; E.setState('idle', 0); E.nextDecision = 1e12; E.tick(1100);
  return { E, log };
}
const normal = (m) => !m || (!m.rot && (m.sc == null || m.sc === 1) && !m.hue && (m.alpha == null || m.alpha === 1));

for (const [id, b] of Object.entries(BUDDIES)) {
  const ART = decodeArt(b.file, b.art);
  test(`${id}: art frames share one canvas, stand on its bottom edge and are never empty`, () => {
    for (const [k, im] of Object.entries(ART)) {
      assert.deepEqual([im.w, im.h], [b.size, b.size], k);
      let low = -1, n = 0; for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { const a = im.data[(y * im.w + x) * 4 + 3]; assert.ok(a === 0 || a === 255, k + ' has soft pixels'); if (a) { n++; low = y; } }
      assert.ok(n > 600, k + ' is nearly empty'); if (k !== 'ball') assert.ok(low >= im.h - 3, k + ' floats: lowest row ' + low);
    }
  });
  test(`${id}: every mapped state has a frame, and the page + shop load the art`, () => {
    for (const [st, k] of Object.entries(POSE[id])) assert.ok(ART[k], st + ' -> ' + k);
    for (const k of ['idle', 'blink', 'read', 'walk1', 'walk2']) assert.ok(ART[k], k);
    for (const st of ['walk', 'fall', 'fly', 'sleep', 'happy', 'drag', 'shocked', 'frazzled', 'pulling', 'pushing', 'juggling']) assert.ok(POSE[id][st], 'state has its own pose: ' + st);
    assert.ok(read('src/renderer/index.html').includes(b.file)); assert.ok(read('src/settings/sprites.js').includes("file: '" + b.file + "'"));
    const c = cat.characterById(id); assert.ok(c.implemented && cat.RARITIES[c.rarity] && !/[\u2013\u2014]/.test(c.blurb));
  });
  for (const name of scripts.ANTIC_NAMES[id]) test(`${id} ${name}: finishes in time on its own display, only uses mapped states, leaves no effect behind`, () => {
    for (const [layout, x] of [[LAYOUTS.dual, 300], [LAYOUTS.dual, 2900], [LAYOUTS.single, 900], [LAYOUTS.single, 5], [LAYOUTS.single, 1815]]) for (let seed = 1; seed < 5; seed++) {
      const { E, log } = setup(layout, { x, y: b.float ? 400 : 940 }, b.float), D = E.currentDisplay(), sc = scripts.makeScript(id, name, rng(seed));
      assert.ok(E.startScript(sc, 1200)); let now = 1200;
      while (E.script && now < 20000) { now += 1000 / 60; E.tick(now); assert.ok(E.pos.x >= D.x0 - 0.01 && E.pos.x + S <= D.x1 + 0.01, 'x ' + E.pos.x); if (b.float) assert.ok(E.pos.y >= D.y0 && E.pos.y + S <= D.y1, 'y ' + E.pos.y); }
      assert.equal(E.script, null); assert.ok(now - 1200 < sc.maxMs, 'took ' + now); assert.ok(now - 1200 > 4000, 'too short'); assert.ok(normal(E.mischief), JSON.stringify(E.mischief));
      for (const st of log.states) if (st !== 'idle') assert.ok(POSE[id][st], 'unmapped state ' + st);
      E.nextDecision = 1e12; run(E, 1500, null, now); assert.ok(geo.visibleFraction(E.pos, S, layout) > 0.999); if (!b.float) assert.ok(Math.abs(E.pos.y - E.floorAt(E.pos.x)) < 1, 'back on the floor');
    }
    for (const how of ['grab', 'char', 'rescue']) for (const ms of [700, 2200, 4100]) {
      const { E } = setup(LAYOUTS.dual, { x: 500, y: b.float ? 400 : 940 }, b.float); E.startScript(scripts.makeScript(id, name, rng(3)), 1200); run(E, ms, null, 1200);
      if (how === 'grab') E.grab(); else if (how === 'char') E.setMoveType(b.float ? 'walk' : 'float'); else E.rescue();
      assert.equal(E.script, null); assert.ok(normal(E.mischief), how + ' at ' + ms);
    }
  });
}

test('tumble: the ball turns with the distance it rolls and comes back to where it started', () => {
  const { E } = setup(LAYOUTS.single, { x: 900, y: 940 }); E.startScript(scripts.makeScript('panda', 'tumble', rng(2)), 1200);
  let now = 1200, far = 0, top = 0; while (E.script && now < 20000) { now += 1000 / 60; E.tick(now); far = Math.max(far, Math.abs(E.pos.x - 900)); if (E.mischief) top = Math.max(top, Math.abs(E.mischief.rot || 0)); }
  assert.ok(far > S * 3.5, 'rolled ' + far); assert.ok(top > 360, 'turned ' + top); assert.ok(Math.abs(E.pos.x - 900) < 2, 'came back: ' + E.pos.x);
});

test('flyby: the owl leaves the floor, crosses a good part of the desktop and lands where it took off, flapping both wing frames', () => {
  for (const [layout, x] of [[LAYOUTS.single, 900], [LAYOUTS.dual, 2900]]) {
    const { E } = setup(layout, { x, y: 940 }), floor = E.pos.y; E.startScript(scripts.makeScript('owl', 'flyby', rng(2)), 1200);
    let now = 1200, high = 0, far = 0; while (E.script && now < 20000) { now += 1000 / 60; E.tick(now); high = Math.max(high, floor - E.pos.y); far = Math.max(far, Math.abs(E.pos.x - x)); }
    assert.ok(high > S * 1.5, 'flew ' + high); assert.ok(far > S * 3, 'crossed ' + far); assert.ok(Math.abs(E.pos.x - x) < 2 && Math.abs(E.pos.y - floor) < 1, 'landed at ' + E.pos.x + ',' + E.pos.y);
  }
  const flap = /flap:\['(\w+)','(\w+)'\]/.exec(app), art = decodeArt('art-owl.js', 'OWL_ART'); assert.ok(art[flap[1]] && art[flap[2]]); assert.ok(flap.includes(POSE.owl.fly) && flap.includes(POSE.owl.fall), 'flaps when flying and when dropped');
});

test('loop: Ember flies one full loop-the-loop and lands at the take-off spot', () => {
  for (const [layout, x] of [[LAYOUTS.single, 900], [LAYOUTS.dual, 2900]]) {
    const { E } = setup(layout, { x, y: 940 }), floor = E.pos.y, D = E.currentDisplay(); E.startScript(scripts.makeScript('dragon', 'loop', rng(2)), 1200);
    let now = 1200, high = 0, turn = 0; while (E.script && now < 20000) { now += 1000 / 60; E.tick(now); high = Math.max(high, floor - E.pos.y); if (E.mischief) turn = Math.max(turn, Math.abs(E.mischief.rot || 0)); assert.ok(E.pos.y >= D.y0, 'stays on the screen'); }
    assert.ok(high > S * 2, 'flew ' + high); assert.ok(turn > 350, 'turned ' + turn); assert.ok(Math.abs(E.pos.x - x) < 2 && Math.abs(E.pos.y - floor) < 1, 'landed at ' + E.pos.x + ',' + E.pos.y);
  }
});

test('hatching shows the real sprite for every buddy in the machine, never a placeholder', () => {
  const win = {}; new Function('window', 'document', read('src/shared/recolor.js').replace(/typeof module !== 'undefined' && module.exports/, 'false') + ';' + read('src/settings/sprites.js'))(win, {});
  for (const c of cat.CHARACTERS) { assert.ok(win.SB.ART[c.id], c.id + ' has shop art'); assert.ok(fs.existsSync(path.join(ROOT, 'src/renderer', win.SB.ART[c.id].file))); }
  const html = read('src/settings/reveal.html'); assert.ok(html.indexOf('sprites.js') < html.indexOf('reveal.js"')); assert.ok(read('src/settings/reveal.js').includes('SB.spriteInto('));
});

test('belly slide and pebble: Pebble crosses the floor, never leaves it, and ends where it started', () => {
  for (const [name, min] of [['slide', 3.5], ['pebble', 1.5]]) {
    const { E } = setup(LAYOUTS.single, { x: 900, y: 940 }), floor = E.pos.y; E.startScript(scripts.makeScript('penguin', name, rng(2)), 1200);
    let now = 1200, far = 0; while (E.script && now < 20000) { now += 1000 / 60; E.tick(now); far = Math.max(far, Math.abs(E.pos.x - 900)); assert.ok(Math.abs(E.pos.y - floor) < 1, name + ' left the floor'); }
    assert.ok(far > S * min, name + ' went ' + far); assert.ok(Math.abs(E.pos.x - 900) < 2, name + ' came back to ' + E.pos.x);
  }
});

test('pounce and zoomies: Dune leaps high and lands on the floor; the laps end where they began', () => {
  for (const [name, up, side] of [['pounce', 1.2, 2], ['zoomies', 0.05, 4]]) for (const [layout, x] of [[LAYOUTS.single, 900], [LAYOUTS.dual, 2900]]) {
    const { E } = setup(layout, { x, y: 940 }), floor = E.pos.y; E.startScript(scripts.makeScript('fox', name, rng(2)), 1200);
    let now = 1200, high = 0, far = 0; while (E.script && now < 20000) { now += 1000 / 60; E.tick(now); high = Math.max(high, floor - E.pos.y); far = Math.max(far, Math.abs(E.pos.x - x)); }
    assert.ok(high > S * up, name + ' rose ' + high); assert.ok(far > S * side, name + ' went ' + far); assert.ok(Math.abs(E.pos.y - E.floorAt(E.pos.x)) < 1); if (name === 'zoomies') assert.ok(Math.abs(E.pos.x - x) < 2, 'back at ' + E.pos.x);
  }
});

test('Cog updates facing right, so the progress bar fills from left to right', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/main/scripts.js'), 'utf8'); assert.ok(/'Update found\.', \(\) => \{ e\.facing = 1; \}/.test(src));
});

test('Moss hops: crouched on the ground, stretched out while in the air, and lands again', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/renderer/app.js'), 'utf8');
  assert.ok(/case 'hop': hopUp=true;/.test(src) && /case 'land': hopUp=false;/.test(src) && /WALK\[hopUp\?1:0\]/.test(src)); assert.ok(/walk:\['walk1','walk2'\], hopper:true/.test(src));
});
