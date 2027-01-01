/* Study section: the countdown, the block as a line from its start to its end, controls, stats and a short explainer. State comes from main
   (study view inside the state push, plus a 'study' tick every second while a block runs); commands go over the bridge
   (studyCmd) and main validates them. All styling lives in settings.css. */
(function () {
  const root = document.getElementById('studyRoot'); const SV = window.StudyView;
  if (!root || !SV) return;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let view = null;   // { ...status, stats }
  const li = (a) => a.map(t => '<li>' + esc(t) + '</li>').join('');
  const E = SV.EXPLAINER;
  root.innerHTML = `
    <div class="hero">
      <div class="lead">
        <p class="over" id="stPhase">Ready</p>
        <h1 class="big st-clock" id="stClock" role="timer">25:00</h1>
        <p class="under" id="stSub"></p>
      </div>
      <div class="next glass" id="stCard">
        <div class="st-run" id="stRun">
          <div class="st-ends"><div><b id="stFromT">Focus</b><span id="stFrom"></span></div><div><b id="stToT">Break</b><span id="stTo"></span></div></div>
          <div class="track" id="stTrack" aria-hidden="true"><i></i><b></b></div>
          <div class="st-btns">
            <div class="st-dots" id="stDots"></div>
            <button class="btn" data-c="stop">Stop</button>
            <button class="btn" data-c="skip">Skip</button>
            <button class="btn" id="stPause" data-c="pause">Pause</button>
          </div>
        </div>
        <div class="st-pick" id="stPick">
          <div class="st-btns">
            <button class="btn primary" data-c="start" data-p="25/5">Start 25 / 5</button>
            <button class="btn" data-c="start" data-p="50/10">Start 50 / 10</button>
          </div>
          <form class="st-form st-custom" id="stCustom" aria-label="Custom timer" novalidate>
            <label class="st-lab">Focus<input class="field" id="stFocus" type="number" inputmode="numeric" step="5" min="${SV.CUSTOM.focus[0]}" max="${SV.CUSTOM.focus[1]}" title="Minutes of focus"></label>
            <label class="st-lab">Break<input class="field" id="stBreak" type="number" inputmode="numeric" step="1" min="${SV.CUSTOM.brk[0]}" max="${SV.CUSTOM.brk[1]}" title="Minutes of break"></label>
            <button class="btn" type="submit" data-when="start">Start custom</button>
          </form>
        </div>
        <dl class="facts" id="stFacts"></dl>
      </div>
      <button type="button" class="more" data-more="#stTdT">To do, goal and exams<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
    </div>
    <!-- to-do list -->
    <div class="pane st-exams st-tasks">
      <h3 id="stTdT">To do</h3>
      <p class="hint" id="stTdSum"></p>
      <ul id="stTdList" aria-labelledby="stTdT"></ul>
      <form class="st-form" id="stTdForm" aria-label="Add a task" novalidate>
        <label class="st-lab grow">New task<input class="field" id="stTdName" type="text" maxlength="${SV.TASK.name}" autocomplete="off" placeholder="For example: Read chapter 4"></label>
        <button class="btn" type="submit">Add task</button>
      </form>
      <p class="hint" id="stTdMsg" role="status"></p>
    </div>
    <!-- history and goal -->
    <div class="st-grid">
      <div class="pane st-week"><h3 id="stWeekT">Last 7 days</h3><p class="hint" id="stWeekSum"></p><div class="st-plot" id="stPlot"></div></div>
      <div class="pane st-goal">
        <h3 id="stGoalT">Daily goal</h3>
        <div class="st-goalnum" id="stGoalNum"></div>
        <div class="st-bar" id="stGoalBar" role="progressbar" aria-labelledby="stGoalT" aria-valuemin="0"><i></i></div>
        <p class="hint" id="stGoalMsg"></p>
        <form class="st-form" id="stGoalForm" novalidate>
          <label class="st-lab">Minutes a day<input class="field" id="stGoal" type="number" inputmode="numeric" step="10" min="${SV.GOAL.range[0]}" max="${SV.GOAL.range[1]}" aria-describedby="stGoalHint"></label>
          <p class="hint" id="stGoalHint">0 turns the goal off.</p>
        </form>
      </div>
    </div>
    <!-- badges -->
    <div class="pane st-badges">
      <h3 id="stBdT">Badges</h3>
      <p class="hint" id="stBdSum"></p>
      <ul id="stBdList" aria-labelledby="stBdT"></ul>
    </div>
    <!-- exams -->
    <div class="pane st-exams">
      <h3 id="stExT">Exams</h3>
      <p class="hint">From two weeks before, your buddy cheers you on now and then.</p>
      <ul id="stExList" aria-labelledby="stExT"></ul>
      <form class="st-form" id="stExForm" aria-label="Add an exam" novalidate>
        <label class="st-lab grow">Exam name<input class="field" id="stExName" type="text" maxlength="${SV.EXAM.name}" autocomplete="off" spellcheck="false" placeholder="For example: Maths paper 1"></label>
        <label class="st-lab">Date<input class="field" id="stExDate" type="date" max="2100-12-31"></label>
        <button class="btn" type="submit" id="stExSave">Add exam</button>
        <button class="btn" type="button" id="stExCancel" hidden>Cancel</button>
      </form>
      <p class="hint" id="stExMsg" role="status"></p>
    </div>
    <div class="pane st-stats" id="stStats"></div>
    <details class="pane st-help">
      <summary><span>${esc(E.title)}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
      <div class="body"><p>${esc(E.intro)}</p><ul>${li(E.rhythm)}</ul>
        <h4>${esc(E.buddyTitle)}</h4><ul>${li(E.buddy)}</ul><h4>${esc(E.tipsTitle)}</h4><ul>${li(E.tips)}</ul><p class="hint">${esc(/^Mac/.test(navigator.platform) ? E.trayMac : E.tray)}</p></div>
    </details>`;
  const $ = (s) => root.querySelector(s);

  const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  const firstTask = () => { const t = view && view.tasks && view.tasks.list.find(x => !x.done); return t ? t.name : ''; };
  function paintTimer() {
    const st = view || { phase: 'idle', remainingMs: 0 }, idle = st.phase === 'idle', c = SV.controls(st), d = SV.dots(st);
    $('#stPhase').textContent = SV.phaseLabel(st) + (st.paused ? ' (paused)' : '');
    $('#stClock').textContent = SV.clock(idle ? 25 * 60000 : st.remainingMs);
    $('#stClock').classList.toggle('dim', !!st.paused);
    // the block as a line: when it started, when it ends, and how far along it is
    const had = document.activeElement, gone = idle ? $('#stRun') : $('#stPick'), move = !gone.hidden && gone.contains(had);
    $('#stRun').hidden = idle; $('#stPick').hidden = !idle;
    if (move) setTimeout(() => (idle ? root.querySelector('[data-p="25/5"]') : $('#stPause')).focus({ preventScroll: true }), 0);   // the buttons change places: keep the keyboard here
    const focus = st.phase === 'focus', total = st.totalMs || 0, at = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), end = Date.now() + (st.remainingMs || 0), stuck = st.paused || st.waiting;
    $('#stFromT').textContent = focus ? 'Focus' : 'Break'; $('#stToT').textContent = focus ? 'Break' : 'Focus';
    $('#stFrom').textContent = Math.round(total / 60000) + ' min'; $('#stTo').textContent = st.waiting ? 'when you are ready' : stuck ? 'when you resume' : 'at ' + at(end);
    $('#stTrack').style.setProperty('--p', (idle || !total ? 0 : Math.min(100, Math.max(0, (1 - st.remainingMs / total) * 100))).toFixed(2) + '%'); $('#stTrack').classList.toggle('brk', !idle && !focus);
    $('#stDots').innerHTML = d.show ? Array.from({ length: d.of }, (_, i) => '<span class="dot' + (i < d.done ? ' on' : i + 1 === d.current ? ' now' : '') + '"></span>').join('') +
      '<span class="lbl">Block ' + (d.current || Math.min(d.done + 1, d.of)) + ' of ' + d.of + '</span>' : '';
    $('#stSub').textContent = idle ? 'Pick a rhythm to begin.' : st.waiting ? 'Start the next block when you are ready.' : st.phase === 'focus' ? (firstTask() ? 'Now: ' + firstTask() : 'Stay with one task.') : 'Stand up, stretch, drink some water.';
    root.querySelectorAll('[data-c],[data-when]').forEach(b => { b.disabled = !c[b.dataset.when || b.dataset.c]; });
    const pb = $('#stPause'); pb.dataset.c = c.resume ? 'resume' : 'pause'; pb.textContent = st.waiting ? 'Start next block' : c.resume ? 'Resume' : 'Pause'; pb.classList.toggle('primary', !!c.resume); pb.disabled = !(c.pause || c.resume);
  }
  function paintStats() {
    const st = view && view.stats; if (!st) return;
    const row = (k, v, cls) => '<div class="st-row"><span>' + k + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b></div>';
    const h = view.history, focus = h ? row('Focus today', SV.dur(h.today)) + row('Last 7 days', SV.dur(h.days.reduce((a, d) => a + d.min, 0))) + row('Best day', SV.dur(h.best || 0)) : '';
    const fact = (k, v) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>';
    $('#stFacts').innerHTML = fact('Focus today', h ? SV.dur(h.today) : '0 min') + fact('Daily goal', h && h.goal ? SV.dur(h.goal) : 'Off') + fact('Streak', st.streak + (st.streak === 1 ? ' day' : ' days'));
    $('#stStats').innerHTML = '<h3>Study stats</h3>' + focus + row('Sessions today', st.today) + row('Total sessions', st.total) + row('Daily streak', st.streak + (st.streak === 1 ? ' day' : ' days')) +
      row('Sparks from studying', (st.sparks || 0).toLocaleString(), 'gold') + '<p class="hint">Finished focus time pays ' + (st.perMin || 240).toLocaleString() + ' Sparks per minute, 4 times what your buddies earn on their own (feeding not counted).</p>';
  }
  // ---- last 7 days and the daily goal ----
  const fGoal = $('#stGoal'), PLOT = 96;   // px of the tallest bar
  const mins = (n) => n + (n === 1 ? ' minute' : ' minutes');
  function paintHistory() {
    const h = view && view.history; if (!h) return;
    const sum = h.days.reduce((a, d) => a + d.min, 0), top = Math.max(1, h.goal, ...h.days.map(d => d.min)), px = (m) => Math.round(m / top * PLOT);
    $('#stWeekSum').textContent = sum ? mins(sum).replace(/^\d+/, (n) => (+n).toLocaleString()) + ' of focus.' : 'Finish a focus block and it shows up here.';
    $('#stPlot').innerHTML = (h.goal ? '<div class="goal" style="bottom:' + (px(h.goal) + 32) + 'px" aria-hidden="true"><span>Goal</span></div>' : '') +
      '<ul aria-labelledby="stWeekT">' + h.days.map(d => { const say = d.label + ': ' + mins(d.min) + (d.hit ? ', goal reached' : '');
        return '<li title="' + esc(say) + '"' + (d.label === 'Today' ? ' class="now"' : '') + '><span class="vh">' + esc(say) + '</span><span class="v' + (h.goal && Math.abs(px(d.min) + 12 - px(h.goal)) < 14 ? ' over' : '') + '" aria-hidden="true">' + (d.min || '') + '</span>' +
          '<i style="height:' + (d.min ? Math.max(4, px(d.min)) : 2) + 'px"' + (d.min ? '' : ' class="none"') + '></i><span class="d" aria-hidden="true">' + (d.hit ? TICK : '') + esc(d.label) + '</span></li>'; }).join('') + '</ul>';
    const bar = $('#stGoalBar'), left = h.goal - h.today;
    $('#stGoalNum').innerHTML = '<b>' + h.today + '</b> ' + (h.goal ? 'of ' + mins(h.goal) + ' today' : (h.today === 1 ? 'minute' : 'minutes') + ' today');
    bar.hidden = !h.goal; bar.setAttribute('aria-valuemax', h.goal); bar.setAttribute('aria-valuenow', Math.min(h.today, h.goal)); bar.setAttribute('aria-valuetext', h.today + ' of ' + mins(h.goal));
    bar.classList.toggle('done', h.reached); bar.firstElementChild.style.width = (h.goal ? Math.min(100, h.today / h.goal * 100) : 0) + '%';
    $('#stGoalMsg').textContent = !h.goal ? 'No goal set. Study at your own pace.' : h.reached ? 'Goal reached. Well done!' + (h.paid ? ' Your bonus Sparks are in.' : '') : mins(left) + ' to go.' + (h.paid ? ' Today\'s bonus is already yours.' : ' Reaching it pays a bonus of ' + ((view.stats && view.stats.goalBonus) || 0).toLocaleString() + ' Sparks, once a day.');
    if (document.activeElement !== fGoal) fGoal.value = h.goal;
  }
  $('#stGoalForm').addEventListener('change', () => { const was = view && view.history ? view.history.goal : SV.GOAL.def, g = SV.clampNumber(fGoal.value, SV.GOAL.range, was); fGoal.value = g; send('goal', g); });
  $('#stGoalForm').addEventListener('submit', (e) => e.preventDefault());
  root.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-c]'); if (!b || b.disabled) return;
    send(b.dataset.c, b.dataset.p);
  });
  function send(action, arg, extra) {
    return window.buddy.studyCmd(action, arg, extra).then((r) => { if (r && r.study) { view = r.study; paint(); } return r; }).catch(() => null);
  }
  const painters = [];   // one per feature below; each redraws its own part from `view`
  painters.push(paintHistory);
  function paint() { paintTimer(); paintStats(); painters.forEach(f => f()); }
  window.addEventListener('focus', () => window.buddy.getState().then((s) => { view = s.study; paint(); }).catch(() => {}));   // a new day may have begun while the window was in the background
  // ---- custom lengths: typed freely, put in range when the field is left (or Enter / Start is pressed) and remembered by main ----
  {
    const form = $('#stCustom'), fFocus = $('#stFocus'), fBreak = $('#stBreak'), CU = SV.CUSTOM;
    const now = () => (view && view.custom) || CU.def;
    const read = () => {
      const was = now(), c = { focus: SV.clampNumber(fFocus.value, CU.focus, was.focus), brk: SV.clampNumber(fBreak.value, CU.brk, was.brk) };
      fFocus.value = c.focus; fBreak.value = c.brk; return c;
    };
    form.addEventListener('change', () => send('custom', undefined, read()));
    form.addEventListener('submit', (e) => { e.preventDefault(); send('startCustom', undefined, read()); });
    painters.push(() => { const c = now(); if (document.activeElement !== fFocus) fFocus.value = c.focus; if (document.activeElement !== fBreak) fBreak.value = c.brk; });
  }
  // a light 1 s redraw only while the window is open, the timer is running and this section is on screen (main's tick does the rest)
  window.buddy.onStudy((s) => { view = { ...(view || {}), ...s }; if (root.parentElement.classList.contains('active')) paintTimer(); });
  window.buddy.onState((s) => { view = s.study; paint(); });
  window.buddy.getState().then((s) => { view = s.study; paint(); });
  // ---- badges: redrawn only when something changed ----
  {
    const ic = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
    const ICON = {
      blocks: ic('<path d="M12 6.500C9.500 4.800 6.500 4.500 3.500 5v13c3-.5 6-.2 8.500 1.500 2.500-1.700 5.500-2 8.500-1.500V5c-3-.5-6-.2-8.500 1.500zM12 6.500v13"/>'),
      streak: ic('<path d="M12 3c.5 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2 .8-3.500 2-4.500.2 1.500 1 2.300 2 2.500C10 9 10.500 6 12 3z"/>'),
      day: ic('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>'),
      goals: ic('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r=".8"/>'),
      buddies: ic('<path d="M12 20s-7.500-4.500-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"/>'),
    };
    let drawn = '';
    painters.push(() => {
      const b = view && view.badges, key = JSON.stringify(b || 0); if (!b || key === drawn) return; drawn = key;
      $('#stBdSum').textContent = b.done === b.of ? 'You have all ' + b.of + '. Amazing!' : b.done + ' of ' + b.of + ' earned. Each one pays its Sparks once.';
      $('#stBdList').innerHTML = b.list.map(x => { const u = x.unit ? ' ' + x.unit : '', pay = x.pay.toLocaleString() + ' Sparks';
        return '<li class="' + (x.done ? 'got' : '') + '"><span class="bd-ic">' + (ICON[x.kind] || '') + '</span><div class="bd-t"><b>' + esc(x.name) + '</b><span>' + esc(x.text) + '</span>' +
          (x.done ? '<small>' + TICK + 'Earned, +' + pay + '</small>' : '<div class="st-bar" aria-hidden="true"><i style="width:' + Math.round(x.now / x.need * 100) + '%"></i></div><small>' + x.now + ' of ' + x.need + u + ', pays ' + pay + '</small>') + '</div></li>'; }).join('');
    });
  }
  // ---- to-do list: same rules as the exams below. The top open task is the one shown under the timer. ----
  {
    const list = $('#stTdList'), form = $('#stTdForm'), name = $('#stTdName'), msg = $('#stTdMsg'); let drawn = '';
    const MSG = { full: 'The list is full. Finish or remove a task first.', gone: 'That task is no longer in the list.' };
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const items = () => (view && view.tasks && view.tasks.list) || [], bad = (r) => MSG[r && r.reason] || 'That did not work. Please try again.';
    function row(x, i) {
      const li = el('li', x.done ? 'past' : ''), lab = el('label', 'txt'), box = el('input'); box.type = 'checkbox'; box.checked = !!x.done; box.dataset.t = 'done'; box.dataset.id = x.id;
      lab.append(box, el('b', '', x.name)); li.append(lab);
      const b = (t, act) => { const n = el('button', 'btn sm', t); n.type = 'button'; n.dataset.t = act; n.dataset.id = x.id; n.setAttribute('aria-label', t + ': ' + x.name); return n; };
      if (!x.done) li.append(i ? b('Do first', 'top') : el('span', 'chip cool', 'Next up')); li.append(b('Remove', 'remove')); return li;
    }
    function draw() {
      const key = JSON.stringify(items()); if (key === drawn) return; drawn = key;
      const f = document.activeElement, was = list.contains(f) ? [f.dataset.t, f.dataset.id] : null, t = view.tasks;
      $('#stTdSum').textContent = t && t.list.length ? (t.open ? t.open + ' to do' : 'All done. Lovely!') + (t.done ? ', ' + t.done + ' finished today.' : '.') : 'What do you want to get done today?';
      list.replaceChildren(...items().map(row)); list.hidden = !items().length;
      if (was) { const n = list.querySelector('[data-t="' + was[0] + '"][data-id="' + was[1] + '"]') || list.querySelector('[data-id="' + was[1] + '"]'); if (n) n.focus(); }
    }
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const n = SV.taskName(name.value); if (!n) { name.focus(); msg.textContent = 'Write down what you want to do first.'; return; }
      const r = await send('taskAdd', undefined, { name: n }); if (r && r.ok) { name.value = ''; msg.textContent = ''; } else msg.textContent = bad(r); name.focus();
    });
    form.addEventListener('input', () => { msg.textContent = ''; });
    list.addEventListener('change', async (e) => { const b = e.target; if (b.dataset.t !== 'done') return; const r = await send('taskDone', b.dataset.id, { done: b.checked }); msg.textContent = r && r.ok ? '' : bad(r); });
    list.addEventListener('click', async (e) => {
      const b = e.target.closest && e.target.closest('button[data-t]'); if (!b) return; const id = b.dataset.id, i = items().findIndex(x => x.id === id);
      const r = await send(b.dataset.t === 'top' ? 'taskTop' : 'taskRemove', id); msg.textContent = r && r.ok ? '' : bad(r);
      if (b.dataset.t === 'remove') { const next = list.querySelectorAll('[data-t=remove]'); if (next.length) next[Math.min(i, next.length - 1)].focus(); else name.focus(); }
    });
    painters.push(draw);
  }
  // ---- exams: the list is redrawn only when it changed; one form adds and edits. Names are the user's text: textContent only, never HTML. ----
  {
    const list = $('#stExList'), form = $('#stExForm'), name = $('#stExName'), date = $('#stExDate'), save = $('#stExSave'), cancel = $('#stExCancel'), msg = $('#stExMsg');
    let editing = '', drawn = '', said = '';
    const MSG = { name: 'Give the exam a name first.', date: 'Pick a date for the exam.', past: 'That day is already over. Pick today or later.', full: 'The list is full. Remove an exam first.', gone: 'That exam is no longer in the list.' };
    const FULL = 'That is ' + SV.EXAM.max + ' exams, the most the list can hold.';
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const items = () => (view && view.exams && view.exams.list) || [];
    const full = () => !!(view && view.exams && view.exams.full);
    const tell = (t) => { said = t || ''; msg.textContent = said || (full() && !editing ? FULL : ''); };
    function mode(x) {   // x = the exam to edit, nothing = back to adding
      editing = x ? x.id : ''; name.value = x ? x.name : ''; date.value = x ? x.date : ''; mark();
      save.textContent = x ? 'Save' : 'Add exam'; form.setAttribute('aria-label', x ? 'Edit exam' : 'Add an exam'); cancel.hidden = !x; tell(''); drawn = ''; draw();
    }
    const mark = (bad) => { for (const f of [name, date]) { if (f === bad) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid'); } if (bad) bad.focus(); };
    function row(x) {
      const li = el('li', x.past ? 'past' : x.id === editing ? 'on' : ''), txt = el('div', 'txt'), b = (t, act) => { const n = el('button', 'btn sm', t); n.type = 'button'; n.dataset.x = act; n.dataset.id = x.id; n.setAttribute('aria-label', t + ' ' + x.name); return n; };
      txt.append(el('b', '', x.name), el('span', 'sub', x.day));
      li.append(txt, el('span', 'chip' + (x.past ? '' : x.days <= 1 ? ' gold' : x.days <= 14 ? ' cool' : ''), x.label), b('Edit', 'edit'), b('Remove', 'remove')); return li;
    }
    function draw() {
      const key = JSON.stringify([items(), editing]); if (key !== drawn) {
        drawn = key; const f = document.activeElement, was = list.contains(f) ? [f.dataset.x, f.dataset.id] : null;
        list.replaceChildren(...(items().length ? items().map(row) : [el('li', 'none', 'No exams yet. Add one and the countdown starts.')]));
        if (was) { const n = list.querySelector('[data-x="' + was[0] + '"][data-id="' + was[1] + '"]'); if (n) n.focus(); }
      }
      const off = full() && !editing; name.disabled = date.disabled = save.disabled = off;
      if (view && view.exams) date.min = view.exams.today; if (!said) tell('');
    }
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const x = { name: SV.examName(name.value), date: SV.examDate(date.value) };
      if (!x.name) { mark(name); return tell(MSG.name); } if (!x.date) { mark(date); return tell(MSG.date); }
      const was = editing, r = await send(was ? 'examEdit' : 'examAdd', was || undefined, x);
      if (r && r.ok) { mode(null); (full() ? list.querySelector('[data-x]') : name).focus(); return tell(was ? 'Saved.' : full() ? 'Added. ' + FULL : 'Added.'); }
      const why = r && r.reason; if (why === 'gone') mode(null); if (why === 'past') mark(date); tell(MSG[why] || 'That did not work. Please try again.');
    });
    form.addEventListener('input', () => { mark(); tell(''); });
    cancel.addEventListener('click', () => { mode(null); name.focus(); });
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editing) { mode(null); name.focus(); } });
    list.addEventListener('click', async (e) => {
      const b = e.target.closest && e.target.closest('[data-x]'); if (!b) return; const id = b.dataset.id, i = items().findIndex(x => x.id === id);
      if (b.dataset.x === 'edit') { if (i >= 0) { mode(items()[i]); name.focus(); } return; }
      if (editing === id) mode(null);
      await send('examRemove', id); tell('Removed.');
      const next = list.querySelectorAll('[data-x=remove]'); if (next.length) next[Math.min(i, next.length - 1)].focus(); else name.focus();   // keep the keyboard in the list
    });
    painters.push(draw);
  }
})();
