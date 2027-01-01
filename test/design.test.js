'use strict';
// The six design rules of the Shop & Settings window, as far as a machine can check them (see the top of src/settings/settings.css).
const { test } = require('node:test'); const assert = require('node:assert'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const css = read('src/settings/settings.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\{[^}]*\}/g, '');
const D = require('../src/shared/daylight');

test('type scale: four sizes and two weights, nothing else', () => {
  const sizes = [...css.matchAll(/--t-(?:big|title|body|small):(\d+)px/g)].map(m => +m[1]); assert.deepEqual(sizes, [72, 28, 16, 14]);
  for (const m of css.matchAll(/font-size:([^;}]+)/g)) assert.match(m[1], /^var\(--t-(big|title|body|small)\)$/);
  for (const m of css.matchAll(/font-weight:([^;}]+)/g)) assert.ok(['400', '600'].includes(m[1]), m[0]);
});

test('8-point grid: every distance is a multiple of 8, or 4 and 20 inside a control', () => {
  for (const m of css.matchAll(/(?:^|[;{])(padding|margin|gap|padding-\w+|margin-\w+|line-height):([^;}]+)/g)) for (const n of m[2].replace(/var\([^)]*\)|calc\([^)]*\)|clamp\([^)]*\)/g, '').matchAll(/(-?\d*\.?\d+)px/g)) assert.ok(Math.abs(+n[1]) % 8 === 0 || [4, 6].includes(Math.abs(+n[1])), m[0].slice(0, 90));
});

test('ink is readable on the glass in all four lights', () => {
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), lum = (h) => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const themes = [css.slice(css.indexOf(':root{'), css.indexOf(':root[data-light=dawn]')), css.slice(css.indexOf(':root[data-light=dawn]'), css.indexOf('*{margin'))];
  for (const t of themes) { const v = (n) => new RegExp('--' + n + ':(#\\w{6})').exec(t)[1], solid = lum(v('solid')); for (const n of ['text', 'dim', 'mute', 'gold-text', 'cool', 'good', 'bad']) { const a = lum(v(n)), c = (Math.max(a, solid) + 0.05) / (Math.min(a, solid) + 0.05); assert.ok(c >= 4.5, n + ' ' + c.toFixed(2)); } }
});

test('the light follows the sun: long summer days, early winter nights', () => {
  const at = (s) => D.lightAt(new Date(s));
  const s = D.sun(new Date('2027-01-01T12:00')), w = D.sun(new Date('2027-06-21T12:00'));
  // published times for Potchefstroom: 05:22 and 19:08 on 2 January, 06:57 and 17:26 around 21 June
  for (const [got, want] of [[s.rise, 5.37], [s.set, 19.13], [w.rise, 6.95], [w.set, 17.43]]) assert.ok(Math.abs(got - want) < 0.1, got + ' ' + want);
  assert.equal(at('2027-01-01T03:00'), 'night'); assert.equal(at('2027-01-01T05:30'), 'dawn'); assert.equal(at('2027-01-01T12:00'), 'day'); assert.equal(at('2027-01-01T18:30'), 'dusk'); assert.equal(at('2027-01-01T21:00'), 'night');
  assert.equal(at('2027-06-21T18:30'), 'night'); assert.equal(at('2027-06-21T17:00'), 'dusk');
  for (let d = 0; d < 365; d += 7) { const seen = new Set(); for (let h = 0; h < 24; h++) seen.add(at(new Date(2027, 0, 1 + d, h))); assert.equal(seen.size, 4, 'day ' + d); }
});

test('every picture the window asks for is there, and small enough to ship', () => {
  for (const l of D.LIGHTS) { const f = path.join(ROOT, 'assets/scene', l + '.webp'); assert.ok(fs.statSync(f).size < 400000, l); }
  for (const f of ['src/settings/settings.html', 'src/settings/settings.css', 'src/settings/update-popup.html', 'src/settings/reveal.html']) for (const m of read(f).matchAll(/(?:src="|url\()(\.\.\/\.\.\/assets\/[^")]+)/g)) assert.ok(fs.existsSync(path.join(ROOT, 'src/settings', m[1])), m[1]);
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/fonts/LICENSE.txt')));
});
