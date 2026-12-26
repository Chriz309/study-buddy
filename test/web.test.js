'use strict';
// Bobbin the spider: the web across a top corner, the cursor that snips it, the way home on a thread. And the owl's branch.
const test = require('node:test'), assert = require('node:assert');
const WEB = require('../src/main/web'), scripts = require('../src/main/scripts'), Engine = require('../src/main/engine');
const D1 = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 } }, D2 = { id: 2, bounds: { x: 1920, y: 100, width: 1280, height: 800 }, workArea: { x: 1920, y: 100, width: 1280, height: 760 } };
const S = 110;
function spider(pos = { x: 700, y: 300 }, displays = [D1, D2], settings = {}) { const E = Engine.create(), pops = []; E.init({ event: (t, d) => { if (t === 'popup') pops.push(d.text); } }, 0); E.setWorld(displays); E.setSize(S); E.setMoveType('float'); E.setGait('web'); E.settings = { speed: 1, personality: 'chill', mischief: 25, ...settings }; E.pos = { ...pos }; E.cursor = { x: 900, y: 900 }; let now = 0;
  return { E, pops, now: () => now, run(ms, each) { const end = now + ms; while (now < end) { now += 1000 / 60; E.tick(now); const d = E.displays[0]; assert.ok(Number.isFinite(E.pos.x) && Number.isFinite(E.pos.y)); if (each) each(E, now); } } }; }
const at = (E) => WEB.toLocal(E.web, { x: E.pos.x + S / 2, y: E.pos.y + S / 2 });

