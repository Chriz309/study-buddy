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
