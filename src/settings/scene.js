/* The picture behind the whole window: a study desk in front of the hills, in the light of the real time of day, with the buddy
   standing on the desk. The four pictures are rendered by scripts/render_scene.py; the buddy is the real sprite, in its own colours and
   costume. Everything else in the window floats on top of this as glass (settings.css).
   window.Scene: pick(id) shows another buddy (Customise), light(name) sets the light by hand, place() measures again. */
(function () {
  const SB = window.SB, D = window.Daylight, body = document.body, $ = (s) => document.querySelector(s);
  const scene = $('#scene'), stage = $('#sceneBuddy'), main = $('main');
  if (!SB || !D || !scene || !stage || !main) return;
  let state = null, picked = null, focusing = false, now = '', byHand = false;

  // ---- light: the picture fades over to the next one, and the glass and the ink follow (html[data-light]) ----
  const url = (n) => '../../assets/scene/' + n + '.webp';
  function setLight(name) {
    if (!D.LIGHTS.includes(name) || name === now) return;
    const first = !now; now = name; document.documentElement.dataset.light = name;
    for (const box of scene.querySelectorAll('.sc-pic')) {
      const img = new Image(); img.alt = ''; img.decoding = 'async'; img.className = first ? 'in' : '';
      img.onload = () => {
        const old = [...box.children]; box.appendChild(img); if (!first) { void img.offsetWidth; img.className = 'in'; }
        setTimeout(() => old.forEach(o => o.remove()), first ? 0 : 1700);
      };
      img.src = url(name);
    }
  }
  const followClock = () => { if (!byHand) setLight(D.lightAt(new Date())); };
  followClock(); setInterval(followClock, 60000); window.addEventListener('focus', followClock);

  // ---- where things are: the picture covers the window, so a spot on the desk is worked out from the window size ----
  const PW = 1920, PH = 1200, POS_X = .7, POS_Y = .62;            // the same numbers as object-position in settings.css
  const SPOT = { buddies: .55, study: .55, about: .645, customise: .285, settings: .55 };   // where on the desk the buddy stands, as a part of the picture
  const DESK = [.55, .68];                                         // the strip of the picture where feet look right (the far edge of the desk is at .52)
  const tab = () => body.dataset.tab || 'buddies';
  function place() {
    const w = innerWidth, h = innerHeight; let k, ox, oy;
    const card = tab() === 'buddies' ? $('#nextCard') : tab() === 'study' ? $('#stCard') : null;
    let y = h * .66; if (card) y = card.getBoundingClientRect().top + main.scrollTop - 16;   // just behind the glass
    // a low window: the picture moves up until there is desk to stand on above the card
    for (let lift = 0; lift <= 160; lift += 8) {
      k = Math.max(w / PW, (h + lift) / PH); ox = (w - PW * k) * POS_X; oy = (h + lift - PH * k) * POS_Y - lift;
      if (oy + DESK[0] * PH * k <= y || lift === 160) { scene.style.setProperty('--lift', lift + 'px'); break; }
    }
    y = Math.max(oy + DESK[0] * PH * k, Math.min(oy + DESK[1] * PH * k, y));
    const size = Math.round(Math.max(112, Math.min(264, h * .29, w * .17))), panel = tab() === 'customise' && $('.cz-panel'), about = tab() === 'about' && $('.about');
    let x = ox + SPOT[tab()] * PW * k; if (panel) { const p = panel.getBoundingClientRect(); x = (120 + p.left) / 2; y = Math.max(y, p.top + main.scrollTop + size); }   // below the row of buddies, however many there are
    else if (about) x = Math.max(x, about.getBoundingClientRect().right + size * .6); else if (w < 880) x += 24;
    // never behind the big number: a low window leaves no room under it
    const big = card && $(tab() === 'buddies' ? '#sparks' : '#stClock'), ink = document.createRange();
    if (big) { ink.selectNodeContents(big); const b = ink.getBoundingClientRect(); if (y - size < b.bottom + main.scrollTop) x = Math.min(w - size * .6 - 24, Math.max(x, b.right + size * .56)); }
    stage.style.left = Math.round(x) + 'px'; stage.style.top = Math.round(y) + 'px';
    if (stage._size !== size) { stage._size = size; draw(); }
  }

  // ---- the buddy ----
  const NO_FACE = new Set(['blob', 'ghost']);   // painted in two parts: their face is a drawing on top
  const artOf = (id, pose) => { const a = (window[id.toUpperCase() + '_ART']); return a && typeof a === 'object' ? a[pose] : null; };
  let drawn = '';
  function draw() {
    if (!state || !stage._size) return;
    const id = tab() === 'customise' && picked && state.owned.includes(picked) ? picked : state.active, A = SB.ART[id]; if (!A) return;
    SB.ensureArt(id, () => {
      if (!A.get()) return;
      const reads = focusing && tab() === 'study' && !!artOf(id, 'read') && !!window.Cosmetics.anchorsFor(id, 'read'), pose = reads ? 'read' : A.pose;
      const worn = (state.cosmetics && state.cosmetics.equipped[id]) || {}, key = JSON.stringify([id, pose, worn, state.colors && state.colors[id], stage._size]);
      if (key === drawn) return; drawn = key;
      const at = window.Cosmetics.anchorsFor(id, pose), H = Math.round(stage._size * (id === 'blob' ? .72 : id === 'cat' ? .94 : 1)), zoom = H / at.fh, W = Math.round(at.fw * zoom);
      const view = document.createElement('div'); view.className = 'sc-view' + (A.px ? ' px' : ''); view.style.width = W + 'px'; view.style.height = H + 'px'; view.dataset.id = id; view.dataset.pose = pose;
      const img = document.createElement('img'); img.alt = ''; img.src = reads ? artOf(id, 'read') : A.get(); view.appendChild(img);
      if (NO_FACE.has(id)) view.insertAdjacentHTML('beforeend', SB.FACE_SVG);
      const tint = SB.tintFor(id, state.colors); if (tint) { img.style.filter = tint; const f = view.querySelector('svg'); if (f) f.style.filter = tint; }   // the colour tints the body and the face, never the outfit
      SB.recoloredSrc(id, state.colors, (u) => { if (u && img.src !== u) img.src = u; }, img.src);
      const items = document.createElement('div'); items.className = 'sc-items'; view.appendChild(items);
      window.Cosmetics.paint(items, window.Cosmetics.place(id, pose, worn, window.COSMETIC_ART), window.COSMETIC_ART, zoom);
      stage.style.setProperty('--bw', W + 'px'); stage.querySelector('.sc-body').replaceChildren(view);
    });
  }

  // ---- scrolled down: the picture steps back (blurred), so the lists are easy to read ----
  const onScroll = () => { body.classList.toggle('scrolled', main.scrollTop > 16); body.classList.toggle('deep', tab() === 'settings' || (tab() !== 'customise' && tab() !== 'about' && main.scrollTop > 72)); };
  main.addEventListener('scroll', onScroll, { passive: true });
  const again = () => { place(); onScroll(); draw(); };
  window.addEventListener('resize', again); document.addEventListener('sb:tab', again);
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => place()); for (const c of ['#nextCard', '#stCard']) if ($(c)) ro.observe($(c)); }

  const study = (s) => { const f = !!s && s.phase === 'focus' && !s.paused; if (f !== focusing) { focusing = f; body.classList.toggle('focusing', f); draw(); } };
  const take = (s) => { state = s; body.classList.toggle('flat', !!s.softwareGL); study(s.study); again(); };   // a PC without graphics acceleration gets plain panels instead of blurred glass
  window.buddy.onState(take); window.buddy.onStudy(study); window.buddy.getState().then(take);
  window.Scene = { pick(id) { if (id !== picked) { picked = id; draw(); } }, light(name) { byHand = !!name; if (name) setLight(name); else followClock(); }, place: again };
})();
