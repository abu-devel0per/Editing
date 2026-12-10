/* Order history for disputes and analytics. Shared by the kitchen (drawer)
   and the owner dashboard (History tab, with charts and CSV export). */
window.HistoryView = (() => {
  const S = Store, esc = S.esc;
  const DAY = 864e5;
  const RANGES = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7', '7 days'], ['30', '30 days']];
  const KINDS = [['all', 'All'], ['dine', '🪑 Dine in'], ['takeaway', '🛍️ Parcel']];
  const ST = { new: 'New', preparing: 'Preparing', ready: 'Ready', served: 'Served' };
  const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };

  function bounds(r) {
    const today = startOfDay();
    if (r === 'today') return [today, today + DAY];
    if (r === 'yesterday') return [today - DAY, today];
    return [today - (+r - 1) * DAY, today + DAY];
  }
  const dayLabel = t => {
    const d = startOfDay(t), today = startOfDay();
    if (d === today) return 'Today';
    if (d === today - DAY) return 'Yesterday';
    return new Date(t).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
  };
  const dur = (a, b) => a && b ? Math.max(0, Math.round((b - a) / 60000)) + ' min' : '';

  function mount(root, opts = {}) {
    const v = { range: 'today', kind: 'all', q: '', data: [], loading: false, error: '', open: new Set(), seq: 0 };
    const toast = opts.toast || (() => {});
    root.innerHTML = `<div class="h-bar">
        <div class="h-chips" data-r>${RANGES.map(([k, l]) => `<button type="button" data-range="${k}" aria-pressed="${k === v.range}">${l}</button>`).join('')}</div>
        <div class="h-chips" data-k>${KINDS.map(([k, l]) => `<button type="button" data-kind="${k}" aria-pressed="${k === v.kind}">${l}</button>`).join('')}</div>
      </div>
      <div class="h-bar" style="margin-top:8px"><input class="h-search" type="search" placeholder="Search order #, table, name, phone or dish" aria-label="Search orders">
        ${opts.csv ? '<button type="button" class="btn ghost sm" data-csv>⬇️ CSV</button>' : ''}
        <button type="button" class="btn ghost sm" data-refresh aria-label="Refresh">↻</button></div>
      <div data-out></div>`;
    const out = root.querySelector('[data-out]');

    async function load() {
      const my = ++v.seq;
      v.loading = true; v.error = ''; draw();
      try {
        const [a, b] = bounds(v.range);
        const rows = await S.history(a, b);
        if (my !== v.seq) return;
        v.data = rows;
      } catch (e) {
        if (my !== v.seq) return;
        v.error = 'Couldn’t load the history — check the connection.';
      }
      v.loading = false; draw();
    }

    function filtered() {
      const q = v.q.trim().toLowerCase().replace(/^#/, '');
      return v.data.filter(o => (v.kind === 'all' || o.kind === v.kind) && (!q ||
        String(o.no) === q || ('table ' + o.table) === q || String(o.table) === q ||
        [o.customer, o.phone, o.note, ...o.lines.map(l => l.name)].join(' ').toLowerCase().includes(q)));
    }

    function kpis(list) {
      const rev = list.reduce((a, o) => a + o.total, 0);
      const parcels = list.filter(o => o.kind === 'takeaway').length;
      const timed = list.filter(o => o.times.ready);
      const avgPrep = timed.length ? Math.round(timed.reduce((a, o) => a + (o.times.ready - o.created), 0) / timed.length / 60000) : null;
      return `<div class="h-kpis">
        <div class="h-kpi"><small>🧾 Orders</small><b>${list.length}</b></div>
        <div class="h-kpi"><small>💰 Revenue</small><b>${S.money(rev)}</b></div>
        <div class="h-kpi"><small>📊 Avg order</small><b>${list.length ? S.money(rev / list.length) : '—'}</b></div>
        <div class="h-kpi"><small>${opts.analytics ? '🛍️ Parcels' : '⏱️ Avg kitchen time'}</small><b>${opts.analytics ? (list.length ? Math.round(parcels / list.length * 100) + '%' : '—') : (avgPrep != null ? avgPrep + ' min' : '—')}</b></div>
      </div>`;
    }

    function charts(list) {
      const [a, b] = bounds(v.range);
      const multi = b - a > DAY;
      let bars;
      if (multi) {
        const days = Math.round((b - a) / DAY);
        bars = Array.from({ length: days }, (_, i) => {
          const d0 = a + i * DAY;
          const rev = list.filter(o => o.created >= d0 && o.created < d0 + DAY).reduce((s, o) => s + o.total, 0);
          return { rev, label: days > 10 ? new Date(d0).getDate() : new Date(d0).toLocaleDateString(undefined, { weekday: 'short' }), today: d0 === startOfDay() };
        });
      } else {
        const hrs = list.map(o => new Date(o.created).getHours());
        const lo = Math.min(11, ...hrs), hi = Math.max(22, ...hrs);
        bars = Array.from({ length: hi - lo + 1 }, (_, i) => ({
          rev: list.filter(o => new Date(o.created).getHours() === lo + i).reduce((s, o) => s + o.total, 0),
          label: (lo + i) % 12 === 0 ? '12' : (lo + i) % 12, today: false
        }));
      }
      const max = Math.max(1, ...bars.map(x => x.rev));
      const showVals = bars.length <= 8;
      const dishes = {};
      list.forEach(o => o.lines.forEach(l => { const d = dishes[l.name] = dishes[l.name] || { qty: 0, rev: 0 }; d.qty += l.qty; d.rev += l.qty * l.unit; }));
      const top = Object.entries(dishes).sort((x, y) => y[1].qty - x[1].qty).slice(0, 6);
      const topMax = top.length ? top[0][1].qty : 1;
      const hours = Array.from({ length: 24 }, (_, h) => list.filter(o => new Date(o.created).getHours() === h).length);
      const hMax = Math.max(1, ...hours), peak = hours.indexOf(hMax);
      const hh = h => (h % 12 || 12) + (h < 12 ? 'am' : 'pm');
      return `<div class="h-grid">
        <div class="h-card"><h3>📈 Revenue ${multi ? 'per day' : 'per hour'}</h3>
          <div class="h-chart">${bars.map(x => `<div class="${x.today ? 'today' : ''}" title="${S.money(x.rev)}">${showVals && x.rev ? `<em>${S.money(Math.round(x.rev))}</em>` : ''}<i style="height:${Math.round(x.rev / max * 100)}%"></i><span>${x.label}</span></div>`).join('')}</div></div>
        <div class="h-card"><h3>🏆 Top dishes</h3>
          ${top.length ? `<ul class="h-top">${top.map(([n, d]) => `<li style="--w:${Math.round(d.qty / topMax * 100)}%"><span>${esc(n)}</span><b>${d.qty}</b></li>`).join('')}</ul>` : '<p class="p-empty">No orders</p>'}
          <h3 style="margin-top:16px">⏰ Busiest hours${list.length ? ` · peak ${hh(peak)}` : ''}</h3>
          <div class="h-hours">${hours.map((n, i) => `<i class="${i === peak && n ? 'pk' : ''}" style="height:${Math.round(n / hMax * 100)}%" title="${hh(i)}: ${n} order${n === 1 ? '' : 's'}"></i>`).join('')}</div>
          <div class="h-hours-l"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>12am</span></div></div>
      </div>`;
    }

    function row(o) {
      const who = o.kind === 'takeaway' ? `🛍️ ${esc(o.customer || 'Parcel')}` : `🪑 Table ${o.table}`;
      const items = o.lines.map(l => `${l.qty}× ${l.name}`).join(', ');
      const t = o.times || {};
      const tl = [['Ordered', o.created], ['Started', t.preparing], ['Ready', t.ready], [o.kind === 'takeaway' ? 'Collected' : 'Served', t.served]]
        .filter(x => x[1]).map(([k, x]) => `<span>${k} <b>${S.clock(x)}</b></span>`).join('');
      const took = dur(o.created, t.served || t.ready);
      return `<div class="h-o${v.open.has(o.id) ? ' open' : ''}" data-id="${o.id}">
        <button type="button" data-toggle aria-expanded="${v.open.has(o.id)}"><span class="h-no">#${o.no}</span>
          <span class="h-who"><b>${who}</b><small>${S.clock(o.created)} · ${esc(items)}</small></span>
          <span class="h-amt"><b>${S.money(o.total)}</b><span class="st ${o.status}">${o.kind === 'takeaway' && o.status === 'served' ? 'Collected' : ST[o.status]}</span></span></button>
        <div class="h-det">
          <ul>${o.lines.map(l => `<li><span><b>${l.qty}×</b> ${esc(l.name)}${l.picks && l.picks.length ? `<small>${esc(l.picks.join(' · '))}</small>` : ''}${l.note ? `<small>“${esc(l.note)}”</small>` : ''}</span><span>${S.money(l.unit * l.qty)}</span></li>`).join('')}</ul>
          ${o.note ? `<p style="margin:8px 0 0;color:var(--gold)">📝 ${esc(o.note)}</p>` : ''}
          <div class="h-tl">${tl}${took ? `<span>Took <b>${took}</b></span>` : ''}</div>
          <div class="h-meta"><span>${o.source === 'staff' ? '🧑‍🍳 Placed by staff' : '📱 Guest’s phone'}</span>
            ${o.phone ? `<span>📞 <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></span>` : ''}
            <span>${new Date(o.created).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
          ${opts.recall && o.status === 'served' ? `<div class="h-acts"><button type="button" class="btn ghost sm" data-recall="${o.id}">↩︎ Bring back to Ready</button></div>` : ''}
        </div></div>`;
    }

    function draw() {
      root.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', b.dataset.range === v.range));
      root.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === v.kind));
      if (v.loading && !v.data.length) { out.innerHTML = '<div class="h-none"><span>⏳</span>Loading orders…</div>'; return; }
      if (v.error) { out.innerHTML = `<div class="h-none"><span>📡</span>${v.error}</div>`; return; }
      const list = filtered();
      let html = kpis(list) + (opts.analytics ? charts(list) : '');
      if (!list.length) html += `<div class="h-none"><span>📭</span>${v.q ? 'No orders match your search' : 'No orders in this period'}</div>`;
      else {
        let last = '';
        html += '<div class="h-list">' + list.slice(0, 400).map(o => {
          const d = dayLabel(o.created);
          const head = d !== last ? `<p class="h-day">${d}</p>` : '';
          last = d;
          return head + row(o);
        }).join('') + '</div>';
        if (list.length > 400) html += `<p class="p-empty">Showing the latest 400 of ${list.length} — narrow the range or search${opts.csv ? ', or export CSV' : ''}</p>`;
      }
      out.innerHTML = html;
    }

    function csv() {
      const list = filtered();
      const q = x => `"${String(x == null ? '' : x).replace(/"/g, '""')}"`;
      const head = ['Order', 'Date', 'Time', 'Type', 'Table', 'Name', 'Phone', 'Items', 'Note', 'Total', 'Status', 'Placed by'];
      const rows = list.map(o => [o.no, new Date(o.created).toLocaleDateString('en-CA'), S.clock(o.created), o.kind === 'takeaway' ? 'Parcel' : 'Dine in',
        o.table || '', o.customer, o.phone, o.lines.map(l => `${l.qty}x ${l.name}${l.picks && l.picks.length ? ' (' + l.picks.join(', ') + ')' : ''}`).join('; '),
        o.note, o.total.toFixed(2), o.status, o.source === 'staff' ? 'Staff' : 'Guest']);
      const blob = new Blob([[head, ...rows].map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `orders-${v.range}-${new Date().toLocaleDateString('en-CA')}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }

    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.range) { v.range = b.dataset.range; v.data = []; v.open.clear(); return load(); }
      if (b.dataset.kind) { v.kind = b.dataset.kind; return draw(); }
      if ('refresh' in b.dataset) return load();
      if ('csv' in b.dataset) return csv();
      if ('toggle' in b.dataset) {
        const id = b.closest('.h-o').dataset.id;
        v.open.has(id) ? v.open.delete(id) : v.open.add(id);
        b.closest('.h-o').classList.toggle('open');
        return;
      }
      if (b.dataset.recall) {
        S.setStatus(b.dataset.recall, 'ready').then(() => { toast('↩︎ Back on the Ready column'); load(); }).catch(() => toast('Couldn’t save that — check the connection'));
      }
    });
    root.querySelector('.h-search').addEventListener('input', e => { v.q = e.target.value; draw(); });
    // settings (currency, name) can arrive after the history: redraw, no refetch
    let sig = '';
    S.on(st => { const s2 = st.settings.currency + st.settings.name; if (s2 !== sig) { sig = s2; if (v.seq && !v.loading) draw(); } });

    return { refresh: load, get loaded() { return v.seq > 0; } };
  }
  return { mount };
})();
