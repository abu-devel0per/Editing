/* Kitchen display: live tickets from the tables, moved along with one tap. */
(() => {
  const $ = s => document.querySelector(s);
  const S = Store, esc = S.esc;
  const DONE_KEY = 'hearthfig:kds-done';
  let done = {};
  try { done = JSON.parse(sessionStorage.getItem(DONE_KEY)) || {}; } catch (e) { done = {}; }

  let known = null;      // order ids already on screen (null until first render)
  let knownCalls = null;
  const fresh = new Set();

  /* ---------- chime (always on) ---------- */
  let ctx = null;
  const unlock = () => { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch (e) { /* no audio */ } };
  addEventListener('pointerdown', unlock, { passive: true });
  addEventListener('keydown', unlock);
  function beep(kind) {
    try {
      if (!ctx) return;
      const notes = kind === 'call' ? [660, 660] : [880, 1175];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        const t = ctx.currentTime + i * 0.18;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g).connect(ctx.destination);
        o.start(t); o.stop(t + 0.17);
      });
    } catch (e) { /* audio not available */ }
  }

  /* ---------- who is signed in ---------- */
  const ROLE_E = { Cook: '👨‍🍳', Server: '🧑‍🍽️', Cashier: '💳', Manager: '🧑‍💼', Helper: '🧽', Owner: '👑' };
  function renderMe() {
    const a = S.session();
    $('#dashLink').hidden = !(a && a.access === 'owner');
    if (!a) { $('#meName').textContent = 'Signed out'; $('#meRole').textContent = ''; $('#meAv').textContent = '?'; return; }
    $('#meAv').textContent = S.initial(a.name);
    $('#meName').textContent = a.name;
    $('#meRole').textContent = (ROLE_E[a.role] || '') + ' ' + a.role;
    $('#meSince').textContent = a.since ? `On shift since ${S.clock(a.since)}` : '';
  }
  $('#meBtn').addEventListener('click', e => {
    e.stopPropagation();
    const m = $('#meMenu'); m.hidden = !m.hidden;
    $('#meBtn').setAttribute('aria-expanded', !m.hidden);
  });
  document.addEventListener('click', e => { if (!e.target.closest('.kme')) { $('#meMenu').hidden = true; $('#meBtn').setAttribute('aria-expanded', 'false'); } });
  $('#logoutBtn').addEventListener('click', async () => {
    $('#logoutBtn').disabled = true;
    try { await S.logout(); } catch (e) { /* offline: still sign out here */ }
    location.reload();
  });

  /* ---------- timers ---------- */
  const mmss = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  function timerState(o) {
    const now = Date.now();
    if (o.status === 'ready') {
      const m = (now - o.times.ready) / 60000;
      return { ms: now - o.times.ready, cls: m > 5 ? 'late' : m > 3 ? 'warn' : '' };
    }
    const m = (now - o.created) / 60000;
    return { ms: now - o.created, cls: m > 15 ? 'late' : m > 10 ? 'warn' : '' };
  }
  function tick() {
    $('#clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    document.querySelectorAll('.ticket').forEach(t => {
      const o = S.get().orders.find(x => x.id === t.dataset.id);
      if (!o) return;
      const ts = timerState(o);
      const el = t.querySelector('.t-time');
      el.textContent = mmss(ts.ms);
      el.className = 't-time ' + ts.cls;
    });
  }

  /* ---------- render ---------- */
  const ACTION = { new: 'Start cooking', preparing: 'Mark ready', ready: 'Served' };
  const actionFor = o => o.kind === 'takeaway' && o.status === 'ready' ? 'Picked up' : o.kind === 'takeaway' && o.status === 'preparing' ? 'Packed & ready' : ACTION[o.status];
  const CALLS = { waiter: '🙋 Calling a waiter', water: '💧 Water / cutlery', bill: '🧾 Wants the bill' };

  function ticket(o) {
    const d = done[o.id] || [];
    const ts = timerState(o);
    const head = o.kind === 'takeaway'
      ? `<span class="t-parcel">🛍️ Parcel</span><span class="t-name">${esc(o.customer)}</span>`
      : `<span class="t-label">Table</span><span class="t-table">${o.table}</span>`;
    return `<article class="ticket ${o.status} ${o.kind}${fresh.has(o.id) ? ' fresh' : ''}" data-id="${o.id}">
      <div class="t-head"><div class="t-who">${head}</div>
        <span class="t-time ${ts.cls}" title="${o.status === 'ready' ? 'Waiting to be served' : 'Since ordered'}">${mmss(ts.ms)}</span>
        <span class="t-no">Order #${o.no} · ${S.clock(o.created)}</span></div>
      <ul class="t-items">${o.lines.map((l, i) => `<li class="${d.includes(i) ? 'done' : ''}" data-i="${i}" title="Tap to tick off">
        <span class="q">${l.qty}×</span>
        <span><span class="n">${esc(l.name)}</span>${l.picks.length ? `<span class="p">${esc(l.picks.join(' · '))}</span>` : ''}${l.note ? `<span class="lnote">${esc(l.note)}</span>` : ''}</span>
      </li>`).join('')}</ul>
      ${o.note ? `<div class="t-note">📝 ${esc(o.note)}</div>` : ''}
      ${o.source === 'staff' ? '<div class="t-src">🧑‍🍳 Placed by staff</div>' : ''}
      <div class="t-foot">
        ${o.status !== 'new' ? '<button class="t-back" data-back aria-label="Move back a step" title="Move back a step"><svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>' : ''}
        <button class="t-go" data-go>${actionFor(o)}</button>
      </div>
    </article>`;
  }

  function render() {
    const st = S.get();
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const today = st.orders.filter(o => o.created >= midnight);
    const live = st.orders.filter(o => o.status !== 'served');

    // detect new arrivals (skip the first paint)
    if (known) {
      const arrived = live.filter(o => o.status === 'new' && !known.has(o.id));
      arrived.forEach(o => { fresh.add(o.id); setTimeout(() => fresh.delete(o.id), 4000); });
      if (arrived.length) { beep(); toast(`🔔 New order · ${S.where(arrived[arrived.length - 1])}`); }
    }
    known = new Set(st.orders.map(o => o.id));

    ['new', 'preparing', 'ready'].forEach(s => {
      const list = live.filter(o => o.status === s).sort((a, b) => a.created - b.created);
      $('#n-' + s).textContent = list.length;
      $('#c-' + s).innerHTML = list.length ? list.map(ticket).join('')
        : `<p class="none">${{ new: 'No new orders — all caught up', preparing: 'Nothing cooking right now', ready: 'Nothing waiting at the pass' }[s]}</p>`;
    });

    // waiter calls
    if (knownCalls && st.calls.some(c => !knownCalls.has(c.id))) beep('call');
    knownCalls = new Set(st.calls.map(c => c.id));
    $('#calls').innerHTML = st.calls.slice().sort((a, b) => a.at - b.at).map(c => `<div class="call ${c.type}">
      <span class="bell"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg></span>
      <div><b>Table ${c.table} · ${CALLS[c.type]}</b><small>${S.ago(c.at)}</small></div>
      <button data-call="${c.id}">Done</button></div>`).join('');

    // stats
    const timed = today.filter(o => o.times.preparing && o.times.ready);
    const avg = timed.length ? Math.round(timed.reduce((a, o) => a + (o.times.ready - o.created), 0) / timed.length / 60000) : null;
    const late = live.filter(o => timerState(o).cls === 'late').length;
    $('#kstats').innerHTML = `<span class="kstat"><b>${live.length}</b> open</span>`
      + `<span class="kstat"><b>${avg != null ? avg + ' min' : '—'}</b> avg time</span>`
      + `<span class="kstat${late ? ' warn' : ''}"><b>${late}</b> late</span>`;

    const served = today.filter(o => o.status === 'served').sort((a, b) => (b.times.served || 0) - (a.times.served || 0));
    $('#servedInfo').textContent = `✅ ${served.length} served today`;
  }

  /* ---------- status tabs (one column at a time on phones) ---------- */
  document.querySelectorAll('.ktabs [data-col]').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.ktabs [data-col]').forEach(x => x.setAttribute('aria-selected', x === b));
    $('#board').dataset.show = b.dataset.col;
    if (matchMedia('(min-width: 1000px)').matches) document.querySelector(`.col[data-col="${b.dataset.col}"]`).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }));

  /* ---------- actions ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('.ticket');
    if (t) {
      const id = t.dataset.id;
      const o = S.get().orders.find(x => x.id === id);
      if (e.target.closest('[data-go]')) return S.advance(id).catch(fail);
      if (e.target.closest('[data-back]')) return S.setStatus(id, S.STATUSES[S.STATUSES.indexOf(o.status) - 1]).catch(fail);
      const li = e.target.closest('li[data-i]');
      if (li) {
        const i = +li.dataset.i;
        const d = done[id] = done[id] || [];
        d.includes(i) ? d.splice(d.indexOf(i), 1) : d.push(i);
        li.classList.toggle('done');
        sessionStorage.setItem(DONE_KEY, JSON.stringify(done));
      }
      return;
    }
    const c = e.target.closest('[data-call]');
    if (c) S.clearCall(c.dataset.call).catch(fail);
  });

  /* + : staff places an order for a guest without a phone */
  $('#newBtn').addEventListener('click', () => StaffOrder.open({ toast }));

  /* order history, for disputes */
  let hist = null, histPanel = null;
  function openHistory() {
    if (!histPanel) {
      histPanel = Panel.make({ title: '🕘 Order history', sub: 'Every order, with times and details', wide: true });
      hist = HistoryView.mount(histPanel.body, { recall: true, toast });
    }
    histPanel.open();
    hist.refresh();
  }
  $('#histBtn').addEventListener('click', openHistory);
  $('#histLink').addEventListener('click', openHistory);

  const fail = () => toast('Couldn’t save that — check the connection');
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }

  S.on(() => { render(); renderMe(); });
  render();
  renderMe();
  S.requireStaff('kitchen').then(() => { renderMe(); unlock(); });
  tick();
  setInterval(tick, 1000);
  setInterval(render, 30000); // refresh "x min ago" labels and stats
})();
