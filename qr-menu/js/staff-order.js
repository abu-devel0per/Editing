/* Staff places an order for a guest without a phone (or with a flat battery):
   dine in → table, or parcel → name + phone; then dishes, note, send. */
window.StaffOrder = (() => {
  const S = Store, esc = S.esc;
  const CAT_EMOJI = { starters: '🥗', burgers: '🍔', pizza: '🍕', grill: '🥩', bowls: '🥙', desserts: '🍰', drinks: '🥤' };
  let p = null, st = null;

  const blank = () => ({ kind: 'dine', table: null, name: '', phone: '', lines: [], note: '', cat: MENU.categories[0].id, open: null, sel: {} });

  function unitOf(it, sel) {
    let unit = it.price; const picks = [];
    it.opts.forEach(g => (sel[g.id] || []).forEach(cid => {
      const c = g.choices.find(x => x.id === cid);
      if (!c || cid === 'none') return;
      unit += c.price || 0;
      picks.push(g.type === 'many' ? '+ ' + c.name : c.name);
    }));
    return { unit, picks };
  }
  function defaultSel(it) {
    const sel = {};
    it.opts.forEach(g => { if (g.type === 'one' && !g.required && g.choices.some(c => c.id === 'none')) sel[g.id] = ['none']; });
    return sel;
  }
  function add(it, sel) {
    const { unit, picks } = unitOf(it, sel);
    const key = it.id + '|' + picks.join('|');
    const same = st.lines.find(l => l.key === key);
    if (same) same.qty += 1;
    else st.lines.push({ key, id: it.id, name: it.name, qty: 1, unit, picks, note: '' });
  }
  const qtyOf = id => st.lines.filter(l => l.id === id).reduce((a, l) => a + l.qty, 0);

  function problem() {
    if (st.kind === 'dine' && !st.table) return 'Pick a table';
    if (st.kind === 'takeaway' && !st.name.trim()) return 'Add the guest’s name';
    if (st.kind === 'takeaway' && S.phone(st.phone) === null) return 'Fix the phone number';
    if (!st.lines.length) return 'Add at least one dish';
    return '';
  }

  function itemHTML(it) {
    const n = qtyOf(it.id);
    const simple = !it.opts.length;
    let right;
    if (it.soldOut) right = '<span class="p-total">Sold out</span>';
    else if (simple && n) right = `<span class="p-step"><button type="button" data-dec="${it.id}" aria-label="One less">−</button><output>${n}</output><button type="button" data-inc="${it.id}" aria-label="One more">+</button></span>`;
    else right = `<button type="button" class="p-add" data-pick="${it.id}">${n ? n + ' · Add' : 'Add'}</button>`;
    let opts = '';
    if (st.open === it.id) {
      opts = `<div class="p-opts">${it.opts.map(g => {
        const chosen = st.sel[g.id] || [];
        return `<div class="p-og" data-g="${g.id}"><b>${esc(g.name)} ${g.required ? '<em>required</em>' : ''}</b><div class="p-chips">${g.choices.map(c =>
          `<label><input type="${g.type === 'one' ? 'radio' : 'checkbox'}" name="so-${g.id}" value="${c.id}" ${chosen.includes(c.id) ? 'checked' : ''} ${g.type === 'many' && g.max && !chosen.includes(c.id) && chosen.length >= g.max ? 'disabled' : ''}><span>${esc(c.name)}${c.price ? ' +' + S.money(c.price) : ''}</span></label>`).join('')}</div></div>`;
      }).join('')}<button type="button" class="btn sm" data-confirm="${it.id}">Add · ${S.money(unitOf(it, st.sel).unit)}</button></div>`;
    }
    return `<div class="p-item${it.soldOut ? ' out' : ''}"><div class="p-row"><span><b>${esc(it.name)}</b><small>${S.money(it.price)}${it.opts.some(g => g.required) ? ' · has choices' : ''}</small></span>${right}</div>${opts}</div>`;
  }

  function render() {
    const tables = S.get().settings.tables;
    const q = (p.body.querySelector('#soQ') || {}).value || '';
    const items = S.items().filter(i => q ? (i.name + ' ' + i.desc).toLowerCase().includes(q.toLowerCase()) : i.cat === st.cat);
    const t = S.totals(st.lines);
    const scroll = p.body.scrollTop;
    p.body.innerHTML = `
      <div class="pnl-h"><span class="n">1</span>Who is it for?</div>
      <div class="p-seg" role="radiogroup"><button type="button" role="radio" data-kind="dine" aria-checked="${st.kind === 'dine'}">🪑 Dine in</button><button type="button" role="radio" data-kind="takeaway" aria-checked="${st.kind === 'takeaway'}">🛍️ Parcel</button></div>
      ${st.kind === 'dine'
        ? `<div class="p-tables">${Array.from({ length: tables }, (_, i) => `<button type="button" data-t="${i + 1}" class="${st.table === i + 1 ? 'cur' : ''}" aria-label="Table ${i + 1}">${i + 1}</button>`).join('')}</div>`
        : `<label class="p-field"><span>Guest name</span><input id="soName" maxlength="40" value="${esc(st.name)}" placeholder="e.g. Ayesha" autocomplete="off"></label>
           <label class="p-field${st.phone && S.phone(st.phone) === null ? ' bad' : ''}"><span>Phone <i>optional</i></span><input id="soPhone" type="tel" inputmode="tel" maxlength="13" value="${esc(st.phone)}" placeholder="10 digits, or +91 and 10 digits" autocomplete="off"><em class="field-err">Enter 10 digits, or +91 followed by 10 digits</em></label>`}
      <div class="pnl-h"><span class="n">2</span>Dishes</div>
      <input class="p-input" id="soQ" type="search" placeholder="🔎 Search the menu" value="${esc(q)}" autocomplete="off">
      ${q ? '' : `<div class="p-cats">${MENU.categories.map(c => `<button type="button" data-cat="${c.id}" class="${c.id === st.cat ? 'on' : ''}">${CAT_EMOJI[c.id] || ''} ${esc(c.name)}</button>`).join('')}</div>`}
      <div class="p-items">${items.map(itemHTML).join('') || '<p class="p-empty">Nothing matches</p>'}</div>
      <div class="pnl-h"><span class="n">3</span>Order summary</div>
      <div class="p-cart">${st.lines.length ? `<ul>${st.lines.map((l, i) => `<li><span class="pn">${l.qty}× ${esc(l.name)}${l.picks.length ? `<span class="pp">${esc(l.picks.join(' · '))}</span>` : ''}</span><span class="pr">${S.money(l.unit * l.qty)}</span><span class="p-step"><button type="button" data-ldec="${i}" aria-label="One less">−</button><button type="button" data-linc="${i}" aria-label="One more">+</button></span></li>`).join('')}</ul>` : '<p class="p-empty">No dishes yet</p>'}</div>
      <label class="p-field"><span>Note for the kitchen <i>optional</i></span><input id="soNote" maxlength="200" value="${esc(st.note)}" placeholder="Allergies, no onions…"></label>`;
    p.body.scrollTop = scroll;
    const why = problem();
    p.foot.innerHTML = `<span class="p-total">Total<b>${S.money(t.total)}</b></span><button type="button" class="btn" id="soSend" ${why ? 'disabled' : ''}>${why || '👨‍🍳 Send to kitchen'}</button>`;
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.kind) { st.kind = d.kind; return render(); }
    if (d.t) { st.table = +d.t; return render(); }
    if (d.cat) { st.cat = d.cat; st.open = null; return render(); }
    if (d.inc) { add(S.item(d.inc), {}); return render(); }
    if (d.dec) { const l = st.lines.find(x => x.id === d.dec && !x.picks.length); if (l && !--l.qty) st.lines.splice(st.lines.indexOf(l), 1); return render(); }
    if (d.pick) {
      const it = S.item(d.pick);
      if (!it.opts.length) { add(it, {}); return render(); }
      st.open = st.open === it.id ? null : it.id; st.sel = defaultSel(it);
      return render();
    }
    if (d.confirm) {
      const it = S.item(d.confirm);
      const miss = it.opts.find(g => g.required && !(st.sel[g.id] || []).length);
      if (miss) return toast('Choose: ' + miss.name.replace(/\?$/, ''));
      add(it, st.sel); st.open = null; return render();
    }
    if (d.linc) { st.lines[+d.linc].qty += 1; return render(); }
    if (d.ldec) { const l = st.lines[+d.ldec]; if (!--l.qty) st.lines.splice(+d.ldec, 1); return render(); }
    if (b.id === 'soSend') return send(b);
  }

  function onInput(e) {
    const el = e.target;
    if (el.id === 'soName') { st.name = el.value; syncFoot(); }
    if (el.id === 'soNote') st.note = el.value;
    if (el.id === 'soPhone') {
      const v = S.phoneTyping(el.value).slice(0, el.value.startsWith('+') ? 13 : 10);
      if (v !== el.value) el.value = v;
      st.phone = v;
      el.closest('.p-field').classList.remove('bad');
      syncFoot();
    }
    if (el.id === 'soQ') {
      const pos = el.selectionStart;
      render();
      const n = p.body.querySelector('#soQ'); n.focus(); n.setSelectionRange(pos, pos);
    }
  }
  function onChange(e) {
    const og = e.target.closest('.p-og');
    if (!og) return;
    st.sel[og.dataset.g] = [...og.querySelectorAll('input:checked')].map(i => i.value);
    render();
  }
  function syncFoot() {
    const why = problem(), b = p.foot.querySelector('#soSend');
    b.disabled = !!why; b.textContent = why || '👨‍🍳 Send to kitchen';
  }

  async function send(b) {
    if (problem()) return;
    b.disabled = true; b.textContent = 'Sending…';
    const info = st.kind === 'dine' ? { kind: 'dine', table: st.table } : { kind: 'takeaway', name: st.name.trim(), phone: S.phone(st.phone) || '' };
    try {
      const o = await S.staffPlaceOrder(info, st.lines.map(({ key, ...l }) => l), st.note.trim());
      toast(`✅ Order #${o.no} sent · ${S.where(o)}`);
      p.close();
    } catch (err) {
      toast(/bad_phone/.test(err.message) ? '📵 Enter 10 digits, or +91 followed by 10 digits' : 'Couldn’t send — check the connection');
      syncFoot();
    }
  }

  let toast = m => alert(m);
  function open(opts = {}) {
    if (opts.toast) toast = opts.toast;
    if (!p) {
      p = Panel.make({ title: 'New order for a guest', sub: 'For guests without a phone', foot: true });
      p.body.addEventListener('click', onClick);
      p.foot.addEventListener('click', onClick);
      p.body.addEventListener('input', onInput);
      p.body.addEventListener('change', onChange);
      p.body.addEventListener('focusout', e => { if (e.target.id === 'soPhone' && e.target.value) e.target.closest('.p-field').classList.toggle('bad', S.phone(e.target.value) === null); });
    }
    st = blank();
    render();
    p.open();
  }
  return { open };
})();
