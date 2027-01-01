/* window.SB: draws a buddy's real sprite in an ordinary page. Used by the Shop & Settings window (settings.js, wardrobe.js, study.js)
   and the hatch reveal (reveal.js). Load shared/recolor.js first. */
(function () {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fmt = (n) => Math.floor(n).toLocaleString();

  // Buddy art is big (the painted cat alone is about 1 MB): each file is loaded the first time that buddy is shown.
  const ART = {
    blob:   { file: 'art.js',        pose: 'front', get: () => window.BLOB_ART, face: true },
    ghost:  { file: 'art-ghost.js',  pose: 'front', get: () => window.GHOST_ART, face: true },
    cat:    { file: 'art-cat.js',    pose: 'front', get: () => (window.CAT_ART || {}).front },
    hero:   { file: 'art-hero.js',   pose: 'idle',  get: () => (window.HERO_ART || {}).idle, px: true },
    wizard: { file: 'art-wizard.js', pose: 'idle',  get: () => (window.WIZARD_ART || {}).idle, px: true },
    panda:  { file: 'art-panda.js',  pose: 'idle',  get: () => (window.PANDA_ART || {}).idle, px: true },
    owl:    { file: 'art-owl.js',    pose: 'idle',  get: () => (window.OWL_ART || {}).idle, px: true },
    spider: { file: 'art-spider.js', pose: 'idle', get: () => (window.SPIDER_ART || {}).idle, px: true },
    octopus: { file: 'art-octopus.js', pose: 'idle', get: () => (window.OCTOPUS_ART || {}).idle, px: true },
    capybara: { file: 'art-capybara.js', pose: 'idle', get: () => (window.CAPYBARA_ART || {}).idle, px: true },
    robot: { file: 'art-robot.js', pose: 'idle', get: () => (window.ROBOT_ART || {}).idle, px: true },
    fox: { file: 'art-fox.js', pose: 'idle', get: () => (window.FOX_ART || {}).idle, px: true },
    penguin: { file: 'art-penguin.js', pose: 'idle', get: () => (window.PENGUIN_ART || {}).idle, px: true },
    dragon: { file: 'art-dragon.js', pose: 'idle',  get: () => (window.DRAGON_ART || {}).idle, px: true },
  };
  const CAT_COLORS = { ginger: '', grey: 'grayscale(1) brightness(1.02)', black: 'grayscale(1) brightness(.42) contrast(1.15)', white: 'grayscale(1) brightness(1.72) contrast(.82)' };
  const CAT_SWATCHES = [{ key: 'ginger', label: 'Ginger', dot: '#f0a04b' }, { key: 'grey', label: 'Grey', dot: '#9aa0a6' }, { key: 'black', label: 'Black', dot: '#3a3a3f' }, { key: 'white', label: 'White', dot: '#eceae4' }];
  // other buddies: hue-rotate degrees applied to the sprite; the swatch previews the real tint
  const PALETTE = [0, 45, 90, 140, 190, 250, 300];
  const SWBASE = '#2fa8ff';
  const FACE_SVG = '<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="40" cy="45" rx="7.4" ry="9.4" fill="#1b2338"/><ellipse cx="60" cy="45" rx="7.4" ry="9.4" fill="#1b2338"/>' +
    '<circle cx="37.6" cy="41.7" r="2.7" fill="#fff"/><circle cx="57.6" cy="41.7" r="2.7" fill="#fff"/><path d="M43 57 Q50 64 57 57" fill="none" stroke="#1b2338" stroke-width="2.9" stroke-linecap="round"/></svg>';
  const loaded = {};
  function ensureArt(id, cb) {
    const a = ART[id]; if (!a || loaded[id] === true) return cb();
    if (loaded[id]) { loaded[id].push(cb); return; }
    loaded[id] = [cb];
    const s = document.createElement('script'); s.src = '../renderer/' + a.file;
    const done = () => { const q = loaded[id]; loaded[id] = true; q.forEach(f => f()); };
    s.onload = done; s.onerror = done; document.head.appendChild(s);
  }
  const artSrc = (id) => (ART[id] && ART[id].get()) || null;
  // the colour the user picked for a buddy as a CSS filter (cat: named coats like the desktop pet; the rest: hue-rotate)
  function tintFor(id, colors) {
    const col = colors && colors[id];
    if (id === 'cat') return CAT_COLORS[col || 'ginger'] || '';
    if (RC && RC.has(id)) return '';   // pixel buddies recolour their clothes only (recoloredSrc below), never a whole-sprite tint
    const h = typeof col === 'number' ? col : 0; return h ? 'hue-rotate(' + h + 'deg)' : '';
  }
  // The sprite a buddy really shows on the desktop for its chosen colour: the pixel buddies get a clothes-recoloured copy (same maths as
  // the desktop pet, src/shared/recolor.js); everyone else keeps the plain art (their colour is the CSS filter from tintFor).
  const RC = window.Recolor, rcCache = {};
  function recoloredSrc(id, colors, cb, other) {   // other: another frame of the same buddy (the reading pose)
    const src = other || artSrc(id), v = colors && typeof colors[id] === 'number' ? colors[id] : 0;
    if (!src || !RC || !RC.has(id) || !RC.shiftFor(id, v)) return cb(src);
    const key = id + '@' + v + (other && other !== artSrc(id) ? '@' + other.length : ''); if (rcCache[key]) return cb(rcCache[key]);
    const im = new Image();
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height); RC.recolorPixels(d.data, id, v); g.putImageData(d, 0, 0); rcCache[key] = c.toDataURL(); } catch { rcCache[key] = src; } cb(rcCache[key]); };
    im.onerror = () => cb(src); im.src = src;
  }
  // draw a buddy's real sprite into `host` (kept as is if the same buddy is already in there, so repaints never flicker)
  function spriteInto(host, id, colors) {
    ensureArt(id, () => {
      const src = artSrc(id);
      if (!src) { host.innerHTML = '<span class="spr-ph"></span>'; return; }
      let spr = host.firstElementChild;
      if (!spr || !spr.classList.contains('spr') || spr.dataset.id !== id) {
        host.innerHTML = '';
        spr = document.createElement('span'); spr.className = 'spr' + (ART[id].px ? ' px' : ''); spr.dataset.id = id;
        const img = document.createElement('img'); img.alt = ''; img.src = src; spr.appendChild(img);
        if (ART[id].face) spr.insertAdjacentHTML('beforeend', FACE_SVG);
        host.appendChild(spr);
      }
      const f = tintFor(id, colors); if (spr.style.filter !== f) spr.style.filter = f;
      const img = spr.querySelector('img'); recoloredSrc(id, colors, (u) => { if (img && u && img.src !== u) img.src = u; });
    });
  }
  window.SB = { esc, ART, ensureArt, artSrc, tintFor, spriteInto, recoloredSrc, CAT_SWATCHES, PALETTE, SWBASE, FACE_SVG, fmt };
})();
