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
    $('#mTitle').textContent = { today: 'Today', history: 'History', menu: 'Menu', tables: 'QR codes', settings: 'Settings' }[t];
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
      const it = MENU.items.find(i => i.id === id);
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

  /* ---------- menu ---------- */
  function renderMenu() {
    const q = $('#mq').value.trim().toLowerCase();
    const items = S.items().filter(i => !q || (i.name + ' ' + i.desc).toLowerCase().includes(q));
    const cur = S.get().settings.currency;
    $('#menuList').innerHTML = MENU.categories.map(c => {
      const list = items.filter(i => i.cat === c.id);
      if (!list.length) return '';
      return `<div class="mcat"><h2>${esc(c.name)}</h2><div class="mlist">${list.map(i => `
        <div class="mrow${i.soldOut ? ' out' : ''}" data-id="${i.id}">
          <img src="${i.img}" alt="">
          <div class="nm"><b>${esc(i.name)}</b>${i.price !== i.basePrice ? `<small class="chg">Changed from ${money(i.basePrice)}</small>` : `<small>${esc(c.name)}</small>`}</div>
          <label class="pricein"><span>${esc(cur)}</span><input type="number" min="0" step="0.5" value="${i.price}" aria-label="Price of ${esc(i.name)}"></label>
          <label class="switch"><input type="checkbox" ${i.soldOut ? 'checked' : ''} aria-label="Sold out: ${esc(i.name)}"><i></i><span>${i.soldOut ? 'Sold out' : 'Available'}</span></label>
        </div>`).join('')}</div></div>`;
    }).join('') || '<p class="notice">No dishes match.</p>';
  }
  $('#mq').addEventListener('input', renderMenu);
  $('#menuList').addEventListener('change', e => {
    const row = e.target.closest('.mrow');
    if (!row) return;
    const id = row.dataset.id, it = S.item(id);
    if (e.target.type === 'checkbox') {
      S.setOverride(id, { soldOut: e.target.checked }).catch(fail);
      toast(`${it.name} is now ${e.target.checked ? 'sold out' : 'available'}`);
    } else {
      const v = Math.round(parseFloat(e.target.value) * 100) / 100;
      if (!(v >= 0)) { e.target.value = it.price; return; }
      S.setOverride(id, { price: v }).catch(fail);
      toast(`${it.name} now ${money(v)}`);
    }
    renderMenu();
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
  S.requireStaff();
})();