test('put down anywhere, it climbs its thread to the top, reaches the nearest top corner and spins the whole web', () => {
  for (const [pos, side, D] of [[{ x: 300, y: 700 }, 1, D1], [{ x: 1500, y: 700 }, -1, D1], [{ x: 2000, y: 500 }, 1, D2], [{ x: 3000, y: 740 }, -1, D2]]) {
    const s = spider(pos); let line = 0, minLine = 1e9; s.run(50000, (E) => { if (E.line) { line++; minLine = Math.min(minLine, E.line.y0); assert.ok(Math.abs(E.pos.x + S / 2 - E.line.x) < 1, 'hangs straight under its thread'); } assert.ok(E.pos.y >= D.workArea.y - 0.01 && E.pos.x >= D.workArea.x - 0.01 && E.pos.x + S <= D.workArea.x + D.workArea.width + 0.01); });
    assert.ok(line > 30 && minLine === D.workArea.y, 'climbed a thread'); assert.equal(s.E.web.side, side); assert.equal(s.E.web.D.x0, D.workArea.x); assert.ok(WEB.done(s.E.web), 'web finished'); assert.ok(s.pops.includes('Ta-da!')); assert.equal(s.E.line, null);
    s.run(20000); const [x, y] = at(s.E); assert.ok(x < s.E.web.R && y < s.E.web.R, 'stays in its web'); assert.ok(y > S * 0.8, 'low enough for a speech line above it');
  }
});
test('the cursor snips exactly what it crosses, the spider minds, waits for the cursor to go, and mends the web', () => {
  const s = spider({ x: 30, y: 60 }); s.run(50000); const { E } = s, w = E.web; assert.ok(WEB.done(w));
  E.cursor = { x: 5, y: w.R + 40 }; s.run(100); const before = w.snips; assert.equal(before, 0, 'a cursor beside the web cuts nothing');
  E.setState('idle', 0); E._webSpot = null; const m = WEB.point(w.threads[0], 0.5); E.cursor = { x: m[0] + 30, y: m[1] + 30 }; s.run(40); w.fx.length = 0; E.cursor = { x: m[0] - 6, y: m[1] - 6 }; s.run(40);
  const cut = w.threads.filter(t => t.k < 1); assert.ok(cut.some(t => t.kind === 'bridge'), 'the outer thread is cut'); assert.ok(cut.length <= 4, 'and not the whole web: ' + cut.length); assert.equal(w.fx.filter(f => f.t === 'cut').length, cut.length); assert.equal(w.fx.filter(f => f.first).length, 1, 'one pair of scissors per swipe');
  s.run(300); assert.ok(s.pops.some(p => /web/.test(p)), 'says something: ' + s.pops);
  s.run(9000); assert.ok(!WEB.done(w), 'does not mend while the cursor is still in there'); E.cursor = { x: 900, y: 900 }; s.run(30000); assert.ok(WEB.done(w), 'mended'); assert.ok(s.pops.includes('All mended!'));
});
test('a resting cursor never cuts; a jump of the cursor from afar cuts what lies between', () => {
  const s = spider({ x: 30, y: 60 }); s.run(50000); const { E } = s, m = WEB.point(E.web.threads[0], 0.3); E.cursor = { x: m[0], y: m[1] }; s.run(50); const n = E.web.snips; s.run(3000); assert.equal(E.web.snips, n);
  assert.equal(WEB.cross([0, 0], [10, 10], [0, 10], [10, 0]), 0.5); assert.equal(WEB.cross([0, 0], [1, 1], [0, 10], [10, 0]), null);
});
test('its own thread can be snipped too: it drops, catches itself and still gets home', () => {
  const s = spider({ x: 1000, y: 800 }); const { E } = s; let cuts = 0; E.cursor = { x: 900, y: 300 };
  s.run(40000, (E, now) => { if (E.line && E._hang && E._hang.ph === 'climb' && cuts < 3 && E.pos.y > 400) { E.cursor = { x: E.cursor.x < E.line.x ? E.line.x + 60 : E.line.x - 60, y: 200 }; cuts++; } });
  assert.ok(cuts >= 2); assert.ok(s.pops.includes('Snip?!')); assert.equal(E._homing, false); assert.equal(E.line, null);
  for (let seed = 0; seed < 4; seed++) { const q = spider({ x: 100, y: 100 }); q.run(50000); const y0 = q.E.pos.y; q.E.setState('idle', 0); let n = 0, low = 0; assert.ok(q.E.startScript(scripts.makeScript('spider', 'dangle'), q.now()));
    q.run(19000, (E) => { low = Math.max(low, E.pos.y); if (E.script && E.line && E.pos.y > y0 + 200 && n < 1) { E.cursor = { x: E.line.x + (E.cursor.x < E.line.x ? 80 : -80), y: E.pos.y - 100 }; n++; } }); assert.equal(q.E.script, null); assert.ok(q.pops.includes('Snip?!') && q.pops.includes('Phew!')); assert.ok(low > y0 + S * 2); assert.equal(q.E.line, null); }
});
test('drag to the other side: a new web there; stay put, focus and a new size are respected', () => {
  const s = spider({ x: 60, y: 60 }); s.run(45000); const { E } = s, old = E.web; E.grab(); E.dragTo(1700, 500); s.run(200); assert.equal(E.line, null, 'no thread while held'); E.release(); s.run(45000); assert.notEqual(E.web, old); assert.equal(E.web.side, -1); assert.ok(WEB.done(E.web));
  E.setSize(140); s.run(100); assert.equal(E.web.S, 140); assert.ok(WEB.done(E.web), 'a finished web stays finished when only the size changes');
  const p = spider({ x: 800, y: 500 }, [D1], { stayPut: true }); p.run(8000); const y = p.E.pos.y; p.run(5000); assert.ok(Math.abs(p.E.pos.y - y) < 2, 'stays where you put it'); assert.ok(p.E.line, 'on its thread');
  const f = spider({ x: 800, y: 500 }, [D1], { stayPut: true, focus: true }); f.run(20000); assert.equal(f.E._homing, false, 'goes home quietly during a focus block'); assert.equal(f.E.web.threads.filter(t => t.k > 0).length, 0, 'and does not spin');
});
test('another buddy after the spider has no web, and no buddy shares one', () => {
  const s = spider({ x: 60, y: 60 }); s.run(3000); s.E.setMoveType('walk'); s.E.setGait('step'); assert.equal(s.E.web, null); assert.equal(s.E.line, null); assert.equal(Engine.web, undefined); const b = Engine.create(); assert.equal(b.web, null);
});
test('small screens and big spiders still get a web that fits', () => { for (const [w, h, sz] of [[1024, 600, 200], [800, 1200, 60], [3840, 2160, 220]]) { const W = WEB.make({ x0: 0, y0: 0, x1: w, y1: h }, -1, sz); assert.ok(W.R <= Math.max(150, w * 0.4) && W.R <= Math.max(150, h * 0.6)); for (const t of W.threads) for (const q of [t.a, t.b, t.c]) assert.ok(q[0] >= -0.01 && q[1] >= -0.01 && q[0] <= W.R && q[1] <= W.R); } });
test('the owl grows a branch from the nearest edge, sits on it for a good while, and leaves nothing behind', () => {
  for (const [x, side] of [[200, 1], [1600, -1], [2100, 1], [3000, -1]]) { const E = Engine.create(); E.init({ event() {} }, 0); E.setWorld([D1, D2]); E.setSize(S); E.setGait('step'); E.settings = { speed: 1, personality: 'chill', mischief: 25 }; E.pos = { x, y: 0 }; E.pos.y = E.floorAt(x); E.onFloor = true; E.setState('idle', 0); E.nextDecision = 1e12; E.tick(16);
    const D = E.currentDisplay(); assert.ok(E.startScript(scripts.makeScript('owl', 'branch'), 16)); let now = 16, sat = 0, full = 0; while (E.script && now < 20000) { now += 1000 / 60; E.tick(now); const b = E.prop; if (b) { assert.equal(b.side, side); assert.equal(b.x, side > 0 ? D.x0 : D.x1); full = Math.max(full, b.k); if (E.state !== 'fly' && E.state !== 'teach') { sat += 1 / 60; const cx = E.pos.x + S / 2, u = side > 0 ? cx - b.x : b.x - cx; assert.ok(b.k === 1 && u > b.len * 0.4 && u < b.len * 0.8, 'sits on the wood'); assert.ok(Math.abs(E.pos.y + S - b.y) < S * 0.12, 'feet on the branch'); } } }
    assert.ok(full === 1 && sat > 8, 'sat for ' + sat); assert.equal(E.prop, null); assert.ok(Math.abs(E.pos.y - E.floorAt(E.pos.x)) < 1, 'back on the floor');
    E.setState('idle', 0); E.onFloor = true; E.nextDecision = 1e12; assert.ok(E.startScript(scripts.makeScript('owl', 'branch'), now)); for (let i = 0; i < 400; i++) E.tick(now += 1000 / 60); assert.ok(E.prop); E.grab(); assert.equal(E.prop, null, 'picked up: the branch goes'); }
});
