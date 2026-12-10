/* Shared state for the guest menu, kitchen screen and owner dashboard.

   Two modes, same API:
   - Live: js/config.js has a Supabase url + key. Orders, waiter calls, menu
     changes and settings live in the database and every phone, kitchen
     screen and dashboard updates in real time.
   - Demo: no config. Everything is kept in this browser's localStorage and
     tabs stay in sync through the "storage" event.

   Reads are synchronous (Store.get(), Store.items() …). Writes return promises. */
(function () {
  const STATUSES = ['new', 'preparing', 'ready', 'served'];
  const cfg = window.QRM_CONFIG || {};
  const LIVE = !!(cfg.url && cfg.key && window.supabase);
  const KEY = LIVE ? 'hearthfig:live-cache' : 'hearthfig:v1';
  const PIN_KEY = 'hearthfig:pin';

  const defaults = () => ({
    settings: { name: 'Hearth & Fig', currency: '$', tax: 8, service: 0, tables: 12, logo: '', review: '' },
    overrides: {},   // itemId -> { price?, soldOut? }
    orders: [],      // oldest first
    calls: [],       // waiter / water / bill requests
    seq: 100         // order number counter (demo mode)
  });

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s) return defaults();
      const d = defaults();
      return { ...d, ...s, settings: { ...d.settings, ...s.settings } };
    } catch (e) { return defaults(); }
  }

  let state = load();
  const subs = new Set();
  const emit = () => { try { applyBrand(); } catch (e) { /* page without brand slots */ } subs.forEach(fn => fn(state)); };
  const cache = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ } };

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- pure helpers ---------- */
  function items() {
    return MENU.items.map(it => {
      const o = state.overrides[it.id] || {};
      return { ...it, price: o.price != null ? o.price : it.price, soldOut: !!o.soldOut, basePrice: it.price };
    });
  }
  const item = id => items().find(i => i.id === id);

  function money(n) {
    const c = state.settings.currency || '$';
    return c + (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '');
  }

  function totals(lines) {
    const s = state.settings;
    const sub = lines.reduce((a, l) => a + l.unit * l.qty, 0);
    const service = sub * (s.service || 0) / 100;
    const tax = (sub + service) * (s.tax || 0) / 100;
    return { sub, service, tax, total: sub + service + tax, count: lines.reduce((a, l) => a + l.qty, 0) };
  }

  /* Rough wait estimate: slowest dish + 2 minutes per order ahead in the queue */
  function eta(order) {
    if (order.status === 'ready' || order.status === 'served') return 0;
    const prep = Math.max(...order.lines.map(l => (MENU.items.find(i => i.id === l.id) || { prep: 8 }).prep));
    const ahead = state.orders.filter(o => o.created < order.created && (o.status === 'new' || o.status === 'preparing')).length;
    const start = order.times.preparing || order.created;
    return Math.max(1, Math.ceil((start + (prep + ahead * 2) * 60000 - Date.now()) / 60000));
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function ago(t) {
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    return Math.floor(m / 60) + ' h ' + (m % 60) + ' min ago';
  }
  const clock = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  /* This phone's own id: every order it places carries it, so the guest sees
     only their own orders and their past visits on this phone. */
  const DEVICE_KEY = 'hearthfig:device';
  function device() {
    let d = localStorage.getItem(DEVICE_KEY);
    if (!d) { d = 'd' + uid() + uid(); try { localStorage.setItem(DEVICE_KEY, d); } catch (e) { /* private mode */ } }
    return d;
  }

  /* Indian mobile numbers: 10 digits, or +91 and 10 digits. Returns the cleaned number, '' for empty, or null if invalid. */
  function phone(v) {
    const p = String(v || '').replace(/\s+/g, '');
    if (!p) return '';
    return /^(\+91)?[0-9]{10}$/.test(p) ? p : null;
  }
  /* keep only digits and one leading + while typing */
  const phoneTyping = v => { const t = String(v).replace(/[^0-9+]/g, ''); return (t[0] === '+' ? '+' : '') + t.replace(/\+/g, ''); };

  /* Logo or the first letter of the name, everywhere the brand appears */
  const initial = n => ((String(n || '').match(/[\p{L}\p{N}]/u) || ['?'])[0]).toUpperCase();
  function markHTML(st) {
    const s = (st || state).settings;
    return s.logo ? `<img src="${esc(s.logo)}" alt="">` : `<span>${esc(initial(s.name))}</span>`;
  }
  let lastBrand = '';
  function applyBrand() {
    const s = state.settings;
    const sig = s.name + '|' + s.logo.length + s.logo.slice(-40);
    document.querySelectorAll('[data-brand-name]').forEach(el => { el.textContent = s.name; });
    document.querySelectorAll('[data-brand-welcome]').forEach(el => { el.textContent = 'Welcome to ' + s.name; });
    if (sig === lastBrand) return;
    lastBrand = sig;
    document.querySelectorAll('[data-brand-mark]').forEach(el => { el.innerHTML = markHTML(); el.classList.toggle('has-logo', !!s.logo); });
    const t = document.querySelector('title');
    if (t) { const part = t.dataset.part || ''; document.title = !part ? s.name : 'after' in t.dataset ? s.name + ' — ' + part : part + ' — ' + s.name; }
    let ic = document.querySelector('link[rel="icon"]');
    if (ic) ic.href = s.logo || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='15' fill='#1d1d1f'/><text x='32' y='43' font-family='-apple-system,Helvetica,Arial,sans-serif' font-size='32' font-weight='700' text-anchor='middle' fill='#fff'>${initial(s.name).replace(/[<&]/g, '')}</text></svg>`)}`;
  }

  /* "Table 4" or "Parcel · Ayesha" */
  const where = o => o.kind === 'takeaway' ? 'Parcel' + (o.customer ? ' · ' + o.customer : '') : 'Table ' + o.table;

  /* Local, optimistic versions of every change (used directly in demo mode,
     and to make live mode feel instant before the server confirms) */
  const mutate = {
    status(st, id, status) {
      const o = st.orders.find(x => x.id === id);
      if (!o) return;
      o.status = status;
      o.times = { ...o.times, [status]: Date.now() };
      STATUSES.slice(STATUSES.indexOf(status) + 1).forEach(s => delete o.times[s]);
    },
    clearCall(st, id) { st.calls = st.calls.filter(c => c.id !== id); },
    override(st, id, patch) {
      const o = { ...(st.overrides[id] || {}), ...patch };
      if (o.price === MENU.items.find(i => i.id === id).price) delete o.price;
      if (!o.soldOut) delete o.soldOut;
      if (Object.keys(o).length) st.overrides[id] = o; else delete st.overrides[id];
    },
    settings(st, patch) { st.settings = { ...st.settings, ...patch }; },
    clearOrders(st) { st.orders = []; st.calls = []; }
  };

  /* A realistic day of orders, so the kitchen and dashboard have something to show */
  function demoOrders() {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const menu = items().filter(i => !i.soldOut);
    const mkLine = () => {
      const it = pick(menu);
      const picks = [];
      let unit = it.price;
      it.opts.forEach(g => {
        if (g.type === 'one' && g.required) { const c = pick(g.choices); picks.push(c.name); unit += c.price || 0; }
        else if (g.type === 'many' && Math.random() < 0.3) { const c = pick(g.choices); picks.push('+ ' + c.name); unit += c.price || 0; }
      });
      return { id: it.id, name: it.name, qty: Math.random() < 0.2 ? 2 : 1, unit, picks, note: '' };
    };
    const now = Date.now();
    const open = new Date(); open.setHours(11, 0, 0, 0);
    const span = Math.max(60, (now - open) / 60000 - 30);
    const make = (created, status) => {
      const lines = Array.from({ length: 1 + Math.floor(Math.random() * 4) }, mkLine);
      const times = { new: created };
      const idx = STATUSES.indexOf(status);
      if (idx >= 1) times.preparing = created + 60000 * (1 + Math.random() * 2);
      if (idx >= 2) times.ready = times.preparing + 60000 * (6 + Math.random() * 8);
      if (idx >= 3) times.served = times.ready + 60000 * (1 + Math.random() * 3);
      Object.keys(times).forEach(k => { times[k] = Math.round(times[k]); });
      const parcel = Math.random() < 0.28;
      return { kind: parcel ? 'takeaway' : 'dine', table: parcel ? null : 1 + Math.floor(Math.random() * state.settings.tables),
        customer: parcel ? pick(['Ayesha', 'Omar', 'Daniel', 'Priya', 'Hassan', 'Sara', 'Leo', 'Fatima', 'Noah', 'Zara']) : '',
        lines, status, created: Math.round(created), times,
        note: Math.random() < 0.15 ? pick(['No onions please', 'Nut allergy at this table', 'Birthday — candle on dessert?', 'Bring drinks first']) : '' };
    };
    const n = 28 + Math.floor(Math.random() * 10);
    const out = Array.from({ length: n }, () => make(now - (30 + Math.random() * span) * 60000, 'served'));
    [[18, 'ready'], [13, 'preparing'], [9, 'preparing'], [4, 'new'], [1.5, 'new']].forEach(([m, s]) => out.push(make(now - m * 60000, s)));
    return out.sort((a, b) => a.created - b.created);
  }

  /* Served orders spread over an earlier day (for history and analytics) */
  function pastDay(daysAgo) {
    const day = new Date(); day.setHours(11, 30, 0, 0); day.setDate(day.getDate() - daysAgo);
    const n = 14 + Math.floor(Math.random() * 14);
    return demoOrders().slice(0, n).map((o, i) => {
      const created = +day + Math.round((i / n) * 10 * 3600e3 + Math.random() * 20 * 60000);
      const shift = created - o.created;
      const times = {};
      Object.keys(o.times).forEach(k => { times[k] = o.times[k] + shift; });
      if (!times.served) { times.preparing = created + 120000; times.ready = created + 900000; times.served = created + 1100000; }
      return { ...o, created, times, status: 'served' };
    });
  }

  /* =====================================================================
     DEMO MODE — localStorage only
     ===================================================================== */
  function demoBackend() {
    function save() { cache(); emit(); }
    function update(fn) { state = load(); const r = fn(state); save(); return r; }
    addEventListener('storage', e => { if (e.key === KEY || e.key === null) { state = load(); emit(); } });

    return {
      ready: Promise.resolve(),
      requireStaff: () => Promise.resolve(),
      placeOrder(info, lines, note) {
        return Promise.resolve(update(st => {
          st.seq += 1;
          const now = Date.now();
          const parcel = info.kind === 'takeaway';
          const order = { id: uid(), no: st.seq, kind: parcel ? 'takeaway' : 'dine', table: parcel ? null : +info.table,
            customer: parcel ? (info.name || '').trim() : '', phone: parcel ? (phone(info.phone) || '') : '',
            device: info.staff ? '' : device(), visit: info.visit || '', source: info.staff ? 'staff' : 'guest',
            lines, note: note || '', status: 'new', created: now, times: { new: now } };
          order.total = totals(lines).total;
          st.orders.push(order);
          return order;
        }));
      },
      call(table, type) {
        return Promise.resolve(update(st => {
          if (!st.calls.some(c => c.table === +table && c.type === type)) st.calls.push({ id: uid(), table: +table, type, at: Date.now() });
        }));
      },
      staffPlaceOrder(info, lines, note) { return this.placeOrder({ ...info, staff: true }, lines, note); },
      history: (from, to) => Promise.resolve(load().orders.filter(o => o.created >= +from && o.created < +to).sort((a, b) => b.created - a.created)),
      myOrders: () => Promise.resolve(load().orders.filter(o => o.device === device()).sort((a, b) => b.created - a.created).slice(0, 100)),
      setStatus: (id, s) => Promise.resolve(update(st => mutate.status(st, id, s))),
      clearCall: id => Promise.resolve(update(st => mutate.clearCall(st, id))),
      setOverride: (id, patch) => Promise.resolve(update(st => mutate.override(st, id, patch))),
      setSettings: patch => Promise.resolve(update(st => mutate.settings(st, patch))),
      clearOrders: () => Promise.resolve(update(mutate.clearOrders)),
      reset() { localStorage.removeItem(KEY); state = defaults(); save(); return Promise.resolve(); },
      seedDemo() {
        const list = demoOrders().concat(...[1, 2, 3, 4, 5, 6].map(pastDay));
        return Promise.resolve(update(st => {
          list.forEach(o => { st.seq += 1; st.orders.push({ ...o, id: uid(), no: st.seq, total: totals(o.lines).total }); });
          st.orders.sort((a, b) => a.created - b.created);
        }));
      }
    };
  }

  /* =====================================================================
     LIVE MODE — Supabase
     ===================================================================== */
  function liveBackend() {
    const sb = supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: false } });
    const fromRow = r => ({ id: r.id, no: r.no, kind: r.kind || 'dine', table: r.table_no, customer: r.customer || '', phone: r.phone || '',
      device: r.device || '', visit: r.visit || '', source: r.source || 'guest',
      lines: r.lines, note: r.note, status: r.status,
      created: Date.parse(r.created), times: r.times || {}, total: +r.total });

    let pulling = null, again = false;
    async function pull() {
      if (pulling) { again = true; return pulling; }
      pulling = (async () => {
        const since = new Date(Date.now() - 36 * 3600e3).toISOString();
        const [s, ov, or, ca] = await Promise.all([
          sb.from('settings').select('*').eq('id', 1).single(),
          sb.from('overrides').select('*'),
          sb.from('orders').select('*').gte('created', since).order('created'),
          sb.from('calls').select('*').order('at')
        ]);
        const err = s.error || ov.error || or.error || ca.error;
        if (err) throw err;
        const overrides = {};
        ov.data.forEach(r => {
          const o = {};
          if (r.price != null) o.price = +r.price;
          if (r.sold_out) o.soldOut = true;
          overrides[r.item_id] = o;
        });
        state = {
          settings: { name: s.data.name, currency: s.data.currency, tax: +s.data.tax, service: +s.data.service, tables: s.data.tables, logo: s.data.logo || '', review: s.data.review_url || '' },
          overrides, seq: s.data.seq,
          orders: or.data.map(fromRow),
          calls: ca.data.map(r => ({ id: r.id, table: r.table_no, type: r.type, at: Date.parse(r.at) }))
        };
        cache();
        emit();
      })();
      try { await pulling; } catch (e) { console.warn('Sync failed', e.message); } finally {
        pulling = null;
        if (again) { again = false; pull(); }
      }
    }
    let t;
    const soon = () => { clearTimeout(t); t = setTimeout(pull, 120); };

    sb.channel('everything')
      .on('postgres_changes', { event: '*', schema: 'public' }, soon)
      .subscribe(status => { if (status === 'SUBSCRIBED') soon(); });
    setInterval(pull, 20000);                 // safety net if the socket drops
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
    addEventListener('online', pull);

    /* ---- staff PIN ---- */
    let pinPromise = null;
    function askPin(wrong) {
      if (pinPromise) return pinPromise;
      pinPromise = new Promise(resolve => {
        const wrap = document.createElement('div');
        wrap.className = 'pin-wrap';
        wrap.innerHTML = `<form class="pin-box" autocomplete="off">
          <h2>Staff PIN</h2>
          <p>${wrong ? 'That PIN didn’t work. Try again.' : 'Kitchen and owner screens are for staff. Enter your PIN to continue.'}</p>
          <input type="password" inputmode="numeric" maxlength="12" aria-label="Staff PIN" required>
          ${cfg.pinHint ? `<small>${esc(cfg.pinHint)}</small>` : ''}
          <button class="btn accent block" type="submit">Continue</button>
        </form>`;
        document.body.appendChild(wrap);
        const input = wrap.querySelector('input');
        setTimeout(() => input.focus(), 30);
        wrap.querySelector('form').addEventListener('submit', async e => {
          e.preventDefault();
          const pin = input.value.trim();
          const btn = wrap.querySelector('button');
          btn.disabled = true;
          const { error } = await sb.rpc('staff_check', { p_pin: pin });
          btn.disabled = false;
          if (error) {
            wrap.querySelector('p').textContent = /wrong_pin/.test(error.message) ? 'That PIN didn’t work. Try again.' : 'Can’t reach the server. Check the connection.';
            input.value = ''; input.focus();
            wrap.querySelector('.pin-box').classList.remove('shake'); void wrap.offsetWidth; wrap.querySelector('.pin-box').classList.add('shake');
            return;
          }
          localStorage.setItem(PIN_KEY, pin);
          wrap.remove();
          pinPromise = null;
          resolve(pin);
        });
      });
      return pinPromise;
    }
    const pin = () => localStorage.getItem(PIN_KEY) || askPin(false);

    /* Run a staff RPC, asking for the PIN again if it was changed */
    async function staff(fn, args, local) {
      if (local) { local(state); emit(); }
      let p = await pin();
      let { error } = await sb.rpc(fn, { p_pin: p, ...args });
      if (error && /wrong_pin/.test(error.message)) {
        localStorage.removeItem(PIN_KEY);
        p = await askPin(true);
        ({ error } = await sb.rpc(fn, { p_pin: p, ...args }));
      }
      if (error) { pull(); throw new Error(error.message); }
      soon();
    }

    return {
      ready: pull(),
      async requireStaff() {
        const saved = localStorage.getItem(PIN_KEY);
        if (saved) {
          const { error } = await sb.rpc('staff_check', { p_pin: saved });
          if (!error) return;
          if (!/wrong_pin/.test(error.message)) return; // offline: keep going, actions will retry
          localStorage.removeItem(PIN_KEY);
        }
        await askPin(false);
      },
      async placeOrder(info, lines, note) {
        const parcel = info.kind === 'takeaway';
        const { data, error } = await sb.rpc('place_order', {
          p_kind: parcel ? 'takeaway' : 'dine', p_table: parcel ? null : +info.table,
          p_name: parcel ? info.name : '', p_phone: parcel ? (phone(info.phone) || '') : '',
          p_lines: lines, p_note: note || '', p_device: device(), p_visit: info.visit || '' });
        if (error) throw new Error(error.message);
        const o = fromRow(data);
        if (!state.orders.some(x => x.id === o.id)) { state.orders.push(o); emit(); }
        soon();
        return o;
      },
      async staffPlaceOrder(info, lines, note) {
        const parcel = info.kind === 'takeaway';
        let p = await pin();
        const args = { p_kind: parcel ? 'takeaway' : 'dine', p_table: parcel ? null : +info.table,
          p_name: parcel ? info.name : '', p_phone: parcel ? (phone(info.phone) || '') : '', p_lines: lines, p_note: note || '' };
        let { data, error } = await sb.rpc('staff_place_order', { p_pin: p, ...args });
        if (error && /wrong_pin/.test(error.message)) {
          localStorage.removeItem(PIN_KEY); p = await askPin(true);
          ({ data, error } = await sb.rpc('staff_place_order', { p_pin: p, ...args }));
        }
        if (error) throw new Error(error.message);
        const o = fromRow(data);
        if (!state.orders.some(x => x.id === o.id)) { state.orders.push(o); emit(); }
        soon();
        return o;
      },
      async history(from, to) {
        let p = await pin();
        let { data, error } = await sb.rpc('staff_orders', { p_pin: p, p_from: new Date(from).toISOString(), p_to: new Date(to).toISOString() });
        if (error && /wrong_pin/.test(error.message)) {
          localStorage.removeItem(PIN_KEY); p = await askPin(true);
          ({ data, error } = await sb.rpc('staff_orders', { p_pin: p, p_from: new Date(from).toISOString(), p_to: new Date(to).toISOString() }));
        }
        if (error) throw new Error(error.message);
        return (data || []).map(fromRow);
      },
      async myOrders() {
        const { data, error } = await sb.from('orders').select('*').eq('device', device()).order('created', { ascending: false }).limit(100);
        if (error) throw new Error(error.message);
        return data.map(fromRow);
      },
      async call(table, type) {
        state.calls.push({ id: 'tmp-' + uid(), table: +table, type, at: Date.now() });
        emit();
        const { error } = await sb.rpc('request_call', { p_table: +table, p_type: type });
        soon();
        if (error) throw new Error(error.message);
      },
      setStatus: (id, s) => staff('set_order_status', { p_id: id, p_status: s }, st => mutate.status(st, id, s)),
      clearCall: id => staff('clear_call', { p_id: id }, st => mutate.clearCall(st, id)),
      setOverride(id, patch) {
        const merged = { ...(state.overrides[id] || {}), ...patch };
        const base = MENU.items.find(i => i.id === id).price;
        return staff('set_override', {
          p_item: id,
          p_price: merged.price != null && merged.price !== base ? merged.price : null,
          p_sold_out: !!merged.soldOut
        }, st => mutate.override(st, id, patch));
      },
      setSettings(patch) {
        const s = { ...state.settings, ...patch };
        return staff('save_settings', { p_name: s.name, p_currency: s.currency, p_tax: s.tax, p_service: s.service, p_tables: s.tables,
          p_logo: s.logo || '', p_review_url: s.review || '' },
          st => mutate.settings(st, patch));
      },
      clearOrders: () => staff('clear_orders', {}, mutate.clearOrders),
      reset: () => staff('reset_all', {}, st => { Object.assign(st, defaults()); }),
      async seedDemo() {
        await staff('import_orders', { p_orders: demoOrders() });
        for (const d of [1, 2, 3, 4, 5, 6]) await staff('import_orders', { p_orders: pastDay(d) });
      }
    };
  }

  const api = LIVE ? liveBackend() : demoBackend();
  document.addEventListener('DOMContentLoaded', () => applyBrand());

  window.Store = {
    live: LIVE,
    get: () => state,
    on: fn => (subs.add(fn), () => subs.delete(fn)),
    ready: api.ready,
    requireStaff: api.requireStaff,
    items, item, money, totals, eta, esc, ago, clock, where, STATUSES,
    device, phone, phoneTyping, initial, markHTML, applyBrand,
    placeOrder: api.placeOrder,
    staffPlaceOrder: (i, l, n) => api.staffPlaceOrder(i, l, n),
    history: api.history,
    myOrders: api.myOrders,
    call: api.call,
    setStatus: api.setStatus,
    advance(id) {
      const o = state.orders.find(x => x.id === id);
      if (!o) return Promise.resolve();
      const i = STATUSES.indexOf(o.status);
      return i < STATUSES.length - 1 ? api.setStatus(id, STATUSES[i + 1]) : Promise.resolve();
    },
    clearCall: api.clearCall,
    setOverride: api.setOverride,
    setSettings: api.setSettings,
    clearOrders: api.clearOrders,
    reset: api.reset,
    seedDemo: api.seedDemo
  };
})();
