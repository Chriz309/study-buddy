// Clothes recolouring for the pixel buddies (Merlo, Captain Cram): the colour picked in Customise turns only the CLOTHES palette,
// never skin, beard, gold trim or eyes. The one place for the palettes and the maths: used by the desktop pet (src/renderer/app.js, texFor) and by the
// Settings window (swatches + preview).
// Works as a CommonJS module (tests) and as window.Recolor (script tag).
(function (root) {
  'use strict';
  const RECOLOR = { wizard: [[62, 46, 140], [38, 28, 96], [104, 86, 186], [84, 58, 164], [52, 36, 112]],
                    hero: [[47, 107, 216], [31, 69, 160], [110, 168, 255], [214, 40, 57], [142, 21, 38], [255, 90, 106]],
                    panda: [[59, 118, 50], [100, 156, 68], [105, 168, 71], [121, 175, 77]],   // Maple's scarf (palette pinned in assets/panda-src/sprite.json)
                    owl: [[29, 95, 105], [44, 138, 138], [72, 173, 162]],   // Hoot's feathers (scripts/draw_owl.js: d, m, l)
                    dragon: [[125, 23, 53], [198, 42, 65], [242, 104, 92]],   // Ember's scales (scripts/draw_dragon.js: d, m, l)
                    penguin: [[42, 53, 102], [63, 81, 160], [107, 130, 214]],   // Pebble's coat (scripts/draw_penguin.js: d, m, l)
                    octopus: [[207, 85, 96], [242, 125, 114], [255, 173, 152]],   // Squiggle's skin (scripts/draw_octopus.js: d, m, l)
                    spider: [[123, 52, 130], [171, 82, 173], [214, 139, 208]],   // Bobbin's fuzz (scripts/draw_spider.js: d, m, l)
                    capybara: [[143, 95, 56], [185, 130, 79], [220, 174, 120]],   // Biscuit's fur (scripts/draw_capybara.js: d, m, l)
                    robot: [[201, 127, 30], [242, 169, 59], [255, 217, 138]],   // Cog's shell (scripts/draw_robot.js: d, m, l)
                    fox: [[201, 133, 63], [240, 180, 92], [255, 217, 143]] };   // Dune's fur (scripts/draw_fox.js: d, m, l)
  const MAIN_RGB = { wizard: [84, 58, 164], hero: [47, 107, 216], panda: [100, 156, 68], owl: [44, 138, 138], dragon: [198, 42, 65], penguin: [63, 81, 160], fox: [240, 180, 92], octopus: [242, 125, 114], spider: [171, 82, 173], capybara: [185, 130, 79], robot: [242, 169, 59] };
  const SW_HUE = 205, SWBASE = '#2fa8ff';   // the swatch base colour and its hue
  const PALETTE = [0, 45, 90, 140, 190, 250, 300];
  // Merlo's own robe is purple (hue ~255). The 45 swatch (hue 250) was purple again, so he had two purples and no blue, and the
  // "original" swatch was drawn blue. His second swatch is 360 instead: a full turn of the swatch (blue) that is not the value 0 (original).
  // Maple's scarf is green (hue ~98), so the 250 swatch (hue 95) would be the same green again: she gets that blue instead too.
  const PALETTE_BY = { robot: [0, 360, 45, 90, 140, 250, 300], capybara: [0, 360, 45, 90, 140, 250, 300], octopus: [0, 360, 45, 90, 140, 250, 300], spider: [0, 360, 45, 140, 190, 250, 300], fox: [0, 360, 45, 90, 140, 250, 300], wizard: [0, 360, 90, 140, 190, 250, 300], panda: [0, 360, 45, 90, 140, 190, 300], dragon: [0, 360, 45, 90, 190, 250, 300] };   // (Ember is ruby red already: no 140)

  function hueOf(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0;
    const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? ((b - r) / d + 2) : ((r - g) / d + 4); return h * 60; }
  function rotHue(r, g, b, deg) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, sat = 0;
    if (d) { sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? ((b - r) / d + 2) : ((r - g) / d + 4); h *= 60; }
    h = ((h + deg) % 360 + 360) % 360; const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, pp = 2 * l - q, f = (t) => { t = (t % 1 + 1) % 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp; };
    const k = h / 360; return [Math.round(f(k + 1 / 3) * 255), Math.round(f(k) * 255), Math.round(f(k - 1 / 3) * 255)]; }

  const has = (id) => !!RECOLOR[id];
  const paletteFor = (id) => PALETTE_BY[id] || PALETTE;
  // degrees the clothes turn for a stored colour value (0 = original, untouched)
  const shiftFor = (id, v) => (has(id) && v ? Math.round(SW_HUE + v - hueOf(...MAIN_RGB[id])) : 0);
  // the main clothes colour a value gives, as [r, g, b]
  const mainColor = (id, v) => (has(id) ? (v ? rotHue(...MAIN_RGB[id], shiftFor(id, v)) : MAIN_RGB[id].slice()) : null);
  // inline style for a swatch button: the colour the buddy will really get
  function swatchStyle(id, v) {
    if (has(id) && !v) return 'background:rgb(' + MAIN_RGB[id].join(',') + ')';   // "original" shows the buddy's own colour, not the base blue
    return 'background:' + SWBASE + (v % 360 ? ';filter:hue-rotate(' + v + 'deg)' : '');
  }
  // RGBA pixel data (Uint8ClampedArray) recoloured in place
  function recolorPixels(px, id, v) {
    const set = RECOLOR[id], h = shiftFor(id, v); if (!set || !h) return px;
    const map = new Map(set.map(([r, g, b]) => [(r << 16) | (g << 8) | b, rotHue(r, g, b, h)]));
    for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; const m = map.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]); if (m) { px[i] = m[0]; px[i + 1] = m[1]; px[i + 2] = m[2]; } }
    return px;
  }
  const api = { RECOLOR, MAIN_RGB, SW_HUE, SWBASE, PALETTE, has, paletteFor, shiftFor, mainColor, swatchStyle, recolorPixels, hueOf, rotHue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Recolor = api;
})(typeof window !== 'undefined' ? window : this);
