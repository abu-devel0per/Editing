/* Guest menu: browse, customise, order and track — from the table QR code. */
(() => {
  const $ = s => document.querySelector(s);
  const S = Store, esc = S.esc;
  const MINE = 'hearthfig:mine';

  let table = parseInt(new URLSearchParams(location.search).get('t'), 10);
  let cart = [];            // { key, id, sel: { groupId: [choiceId] }, qty, note }
  let mine = [];            // ids of orders placed from this phone
  let query = '';
  const diet = new Set();
  let menuSig = '';
  let lastStatus = {};
  let justPlaced = null;

  /* ---------- persistence ---------- */
  const cartKey = () => 'hearthfig:cart:' + table;
  function loadCart() { try { cart = JSON.parse(sessionStorage.getItem(cartKey())) || []; } catch (e) { cart = []; } }
  const saveCart = () => sessionStorage.setItem(cartKey(), JSON.stringify(cart));
  try { mine = JSON.parse(localStorage.getItem(MINE)) || []; } catch (e) { mine = []; }
  const saveMine = () => localStorage.setItem(MINE, JSON.stringify(mine));

  /* ---------- helpers ---------- */
  const money = n => S.money(n);
  const tagHtml = (tags, only) => tags.filter(t => !only || only.includes(t))
    .map(t => `<span class="tag ${TAGS[t].cls}">${TAGS[t].label}</span>`).join('');

  /* Work out price + readable choices for a cart line from the live menu */
  function resolve(line) {
    const it = S.item(line.id);
    if (!it) return null;
    let unit = it.price;
    const picks = [];
    it.opts.forEach(g => (line.sel[g.id] || []).forEach(cid => {
      const c = g.choices.find(x => x.id === cid);
      if (!c || cid === 'none') return;
      unit += c.price || 0;
      picks.push(g.type === 'many' ? '+ ' + c.name : c.name);
    }));
    return { it, unit, picks, qty: line.qty };
  }
  const missing = (it, sel) => it.opts.filter(g => g.required && !(sel[g.id] || []).length);
  const sameSel = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ---------- sheets ---------- */
  let openSheet = null, lastFocus = null;
  function open(id) {
    if (openSheet) close(true);
    lastFocus = document.activeElement;
    openSheet = document.getElementById(id);
    openSheet.classList.add('on');
    $('#scrim').classList.add('on');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      const b = openSheet && openSheet.querySelector('[data-close], button');
      b && b.focus({ preventScroll: true });
    }, 50);
  }
  function close(swap) {
    if (!openSheet) return;
    openSheet.classList.remove('on');
    openSheet = null;
    if (!swap) {
      $('#scrim').classList.remove('on');
      document.body.style.overflow = '';
      lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
    }
  }
  $('#scrim').addEventListener('click', () => close());
  document.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  /* ---------- menu ---------- */
  function card(it) {
    const price = it.price !== it.basePrice && it.price < it.basePrice
      ? `${money(it.price)}<s>${money(it.basePrice)}</s>` : money(it.price);
    return `<button class="card${it.soldOut ? ' out' : ''}" data-id="${it.id}" ${it.soldOut ? 'aria-disabled="true"' : ''}>
      <span class="txt">
        <span class="nm">${esc(it.name)}</span>
        <span class="ds">${esc(it.desc)}</span>
        <span class="row"><span class="price">${price}</span>${tagHtml(it.tags)}</span>
      </span>
      <span class="thumb">
        <img src="${it.img}" alt="" loading="lazy" width="128" height="128">
        ${it.soldOut ? '<span class="soldout">Sold out</span>' : ''}
        <span class="incart" data-incart="${it.id}" hidden></span>
        <span class="add" aria-hidden="true">+</span>
      </span>
    </button>`;
  }
  function pickCard(it) {
    const t = it.tags.includes('chef') ? 'chef' : it.tags.includes('new') ? 'new' : 'popular';
    return `<button class="pick" data-id="${it.id}">
      <img src="${it.img}" alt="" loading="lazy" width="250" height="150">
      ${tagHtml([t])}
      <span class="add" aria-hidden="true">+</span>
      <span class="pk"><span class="nm">${esc(it.name)}</span><span class="price">${money(it.price)}</span></span>
    </button>`;
  }

  function renderMenu() {
    const items = S.items();
    const q = query.trim().toLowerCase();
    const filtering = !!q || diet.size > 0;
    const catName = id => MENU.categories.find(c => c.id === id).name;
    const match = it => (!q || [it.name, it.desc, catName(it.cat), ...it.tags.map(t => TAGS[t].label)].join(' ').toLowerCase().includes(q))
      && [...diet].every(d => it.tags.includes(d));

    let html = '';
    const secs = [];
    if (!filtering) {
      const picks = items.filter(i => !i.soldOut && (i.tags.includes('chef') || i.tags.includes('new'))).concat(
        items.filter(i => !i.soldOut && i.tags.includes('popular') && !i.tags.includes('chef') && !i.tags.includes('new'))).slice(0, 8);
      html += `<section class="sec" id="sec-picks"><h2>Chef’s picks</h2><div class="picks">${picks.map(pickCard).join('')}</div></section>`;
      secs.push({ id: 'picks', name: 'Picks' });
    }
    MENU.categories.forEach(c => {
      const list = items.filter(i => i.cat === c.id && match(i));
      if (!list.length) return;
      // available dishes first
      list.sort((a, b) => a.soldOut - b.soldOut);
      html += `<section class="sec" id="sec-${c.id}"><h2>${esc(c.name)} <small>${list.length}</small></h2><div class="grid">${list.map(card).join('')}</div></section>`;
      secs.push(c);
    });
    $('#menu').innerHTML = html;
    $('#empty').hidden = secs.some(s => s.id !== 'picks');
    $('#chipsIn').innerHTML = secs.map(s => `<a class="chip" href="#sec-${s.id}" data-sec="${s.id}">${esc(s.name)}</a>`).join('');
    spy();
    renderInCart();
  }

  /* highlight the chip of the section being read */
  let io;
  function spy() {
    io && io.disconnect();
    const chips = [...document.querySelectorAll('.chip')];
    if (!chips.length) return;
    chips[0].classList.add('on');
    io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        const id = en.target.id.slice(4);
        chips.forEach(c => c.classList.toggle('on', c.dataset.sec === id));
        const on = chips.find(c => c.dataset.sec === id);
        if (on) {
          const row = $('#chipsIn');
          row.scrollTo({ left: on.offsetLeft - row.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' });
        }
      });
    }, { rootMargin: '-130px 0px -65% 0px' });
    document.querySelectorAll('.sec').forEach(s => io.observe(s));
  }

  $('#q').addEventListener('input', e => { query = e.target.value; renderMenu(); });
  document.querySelectorAll('.dchip').forEach(b => b.addEventListener('click', () => {
    const d = b.dataset.diet;
    diet.has(d) ? diet.delete(d) : diet.add(d);
    b.setAttribute('aria-pressed', diet.has(d));
    renderMenu();
  }));

  $('#menu').addEventListener('click', e => {
    const c = e.target.closest('[data-id]');
    if (!c) return;
    const it = S.item(c.dataset.id);
    if (it.soldOut) return toast('Sorry — ' + it.name + ' is sold out right now');
    // tap "+" on a dish with no required choices → add straight away
    if (e.target.closest('.add') && !missing(it, {}).length) {
      addLine({ id: it.id, sel: defaultSel(it), qty: 1, note: '' });
      toast('Added ' + it.name);
      return;
    }
    openItem(it.id);
  });

  /* ---------- item sheet ---------- */
  let cur = null;
  function defaultSel(it) {
    const sel = {};
    it.opts.forEach(g => { if (g.type === 'one' && !g.required && g.choices.some(c => c.id === 'none')) sel[g.id] = ['none']; });
    return sel;
  }

  function openItem(id, editKey) {
    const it = S.item(id);
    const ex = editKey && cart.find(l => l.key === editKey);
    cur = { id, editKey, sel: ex ? JSON.parse(JSON.stringify(ex.sel)) : defaultSel(it), qty: ex ? ex.qty : 1, note: ex ? ex.note : '' };
    $('#isImg').src = it.img;
    $('#isName').textContent = it.name;
    $('#isTags').innerHTML = tagHtml(it.tags);
    $('#isDesc').textContent = it.desc;
    $('#isNote').value = cur.note;
    $('#isOpts').innerHTML = it.opts.map(g => {
      const chosen = cur.sel[g.id] || [];
      const lbl = g.required ? 'Required' : g.max ? `Optional · up to ${g.max}` : 'Optional';
      return `<div class="og" data-g="${g.id}">
        <div class="og-head"><b>${esc(g.name)}</b><small class="${g.required ? 'req' : ''}">${lbl}</small></div>
        ${g.choices.map(c => `<label class="choice">
          <input type="${g.type === 'one' ? 'radio' : 'checkbox'}" name="g-${g.id}" value="${c.id}" ${chosen.includes(c.id) ? 'checked' : ''}>
          <span class="box"></span><span>${esc(c.name)}</span>
          <span class="cp">${c.price ? '+' + money(c.price) : ''}</span></label>`).join('')}
      </div>`;
    }).join('');
    $('#itemSheet .sheet-scroll').scrollTop = 0;
    syncItem();
    open('itemSheet');
  }

  function syncItem() {
    const it = S.item(cur.id);
    it.opts.forEach(g => {
      const box = document.querySelector(`.og[data-g="${g.id}"]`);
      const n = (cur.sel[g.id] || []).length;
      if (g.required) box.querySelector('small').classList.toggle('ok', n > 0);
      if (g.type === 'many' && g.max) box.querySelectorAll('input').forEach(i => { i.disabled = !i.checked && n >= g.max; });
    });
    const r = resolve(cur);
    $('#isQty').textContent = cur.qty;
    $('#isMinus').disabled = cur.qty <= 1;
    $('#isAdd').textContent = `${cur.editKey ? 'Update' : 'Add'} · ${money(r.unit * cur.qty)}`;
  }

  $('#isOpts').addEventListener('change', e => {
    const g = e.target.closest('.og').dataset.g;
    cur.sel[g] = [...document.querySelectorAll(`.og[data-g="${g}"] input:checked`)].map(i => i.value);
    e.target.closest('.og').classList.remove('miss');
    syncItem();
  });
  $('#isMinus').addEventListener('click', () => { cur.qty = Math.max(1, cur.qty - 1); syncItem(); });
  $('#isPlus').addEventListener('click', () => { cur.qty = Math.min(20, cur.qty + 1); syncItem(); });
  $('#isNote').addEventListener('input', e => { cur.note = e.target.value.trim(); });

  $('#isAdd').addEventListener('click', () => {
    const it = S.item(cur.id);
    const miss = missing(it, cur.sel);
    if (miss.length) {
      const box = document.querySelector(`.og[data-g="${miss[0].id}"]`);
      box.classList.remove('miss'); void box.offsetWidth; box.classList.add('miss');
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast('Please choose: ' + miss[0].name.replace(/\?$/, ''));
      return;
    }
    if (cur.editKey) {
      const l = cart.find(x => x.key === cur.editKey);
      Object.assign(l, { sel: cur.sel, qty: cur.qty, note: cur.note });
      saveCart(); renderCart(); renderInCart();
      open('cartSheet');
      return;
    }
    addLine({ id: cur.id, sel: cur.sel, qty: cur.qty, note: cur.note });
    close();
    toast(`Added ${cur.qty > 1 ? cur.qty + ' × ' : ''}${it.name}`);
  });

  /* ---------- cart ---------- */
  function addLine(line) {
    const same = cart.find(l => l.id === line.id && sameSel(l.sel, line.sel) && l.note === line.note);
    if (same) same.qty = Math.min(20, same.qty + line.qty);
    else cart.push({ key: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ...line });
    saveCart();
    renderCart();
    renderInCart();
    const bar = $('#cartbar');
    bar.classList.remove('bump'); void bar.offsetWidth; bar.classList.add('bump');
  }

  function renderInCart() {
    const counts = {};
    cart.forEach(l => { counts[l.id] = (counts[l.id] || 0) + l.qty; });
    document.querySelectorAll('[data-incart]').forEach(el => {
      const n = counts[el.dataset.incart];
      el.hidden = !n;
      el.textContent = n ? n + ' in order' : '';
    });
  }

  function renderCart() {
    const rs = cart.map(l => ({ l, r: resolve(l) })).filter(x => x.r);
    const t = S.totals(rs.map(x => ({ unit: x.r.unit, qty: x.l.qty })));
    const bar = $('#cartbar');
    bar.hidden = !cart.length;
    $('#cartCount').textContent = t.count;
    $('#cartTotal').textContent = money(t.sub);

    $('#cartTitle').textContent = `Your order · Table ${table}`;
    if (!cart.length) {
      $('#cartLines').innerHTML = '<li class="hint">Your order is empty. Add something tasty from the menu.</li>';
    } else {
      $('#cartLines').innerHTML = rs.map(({ l, r }) => `<li class="line${r.it.soldOut ? ' bad' : ''}" data-key="${l.key}">
        <img src="${r.it.img}" alt="">
        <div><b>${esc(r.it.name)}</b>
          ${r.picks.length ? `<div class="picks-txt">${esc(r.picks.join(' · '))}</div>` : ''}
          ${l.note ? `<div class="ln-note">“${esc(l.note)}”</div>` : ''}
          ${r.it.soldOut ? '<div class="warn">Just sold out — please remove</div>' : `<button class="edit" data-edit>Edit</button>`}
        </div>
        <div class="right"><b>${money(r.unit * l.qty)}</b>
          <div class="stepper"><button data-dec aria-label="One less">${l.qty === 1 ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>' : '−'}</button><output>${l.qty}</output><button data-inc aria-label="One more" ${r.it.soldOut ? 'disabled' : ''}>+</button></div>
        </div></li>`).join('');
    }
    const s = S.get().settings;
    $('#cartSums').innerHTML = `<dt>Subtotal</dt><dd>${money(t.sub)}</dd>`
      + (s.service ? `<dt>Service (${s.service}%)</dt><dd>${money(t.service)}</dd>` : '')
      + (s.tax ? `<dt>Tax (${s.tax}%)</dt><dd>${money(t.tax)}</dd>` : '')
      + `<dt class="tot">Total</dt><dd class="tot">${money(t.total)}</dd>`;
    const blocked = rs.some(x => x.r.it.soldOut);
    $('#placeBtn').disabled = !cart.length || blocked;
    $('#placeBtn').textContent = cart.length ? `Send order to kitchen · ${money(t.total)}` : 'Send order to kitchen';
  }

  $('#cartLines').addEventListener('click', e => {
    const li = e.target.closest('.line');
    if (!li) return;
    const l = cart.find(x => x.key === li.dataset.key);
    if (e.target.closest('[data-inc]')) l.qty = Math.min(20, l.qty + 1);
    else if (e.target.closest('[data-dec]')) { l.qty -= 1; if (!l.qty) cart = cart.filter(x => x !== l); }
    else if (e.target.closest('[data-edit]')) return openItem(l.id, l.key);
    else return;
    saveCart(); renderCart(); renderInCart();
    if (!cart.length) close();
  });

  $('#cartOpen').addEventListener('click', () => { renderCart(); open('cartSheet'); });

  $('#placeBtn').addEventListener('click', async () => {
    const btn = $('#placeBtn');
    const lines = cart.map(l => {
      const r = resolve(l);
      return { id: l.id, name: r.it.name, qty: l.qty, unit: r.unit, picks: r.picks, note: l.note };
    });
    btn.disabled = true;
    btn.textContent = 'Sending…';
    let order;
    try {
      order = await S.placeOrder(table, lines, $('#orderNote').value.trim());
    } catch (e) {
      toast('Couldn’t send your order — check your connection and try again');
      renderCart();
      return;
    }
    mine.push(order.id); saveMine();
    lastStatus[order.id] = 'new';
    cart = []; saveCart(); $('#orderNote').value = '';
    renderCart(); renderInCart();
    justPlaced = order.id;
    renderTrack();
    open('trackSheet');
  });

  /* ---------- tracking ---------- */
  const LABELS = { new: 'Sent', preparing: 'Cooking', ready: 'Ready', served: 'Served' };
  function myOrders() {
    return S.get().orders.filter(o => mine.includes(o.id) && o.table === table).sort((a, b) => b.created - a.created);
  }

  function renderTrack() {
    const orders = myOrders();
    const body = $('#trackBody');
    if (!orders.length) {
      body.innerHTML = '<p class="hint">You haven’t ordered yet. Pick something from the menu and it will show up here.</p>';
    } else {
      body.innerHTML = (justPlaced ? `<div class="confirm"><div class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
        <h3>Order sent to the kitchen</h3><p>We’ll bring it to table ${table}. You can keep this page open to follow along.</p></div>` : '')
        + orders.map(o => {
          const i = S.STATUSES.indexOf(o.status);
          const eta = S.eta(o);
          const head = {
            new: ['Waiting for the kitchen', `Usually about ${eta} min`],
            preparing: [`About ${eta} min`, 'The kitchen is preparing your food'],
            ready: ['Ready!', 'A waiter is bringing it to your table now'],
            served: ['Enjoy your meal', 'Served at ' + S.clock(o.times.served || o.created)]
          }[o.status];
          return `<div class="tcard${o.id === justPlaced ? ' fresh' : ''}">
            <div class="thead"><div><b>Order #${o.no}</b><small>Placed ${S.clock(o.created)} · ${S.ago(o.created)}</small></div><span class="st ${o.status}">${LABELS[o.status]}</span></div>
            <p class="big-eta">${head[0]}<small>${head[1]}</small></p>
            <div class="steps">${S.STATUSES.map((s, j) => `<i class="${j < i || o.status === 'served' ? 'done' : j === i ? (o.status === 'ready' ? 'done' : 'now') : ''}"></i>`).join('')}</div>
            <div class="steps-lbl">${S.STATUSES.map((s, j) => `<span class="${j <= i ? 'on' : ''}">${LABELS[s]}</span>`).join('')}</div>
            <ul class="titems">${o.lines.map(l => `<li><span>${l.qty} × ${esc(l.name)}${l.picks.length ? ' <small>(' + esc(l.picks.join(', ')) + ')</small>' : ''}</span><b>${money(l.unit * l.qty)}</b></li>`).join('')}</ul>
          </div>`;
        }).join('')
        + `<div class="bill-total"><span>Running bill · table ${table}</span><span>${money(orders.reduce((a, o) => a + o.total, 0))}</span></div>`;
    }
    const billSent = S.get().calls.some(c => c.table === table && c.type === 'bill');
    $('#billBtn').textContent = billSent ? 'Bill requested ✓' : 'Ask for the bill';
    $('#billBtn').disabled = billSent || !orders.length;
  }

  function renderOrdersBtn() {
    const orders = myOrders();
    const active = orders.filter(o => o.status !== 'served');
    $('#ordersBtn').hidden = !orders.length;
    const b = $('#ordersBadge');
    b.textContent = active.length || '✓';
    b.classList.toggle('ready', active.some(o => o.status === 'ready'));
  }

  $('#ordersBtn').addEventListener('click', () => { justPlaced = null; renderTrack(); open('trackSheet'); });
  $('#moreBtn').addEventListener('click', () => { justPlaced = null; close(); });
  $('#billBtn').addEventListener('click', () => {
    S.call(table, 'bill').catch(() => toast('Couldn’t reach the staff — please wave to a waiter'));
    toast('Bill requested — we’ll be right over');
  });

  /* notify when the kitchen moves an order along */
  function watchStatus() {
    myOrders().forEach(o => {
      const prev = lastStatus[o.id];
      if (prev && prev !== o.status) {
        if (o.status === 'preparing') toast(`The kitchen started order #${o.no}`);
        if (o.status === 'ready') { toast(`Order #${o.no} is ready — coming to your table`); navigator.vibrate && navigator.vibrate([120, 60, 120]); }
      }
      lastStatus[o.id] = o.status;
    });
  }

  /* ---------- service ---------- */
  const SVC_DONE = { waiter: 'A waiter is on the way', water: 'Coming right up', bill: 'We’ll bring the bill' };
  function renderService() {
    const calls = S.get().calls.filter(c => c.table === table);
    document.querySelectorAll('[data-call]').forEach(b => {
      const sent = calls.some(c => c.type === b.dataset.call);
      b.classList.toggle('sent', sent);
      const small = b.querySelector('small');
      if (!small.dataset.orig) small.dataset.orig = small.innerHTML;
      small.innerHTML = sent ? '✓ Sent · ' + SVC_DONE[b.dataset.call] : small.dataset.orig;
    });
  }
  $('#serviceBtn').addEventListener('click', () => { renderService(); open('serviceSheet'); });
  $('#svcList').addEventListener('click', e => {
    const b = e.target.closest('[data-call]');
    if (!b || b.classList.contains('sent')) return;
    S.call(table, b.dataset.call).catch(() => toast('Couldn’t reach the staff — please wave to a waiter'));
    toast(SVC_DONE[b.dataset.call]);
  });

  /* ---------- table ---------- */
  function setTable(n) {
    table = n;
    const u = new URL(location.href);
    u.searchParams.set('t', n);
    history.replaceState(null, '', u);
    $('#tNo').textContent = $('#tNo2').textContent = n;
    document.querySelectorAll('.tn').forEach(el => { el.textContent = n; });
    $('#picker').hidden = true;
    loadCart();
    lastStatus = {};
    myOrders().forEach(o => { lastStatus[o.id] = o.status; });
    renderAll();
  }
  function showPicker() {
    const n = S.get().settings.tables;
    $('#tables').innerHTML = Array.from({ length: n }, (_, i) => `<button class="${i + 1 === table ? 'cur' : ''}" data-t="${i + 1}">${i + 1}</button>`).join('');
    $('#picker').hidden = false;
  }
  $('#tables').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) setTable(+b.dataset.t); });
  $('#changeTable').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); showPicker(); });
  $('#brandLink').addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ---------- render ---------- */
  function renderAll() {
    const st = S.get();
    $('#rName').textContent = st.settings.name;
    document.title = 'Menu — ' + st.settings.name;
    const sig = JSON.stringify(st.overrides) + st.settings.currency;
    if (sig !== menuSig) { menuSig = sig; renderMenu(); }
    renderCart();
    renderOrdersBtn();
    watchStatus();
    if (openSheet && openSheet.id === 'trackSheet') renderTrack();
    if (openSheet && openSheet.id === 'serviceSheet') renderService();
  }

  const h = new Date().getHours();
  $('#hello').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';

  S.on(renderAll);
  setInterval(() => { if (openSheet && openSheet.id === 'trackSheet') renderTrack(); }, 20000);

  function start() {
    if (table >= 1 && table <= S.get().settings.tables) setTable(table);
    else { table = NaN; renderAll(); showPicker(); }
  }
  // live mode: wait for the first sync so the table count and menu changes are known
  if (S.live) S.ready.then(start, start); else start();
})();
