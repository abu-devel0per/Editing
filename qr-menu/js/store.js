/* Shared state for the guest menu, kitchen screen and owner dashboard.
   Everything is kept in localStorage, so tabs in the same browser stay in
   sync live (via the "storage" event). A real deployment would swap this
   file for a backend (Supabase, Firebase, your own API) with the same API. */
(function () {
  const KEY = 'hearthfig:v1';
  const STATUSES = ['new', 'preparing', 'ready', 'served'];

  const defaults = () => ({
    settings: { name: 'Hearth & Fig', currency: '$', tax: 8, service: 0, tables: 12 },
    overrides: {},   // itemId -> { price?, soldOut? }
    orders: [],      // newest last
    calls: [],       // waiter / bill requests
    seq: 100         // order number counter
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
  const emit = () => subs.forEach(fn => fn(state));

  function save() {
    localStorage.setItem(KEY, JSON.stringify(state));
    emit();
  }

  /* Always re-read before writing so two tabs never overwrite each other */
  function update(fn) {
    state = load();
    const r = fn(state);
    save();
    return r;
  }

  addEventListener('storage', e => {
    if (e.key === KEY || e.key === null) { state = load(); emit(); }
  });

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- menu ---------- */
  function items() {
    return MENU.items.map(it => {
      const o = state.overrides[it.id] || {};
      return { ...it, price: o.price != null ? o.price : it.price, soldOut: !!o.soldOut, basePrice: it.price };
    });
  }
  const item = id => items().find(i => i.id === id);

  /* ---------- money ---------- */
  function money(n) {
    const c = state.settings.currency || '$';
    const v = (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '');
    return c + v;
  }

  function totals(lines) {
    const s = state.settings;
    const sub = lines.reduce((a, l) => a + l.unit * l.qty, 0);
    const service = sub * (s.service || 0) / 100;
    const tax = (sub + service) * (s.tax || 0) / 100;
    return { sub, service, tax, total: sub + service + tax, count: lines.reduce((a, l) => a + l.qty, 0) };
  }

  /* ---------- orders ---------- */
  function placeOrder(table, lines, note) {
    return update(st => {
      st.seq += 1;
      const now = Date.now();
      const order = {
        id: uid(), no: st.seq, table: +table,
        lines: lines.map(l => ({ id: l.id, name: l.name, qty: l.qty, unit: l.unit, picks: l.picks, note: l.note || '' })),
        note: note || '', status: 'new', created: now, times: { new: now }
      };
      order.total = totals(order.lines).total;
      st.orders.push(order);
      return order;
    });
  }

  function setStatus(id, status) {
    update(st => {
      const o = st.orders.find(x => x.id === id);
      if (!o) return;
      o.status = status;
      o.times[status] = Date.now();
      // going backwards: forget later timestamps
      STATUSES.slice(STATUSES.indexOf(status) + 1).forEach(s => delete o.times[s]);
    });
  }

  function advance(id) {
    const o = state.orders.find(x => x.id === id);
    if (!o) return;
    const i = STATUSES.indexOf(o.status);
    if (i < STATUSES.length - 1) setStatus(id, STATUSES[i + 1]);
  }

  /* Rough wait estimate: slowest dish + 2 minutes per order ahead in the queue */
  function eta(order) {
    if (order.status === 'ready' || order.status === 'served') return 0;
    const prep = Math.max(...order.lines.map(l => (MENU.items.find(i => i.id === l.id) || { prep: 8 }).prep));
    const ahead = state.orders.filter(o => o.created < order.created && (o.status === 'new' || o.status === 'preparing')).length;
    const start = order.times.preparing || order.created;
    const left = Math.ceil((start + (prep + ahead * 2) * 60000 - Date.now()) / 60000);
    return Math.max(1, left);
  }

  /* ---------- waiter calls ---------- */
  function call(table, type) {
    update(st => {
      if (st.calls.some(c => c.table === +table && c.type === type)) return;
      st.calls.push({ id: uid(), table: +table, type, at: Date.now() });
    });
  }
  const clearCall = id => update(st => { st.calls = st.calls.filter(c => c.id !== id); });

  /* ---------- owner ---------- */
  function setOverride(id, patch) {
    update(st => {
      const o = { ...(st.overrides[id] || {}), ...patch };
      if (o.price === MENU.items.find(i => i.id === id).price) delete o.price;
      if (!o.soldOut) delete o.soldOut;
      if (Object.keys(o).length) st.overrides[id] = o; else delete st.overrides[id];
    });
  }
  const setSettings = patch => update(st => { st.settings = { ...st.settings, ...patch }; });

  function reset() {
    localStorage.removeItem(KEY);
    state = defaults();
    save();
  }

  /* Fill the day with realistic orders so the kitchen and dashboard have something to show */
  function seedDemo() {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const menu = items();
    const mkLine = () => {
      const it = pick(menu);
      const picks = [];
      let unit = it.price;
      it.opts.forEach(g => {
        if (g.type === 'one' && g.required) {
          const c = pick(g.choices); picks.push(c.name); unit += c.price || 0;
        } else if (g.type === 'many' && Math.random() < 0.3) {
          const c = pick(g.choices); picks.push('+ ' + c.name); unit += c.price || 0;
        }
      });
      return { id: it.id, name: it.name, qty: Math.random() < 0.2 ? 2 : 1, unit, picks, note: '' };
    };
    update(st => {
      const now = Date.now();
      const open = new Date(); open.setHours(11, 0, 0, 0);
      const span = Math.max(60, (now - open) / 60000 - 30); // minutes from opening until 30 min ago
      const tables = st.settings.tables;
      const make = (created, status) => {
        st.seq += 1;
        const lines = Array.from({ length: 1 + Math.floor(Math.random() * 4) }, mkLine);
        const o = { id: uid(), no: st.seq, table: 1 + Math.floor(Math.random() * tables), lines,
          note: Math.random() < 0.15 ? pick(['No onions please', 'Nut allergy at this table', 'Birthday — candle on dessert?', 'Bring drinks first']) : '',
          status, created, times: { new: created } };
        const idx = STATUSES.indexOf(status);
        if (idx >= 1) o.times.preparing = created + 60000 * (1 + Math.random() * 2);
        if (idx >= 2) o.times.ready = o.times.preparing + 60000 * (6 + Math.random() * 8);
        if (idx >= 3) o.times.served = o.times.ready + 60000 * (1 + Math.random() * 3);
        o.total = totals(lines).total;
        st.orders.push(o);
      };
      // served history across the day
      const n = 28 + Math.floor(Math.random() * 10);
      const past = Array.from({ length: n }, () => now - (30 + Math.random() * span) * 60000).sort((a, b) => a - b);
      past.forEach(t => make(t, 'served'));
      // live tickets
      [[18, 'ready'], [13, 'preparing'], [9, 'preparing'], [4, 'new'], [1.5, 'new']].forEach(([m, s]) => make(now - m * 60000, s));
      st.orders.sort((a, b) => a.created - b.created);
    });
  }

  /* ---------- helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function ago(t) {
    const m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    return Math.floor(m / 60) + ' h ' + (m % 60) + ' min ago';
  }
  const clock = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  window.Store = {
    get: () => state, on: fn => (subs.add(fn), () => subs.delete(fn)), update,
    items, item, money, totals, placeOrder, setStatus, advance, eta, call, clearCall,
    setOverride, setSettings, reset, seedDemo, esc, ago, clock, STATUSES
  };
})();
