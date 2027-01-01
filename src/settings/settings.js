/* Shop & Settings window logic. Reads the authoritative state from main and sends mutations back over the preload
   bridge; main re-broadcasts state so this view and the overlay stay in sync.
   Sections: Buddies (gumball machine + collection), Settings, About, and the header. Customise lives in wardrobe.js and
   Study in study.js; all of them share the small helper kit in sprites.js, window.SB (art loading, sprites, tints, escaping). */
(function () {
  const $ = (s) => document.querySelector(s);
  const { esc, fmt } = window.SB;
  const feedCost = (lvl) => 50 * (lvl + 1);
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  let state = null;
  const displayName = (c) => (state.names && state.names[c.id]) || c.name;

  // ---- shared kit: src/settings/sprites.js (window.SB) ----
  const { spriteInto } = window.SB;

  // ---- tabs ----
  const tabBtns = document.querySelectorAll('#tabs button');
  tabBtns.forEach(b => {
    b.addEventListener('click', () => {
      tabBtns.forEach(x => { x.classList.remove('active'); x.removeAttribute('aria-current'); });
      document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); b.setAttribute('aria-current', 'page'); $('#' + b.dataset.tab).classList.add('active');
      document.body.dataset.tab = b.dataset.tab; $('main').scrollTop = 0; document.dispatchEvent(new Event('sb:tab'));
    });
  });

  // the line under the hero: down to what is below it
  $('main').addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-more]'), to = b && $(b.dataset.more); if (!to) return;
    const m = $('main'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; m.scrollTo({ top: m.scrollTop + to.getBoundingClientRect().top - 96, behavior: still ? 'auto' : 'smooth' });
  });

  // ---- header: Sparks balance ----
  const affordable = (cost) => !!state && (state.infiniteSparks === true || state.sparks >= cost);
  function paintWallet() {
    if (!state) return;
    const have = state.infiniteSparks ? '∞' : fmt(state.sparks), off = !!state.settings.paused, r = $('#rate');   // dev builds: Sparks never run out
    setText($('#sparks'), have); setText($('#sparksPill'), have); $('#sparks').classList.toggle('long', have.length > 12);
    setText(r, off ? 'Paused' : '+' + (state.rate || 1).toFixed(1) + ' a second'); $('#live').classList.toggle('off', off); r.title = off ? 'Idle points are paused in Settings' : '';
  }

  // ---- what's new: after an update, until "Got it" ----
  function paintNews() {
    const n = state.news, box = $('#news'); if (!n) { closeNews(); return; } if (box.dataset.id === n.id) return; box.dataset.id = n.id;
    $('#newsT').textContent = n.title; $('#newsList').innerHTML = n.items.map(([t, d]) => '<li><b>' + esc(t) + '</b><span>' + esc(d) + '</span></li>').join('');
    box.hidden = false; $('#app').inert = true; $('#newsOk').focus({ preventScroll: true });
  }
  function closeNews() { if ($('#news').hidden) return; $('#news').hidden = true; $('#app').inert = false; }
  const newsRead = () => { window.buddy.newsSeen(); closeNews(); $('#tabs button.active').focus(); };
  $('#newsOk').addEventListener('click', newsRead);
  $('#news').addEventListener('click', (e) => { if (e.target === e.currentTarget) newsRead(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#news').hidden) newsRead(); });

  // ---- gumball machine ----
  function paintGumball() {
    const cost = state.gumballCost || 500, pool = state.gumballPool || [], crank = $('#gmCrank'), res = $('#gmResult');
    setText($('#gmCost'), pool.length ? fmt(cost) : ''); setText($('#gmTitle'), pool.length ? 'Next friend' : 'Everyone is here');
    crank.hidden = pool.length === 0; paintProgress();
    crank.disabled = pool.length === 0 || !affordable(cost);
    if (pool.length === 0 && !res.querySelector('.gm-reveal')) { res.textContent = ''; res.classList.add('none'); }
    const st = state.study && state.study.stats, days = (st && st.streak) || 0, have = state.owned.length, total = state.catalog.filter(c => c.implemented).length;
    setText($('#fCount'), have + (total >= have ? ' of ' + total : '')); setText($('#fStreak'), days + (days === 1 ? ' day' : ' days')); setText($('#fDesk'), (1 + state.desktopIds.length) + (state.desktopIds.length ? ' buddies' : ' buddy'));
  }
  // how far the next crank is, and what that means in focus time (updated every second with the Sparks)
  function paintProgress() {
    const cost = state.gumballCost || 500, pool = state.gumballPool || [], ready = affordable(cost), track = $('#gmTrack'); track.hidden = pool.length === 0;
    const pct = ready ? 100 : Math.max(0, Math.min(100, Math.floor(state.sparks / cost * 100))), perMin = (state.study && state.study.stats && state.study.stats.perMin) || 240;
    track.style.setProperty('--p', pct + '%'); if (track.getAttribute('aria-valuenow') !== String(pct)) track.setAttribute('aria-valuenow', pct);
    setText($('#gmDesc'), pool.length === 0 ? 'You have adopted every friend there is right now. More are on the way.' : ready ? 'Ready. Crank the handle and ' + (pool.length === 1 ? 'the last hidden friend' : 'one of ' + pool.length + ' hidden friends') + ' comes out.' : window.StudyView.toGo(cost - state.sparks, perMin));
  }
  let rolling = false;
  function setResult(msg, muted) { const r = $('#gmResult'); r.textContent = msg; r.classList.toggle('none', !!muted); }
  function reveal(r) {
    const res = $('#gmResult'); res.classList.remove('none');
    res.innerHTML = '<span class="gm-reveal"><span class="gm-spr" data-sprite></span><span>You adopted <b>' + esc(r.name || 'a new buddy') + '</b>! It is your main buddy now.</span></span>';
    spriteInto(res.querySelector('[data-sprite]'), r.got, state && state.colors);
  }
  function wireCrank() {
    const crank = $('#gmCrank'); if (!crank || crank._wired) return; crank._wired = true;
    crank.addEventListener('click', async () => {
      if (rolling || crank.disabled) return;
      if ((state.gumballPool || []).length === 0) return;
      if (!affordable(state.gumballCost || 500)) { setResult('Not enough Sparks yet.', true); return; }
      rolling = true; $('#gumball').classList.add('spin'); setResult('…', true);
      let r; try { r = await window.buddy.roll(); } catch { r = null; }
      setTimeout(() => {
        $('#gumball').classList.remove('spin'); rolling = false;
        if (r && r.ok) reveal(r);
        else if (r && r.reason === 'complete') setResult('You’ve collected them all!', true);
        else if (r && r.reason === 'poor') setResult('Not enough Sparks', true);
        else setResult('Something went wrong, try again.', true);
      }, 750);
    });
  }

  // ---- buddies: the collection ----
  // Cards are kept between repaints and updated in place (a feed press-and-hold repaints about 10 times a second, and
  // rebuilding would reload each sprite and drop the pressed button). A card is rebuilt only when its kind changes.
  const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const STAR_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>';
  const rarOf = (c) => (state.rarities && state.rarities[c.rarity]) || { label: c.rarity, color: '#9aa4b2' };
  const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function cardKind(c, owned) { return owned ? 'own' : c.implemented ? 'mys' : 'soon'; }
  function buildCard(c, kind) {
    const el = document.createElement('article');
    el.className = 'bcard pane ' + (kind === 'own' ? '' : kind === 'mys' ? 'mystery' : 'soon');
    el.dataset.id = c.id; el.dataset.kind = kind;
    const head = '<div class="b-body"><div class="b-head"><h3 class="b-name"></h3><span class="b-rar"></span></div>';
    if (kind === 'own') {
      el.innerHTML = `
        <div class="b-art"><span data-sprite></span><span class="b-mark">${STAR_SVG}<span>Main buddy</span></span></div>
        ${head}<div class="b-meta"></div><p class="b-blurb"></p></div>
        <div class="b-actions">
          <div class="b-btns"><button class="btn sm" data-feed="${c.id}"></button><button class="btn sm" data-use="${c.id}">Set as main</button></div>
          <label class="check"><input type="checkbox" data-desk="${c.id}"><span class="box">${CHECK_SVG}</span><span>On desktop</span><small></small></label>
          <button class="btn sm dev b-dev" data-sell="${c.id}" hidden>Sell (dev)</button>
        </div>`;
      spriteInto(el.querySelector('[data-sprite]'), c.id, state.colors);
    } else {
      el.innerHTML = `
        <div class="b-art"><span class="b-q">${kind === 'mys' ? '?' : '…'}</span></div>
        ${head}<p class="b-blurb"></p></div>`;
    }
    return el;
  }
  function updateCard(el, c, kind) {
    const rar = rarOf(c), chip = el.querySelector('.b-rar');
    setText(chip, rar.label); chip.style.setProperty('--rar', rar.color);
    if (kind !== 'own') {
      setText(el.querySelector('.b-name'), kind === 'mys' ? '???' : c.name);
      setText(el.querySelector('.b-blurb'), kind === 'mys' ? 'Still hiding in the gumball machine.' : 'Coming soon. ' + c.blurb);
      return;
    }
    const main = state.active === c.id, lvl = (state.levels && state.levels[c.id]) || 0, cost = feedCost(lvl);
    el.classList.toggle('main', main);
    setText(el.querySelector('.b-name'), displayName(c));
    el.querySelector('.b-meta').innerHTML = `Level <b>${lvl}</b>, <b>+${(0.1 * lvl).toFixed(1)}</b> a second`;
    setText(el.querySelector('.b-blurb'), state.platform === 'win32' ? c.blurb : c.blurb.replace(' along your taskbar', ''));   // that trick needs the Windows taskbar
    const feed = el.querySelector('[data-feed]');
    if (!feed._flash) { feed.innerHTML = `Feed <span class="cost">${fmt(cost)}</span>`; feed.disabled = !affordable(cost); }
    el.querySelector('[data-use]').hidden = main;
    // On desktop: the main buddy is always out; the others are ticked when they are really out. With every place taken the rest cannot be ticked.
    const cb = el.querySelector('[data-desk]'), out = main || state.desktopIds.includes(c.id), full = !out && deskFull();
    const cant = !main && !!state.softwareGL;   // this PC draws without graphics acceleration: one buddy at a time
    cb.checked = out && !cant; cb.disabled = main || cant || full;
    el.querySelector('.check').title = cant ? 'This PC runs without graphics acceleration, so only one buddy fits on the desktop at a time.' : full ? 'Your desktop is full. Untick another buddy first.' : '';
    setText(el.querySelector('.check small'), main ? 'always' : cant ? 'not on this PC' : full ? 'full' : '');
    const sell = el.querySelector('[data-sell]'); sell.hidden = !(state.devTools && c.id !== 'blob');
    spriteInto(el.querySelector('[data-sprite]'), c.id, state.colors);
  }
  function paintBuddies() {
    paintGumball();
    const grid = $('#buddyGrid');
    // main first, then the rest you own, then friends still in the machine, then future ones
    const rank = (c) => state.owned.includes(c.id) ? (state.active === c.id ? 0 : 1) : c.implemented ? 2 : 3;
    const order = state.catalog.map((c, i) => [c, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
    const keep = new Set();
    order.forEach((c, i) => {
      const kind = cardKind(c, state.owned.includes(c.id));
      let el = grid.querySelector(`:scope > [data-id="${c.id}"]`);
      if (el && el.dataset.kind !== kind) { el.remove(); el = null; }
      if (!el) el = buildCard(c, kind);
      updateCard(el, c, kind); keep.add(el);
      if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] || null);
    });
    [...grid.children].forEach(el => { if (!keep.has(el)) el.remove(); });
    setText($('#deskHint'), deskFull() ? `${state.maxExtras} of ${state.maxExtras} extras are out. Untick one to make room for another.` : `Tick “On desktop” to let a buddy roam beside your main one (${state.desktopIds.length} of ${state.maxExtras} extras out).`);
  }
  function flash(btn, msg) {
    btn._flash = true; btn.textContent = msg;
    setTimeout(() => { btn._flash = false; if (state) paintBuddies(); }, 1100);
  }
  const deskFull = () => state.desktopIds.length >= state.maxExtras;
  // On desktop tick: one patch with showAll and the full hide list (every other non-main owned buddy that stays unticked)
  function tickDesktop(id, on) {
    if (on && deskFull()) { paintBuddies(); return; }   // never swap one buddy for another
    const others = state.catalog.filter(c => state.owned.includes(c.id) && c.id !== state.active).map(c => c.id);
    const ticked = new Set(state.desktopIds);
    if (on) ticked.add(id); else ticked.delete(id);
    if (ticked.size === 0) window.buddy.patchSettings({ showAll: false, hideBuddies: [] });
    else window.buddy.patchSettings({ showAll: true, hideBuddies: others.filter(x => !ticked.has(x)) });
  }
  $('#buddyGrid').addEventListener('change', (e) => {
    const cb = e.target.closest && e.target.closest('[data-desk]'); if (cb && !cb.disabled) tickDesktop(cb.dataset.desk, cb.checked);
  });
  $('#buddyGrid').addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('button'); if (!t) return;
    if (t.dataset.use) window.buddy.setActive(t.dataset.use);
    else if (t.dataset.sell) window.buddy.devSell(t.dataset.sell);
  });

  // ---- settings ----
  const SIZES = [{ v: 34, l: 'Tiny' }, { v: 50, l: 'XS' }, { v: 72, l: 'S' }, { v: 110, l: 'M' }, { v: 160, l: 'L' }, { v: 220, l: 'XL' }];
  const sizeOpts = (cur) => { const o = SIZES.map(x => [x.v, x.l]); if (!SIZES.some(x => x.v === cur)) o.unshift([cur, cur + 'px']); return o; };
  function rowRange(label, sub, key, min, max, step) {
    return `<div class="row"><div class="txt"><div class="label">${label}</div><div class="sub">${sub}</div></div>
      <div class="ctrl"><input type="range" data-set="${key}" aria-label="${label}" min="${min}" max="${max}" step="${step}"><span class="val"></span></div></div>`;
  }
  function rowSelect(label, sub, key, opts) {
    const o = opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
    return `<div class="row"><div class="txt"><div class="label">${label}</div><div class="sub">${sub}</div></div>
      <div class="ctrl"><select data-set="${key}" aria-label="${label}">${o}</select></div></div>`;
  }
  function rowToggle(label, sub, key) {
    return `<div class="row"><div class="txt"><div class="label">${label}</div><div class="sub">${sub}</div></div>
      <div class="ctrl"><label class="switch"><input type="checkbox" data-set="${key}" aria-label="${label}"><span class="slider"></span></label></div></div>`;
  }
  const group = (title, rows) => `<div class="group"><h3>${title}</h3><div class="pane rows">${rows}</div></div>`;
  function buildSettings() {
    const win = state.platform === 'win32';
    $('#settingsRoot').innerHTML =
      group('Personality and movement',
        rowSelect('Personality', 'How your buddy acts day to day.', 'personality', state.personalities.map(p => [p, cap(p)])) +
        rowRange('Mischief', 'Higher means livelier: more climbing, peeking and jumping, and special antics more often.', 'mischief', 0, 100, 5) +
        rowRange('Speed', 'How fast it moves around.', 'speed', 0.4, 2, 0.1) +
        rowSelect('Size', 'How big it appears on screen.', 'size', sizeOpts(state.settings.size)) +
        rowToggle('Stay in one spot', 'Naughty corner: it stops roaming and just idles, hops and reacts where it stands.', 'stayPut') +
        rowToggle('Reduce motion', 'Calmer, minimal animation.', 'reduceMotion')) +
      group(win ? 'Antics and desktop mischief' : 'Antics',
        rowToggle('Special antics', 'Every buddy has its own stunts, like Pib chasing a butterfly or Captain Cram flying a patrol. They happen more often the higher Mischief is, and never in fullscreen.', 'antics') +
        (win ? rowToggle('Desktop mischief', 'Now and then your buddy appears to play with your taskbar, icons and windows. It is only a drawn illusion on top: nothing is ever moved, clicked or typed, and it stops the moment you come near. Windows only.', 'deskMischief') +
               rowSelect('Mischief frequency', 'How often the desktop pranks happen.', 'deskMischiefFreq', [['rare', 'Rare'], ['normal', 'Normal'], ['chaos', 'Chaos']]) : '')) +
      group('Speech',
        rowToggle('Speech bubbles', 'Let it say things now and then.', 'speech') +
        rowRange('Chattiness', 'How often it speaks up.', 'chatter', 0, 1, 0.1)) +
      group('Study',
        rowToggle('Start the next block by itself', 'Off: after a break the timer waits until you are back and press Start next block.', 'studyAuto') +
        rowToggle('Study alerts', 'Notify me when a focus block or break ends.', 'studyNotify') +
        rowToggle('Chime when a block ends', 'A soft sound at the end of a focus block or break.', 'sound')) +
      group('App',
        rowToggle('Pause idle points', 'Stop earning Sparks and settle down.', 'paused') +
        rowToggle('Start on login', 'Launch quietly when you log in.', 'startOnBoot'));
    $('#settingsRoot').querySelectorAll('[data-set]').forEach(el => {
      const key = el.dataset.set;
      el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
        let v;
        if (el.type === 'checkbox') v = el.checked;
        else if (el.type === 'range') v = key === 'mischief' ? parseInt(el.value, 10) : parseFloat(el.value);
        else v = isNaN(+el.value) ? el.value : +el.value;
        if (el.type === 'range') showRange(el, v);
        window.buddy.patchSettings({ [key]: v });
      });
    });
  }
  const rangeText = (key, v) => key === 'mischief' ? v + '%' : key === 'speed' ? (+v).toFixed(1) + '×' : Math.round(v * 100) + '%';
  function showRange(el, v) {
    const near = el.parentElement.querySelector('.val'); if (near) near.textContent = rangeText(el.dataset.set, v);
    el.style.setProperty('--p', ((v - el.min) / (el.max - el.min) * 100) + '%');
  }
  function settingValue(key) {
    const s = state.settings;
    switch (key) {
      case 'antics': return s.antics !== false;
      case 'studyNotify': return s.studyNotify !== false;
      case 'deskMischief': return !!state.mischiefOn;
      case 'deskMischiefFreq': return s.deskMischiefFreq || 'normal';
      case 'chatter': return s.chatter == null ? 0.6 : s.chatter;
      default: return s[key];
    }
  }
  // Settings rows are built once and synced in place: a state push never closes an open dropdown or drops a slider drag.
  function paintSettings() {
    if (!$('#settingsRoot').firstElementChild) buildSettings();
    $('#settingsRoot').querySelectorAll('[data-set]').forEach(el => {
      const key = el.dataset.set, v = settingValue(key);
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type === 'range') { if (holdingRange) return; el.value = v; showRange(el, +v); }
      else {
        if (el.tagName === 'SELECT' && !Array.from(el.options).some(o => o.value === String(v))) el.add(new Option(v + 'px', v), el.options[0]);
        if (document.activeElement !== el) el.value = v;
      }
    });
  }

  // ---- about + header actions ----
  function paintAbout() {
    if (state.update) {
      const u = state.update, st = $('#updateStatus');
      const map = { idle: '', checking: 'Checking…', current: 'You’re up to date.',
        available: 'Downloading update ' + (u.info && u.info.version || '') + '…',
        downloaded: 'Update ' + (u.info && u.info.version || '') + ' downloaded, ready to install.',
        manual: 'Study Buddy ' + (u.info && u.info.version || '') + ' is out!',
        error: 'Could not check right now.' };
      st.textContent = map[u.status] || '';
      const inst = $('#installUpdate'), chk = $('#checkUpdate');
      const ready = u.status === 'downloaded' || u.status === 'manual';
      if (inst) { inst.style.display = ready ? '' : 'none'; inst.textContent = u.status === 'manual' ? 'Download update' : 'Restart & update now'; }
      if (chk) chk.style.display = ready ? 'none' : '';
    }
    const hb = $('#ctlHide'); if (hb) { $('#ctlHideLabel').textContent = state.buddyHidden ? 'Show' : 'Hide'; hb.title = state.buddyHidden ? 'Show buddy' : 'Hide buddy'; }
  }
  wireCrank();
  $('#checkUpdate').addEventListener('click', () => { window.buddy.checkUpdate(); $('#updateStatus').textContent = 'Checking…'; });
  $('#installUpdate').addEventListener('click', () => { $('#updateStatus').textContent = (state && state.update && state.update.status === 'manual') ? 'Opening the download page…' : 'Restarting to update…'; window.buddy.installUpdate(); });
  $('#ctlDrive').addEventListener('click', () => window.buddy.openDrive());
  $('#ctlQuit').addEventListener('click', () => window.buddy.quit());
  $('#ctlHide').addEventListener('click', () => { if (state && state.buddyHidden) window.buddy.showBuddy(); else window.buddy.hideBuddy(); });
  $('#ctlDev').addEventListener('click', () => window.buddy.devAddSparks());
  $('#mail').addEventListener('click', () => window.buddy.openEmail());
  { const wa = $('#wa'); if (wa) wa.addEventListener('click', () => window.buddy.openWhatsApp()); }

  // ---- wire state ----
  function paintAll() {
    paintWallet(); paintNews(); paintBuddies(); paintSettings(); paintAbout();
    $('#aboutVer').textContent = 'Version ' + (state.appVersion || '-');
    const dv = $('#ctlDev'); if (dv) dv.style.display = state.devTools ? '' : 'none';
  }
  // the Sparks tick arrives every second without a state push: keep the crank and the Feed buttons honest
  function refreshAffordability() {
    const crank = $('#gmCrank'), pool = state.gumballPool || []; paintProgress();
    if (crank && !rolling) crank.disabled = pool.length === 0 || !affordable(state.gumballCost || 500);
    document.querySelectorAll('#buddyGrid [data-feed]').forEach(b => {
      if (b._flash) return; const lvl = (state.levels && state.levels[b.dataset.feed]) || 0; b.disabled = !affordable(feedCost(lvl));
    });
  }
  window.buddy.onSparks((n) => { if (!state) return; state.sparks = n; paintWallet(); refreshAffordability(); });
  // While a slider is held the repaint waits for release, so the drag is never dropped.
  let holdingRange = false, repaintPending = false;
  const releaseRange = () => { if (!holdingRange) return; holdingRange = false; if (repaintPending) { repaintPending = false; paintAll(); } };
  document.addEventListener('pointerdown', (e) => { if (e.target && e.target.matches && e.target.matches('input[type=range]')) holdingRange = true; }, true);
  window.addEventListener('pointerup', releaseRange, true); window.addEventListener('pointercancel', releaseRange, true); window.addEventListener('blur', releaseRange);
  // Feed: press and hold to keep feeding (first feed at once, then repeats that speed up). Delegated on the grid and keyed by
  // buddy id, so the repaint after each feed (new level and price) never breaks the hold. Keyboard Enter/Space still feeds once.
  let feedTimer = null, feedId = null, feedBusy = false;
  const stopFeed = () => { clearTimeout(feedTimer); feedTimer = null; feedId = null; };
  async function feedOnce(id) {
    if (feedBusy) return true; feedBusy = true;
    try {
      const r = await window.buddy.feed(id);
      if (r && !r.ok) { const b = document.querySelector('[data-feed="' + id + '"]'); if (b && r.reason === 'poor') flash(b, 'Not enough Sparks'); return false; }
      return true;
    } catch { return false; } finally { feedBusy = false; }
  }
  function feedLoop(id, delay) {
    feedTimer = setTimeout(async () => { if (feedId !== id) return; const ok = await feedOnce(id); if (ok && feedId === id) feedLoop(id, Math.max(60, delay * 0.85)); else stopFeed(); }, delay);
  }
  const grid = $('#buddyGrid');
  grid.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('[data-feed]'); if (!b || b.disabled || e.button !== 0) return;
    e.preventDefault(); stopFeed(); const id = b.dataset.feed; feedId = id;
    feedOnce(id).then((ok) => { if (ok && feedId === id) feedLoop(id, 380); else stopFeed(); });
  });
  window.addEventListener('pointerup', stopFeed, true); window.addEventListener('pointercancel', stopFeed, true); window.addEventListener('blur', stopFeed);
  grid.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-feed]'); if (b && !b.disabled && e.detail === 0) feedOnce(b.dataset.feed); });
  window.buddy.onState((s) => { state = s; if (holdingRange) { repaintPending = true; return; } paintAll(); });
  window.buddy.getState().then((s) => { state = s; paintAll(); });
})();
