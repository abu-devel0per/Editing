/* Guest menu: choose dine-in (table) or parcel, browse, order, follow it live. */
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const S = Store, esc = S.esc;
  const MODE_KEY = 'hearthfig:visit', CART_KEY = 'hearthfig:cart';
  const params = new URLSearchParams(location.search);
  const qrTable = parseInt(params.get('t'), 10) || null;      // table printed on the QR card
  const wantParcel = params.get('mode') === 'parcel';         // counter / takeaway QR
  const wantDine = params.get('mode') === 'dine';
  const ICON = { dine: '🪑', takeaway: '🛍️' };
  const CAT_EMOJI = { starters: '🥗', burgers: '🍔', pizza: '🍕', grill: '🥩', bowls: '🥙', desserts: '🍰', drinks: '🥤' };
  const STALE = 60 * 60e3;   // a finished visit becomes a fresh screen after an hour

  /* One "visit" = one customer's sitting (or one parcel) on this phone.
     Orders carry the visit id, so a new customer at the same table, or a
     second phone at the same table, never sees someone else's orders. */
  let mode = null;   // { kind: 'dine'|'takeaway', table, name, phone, visit, at }
  let cart = [];     // { key, id, sel: { group: [choice] }, qty, note }
  let query = '';
  let menuSig = '';
  let lastStatus = {};
  let justPlaced = null;

  const read = (store, k, d) => { try { return JSON.parse(store.getItem(k)) ?? d; } catch (e) { return d; } };
  mode = read(localStorage, MODE_KEY, null);
  cart = read(localStorage, CART_KEY, []);
  const saveMode = () => localStorage.setItem(MODE_KEY, JSON.stringify(mode));
  const saveCart = () => localStorage.setItem(CART_KEY, JSON.stringify(cart));
  const newVisit = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const badPhone = e => /bad_phone/.test((e && (e.message || e.details || e.hint)) || String(e));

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
    if (name === 'tables') { pickT = changing && mode && mode.kind === 'dine' ? mode.table : null; renderTables($('#tables'), pickT); syncGo(); }
    if (name === 'parcel') {
      $('#pName').value = (mode && mode.name) || '';
      $('#pPhone').value = (mode && mode.phone) || '';
      $$('#parcelForm .field').forEach(f => f.classList.remove('bad'));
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
    // same table / same parcel name keeps the visit going; anything else is a new visit
    const same = mode && mode.visit && mode.kind === next.kind &&
      (next.kind === 'dine' ? mode.table === next.table : mode.name === next.name);
    next.visit = same ? mode.visit : newVisit();
    next.at = same ? mode.at : Date.now();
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

  let pickT = null;
  function syncGo() {
    const b = $('#tableGo');
    b.disabled = !pickT;
    b.textContent = pickT ? `Start order at Table ${pickT} →` : 'Tap your table number';
  }
  $('#tableGo').addEventListener('click', () => {
    if (pickT) finish({ kind: 'dine', table: pickT }, `🪑 Ordering for Table ${pickT}`);
  });

  $('#start').addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    const t = e.target.closest('[data-t]');
    if (t) {
      pickT = +t.dataset.t;
      $$('#tables [data-t]').forEach(b => b.classList.toggle('cur', +b.dataset.t === pickT));
      return syncGo();
    }
    if (!go) return;
    const g = go.dataset.go;
    if (g === 'back') {
      if (stack.length) step(stack.pop(), false);
      else if (changing) { changing = false; $('#start').classList.add('gone'); document.body.style.overflow = ''; }
      return;
    }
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
    const ph = S.phone($('#pPhone').value);
    if (ph === null) {
      $('#pPhone').closest('.field').classList.add('bad');
      $('#pPhone').focus();
      return toast('📵 Enter 10 digits, or +91 followed by 10 digits');
    }
    finish({ kind: 'takeaway', name, phone: ph }, `🛍️ Parcel order for ${name}`);
  });
  $('#pName').addEventListener('input', e => e.target.closest('.field').classList.remove('bad'));

  /* phone fields: digits only, with an optional leading +91 */
  document.addEventListener('input', e => {
    const el = e.target;
    if (!el.matches || !el.matches('[data-phone]')) return;
    const v = S.phoneTyping(el.value).slice(0, el.value.startsWith('+') ? 13 : 10);
    if (v !== el.value) el.value = v;
    el.closest('.field').classList.remove('bad');
  });
  document.addEventListener('focusout', e => {
    const el = e.target;
    if (el.matches && el.matches('[data-phone]') && el.value) el.closest('.field').classList.toggle('bad', S.phone(el.value) === null);
  });

  $('#forBar').addEventListener('click', () => {
    changing = true;
    openStart('how');
  });

  /* ============ "ordering for" bar ============ */
  function renderFor() {
    if (!mode) return;
    const parcel = mode.kind === 'takeaway';
    $('#forIc').textContent = ICON[mode.kind];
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
      html += `<section class="sec" id="sec-${c.id}"><div class="sec-h"><h2>${CAT_EMOJI[c.id] ? `<span class="e" aria-hidden="true">${CAT_EMOJI[c.id]}</span>` : ''}${esc(c.name)}</h2></div>${list.map(row).join('')}</section>`;
    });
    $('#list').innerHTML = html;
    $('#empty').hidden = secs.length > 0;
    $('#cats').innerHTML = secs.map((c, i) => `<a class="cat${i ? '' : ' on'}" href="#sec-${c.id}" data-sec="${c.id}">${CAT_EMOJI[c.id] ? CAT_EMOJI[c.id] + ' ' : ''}${esc(c.name)}</a>`).join('');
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
    $$('#orderSheet .seg button').forEach(b => b.setAttribute('aria-checked', b.dataset.kind === draft.kind));
    if (parcel) {
      $('#dest').innerHTML = `<label class="field"><span>Name for the parcel</span><input id="oName" maxlength="40" autocomplete="given-name" value="${esc(draft.name || '')}" placeholder="e.g. Ayesha"></label>
        <label class="field${draft.phone && S.phone(draft.phone) === null ? ' bad' : ''}"><span>Phone <i>optional</i></span><input id="oPhone" type="tel" inputmode="tel" maxlength="13" autocomplete="tel" data-phone value="${esc(draft.phone || '')}" placeholder="10 digits, or +91 and 10 digits"><em class="field-err">Enter 10 digits, or +91 followed by 10 digits</em></label>`;
    } else if (pickingTable) {
      $('#dest').innerHTML = `<p class="dest-pick">🪑 Tap your table number — it’s on the card on your table.</p><div class="tables" id="oTables"></div>`;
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
    if (e.target.id === 'oPhone') draft.phone = S.phoneTyping(e.target.value);
  });
  $('#barBtn').addEventListener('click', openOrder);

  $('#placeBtn').addEventListener('click', async () => {
    if (draft.kind === 'takeaway' && !(draft.name || '').trim()) {
      $('#oName').closest('.field').classList.add('bad');
      $('#oName').focus();
      return toast('Please add a name for the parcel');
    }
    if (draft.kind === 'takeaway' && S.phone(draft.phone || '') === null) {
      $('#oPhone').closest('.field').classList.add('bad');
      $('#oPhone').focus();
      return toast('📵 Enter 10 digits, or +91 followed by 10 digits');
    }
    const btn = $('#placeBtn');
    const lines = cartLines().map(({ l, r }) => ({ id: l.id, name: r.it.name, qty: l.qty, unit: r.unit, picks: r.picks, note: l.note }));
    const info = draft.kind === 'takeaway'
      ? { kind: 'takeaway', name: draft.name.trim(), phone: S.phone(draft.phone || '') || '' }
      : { kind: 'dine', table: draft.table };
    // switching table or parcel at checkout starts a new visit
    const same = mode && mode.visit && mode.kind === info.kind &&
      (info.kind === 'dine' ? mode.table === info.table : mode.name === info.name);
    info.visit = same ? mode.visit : newVisit();
    info.at = same ? mode.at : Date.now();
    btn.disabled = true;
    btn.textContent = 'Sending…';
    let order;
    try {
      order = await S.placeOrder(info, lines, $('#oNote').value.trim());
    } catch (e) {
      toast(badPhone(e) ? '📵 Enter 10 digits, or +91 followed by 10 digits' : 'Couldn’t send your order — check your connection and try again');
      return renderOrder();
    }
    mode = info; saveMode(); renderFor();
    lastStatus[order.id] = 'new';
    cart = []; $('#oNote').value = '';
    cartChanged();
    justPlaced = order.id;
    renderTrack();
    open('trackSheet');
  });

  /* ============ tracking ============ */
  // only this phone's orders from this visit
  const myOrders = () => !mode || !mode.visit ? [] : S.get().orders
    .filter(o => o.visit === mode.visit && (!o.device || o.device === S.device()))
    .sort((a, b) => b.created - a.created);
  const allDone = list => list.length > 0 && list.every(o => o.status === 'served');
  const doneAt = list => Math.max(...list.map(o => o.times.served || o.created));
  const LBL = {
    dine: { new: 'Sent', preparing: 'Cooking', ready: 'Ready', served: 'Served' },
    takeaway: { new: 'Sent', preparing: 'Packing', ready: 'Ready', served: 'Collected' }
  };
  const STATE_EMOJI = { new: '📨', preparing: '👨‍🍳', ready: '🔔', served: '✅' };

  function stateText(o) {
    const eta = S.eta(o);
    if (o.kind === 'takeaway') return {
      new: ['Order received', `Usually ready in about ${eta} min`],
      preparing: [`Ready in about ${eta} min`, 'Your parcel is being packed'],
      ready: ['Ready for pickup', `Show order #${o.no} at the counter`],
      served: ['Collected', 'Thank you — enjoy your meal']
    }[o.status];
    return {
      new: ['Sent to the kitchen', `Usually about ${eta} min`],
      preparing: [`About ${eta} min`, 'The kitchen is cooking your food'],
      ready: ['On its way', `A waiter is bringing it to Table ${o.table}`],
      served: ['Served', 'Enjoy your meal']
    }[o.status];
  }

  function reviewUrl() {
    const s = S.get().settings;
    return s.review || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.name);
  }

  let view = 'now';
  function setView(v) {
    view = v;
    $$('#trackSeg button').forEach(b => b.setAttribute('aria-checked', b.dataset.view === v));
    renderTrack();
  }
  $('#trackSeg').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); });

  function renderTrack() {
    if (view === 'past') return renderPast();
    const orders = myOrders();
    const fresh = orders.find(o => o.id === justPlaced);
    const done = allDone(orders);
    const parcel = mode && mode.kind === 'takeaway';
    let html = '';
    if (done) {
      html += `<div class="done-card">
        <div class="done-e" aria-hidden="true">${parcel ? '🛍️' : '😋'}</div>
        <h3>${parcel ? 'Thanks for collecting!' : 'Enjoy your meal!'}</h3>
        <p>${parcel ? 'We hope you love it. Hungry again? Order more anytime.' : 'Everything’s on the table. Fancy something more?'}</p>
        <div class="done-acts">
          <button class="btn" data-act="more">🍽️ Order more</button>
          <a class="btn ghost" href="${esc(reviewUrl())}" target="_blank" rel="noopener">⭐ Rate us on Google</a>
          <button class="btn ghost" data-act="fresh">✨ Start a fresh order</button>
        </div></div>`;
    } else if (fresh) {
      html += `<div class="confirm"><div class="tick" aria-hidden="true">🎉</div>
        <h3>${fresh.kind === 'takeaway' ? 'Parcel order placed' : 'Order sent to the kitchen'}</h3>
        <p>${fresh.kind === 'takeaway' ? `We’ll call <b>${esc(fresh.customer)}</b> when it’s ready at the counter.` : `We’ll bring it to <b>Table ${fresh.table}</b>.`} Keep this page open to follow along.</p></div>`;
    }
    if (!orders.length) html = '<div class="empty-state"><span aria-hidden="true">🧾</span><p>No orders in this visit yet. Pick something from the menu and it will show up here.</p></div>';
    html += orders.map(o => {
      const i = S.STATUSES.indexOf(o.status);
      const [a, b] = stateText(o);
      const lbl = LBL[o.kind];
      return `<div class="tcard${o.id === justPlaced ? ' fresh' : ''}">
        <div class="t-top"><span class="kind ${o.kind}">${o.kind === 'takeaway' ? 'Parcel' : 'Table ' + o.table}</span><span class="st ${o.status}">${lbl[o.status]}</span></div>
        <div class="t-no"><b>#${o.no}</b><span>placed ${S.clock(o.created)}</span></div>
        <p class="t-state"><span class="se" aria-hidden="true">${STATE_EMOJI[o.status]}</span>${a}<small>${b}</small></p>
        <div class="steps">${S.STATUSES.map((s, j) => `<i class="${j < i || (j === i && (o.status === 'ready' || o.status === 'served')) ? 'done' : j === i ? 'now' : ''}"></i>`).join('')}</div>
        <div class="steps-l">${S.STATUSES.map((s, j) => `<span class="${j <= i ? 'on' : ''}">${lbl[s]}</span>`).join('')}</div>
        <ul class="t-items">${o.lines.map(l => `<li><span><b>${l.qty}×</b> ${esc(l.name)}</span><span>${money(l.unit * l.qty)}</span></li>`).join('')}</ul>
      </div>`;
    }).join('');
    const dine = orders.filter(o => o.kind === 'dine');
    if (dine.length) html += `<div class="bill"><span>🧾 Your total so far</span><b>${money(dine.reduce((a, o) => a + o.total, 0))}</b></div>`;
    $('#trackBody').innerHTML = html;

    $('#trackFoot').hidden = done;
    $('#moreBtn').textContent = 'Add more';
    const showBill = !!dine.length && mode && mode.kind === 'dine';
    $('#billBtn').hidden = !showBill;
    $('#trackFoot').classList.toggle('two', showBill);
    if (showBill) {
      const sent = S.get().calls.some(c => c.table === mode.table && c.type === 'bill');
      $('#billBtn').textContent = sent ? 'Bill requested ✓' : '🧾 Ask for the bill';
      $('#billBtn').disabled = sent;
    }
  }

  /* past visits on this phone */
  let past = null, pastLoading = false;
  async function loadPast() {
    if (pastLoading) return;
    pastLoading = true;
    try { past = await S.myOrders(); } catch (e) { past = past || []; }
    pastLoading = false;
    if (view === 'past' && openSheet && openSheet.id === 'trackSheet') renderPast();
  }
  function renderPast() {
    $('#trackFoot').hidden = true;
    if (!past) { $('#trackBody').innerHTML = '<div class="empty-state"><span aria-hidden="true">⏳</span><p>Loading your past orders…</p></div>'; return loadPast(); }
    const cur = mode && mode.visit;
    const groups = [];
    past.filter(o => !cur || o.visit !== cur).forEach(o => {
      const key = o.visit || 'o' + o.id;
      let g = groups.find(x => x.key === key);
      if (!g) groups.push(g = { key, orders: [] });
      g.orders.push(o);
    });
    if (!groups.length) {
      $('#trackBody').innerHTML = '<div class="empty-state"><span aria-hidden="true">📭</span><p>No past orders on this phone yet. Your earlier visits will show up here next time.</p></div>';
      return;
    }
    const day = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
    $('#trackBody').innerHTML = `<p class="past-note">📱 Saved on this phone only</p>` + groups.slice(0, 20).map(g => {
      const first = g.orders[g.orders.length - 1];
      const lines = g.orders.flatMap(o => o.lines);
      const total = g.orders.reduce((a, o) => a + o.total, 0);
      return `<div class="pcard">
        <div class="p-top"><span class="kind ${first.kind}">${first.kind === 'takeaway' ? '🛍️ Parcel' : '🪑 Table ' + first.table}</span><span class="p-when">${day(first.created)} · ${S.clock(first.created)}</span></div>
        <ul class="t-items">${lines.map(l => `<li><span><b>${l.qty}×</b> ${esc(l.name)}</span><span>${money(l.unit * l.qty)}</span></li>`).join('')}</ul>
        <div class="p-foot"><b>${money(total)}</b><button class="btn ghost sm" data-again="${esc(g.key)}">🔁 Order again</button></div>
      </div>`;
    }).join('');
    $('#trackBody').querySelectorAll('[data-again]').forEach(b => b.addEventListener('click', () => {
      const g = groups.find(x => x.key === b.dataset.again);
      let added = 0, skipped = 0;
      g.orders.flatMap(o => o.lines).forEach(l => {
        const it = S.item(l.id);
        if (!it || it.soldOut || it.opts.some(o => o.required)) { skipped += 1; return; }
        addLine({ id: it.id, sel: defaultSel(it), qty: l.qty, note: l.note || '' });
        added += l.qty;
      });
      if (!added) return toast('Those dishes need fresh choices — pick them from the menu');
      close();
      toast(`🔁 Added ${added} item${added > 1 ? 's' : ''}${skipped ? ' · some need choices, add them from the menu' : ''}`);
    }));
  }

  function renderOrdersBtn() {
    const orders = myOrders();
    $('#ordersBtn').hidden = false;
    const active = orders.filter(o => o.status !== 'served');
    $('#ordersBadge').hidden = !orders.length;
    $('#ordersBadge').textContent = active.length || '✓';
    $('#ordersBadge').classList.toggle('ready', active.some(o => o.status === 'ready'));
  }

  function watchStatus() {
    let finished = false;
    myOrders().forEach(o => {
      const prev = lastStatus[o.id];
      if (prev && prev !== o.status) {
        if (o.status === 'preparing') toast(`👨‍🍳 The kitchen started order #${o.no}`);
        if (o.status === 'ready') {
          toast(o.kind === 'takeaway' ? `🔔 Order #${o.no} is ready — collect it at the counter` : `🔔 Order #${o.no} is ready — coming to your table`);
          navigator.vibrate && navigator.vibrate([120, 60, 120]);
        }
        if (o.status === 'served') finished = true;
      }
      lastStatus[o.id] = o.status;
    });
    // everything served or collected: show "order more / rate us" straight away
    if (finished && allDone(myOrders()) && !openSheet) { justPlaced = null; setView('now'); open('trackSheet'); }
  }

  function freshStart() {
    mode = null; saveMode();
    cart = []; cartChanged();
    lastStatus = {}; justPlaced = null; past = null;
    close();
    changing = false;
    openStart('how');
  }

  $('#trackBody').addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'more') { justPlaced = null; close(); scrollTo({ top: 0, behavior: 'smooth' }); toast('🍽️ Add anything you like — same table, same bill'); }
    if (a.dataset.act === 'fresh') freshStart();
  });
  $('#ordersBtn').addEventListener('click', () => { justPlaced = null; past = null; setView('now'); open('trackSheet'); });
  $('#moreBtn').addEventListener('click', () => { justPlaced = null; close(); });
  $('#billBtn').addEventListener('click', () => {
    S.call(mode.table, 'bill').catch(() => toast('Couldn’t reach the staff — please wave to a waiter'));
    toast('🧾 Bill requested — we’ll be right over');
  });

  /* ============ call staff ============ */
  const DONE = { waiter: '🙋 A waiter is on the way', water: '💧 Coming right up', bill: '🧾 We’ll bring the bill' };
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
    const sig = JSON.stringify(st.overrides) + st.settings.currency + Object.entries(st.menu || {}).map(([k, v]) => k + (v.deleted ? 'x' : '') + (v.at || '') + JSON.stringify(v.data || {}).length).join();
    if (force || sig !== menuSig) { menuSig = sig; renderMenu(); }
    renderBar();
    renderOrdersBtn();
    watchStatus();
    if (openSheet && openSheet.id === 'trackSheet') renderTrack();
    if (openSheet && openSheet.id === 'helpSheet') renderHelp();
    if (openSheet && openSheet.id === 'orderSheet') renderOrder();
  }

  const h = new Date().getHours();
  $('#hello').textContent = h < 12 ? 'Good morning ☀️' : h < 17 ? 'Good afternoon 🌤️' : 'Good evening 🌙';

  function boot() {
    S.on(() => renderAll());
    // carry on with this phone's visit, unless a different table's QR was
    // scanned or the visit finished a while ago (then: a fresh screen)
    const valid = mode && mode.visit && (mode.kind === 'takeaway' ? !!mode.name : validTable(mode.table));
    const sameQr = !qrTable || (mode && mode.kind === 'dine' && mode.table === qrTable);
    const mine = valid ? myOrders() : [];
    const stale = valid && (mine.length ? allDone(mine) && Date.now() - doneAt(mine) > STALE : Date.now() - (mode.at || 0) > 6 * STALE);
    if (valid && sameQr && !stale && !wantParcel && !wantDine) {
      mine.forEach(o => { lastStatus[o.id] = o.status; });
      $('#start').classList.add('gone');
      renderFor();
      renderAll(true);
      return;
    }
    if (valid && (stale || !sameQr)) { cart = []; saveCart(); }
    mode = null;
    renderAll(true);
    if (wantParcel) { openStart('how'); step('parcel'); }
    else if (wantDine) { openStart('how'); step('tables'); }
    else openStart('how');
  }
  setInterval(() => { if (openSheet && openSheet.id === 'trackSheet') renderTrack(); }, 20000);
  if (S.live) S.ready.then(boot, boot); else boot();
})();
