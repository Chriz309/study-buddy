'use strict';
// During a focus block every buddy reads: with a frame of its own, or with the book from book.js.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { BOOKS, PIX, bookFor } = require('../src/renderer/book'); const { CHARACTERS } = require('../src/shared/catalog');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('every buddy reads while you focus: a reading frame or the book, never both', () => {
  for (const c of CHARACTERS.filter(c => c.implemented)) { const f = path.join(__dirname, '../src/renderer/art-' + c.id + '.js'), frame = fs.existsSync(f) && /^\s*"?read"?\s*:/m.test(fs.readFileSync(f, 'utf8')); assert.equal(frame !== !!bookFor(c.id), true, c.id); }
  assert.equal(bookFor('nobody'), null); assert.equal(bookFor('constructor'), null);
});
test('the book is whole: sane sizes, even pixel rows, a page to turn, and frames that exist', () => {
  for (const [id, b] of Object.entries(BOOKS)) { assert.ok(b.w > 0.3 && b.w < 0.8 && b.up > -0.1 && b.up < 0.5 && b.ratio > 0, id); assert.ok(b.svg.includes('class="leaf"') && !/undefined|NaN/.test(b.svg), id);
    if (b.pose) assert.ok(new RegExp('^\\s*"?' + b.pose + '"?\\s*:', 'm').test(read('src/renderer/art-' + id + '.js')), id + ' ' + b.pose); }
  assert.equal(new Set(PIX.map(r => r.length)).size, 1); assert.equal(PIX.length / PIX[0].length, BOOKS.hero.ratio);
});
test('wiring: only at rest in a running block, gone when the buddy hides, still when motion is reduced', () => {
  const app = read('src/renderer/app.js'), page = read('src/renderer/index.html'); assert.ok(page.includes('id="book"') && page.indexOf('book.js') < page.indexOf('app.js'));
  assert.ok(app.includes("studyFocus && !chuteOn && RESTING.has(pet.state) ? SBBook.bookFor(curChar) : null")); assert.ok(app.includes("if(!pet.show){ cos.hide(); bookEl.style.display='none';")); assert.ok(app.includes("if(!calm){ bookEl.classList.remove('turn')"));
});
test('the spoken line leaves room for the study timer above the head', () => { assert.ok(/heightScale\*pet\.size-\(studyShown\?26:12\)\)\+'px'/.test(read('src/renderer/app.js'))); });
test('the eyes follow the lines while reading and look up again afterwards, also after being hidden', () => {
  const vm = require('vm'), node = () => ({ style: {}, setAttribute() {}, appendChild() {} }), box = { window: {}, document: { createElementNS: node }, Math, setTimeout: () => 0 };
  vm.createContext(box); vm.runInContext(read('src/renderer/face.js') + '\n;globalThis.F = window.Face || Face;', box); const f = new box.F(node()); Object.assign(f, { blink() {}, glance() {} });
  const xs = []; f.setReading(true, false); for (let i = 0; i < 60; i++) { f.t += 0.05; f.idle(0.05); xs.push(f.lookTarget.x); assert.ok(f.lookTarget.y > 2); } assert.ok(Math.max(...xs) > 1.5 && Math.min(...xs) < -1.5);
  f.setReading(true, true); f.idle(0.05); assert.equal(f.lookTarget.x, 0); f.setReading(false); f.idle(0.05); assert.deepEqual({ ...f.lookTarget }, { x: 0, y: 0 });
  assert.ok(read('src/renderer/app.js').includes("bookOf=null; face.setReading(false); if(!cleared)"));
});
test('the extra buddies read along too, but only the main one shows the clock', () => {
  assert.ok(read('src/main/main.js').includes("companions.broadcast('study', st)")); assert.ok(read('src/renderer/app.js').includes("studyShown=on&&pet.show!==false&&!forcedChar;"));
});
