/* Owner dashboard: today's numbers, live menu control, table QR codes, settings. */
(() => {
  const $ = s => document.querySelector(s);
  const S = Store, esc = S.esc;
  const money = n => S.money(n);

  /* ---------- tabs ---------- */
  let tab = 'today';
  function show(t) {
    if (!document.getElementById('p-' + t)) t = 'today';
    tab = t;
    document.querySelectorAll('[role="tab"]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
    document.querySelectorAll('.panel').forEach(p => { p.hidden = p.id !== 'p-' + t; });
    $('#mTitle').textContent = { today: 'Today', history: 'History', menu: 'Menu', tables: 'QR codes', staff: 'Staff', settings: 'Settings' }[t];
    if (t === 'staff') loadStaff();
    if (t === 'history') hist.refresh();
    if (location.hash.slice(1) !== t) history.replaceState(null, '', '#' + t);
    render(true);
    scrollTo(0, 0);
  }
  document.querySelectorAll('[role="tab"]').forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
  addEventListener('hashchange', () => show(location.hash.slice(1)));

  const fail = () => toast('Couldn’t save that — check the connection');
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ---------- history ---------- */
  const hist = HistoryView.mount($('#histRoot'), { analytics: true, csv: true, recall: true, toast: m => toast(m) });
  $('#newOrder').addEventListener('click', () => StaffOrder.open({ toast: m => toast(m) }));

  /* ---------- today ---------- */
  function todayOrders() {
    const m = new Date(); m.setHours(0, 0, 0, 0);
    return S.get().orders.filter(o => o.created >= +m);
  }

  function renderToday() {
    const orders = todayOrders();
    $('#todayDate').textContent = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
    $('#noData').hidden = orders.length > 0;
    $('#todayBody').hidden = !orders.length;
    if (!orders.length) return;

    const revenue = orders.reduce((a, o) => a + o.total, 0);
    const open = orders.filter(o => o.status !== 'served').length;
    const timed = orders.filter(o => o.times.ready);
    const avgTicket = timed.length ? Math.round(timed.reduce((a, o) => a + (o.times.ready - o.created), 0) / timed.length / 60000) : null;
    const parcels = orders.filter(o => o.kind === 'takeaway').length;
    $('#kpis').innerHTML = [
      ['💰 Revenue', money(revenue), 'including tax'],
      ['🧾 Orders', orders.length, `${orders.length - parcels} dine in · ${parcels} parcel`],
      ['📊 Average order', money(revenue / orders.length), `${(orders.reduce((a, o) => a + o.lines.reduce((b, l) => b + l.qty, 0), 0) / orders.length).toFixed(1)} items per order`],
      ['⏱️ Kitchen time', avgTicket != null ? avgTicket + ' min' : '—', 'from order to ready']
    ].map(([k, v, s]) => `<div class="kpi"><small>${k}</small><b>${v}</b><span>${s}</span></div>`).join('');

    renderHours(orders);

    // best sellers
    const qty = {};
    orders.forEach(o => o.lines.forEach(l => { qty[l.id] = (qty[l.id] || 0) + l.qty; }));
    const top = Object.entries(qty).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const max = top.length ? top[0][1] : 1;
    $('#tops').innerHTML = top.map(([id, n]) => {
      const it = S.item(id) || { name: (orders.flatMap(o => o.lines).find(l => l.id === id) || {}).name || 'Removed dish', img: 'img/hero.jpg' };
      return `<li><img src="${it.img}" alt=""><div><div class="nm">${esc(it.name)}</div><div class="meter"><i style="width:${(n / max) * 100}%"></i></div></div><b>${n}</b></li>`;
    }).join('');

    // recent orders
    $('#openCount').textContent = `${open} open`;
    const recent = orders.slice().sort((a, b) => b.created - a.created).slice(0, 12);
    const LBL = { new: 'New', preparing: 'Preparing', ready: 'Ready', served: 'Served' };
    $('#orders tbody').innerHTML = recent.map(o => `<tr>
      <td class="ono"><b>#${o.no}</b></td><td class="ofor"><span class="kind ${o.kind}">${o.kind === 'takeaway' ? 'Parcel' : 'Table ' + o.table}</span>${o.kind === 'takeaway' && o.customer ? ' <span class="cust">' + esc(o.customer) + '</span>' : ''}</td>
      <td class="items" title="${esc(o.lines.map(l => l.qty + '× ' + l.name).join(', '))}">${esc(o.lines.map(l => l.qty + '× ' + l.name).join(', '))}</td>
      <td class="otime">${S.clock(o.created)}</td>
      <td class="ost"><label class="stsel ${o.status}"><i></i><select data-order="${o.id}" aria-label="Status of order ${o.no}">${S.STATUSES.map(s => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${LBL[s]}</option>`).join('')}</select><svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg></label></td>
      <td class="r ototal">${money(o.total)}</td></tr>`).join('');
  }

  $('#orders').addEventListener('change', e => {
    const sel = e.target.closest('select[data-order]');
    if (!sel) return;
    sel.parentNode.className = 'stsel ' + sel.value;
    S.setStatus(sel.dataset.order, sel.value).catch(fail);
  });

  /* single-series bar chart: orders per hour, with hover tooltips */
  let hourData = [];
  function renderHours(orders) {
    const by = {};
    orders.forEach(o => {
      const h = new Date(o.created).getHours();
      by[h] = by[h] || { n: 0, rev: 0 };
      by[h].n += 1; by[h].rev += o.total;
    });
    const hrs = Object.keys(by).map(Number);
    const first = Math.min(11, ...hrs), last = Math.max(22, ...hrs);
    hourData = [];
    for (let h = first; h <= last; h++) hourData.push({ h, n: by[h] ? by[h].n : 0, rev: by[h] ? by[h].rev : 0 });

    const el = $('#hourChart');
    const W = el.clientWidth || 600, H = el.clientHeight || 220;
    const pad = { l: 28, r: 4, t: 8, b: 24 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const maxN = Math.max(...hourData.map(d => d.n), 1);
    const step = maxN <= 4 ? 1 : maxN <= 10 ? 2 : 5;
    const top = Math.ceil(maxN / step) * step;
    const y = v => pad.t + ih - (v / top) * ih;
    const bw = iw / hourData.length;
    const barW = Math.max(6, Math.min(28, bw - 6));

    let grid = '';
    for (let v = 0; v <= top; v += step) grid += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    const bars = hourData.map((d, i) => {
      if (!d.n) return '';
      const x = pad.l + i * bw + (bw - barW) / 2, y0 = y(0), y1 = y(d.n), r = Math.min(4, barW / 2, y0 - y1);
      return `<path class="bar" data-i="${i}" d="M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + barW - r}Q${x + barW},${y1} ${x + barW},${y1 + r}V${y0}Z"/>`;
    }).join('');
    const every = bw < 30 ? 2 : 1;
    const xl = hourData.map((d, i) => i % every ? '' : `<text x="${pad.l + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${String(d.h).padStart(2, '0')}</text>`).join('');
    const hits = hourData.map((d, i) => `<rect class="hit" data-i="${i}" x="${pad.l + i * bw}" y="${pad.t}" width="${bw}" height="${ih}"/>`).join('');
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Orders per hour today"><g class="grid">${grid}</g>${bars}<g class="xl">${xl}</g>${hits}</svg>`;

    const peak = hourData.reduce((a, d) => d.n > a.n ? d : a, hourData[0]);
    $('#peak').textContent = peak.n ? `busiest ${String(peak.h).padStart(2, '0')}:00–${String(peak.h + 1).padStart(2, '0')}:00` : '';
  }

  $('#hourChart').addEventListener('mousemove', e => {
    const hit = e.target.closest('.hit');
    const tip = $('#tip');
    if (!hit) { tip.hidden = true; return; }
    const d = hourData[+hit.dataset.i];
    document.querySelectorAll('#hourChart .bar').forEach(b => b.classList.toggle('dim', b.dataset.i !== hit.dataset.i));
    tip.innerHTML = `<b>${String(d.h).padStart(2, '0')}:00–${String(d.h + 1).padStart(2, '0')}:00</b>${d.n} order${d.n === 1 ? '' : 's'} · ${money(d.rev)}`;
    tip.style.left = e.clientX + 'px';
    tip.style.top = e.clientY + 'px';
    tip.hidden = false;
  });
  $('#hourChart').addEventListener('mouseleave', () => {
    $('#tip').hidden = true;
    document.querySelectorAll('#hourChart .bar').forEach(b => b.classList.remove('dim'));
  });
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => tab === 'today' && renderToday(), 150); });

  /* ---------- menu: add, edit, delete, sold out ---------- */
  const CAT_EMOJI = { starters: '🥗', burgers: '🍔', pizza: '🍕', grill: '🥩', bowls: '🥙', desserts: '🍰', drinks: '🥤' };
  const custom = id => !!(S.get().menu || {})[id];
  function renderMenu() {
    const q = $('#mq').value.trim().toLowerCase();
    const all = S.items();
    const items = all.filter(i => !q || (i.name + ' ' + i.desc).toLowerCase().includes(q));
    $('#mstats').innerHTML = `<span><b>${all.length}</b> dishes</span><span><b>${all.filter(i => i.soldOut).length}</b> sold out</span><span><b>${all.filter(i => i.tags.includes('veg')).length}</b> vegetarian</span>`;
    $('#menuList').innerHTML = MENU.categories.map(c => {
      const list = items.filter(i => i.cat === c.id);
      if (!list.length && q) return '';
      return `<div class="mcat"><h2>${CAT_EMOJI[c.id] || ''} ${esc(c.name)} <small>${list.length}</small><button type="button" data-addcat="${c.id}">＋ Add</button></h2>
        <div class="mlist">${list.map(i => `
        <div class="mitem${i.soldOut ? ' out' : ''}" data-id="${i.id}" role="button" tabindex="0" aria-label="Edit ${esc(i.name)}">
          <img src="${esc(i.img)}" alt="" loading="lazy">
          <div class="mi"><b>${i.tags.includes('veg') ? '<span class="veg-dot" title="Vegetarian"></span>' : ''}${esc(i.name)}</b>
            <p>${esc(i.desc) || '<i>No description</i>'}</p>
            <div class="mtags"><span class="pr">${money(i.price)}${i.price !== i.basePrice ? `<s>${money(i.basePrice)}</s>` : ''}</span>
              ${i.tags.includes('spicy') ? '<i>🌶️ Spicy</i>' : ''}${i.tags.includes('popular') ? '<i>⭐ Popular</i>' : ''}${!MENU.items.some(m => m.id === i.id) ? '<i class="new">✨ New</i>' : ''}${i.opts.length ? `<i>${i.opts.length} choice${i.opts.length > 1 ? 's' : ''}</i>` : ''}</div></div>
          <label class="switch" title="${i.soldOut ? 'Sold out' : 'Available'}"><input type="checkbox" ${i.soldOut ? '' : 'checked'} aria-label="Available: ${esc(i.name)}"><i></i><span>${i.soldOut ? 'Sold out' : 'Available'}</span></label>
          <span class="medit" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg></span>
        </div>`).join('') || '<p class="notice" style="margin:0;padding:14px">No dishes here yet.</p>'}</div></div>`;
    }).join('') || '<p class="notice">No dishes match.</p>';
  }
  $('#mq').addEventListener('input', renderMenu);
  $('#menuList').addEventListener('change', e => {
    const row = e.target.closest('.mitem');
    if (!row || e.target.type !== 'checkbox') return;
    const it = S.item(row.dataset.id), soldOut = !e.target.checked;
    S.setOverride(it.id, { soldOut }).catch(err => toast(err.message || 'Couldn’t save that'));
    toast(soldOut ? `🚫 ${it.name} is now sold out` : `✅ ${it.name} is available`);
    renderMenu();
  });
  $('#menuList').addEventListener('click', e => {
    if (e.target.closest('.switch')) return;
    const add = e.target.closest('[data-addcat]');
    if (add) return openEditor(null, add.dataset.addcat);
    const row = e.target.closest('.mitem');
    if (row) openEditor(row.dataset.id);
  });
  $('#menuList').addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('mitem')) { e.preventDefault(); openEditor(e.target.dataset.id); }
  });
  $('#addDish').addEventListener('click', () => openEditor(null));

  /* dish editor */
  let ed = null, edPanel = null;
  const GALLERY = [...new Set(MENU.items.map(i => i.img))];
  function photoFrom(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const draw = (w, type, q) => {
          const h = Math.round(w * 0.75), c = document.createElement('canvas');
          c.width = w; c.height = h;
          const g = c.getContext('2d');
          const r = Math.max(w / img.width, h / img.height);
          const sw = w / r, sh = h / r;
          g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h);
          return c.toDataURL(type, q);
        };
        let url = draw(560, 'image/webp', 0.78);
        if (!url.startsWith('data:image/webp')) url = draw(560, 'image/jpeg', 0.75);
        if (url.length > 150000) url = draw(420, 'image/jpeg', 0.7);
        URL.revokeObjectURL(img.src);
        url.length > 158000 ? reject(new Error('big')) : resolve(url);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  function openEditor(id, cat) {
    const it = id ? S.item(id) : null;
    ed = it ? { id, isNew: false, name: it.name, desc: it.desc, cat: it.cat, price: it.price, img: it.img, veg: it.tags.includes('veg'), spicy: it.tags.includes('spicy'),
      popular: it.tags.includes('popular'), soldOut: it.soldOut, opts: it.opts, sure: false }
      : { id: null, isNew: true, name: '', desc: '', cat: cat || MENU.categories[0].id, price: '', img: GALLERY[0], veg: false, spicy: false, popular: false, soldOut: false, opts: [], sure: false };
    if (!edPanel) {
      edPanel = Panel.make({ title: 'Dish', foot: true });
      edPanel.body.addEventListener('click', onEdClick);
      edPanel.foot.addEventListener('click', onEdClick);
      edPanel.body.addEventListener('input', e => { const k = e.target.dataset.k; if (k) ed[k] = e.target.value; });
      edPanel.body.addEventListener('change', async e => {
        if (e.target.id === 'edFile') {
          const f = e.target.files[0]; e.target.value = '';
          if (!f) return;
          try { ed.img = await photoFrom(f); drawEditor(); } catch (err) { toast('Couldn’t use that photo — try another one'); }
        }
        if (e.target.id === 'edAvail') ed.soldOut = !e.target.checked;
      });
    }
    edPanel.setTitle(ed.isNew ? '✨ New dish' : '✏️ Edit dish', ed.isNew ? 'Shows on the menu as soon as you save' : it.name);
    drawEditor();
    edPanel.open();
    setTimeout(() => ed.isNew && edPanel.body.querySelector('[data-k="name"]').focus(), 400);
  }
  function drawEditor() {
    const cur = S.get().settings.currency;
    edPanel.body.innerHTML = `
      <div class="ed-photo"><img src="${esc(ed.img)}" alt="">
        <div class="ed-ph-btns"><label>📷 ${ed.img && ed.img.startsWith('data:') ? 'Change photo' : 'Upload photo'}<input type="file" id="edFile" accept="image/png,image/jpeg,image/webp" hidden></label></div></div>
      <div class="ed-gallery" aria-label="Or pick a photo">${GALLERY.map(g => `<button type="button" data-img="${esc(g)}" class="${g === ed.img ? 'cur' : ''}" aria-label="Use this photo"><img src="${esc(g)}" alt="" loading="lazy"></button>`).join('')}</div>
      <label class="p-field"><span>Dish name</span><input data-k="name" maxlength="60" value="${esc(ed.name)}" placeholder="e.g. Paneer Tikka"></label>
      <label class="p-field"><span>Description <i>optional</i></span><textarea data-k="desc" maxlength="220" placeholder="What makes it good, in one line">${esc(ed.desc)}</textarea></label>
      <div class="ed-row">
        <label class="p-field ed-price"><span>Price</span><em>${esc(cur)}</em><input data-k="price" type="number" inputmode="decimal" min="0" step="0.5" value="${ed.price === '' ? '' : ed.price}" placeholder="0"></label>
        <div class="p-field"><span>Availability</span><label class="switch" style="justify-self:start;height:48px"><input type="checkbox" id="edAvail" ${ed.soldOut ? '' : 'checked'}><i></i><span>Available</span></label></div>
      </div>
      <div class="p-field"><span>Category</span><div class="p-chips ed-cats">${MENU.categories.map(c => `<label><input type="radio" name="edcat" value="${c.id}" ${c.id === ed.cat ? 'checked' : ''} data-cat="${c.id}"><span>${CAT_EMOJI[c.id] || ''} ${esc(c.name)}</span></label>`).join('')}</div></div>
      <div class="p-field"><span>Labels</span><div class="p-chips ed-flags">
        <label><input type="checkbox" data-flag="veg" ${ed.veg ? 'checked' : ''}><span>🥬 Vegetarian</span></label>
        <label><input type="checkbox" data-flag="spicy" ${ed.spicy ? 'checked' : ''}><span>🌶️ Spicy</span></label>
        <label><input type="checkbox" data-flag="popular" ${ed.popular ? 'checked' : ''}><span>⭐ Popular</span></label></div></div>
      ${ed.opts.length ? `<p class="ed-note">🧩 Guest choices kept as they are: ${esc(ed.opts.map(g => g.name.replace(/\?$/, '')).join(' · '))}</p>` : ''}`;
    edPanel.foot.innerHTML = `${ed.isNew ? '' : `<button type="button" class="btn danger${ed.sure ? ' sure' : ''}" data-ed="delete">${ed.sure ? 'Tap again to delete' : '🗑️ Delete'}</button>`}
      <button type="button" class="btn" data-ed="save">${ed.isNew ? 'Add to menu' : 'Save changes'}</button>`;
  }
  async function onEdClick(e) {
    const g = e.target.closest('[data-img]');
    if (g) { ed.img = g.dataset.img; return drawEditor(); }
    const c = e.target.closest('input[data-cat]');
    if (c) { ed.cat = c.dataset.cat; return; }
    const f = e.target.closest('input[data-flag]');
    if (f) { ed[f.dataset.flag] = f.checked; return; }
    const b = e.target.closest('[data-ed]');
    if (!b) return;
    if (b.dataset.ed === 'delete') {
      if (!ed.sure) { ed.sure = true; drawEditor(); setTimeout(() => { if (ed && ed.sure) { ed.sure = false; edPanel.isOpen && drawEditor(); } }, 4000); return; }
      const name = ed.name;
      b.disabled = true;
      try { await S.deleteItem(ed.id); toast(`🗑️ ${name} removed from the menu`); edPanel.close(); } catch (err) { toast(err.message || 'Couldn’t delete — check the connection'); b.disabled = false; }
      return;
    }
    const name = ed.name.trim(), price = Math.round(parseFloat(ed.price) * 100) / 100;
    if (!name) { edPanel.body.querySelector('[data-k="name"]').focus(); return toast('Please give the dish a name'); }
    if (!(price >= 0)) { edPanel.body.querySelector('[data-k="price"]').focus(); return toast('Please add a price'); }
    const id = ed.id || ('c-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Math.random().toString(36).slice(2, 6)).replace(/--+/g, '-');
    const data = { name, desc: ed.desc.trim(), cat: ed.cat, price, img: ed.img, veg: ed.veg, spicy: ed.spicy, popular: ed.popular };
    b.disabled = true; b.textContent = 'Saving…';
    try {
      await S.saveItem(id, data);
      const wasOut = (S.get().overrides[id] || {}).soldOut || false;
      if (wasOut !== ed.soldOut) await S.setOverride(id, { soldOut: ed.soldOut });
      toast(ed.isNew ? `✨ ${name} added to the menu` : `✅ ${name} saved`);
      edPanel.close();
    } catch (err) {
      toast(/img/.test(err.message) ? 'That photo is too large — try another one' : err.message || 'Couldn’t save — check the connection');
      b.disabled = false; b.textContent = ed.isNew ? 'Add to menu' : 'Save changes';
    }
  }

  /* ---------- staff: on duty, attendance, PINs ---------- */
  let attDays = 1, staffT = null;
  const ROLE_E = { Cook: '👨‍🍳', Server: '🧑‍🍽️', Cashier: '💳', Manager: '🧑‍💼', Helper: '🧽', Owner: '👑' };
  const hm = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' m'; };
  async function loadStaff() {
    clearTimeout(staffT);
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (attDays - 1));
    let rows;
    try { rows = await S.attendance(+start, Date.now() + 864e5); } catch (e) { $('#duty').innerHTML = `<p class="none">${esc(e.message || 'Couldn’t load staff')}</p>`; return; }
    const now = Date.now();
    rows = rows.map(r => ({ ...r, started: Date.parse(r.started), last: Date.parse(r.last_seen), ended: r.ended ? Date.parse(r.ended) : null }))
      .map(r => ({ ...r, end: r.ended || (r.active ? now : r.last) }));
    const on = rows.filter(r => r.active);
    $('#dutyCount').textContent = on.length ? `${on.length} working` : '';
    $('#duty').innerHTML = on.length ? on.map(r => `<div class="dcard"><span class="dav">${esc(S.initial(r.name))}</span>
        <div><b>${esc(r.name)}</b><small>${ROLE_E[r.role] || ''} ${esc(r.role)} · since ${S.clock(r.started)} · ${hm(now - r.started)}</small></div>
        <button type="button" data-end="${r.id}" title="End this shift">End</button></div>`).join('')
      : '<p class="none">Nobody is signed in to the kitchen right now.</p>';
    // per person summary
    const per = {};
    rows.forEach(r => {
      const k = r.name.toLowerCase();
      const p = per[k] = per[k] || { name: r.name, role: r.role, ms: 0, days: new Set(), first: r.started };
      p.ms += r.end - r.started; p.days.add(new Date(r.started).toDateString()); p.first = Math.min(p.first, r.started);
    });
    const ppl = Object.values(per).sort((a, b) => b.ms - a.ms);
    $('#attSum').innerHTML = ppl.length ? `<table class="att-sum"><thead><tr><th>Name</th><th class="hide-m">Role</th><th class="r">Days</th><th class="r">Hours</th></tr></thead><tbody>
      ${ppl.map(p => `<tr><td><b>${esc(p.name)}</b></td><td class="hide-m">${ROLE_E[p.role] || ''} ${esc(p.role)}</td><td class="r">${p.days.size}</td><td class="r">${hm(p.ms)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="none" style="color:var(--ink-3);margin:6px 0">No sign-ins in this period yet. Staff sign in on the kitchen screen with the kitchen PIN.</p>';
    let last = '';
    $('#attList').innerHTML = rows.map(r => {
      const d = new Date(r.started).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
      const head = d !== last ? `<p class="att-day">${d}</p>` : ''; last = d;
      return head + `<div class="att-row"><span><b>${esc(r.name)}</b> <small>${ROLE_E[r.role] || ''} ${esc(r.role)}${r.access === 'owner' ? ' · owner PIN' : ''}</small></span>
        <small>${S.clock(r.started)} – ${r.active ? '<span class="on">now</span>' : S.clock(r.end)}</small><span class="hrs">${hm(r.end - r.started)}</span></div>`;
    }).join('');
    if (tab === 'staff') staffT = setTimeout(loadStaff, 60000);
  }
  $('#duty').addEventListener('click', async e => {
    const b = e.target.closest('[data-end]');
    if (!b || !confirm('End this person’s shift? They will be signed out of the kitchen.')) return;
    try { await S.endShift(b.dataset.end); toast('Shift ended'); loadStaff(); } catch (err) { toast(err.message); }
  });
  $('#attRange').addEventListener('click', e => {
    const b = e.target.closest('[data-att]');
    if (!b) return;
    attDays = +b.dataset.att;
    $('#attRange').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    loadStaff();
  });
  $('#staffRefresh').addEventListener('click', loadStaff);
  $('#pinForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, o = f.elements.owner.value.trim(), k = f.elements.kitchen.value.trim();
    if (!o && !k) return toast('Type a new PIN first');
    if ((o && !/^\d{4,8}$/.test(o)) || (k && !/^\d{4,8}$/.test(k))) return toast('PINs are 4 to 8 digits');
    if (o && o === k) return toast('Owner and kitchen PINs must be different');
    try {
      await S.setPins(o, k);
      f.reset();
      toast(`🔐 ${o && k ? 'Both PINs' : o ? 'Owner PIN' : 'Kitchen PIN'} updated`);
    } catch (err) { toast(/same_pin/.test(err.message) ? 'Owner and kitchen PINs must be different' : /bad_pin/.test(err.message) ? 'PINs are 4 to 8 digits' : err.message); }
  });

  /* ---------- tables & QR ---------- */
  let qrSig = '';
  function renderTables() {
    const st = S.get().settings;
    const base = new URL('menu.html', location.href);
    base.hash = ''; base.search = '';
    const sig = st.tables + base.href + st.name;
    if (document.activeElement !== $('#tableCount')) $('#tableCount').value = st.tables;
    if (sig === qrSig) return;
    qrSig = sig;

    const local = location.protocol === 'file:' || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
    const note = $('#urlNote');
    note.hidden = !local;
    if (local) note.textContent = `These codes point to ${base.href}, which only works on this computer. Once the app is hosted online (Vercel, Netlify, your own domain) they work on any phone — just reprint.`;

    const pq = qrcode(0, 'M');
    pq.addData(base.href + '?mode=parcel');
    pq.make();
    const parcelCard = `<div class="qcard parcel"><div class="qn">Counter</div><h3>Parcel</h3>
      <div class="qr">${pq.createSvgTag({ cellSize: 4, margin: 4, scalable: true, alt: 'QR code for parcel orders' })}</div>
      <p>Scan to order a takeaway</p><small>Put this at the counter or entrance</small><br>
      <a href="${esc(base.href + '?mode=parcel')}" target="_blank" rel="noopener">Open parcel menu ↗</a></div>`;
    $('#qrs').innerHTML = parcelCard + Array.from({ length: st.tables }, (_, i) => {
      const n = i + 1;
      const url = base.href + '?t=' + n;
      const qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      return `<div class="qcard"><div class="qn">Table</div><h3>${n}</h3>
        <div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true, alt: 'QR code for table ' + n })}</div>
        <p>Scan to see the menu &amp; order</p><small>${esc(st.name)}</small><br>
        <a href="${esc(url)}" target="_blank" rel="noopener">Open table ${n} ↗</a></div>`;
    }).join('');
  }
  $('#tableCount').addEventListener('change', e => {
    const n = Math.max(1, Math.min(60, parseInt(e.target.value, 10) || 1));
    e.target.value = n;
    S.setSettings({ tables: n }).catch(fail);
  });
  $('#printBtn').addEventListener('click', () => print());

  /* ---------- settings ---------- */
  const form = $('#settingsForm');
  function fillSettings() {
    const s = S.get().settings;
    ['name', 'currency', 'tax', 'service', 'review'].forEach(k => { form.elements[k].value = s[k] ?? ''; });
    $('#logoRemove').hidden = !s.logo;
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const review = form.elements.review.value.trim();
    if (review && !/^https:\/\/\S+$/.test(review)) { form.elements.review.focus(); return toast('The review link must start with https://'); }
    try {
      await S.setSettings({
        name: form.elements.name.value.trim() || 'My Restaurant',
        currency: form.elements.currency.value.trim() || '$',
        tax: Math.max(0, parseFloat(form.elements.tax.value) || 0),
        service: Math.max(0, parseFloat(form.elements.service.value) || 0),
        review
      });
    } catch (err) { return fail(); }
    $('#saved').hidden = false;
    setTimeout(() => { $('#saved').hidden = true; }, 2000);
  });

  /* logo: shrink to a small square image so it loads instantly everywhere */
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const size = 192, c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        const s = Math.min(img.width, img.height);   // centre crop to a square
        g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
        g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        URL.revokeObjectURL(img.src);
        let url = c.toDataURL('image/webp', 0.85);
        if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/png');
        if (url.length > 190000) url = c.toDataURL('image/jpeg', 0.8);
        resolve(url);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  $('#logoFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Please choose a PNG, JPG or WebP image');
    try {
      const logo = await shrink(f);
      await S.setSettings({ logo });
      toast('✅ Logo updated everywhere');
      $('#logoRemove').hidden = false;
    } catch (err) { toast('Couldn’t use that image — try another one'); }
  });
  $('#logoRemove').addEventListener('click', () => {
    S.setSettings({ logo: '' }).then(() => { toast('Logo removed — showing your initial'); $('#logoRemove').hidden = true; }, fail);
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-seed]');
    if (!b) return;
    b.disabled = true;
    S.seedDemo().then(() => { toast('Sample day loaded'); show('today'); }, fail).finally(() => { b.disabled = false; });
  });
  $('#clearOrders').addEventListener('click', () => {
    if (!confirm('Remove every order and waiter call? This can’t be undone.')) return;
    S.clearOrders().then(() => toast('All orders cleared'), fail);
  });
  $('#resetAll').addEventListener('click', () => {
    if (!confirm('Reset prices, sold-out dishes, settings and orders back to the start?')) return;
    S.reset().then(() => { fillSettings(); toast('Everything reset'); }, fail);
  });

  /* ---------- render ---------- */
  function render(force) {
    if (tab === 'today') renderToday();
    // don't redraw a list the owner is typing into
    if (tab === 'menu' && (force || !$('#menuList').contains(document.activeElement))) renderMenu();
    if (tab === 'tables') renderTables();
    if (tab === 'settings' && (force || !form.contains(document.activeElement))) fillSettings();
  }

  S.on(() => render());
  setInterval(() => tab === 'today' && renderToday(), 30000);
  show(location.hash.slice(1) || 'today');
  S.requireStaff('owner');
})();
