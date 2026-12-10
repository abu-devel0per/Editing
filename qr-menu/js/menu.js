/* Guest menu: choose dine-in (table) or parcel, browse, order, follow it live. */
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const S = Store, esc = S.esc;
  const MODE_KEY = 'hearthfig:mode', CART_KEY = 'hearthfig:cart', MINE_KEY = 'hearthfig:mine';
  const params = new URLSearchParams(location.search);
  const qrTable = parseInt(params.get('t'), 10) || null;      // table printed on the QR card
  const wantParcel = params.get('mode') === 'parcel';         // counter / takeaway QR

  const ICON = {
    dine: '<svg viewBox="0 0 24 24"><path d="M4 10h16M6 10v9M18 10v9M7 6h10l3 4H4z"/></svg>',
    takeaway: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>'
  };

  let mode = null;   // { kind: 'dine'|'takeaway', table, name, phone }
  let cart = [];     // { key, id, sel: { group: [choice] }, qty, note }
  let mine = [];     // ids of orders placed from this phone
  let query = '';
  let menuSig = '';
  let lastStatus = {};
  let justPlaced = null;

  const read = (store, k, d) => { try { return JSON.parse(store.getItem(k)) ?? d; } catch (e) { return d; } };
  mode = read(sessionStorage, MODE_KEY, null);
  cart = read(sessionStorage, CART_KEY, []);
  mine = read(localStorage, MINE_KEY, []);
  const saveMode = () => sessionStorage.setItem(MODE_KEY, JSON.stringify(mode));
  const saveCart = () => sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
  const saveMine = () => localStorage.setItem(MINE_KEY, JSON.stringify(mine.slice(-40)));

  const money = n => S.money(n);
  const tables = () => S.get().settings.tables;
  const validTable = n => n >= 1 && n <= tables();

  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ============ start flow ============ */
  let stack = [];          // previous steps, for Back
  let changing = false;    // opened from the "Ordering for" bar

  function step(name, push = true) {
    const cur = $('.step.on');
    if (push && cur) stack.push(cur.dataset.step);
    $$('.step').forEach(s => s.classList.toggle('on', s.dataset.step === name));
    $$('.step .back').forEach(b => { b.hidden = !stack.length && !changing; });
    if (name === 'tables') renderTables($('#tables'), mode && mode.kind === 'dine' ? mode.table : qrTable);
    if (name === 'parcel') {
      $('#pName').value = (mode && mode.name) || '';
      $('#pPhone').value = (mode && mode.phone) || '';
      setTimeout(() => $('#pName').focus(), 350);
    }
    $('#start').scrollTop = 0;
  }

  function openStart(first) {
    stack = [];
    $('#start').classList.remove('gone');
    document.body.style.overflow = 'hidden';
    step(first, false);
  }

  function finish(next, msg) {
    mode = next;
    saveMode();
    changing = false;
    $('#start').classList.add('gone');
    document.body.style.overflow = '';
    renderFor();
    renderAll(true);
    if (msg) toast(msg);
  }

  function renderTables(el, current) {
    el.innerHTML = Array.from({ length: tables() }, (_, i) =>
      `<button type="button" data-t="${i + 1}" class="${i + 1 === current ? 'cur' : ''}" aria-label="Table ${i + 1}">${i + 1}</button>`).join('');
  }

  $('#start').addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    const t = e.target.closest('[data-t]');
    if (t) return finish({ kind: 'dine', table: +t.dataset.t }, `Ordering for Table ${t.dataset.t}`);
    if (!go) return;
    const g = go.dataset.go;
    if (g === 'back') {
      if (stack.length) step(stack.pop(), false);
      else if (changing) { changing = false; $('#start').classList.add('gone'); document.body.style.overflow = ''; }
      return;
    }
    if (g === 'dine-confirm') return finish({ kind: 'dine', table: qrTable }, `Ordering for Table ${qrTable}`);
    step(g);
  });

  $('#parcelForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#pName').value.trim();
    if (!name) {
      const f = $('#pName').closest('.field');
      f.classList.add('bad');
      $('#pName').focus();
      return toast('Please add your name so we can call you');
    }
    finish({ kind: 'takeaway', name, phone: $('#pPhone').value.trim() }, `Parcel order for ${name}`);
  });
  $('#pName').addEventListener('input', e => e.target.closest('.field').classList.remove('bad'));

  $('#forBar').addEventListener('click', () => {
    changing = true;
    openStart(qrTable && validTable(qrTable) ? 'qr' : 'how');
  });

  /* ============ "ordering for" bar ============ */
  function renderFor() {
    if (!mode) return;
    const parcel = mode.kind === 'takeaway';
    $('#forIc').innerHTML = ICON[mode.kind];
    $('#forSmall').textContent = parcel ? 'Parcel · collect at counter' : 'Dine in · ordering for';
    $('#forBig').textContent = parcel ? mode.name : `Table ${mode.table}`;
    $('#helpBtn').hidden = parcel;
  }

  /* ============ menu ============ */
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
    return { it, unit, picks };
  }
  const missing = (it, sel) => it.opts.filter(g => g.required && !(sel[g.id] || []).length);
  const hasChoices = it => it.opts.length > 0;
  function defaultSel(it) {
    const sel = {};
    it.opts.forEach(g => { if (g.type === 'one' && !g.required && g.choices.some(c => c.id === 'none')) sel[g.id] = ['none']; });
    return sel;
  }
  const simpleLine = id => cart.find(l => l.id === id && !l.note && JSON.stringify(l.sel) === '{}');
  const qtyOf = id => cart.filter(l => l.id === id).reduce((a, l) => a + l.qty, 0);

  function flag(it) {
    if (it.tags.includes('chef')) return '<span class="flag sig">Signature</span>';
    if (it.tags.includes('new')) return '<span class="flag sig">New</span>';
    if (it.tags.includes('popular')) return '<span class="flag">Popular</span>';
    if (it.tags.includes('spicy')) return '<span class="flag">Spicy</span>';
    return '';
  }

  function addBtn(it) {
    if (it.soldOut) return '<span class="add" aria-hidden="true">Sold out</span>';
    const n = qtyOf(it.id);
    if (!n) return '<span class="add" aria-hidden="true">Add</span>';
    if (!hasChoices(it) && simpleLine(it.id)) {
      return `<span class="add in"><span class="mini"><span data-d="-1" role="button" aria-label="One less ${esc(it.name)}">−</span><b>${n}</b><span data-d="1" role="button" aria-label="One more ${esc(it.name)}">+</span></span></span>`;
    }
    return `<span class="add in" aria-hidden="true">${n} added</span>`;
  }

  function row(it) {
    const price = it.price < it.basePrice ? `${money(it.price)}<s>${money(it.basePrice)}</s>` : money(it.price);
    return `<div class="item${it.soldOut ? ' out' : ''}" data-id="${it.id}" role="button" tabindex="0" aria-label="${esc(it.name)}, ${money(it.price)}${it.soldOut ? ', sold out' : ''}">
      <div>
        <div class="nm">${it.tags.includes('veg') ? '<i class="veg" title="Vegetarian"></i>' : ''}${esc(it.name)}</div>
        <div class="ds">${esc(it.desc)}</div>
        <div class="meta"><span class="price">${price}</span>${flag(it)}</div>
      </div>
      <div class="pic"><img src="${it.img}" alt="" loading="lazy" width="120" height="120">${addBtn(it)}</div>
    </div>`;
  }

  function renderMenu() {
    const q = query.trim().toLowerCase();
    const items = S.items();
    let html = '';
    const secs = [];
    MENU.categories.forEach(c => {
      const list = items.filter(i => i.cat === c.id && (!q || (i.name + ' ' + i.desc).toLowerCase().includes(q)))
        .sort((a, b) => a.soldOut - b.soldOut);
      if (!list.length) return;
      secs.push(c);
      html += `<section class="sec" id="sec-${c.id}"><div class="sec-h"><h2>${esc(c.name)}</h2></div>${list.map(row).join('')}</section>`;
    });
    $('#list').innerHTML = html;
    $('#empty').hidden = secs.length > 0;
    $('#cats').innerHTML = secs.map((c, i) => `<a class="cat${i ? '' : ' on'}" href="#sec-${c.id}" data-sec="${c.id}">${esc(c.name)}</a>`).join('');
    spy();
  }

  /* refresh only the ADD buttons (keeps scroll and images steady) */
  function renderAdds() {
    $$('.item').forEach(el => {
      const it = S.item(el.dataset.id);
      const old = el.querySelector('.add');
      const tmp = document.createElement('div');
      tmp.innerHTML = addBtn(it);
      old.replaceWith(tmp.firstElementChild);
    });
  }

  let io;
  function spy() {
    io && io.disconnect();
    const cats = $$('.cat');
    io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      const id = en.target.id.slice(4);
      cats.forEach(c => c.classList.toggle('on', c.dataset.sec === id));
      const on = cats.find(c => c.dataset.sec === id);
      if (on) $('#cats').scrollTo({ left: on.offsetLeft - 18, behavior: 'smooth' });
    }), { rootMargin: '-220px 0px -60% 0px' });
    $$('.sec').forEach(s => io.observe(s));
  }

  $('#searchBtn').addEventListener('click', () => {
    $('#searchbar').hidden = false;
    $('#q').focus();
  });
  $('#qClose').addEventListener('click', () => {
    $('#searchbar').hidden = true;
    $('#q').value = ''; query = ''; renderMenu();
  });
  $('#q').addEventListener('input', e => { query = e.target.value; renderMenu(); scrollTo({ top: 0 }); });
  $('#brandLink').addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });

  function onItem(e) {
    const el = e.target.closest('.item');
    if (!el) return;
    const it = S.item(el.dataset.id);
    if (it.soldOut) return toast(`Sorry — ${it.name} is sold out right now`);
    const d = e.target.closest('[data-d]');
    if (d) {
      const l = simpleLine(it.id);
      if (l) {
        l.qty += +d.dataset.d;
        if (l.qty <= 0) cart = cart.filter(x => x !== l);
        cartChanged();
      }
      return;
    }
    if (e.target.closest('.add') && !hasChoices(it)) {
      addLine({ id: it.id, sel: {}, qty: 1, note: '' });
      return toast(`Added ${it.name}`);
    }
    openDish(it.id);
  }
  $('#list').addEventListener('click', onItem);
  $('#list').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('item')) { e.preventDefault(); onItem(e); } });

  /* ============ sheets ============ */
  let openSheet = null, lastFocus = null;
  function open(id) {
    if (openSheet) close(true);
    lastFocus = document.activeElement;
    openSheet = document.getElementById(id);
    openSheet.classList.add('on');
    $('#scrim').classList.add('on');
    document.body.style.overflow = 'hidden';
    setTimeout(() => { const b = openSheet && openSheet.querySelector('[data-close]'); b && b.focus({ preventScroll: true }); }, 60);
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

  /* ============ dish ============ */
  let cur = null;
  function openDish(id, editKey) {
    const it = S.item(id);
    const ex = editKey && cart.find(l => l.key === editKey);
    cur = { id, editKey, sel: ex ? JSON.parse(JSON.stringify(ex.sel)) : defaultSel(it), qty: ex ? ex.qty : 1, note: ex ? ex.note : '' };
    $('#dImg').src = it.img;
    $('#dName').textContent = it.name;
    $('#dPrice').textContent = money(it.price);
    $('#dDesc').textContent = it.desc;
    $('#dNote').value = cur.note;
    $('#dOpts').innerHTML = it.opts.map(g => {
      const chosen = cur.sel[g.id] || [];
      const lbl = g.required ? 'Choose one' : g.max ? `Up to ${g.max}` : 'Optional';
      return `<div class="og" data-g="${g.id}">
        <div class="og-h"><b>${esc(g.name)}</b><small class="${g.required ? 'req' : ''}">${lbl}</small></div>
        <div class="chips">${g.choices.map(c => `<label class="chip"><input type="${g.type === 'one' ? 'radio' : 'checkbox'}" name="g-${g.id}" value="${c.id}" ${chosen.includes(c.id) ? 'checked' : ''}><span>${esc(c.name)}${c.price ? ` <em>+${money(c.price)}</em>` : ''}</span></label>`).join('')}</div>
      </div>`;
    }).join('');
    $('#dishSheet .sheet-scroll').scrollTop = 0;
    syncDish();
    open('dishSheet');
  }
  function syncDish() {
    const it = S.item(cur.id);
    it.opts.forEach(g => {
      const box = $(`.og[data-g="${g.id}"]`);
      const n = (cur.sel[g.id] || []).length;
      if (g.required) { const s = box.querySelector('small'); s.classList.toggle('ok', n > 0); s.textContent = n ? 'Done' : 'Choose one'; }
      if (g.type === 'many' && g.max) box.querySelectorAll('input').forEach(i => { i.disabled = !i.checked && n >= g.max; });
    });
    const r = resolve(cur);
    $('#dQty').textContent = cur.qty;
    $('#dMinus').disabled = cur.qty <= 1;
    $('#dAdd').textContent = `${cur.editKey ? 'Update' : 'Add to order'} · ${money(r.unit * cur.qty)}`;
  }
  $('#dOpts').addEventListener('change', e => {
    const og = e.target.closest('.og');
    cur.sel[og.dataset.g] = $$(`.og[data-g="${og.dataset.g}"] input:checked`).map(i => i.value);
    og.classList.remove('miss');
    syncDish();
  });
  $('#dMinus').addEventListener('click', () => { cur.qty = Math.max(1, cur.qty - 1); syncDish(); });
  $('#dPlus').addEventListener('click', () => { cur.qty = Math.min(20, cur.qty + 1); syncDish(); });
  $('#dNote').addEventListener('input', e => { cur.note = e.target.value.trim(); });
  $('#dAdd').addEventListener('click', () => {
    const it = S.item(cur.id);
    const miss = missing(it, cur.sel);
    if (miss.length) {
      const box = $(`.og[data-g="${miss[0].id}"]`);
      box.classList.remove('miss'); void box.offsetWidth; box.classList.add('miss');
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return toast('Please choose: ' + miss[0].name.replace(/\?$/, ''));
    }
    if (cur.editKey) {
      Object.assign(cart.find(x => x.key === cur.editKey), { sel: cur.sel, qty: cur.qty, note: cur.note });
      cartChanged();
      renderOrder();
      return open('orderSheet');
    }
    addLine({ id: cur.id, sel: cur.sel, qty: cur.qty, note: cur.note });
    close();
    toast(`Added ${cur.qty > 1 ? cur.qty + ' × ' : ''}${it.name}`);
  });

  /* ============ cart ============ */
  function addLine(line) {
    const same = cart.find(l => l.id === line.id && JSON.stringify(l.sel) === JSON.stringify(line.sel) && l.note === line.note);
    if (same) same.qty = Math.min(20, same.qty + line.qty);
    else cart.push({ key: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ...line });
    cartChanged();
    const bar = $('#bar');
    bar.classList.remove('bump'); void bar.offsetWidth; bar.classList.add('bump');
  }
  function cartChanged() {
    saveCart();
    renderBar();
    renderAdds();
  }
  function cartLines() { return cart.map(l => ({ l, r: resolve(l) })).filter(x => x.r); }

  function renderBar() {
    const t = S.totals(cartLines().map(x => ({ unit: x.r.unit, qty: x.l.qty })));
    $('#bar').hidden = !cart.length;
    document.body.classList.toggle('has-bar', cart.length > 0);
    $('#barN').textContent = t.count;
    $('#barT').textContent = money(t.sub);
  }

  /* checkout state: starts from the chosen mode, can be changed here */
  let draft = null;
  let pickingTable = false;
  function openOrder() {
    draft = { ...mode };
    pickingTable = draft.kind === 'dine' && !validTable(draft.table);
    renderOrder();
    open('orderSheet');
  }

  function renderDest() {
    const parcel = draft.kind === 'takeaway';
    $$('.seg button').forEach(b => b.setAttribute('aria-checked', b.dataset.kind === draft.kind));
    if (parcel) {
      $('#dest').innerHTML = `<label class="field"><span>Name for the parcel</span><input id="oName" maxlength="40" autocomplete="given-name" value="${esc(draft.name || '')}" placeholder="e.g. Ayesha"></label>
        <label class="field"><span>Phone <i>optional</i></span><input id="oPhone" type="tel" maxlength="20" autocomplete="tel" value="${esc(draft.phone || '')}" placeholder="We’ll text if there’s a delay"></label>`;
    } else if (pickingTable) {
      $('#dest').innerHTML = `<p class="dest-pick">Tap your table number — it’s on the card on your table.</p><div class="tables" id="oTables"></div>`;
      renderTables($('#oTables'), draft.table);
    } else {
      $('#dest').innerHTML = `<div class="dest-table"><span class="num">${draft.table}</span>
        <span class="lbl"><small>Table ${draft.table}</small><b>We’ll bring your food here</b></span>
        <button class="btn ghost sm" id="oChange">Change</button></div>`;
    }
    $('#payNote').textContent = parcel ? 'Pay at the counter when you collect' : 'Pay at the end of your meal';
  }

  function renderOrder() {
    renderDest();
    const rs = cartLines();
    $('#lines').innerHTML = rs.map(({ l, r }) => `<li class="line" data-key="${l.key}">
      <div><div class="ln">${esc(r.it.name)}</div>
        ${r.picks.length ? `<div class="lp">${esc(r.picks.join(' · '))}</div>` : ''}
        ${l.note ? `<div class="lnote">“${esc(l.note)}”</div>` : ''}
        ${r.it.soldOut ? '<div class="warn">Just sold out — please remove</div>' : hasChoices(r.it) || l.note ? '<button class="edit" data-edit>Edit</button>' : ''}</div>
      <div class="lr"><b>${money(r.unit * l.qty)}</b>
        <div class="stepper"><button data-dec aria-label="One less">${l.qty === 1 ? '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3"/></svg>' : '−'}</button><output>${l.qty}</output><button data-inc aria-label="One more" ${r.it.soldOut ? 'disabled' : ''}>+</button></div></div>
    </li>`).join('');
    const t = S.totals(rs.map(x => ({ unit: x.r.unit, qty: x.l.qty })));
    const s = S.get().settings;
    $('#sums').innerHTML = `<dt>Subtotal</dt><dd>${money(t.sub)}</dd>`
      + (s.service ? `<dt>Service ${s.service}%</dt><dd>${money(t.service)}</dd>` : '')
      + (s.tax ? `<dt>Tax ${s.tax}%</dt><dd>${money(t.tax)}</dd>` : '')
      + `<dt class="tot">Total</dt><dd class="tot">${money(t.total)}</dd>`;
    const blocked = rs.some(x => x.r.it.soldOut);
    const btn = $('#placeBtn');
    btn.disabled = !cart.length || blocked || (draft.kind === 'dine' && pickingTable);
    btn.textContent = draft.kind === 'takeaway' ? `Place parcel order · ${money(t.total)}`
      : pickingTable ? 'Choose your table first' : `Send to Table ${draft.table} · ${money(t.total)}`;
  }

  $('#orderSheet').addEventListener('click', e => {
    const seg = e.target.closest('.seg [data-kind]');
    if (seg) {
      draft.kind = seg.dataset.kind;
      if (draft.kind === 'dine') {
        if (!validTable(draft.table)) draft.table = qrTable && validTable(qrTable) ? qrTable : null;
        pickingTable = !validTable(draft.table);
      }
      return renderOrder();
    }
    if (e.target.closest('#oChange')) { pickingTable = true; return renderOrder(); }
    const t = e.target.closest('#oTables [data-t]');
    if (t) { draft.table = +t.dataset.t; pickingTable = false; return renderOrder(); }
    const li = e.target.closest('.line');
    if (!li) return;
    const l = cart.find(x => x.key === li.dataset.key);
    if (e.target.closest('[data-inc]')) l.qty = Math.min(20, l.qty + 1);
    else if (e.target.closest('[data-dec]')) { l.qty -= 1; if (!l.qty) cart = cart.filter(x => x !== l); }
    else if (e.target.closest('[data-edit]')) return openDish(l.id, l.key);
    else return;
    cartChanged();
    if (!cart.length) return close();
    renderOrder();
  });
  $('#orderSheet').addEventListener('input', e => {
    if (e.target.id === 'oName') { draft.name = e.target.value; e.target.closest('.field').classList.remove('bad'); }
    if (e.target.id === 'oPhone') draft.phone = e.target.value;
  });
  $('#barBtn').addEventListener('click', openOrder);

  $('#placeBtn').addEventListener('click', async () => {
    if (draft.kind === 'takeaway' && !(draft.name || '').trim()) {
      $('#oName').closest('.field').classList.add('bad');
      $('#oName').focus();
      return toast('Please add a name for the parcel');
    }
    const btn = $('#placeBtn');
    const lines = cartLines().map(({ l, r }) => ({ id: l.id, name: r.it.name, qty: l.qty, unit: r.unit, picks: r.picks, note: l.note }));
    const info = draft.kind === 'takeaway'
      ? { kind: 'takeaway', name: draft.name.trim(), phone: (draft.phone || '').trim() }
      : { kind: 'dine', table: draft.table };
    btn.disabled = true;
    btn.textContent = 'Sending…';
    let order;
    try {
      order = await S.placeOrder(info, lines, $('#oNote').value.trim());
    } catch (e) {
      toast('Couldn’t send your order — check your connection and try again');
      return renderOrder();
    }
    mode = info; saveMode(); renderFor();
    mine.push(order.id); saveMine();
    lastStatus[order.id] = 'new';
    cart = []; $('#oNote').value = '';
    cartChanged();
    justPlaced = order.id;
    renderTrack();
    open('trackSheet');
  });

  /* ============ tracking ============ */
  const myOrders = () => S.get().orders.filter(o => mine.includes(o.id) && Date.now() - o.created < 864e5).sort((a, b) => b.created - a.created);
  const LBL = {
    dine: { new: 'Sent', preparing: 'Cooking', ready: 'Ready', served: 'Served' },
    takeaway: { new: 'Sent', preparing: 'Packing', ready: 'Ready', served: 'Collected' }
  };

  function stateText(o) {
    const eta = S.eta(o);
    if (o.kind === 'takeaway') return {
      new: ['Order received', `Usually ready in about ${eta} min`],
      preparing: [`Ready in about ${eta} min`, 'Your parcel is being prepared'],
      ready: ['Ready for pickup', `Show order #${o.no} at the counter`],
      served: ['Collected', 'Thank you — enjoy your meal']
    }[o.status];
    return {
      new: ['Sent to the kitchen', `Usually about ${eta} min`],
      preparing: [`About ${eta} min`, 'The kitchen is preparing your food'],
      ready: ['On its way', `A waiter is bringing it to Table ${o.table}`],
      served: ['Served', 'Enjoy your meal']
    }[o.status];
  }

  function renderTrack() {
    const orders = myOrders();
    const fresh = orders.find(o => o.id === justPlaced);
    let html = '';
    if (fresh) {
      html += `<div class="confirm"><div class="tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
        <h3>${fresh.kind === 'takeaway' ? 'Parcel order placed' : 'Order sent to the kitchen'}</h3>
        <p>${fresh.kind === 'takeaway' ? `We’ll call <b>${esc(fresh.customer)}</b> when it’s ready at the counter.` : `We’ll bring it to <b>Table ${fresh.table}</b>.`} Keep this page open to follow along.</p></div>`;
    }
    if (!orders.length) html = '<p class="dest-pick">No orders yet. Pick something from the menu and it will show up here.</p>';
    html += orders.map(o => {
      const i = S.STATUSES.indexOf(o.status);
      const [a, b] = stateText(o);
      const lbl = LBL[o.kind];
      return `<div class="tcard${o.id === justPlaced ? ' fresh' : ''}">
        <div class="t-top"><span class="kind ${o.kind}">${o.kind === 'takeaway' ? 'Parcel' : 'Table ' + o.table}</span><span class="st ${o.status}">${lbl[o.status]}</span></div>
        <div class="t-no"><b>#${o.no}</b><span>placed ${S.clock(o.created)}</span></div>
        <p class="t-state">${a}<small>${b}</small></p>
        <div class="steps">${S.STATUSES.map((s, j) => `<i class="${j < i || (j === i && (o.status === 'ready' || o.status === 'served')) ? 'done' : j === i ? 'now' : ''}"></i>`).join('')}</div>
        <div class="steps-l">${S.STATUSES.map((s, j) => `<span class="${j <= i ? 'on' : ''}">${lbl[s]}</span>`).join('')}</div>
        <ul class="t-items">${o.lines.map(l => `<li><span><b>${l.qty}×</b> ${esc(l.name)}</span><span>${money(l.unit * l.qty)}</span></li>`).join('')}</ul>
      </div>`;
    }).join('');
    const dine = orders.filter(o => o.kind === 'dine' && mode && mode.kind === 'dine' && o.table === mode.table);
    if (dine.length) html += `<div class="bill"><span>Table ${mode.table} running total</span><b>${money(dine.reduce((a, o) => a + o.total, 0))}</b></div>`;
    $('#trackBody').innerHTML = html;

    const showBill = !!dine.length;
    $('#billBtn').hidden = !showBill;
    if (showBill) {
      const sent = S.get().calls.some(c => c.table === mode.table && c.type === 'bill');
      $('#billBtn').textContent = sent ? 'Bill requested ✓' : 'Ask for the bill';
      $('#billBtn').disabled = sent;
    }
  }

  function renderOrdersBtn() {
    const orders = myOrders();
    $('#ordersBtn').hidden = !orders.length;
    const active = orders.filter(o => o.status !== 'served');
    $('#ordersBadge').textContent = active.length || '✓';
    $('#ordersBadge').classList.toggle('ready', active.some(o => o.status === 'ready'));
  }

  function watchStatus() {
    myOrders().forEach(o => {
      const prev = lastStatus[o.id];
      if (prev && prev !== o.status) {
        if (o.status === 'preparing') toast(`The kitchen started order #${o.no}`);
        if (o.status === 'ready') {
          toast(o.kind === 'takeaway' ? `Order #${o.no} is ready — collect it at the counter` : `Order #${o.no} is ready — coming to your table`);
          navigator.vibrate && navigator.vibrate([120, 60, 120]);
        }
      }
      lastStatus[o.id] = o.status;
    });
  }

  $('#ordersBtn').addEventListener('click', () => { justPlaced = null; renderTrack(); open('trackSheet'); });
  $('#moreBtn').addEventListener('click', () => { justPlaced = null; close(); });
  $('#billBtn').addEventListener('click', () => {
    S.call(mode.table, 'bill').catch(() => toast('Couldn’t reach the staff — please wave to a waiter'));
    toast('Bill requested — we’ll be right over');
  });

  /* ============ call staff ============ */
  const DONE = { waiter: 'A waiter is on the way', water: 'Coming right up', bill: 'We’ll bring the bill' };
  function renderHelp() {
    const calls = S.get().calls.filter(c => mode && c.table === mode.table);
    $$('#helpList [data-call]').forEach(b => {
      const sent = calls.some(c => c.type === b.dataset.call);
      const sm = b.querySelector('small');
      if (!sm.dataset.orig) sm.dataset.orig = sm.textContent;
      b.classList.toggle('sent', sent);
      sm.textContent = sent ? '✓ Sent · ' + DONE[b.dataset.call] : sm.dataset.orig;
    });
  }
  $('#helpBtn').addEventListener('click', () => { renderHelp(); open('helpSheet'); });
  $('#helpList').addEventListener('click', e => {
    const b = e.target.closest('[data-call]');
    if (!b || b.classList.contains('sent') || !mode || mode.kind !== 'dine') return;
    S.call(mode.table, b.dataset.call).catch(() => toast('Couldn’t reach the staff — please wave to a waiter'));
    toast(DONE[b.dataset.call]);
  });

  /* ============ render ============ */
  function renderAll(force) {
    const st = S.get();
    $('#rName').textContent = $('#rName1').textContent = st.settings.name;
    document.title = 'Menu — ' + st.settings.name;
    const sig = JSON.stringify(st.overrides) + st.settings.currency;
    if (force || sig !== menuSig) { menuSig = sig; renderMenu(); }
    renderBar();
    renderOrdersBtn();
    watchStatus();
    if (openSheet && openSheet.id === 'trackSheet') renderTrack();
    if (openSheet && openSheet.id === 'helpSheet') renderHelp();
    if (openSheet && openSheet.id === 'orderSheet') renderOrder();
  }

  const h = new Date().getHours();
  $('#hello').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';

  function boot() {
    $('#qrTable').textContent = qrTable;
    S.on(() => renderAll());
    myOrders().forEach(o => { lastStatus[o.id] = o.status; });
    // came back to the page in this tab: keep going, unless a different table's QR was scanned
    const valid = mode && (mode.kind === 'takeaway' ? !!mode.name : validTable(mode.table));
    // a table QR always wins over an earlier parcel order or a different table
    const sameQr = !qrTable || (mode && mode.kind === 'dine' && mode.table === qrTable);
    if (valid && sameQr && !wantParcel) {
      $('#start').classList.add('gone');
      renderFor();
      renderAll(true);
      return;
    }
    mode = null;
    renderAll(true);
    if (wantParcel) { openStart('how'); step('parcel'); }
    else openStart(qrTable && validTable(qrTable) ? 'qr' : 'how');
  }
  setInterval(() => { if (openSheet && openSheet.id === 'trackSheet') renderTrack(); }, 20000);
  if (S.live) S.ready.then(boot, boot); else boot();
})();
