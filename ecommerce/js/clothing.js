/* ELZA — Clothing category page */
(() => {
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const IMG = id => String(id).startsWith('img/') ? id : `img/${id}.jpg`; // other pages store full paths in the shared bag
const money = n => '$' + n.toLocaleString('en-US');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap, ST = window.ScrollTrigger, anim = !!(G && ST && !RM);
if (G && ST) G.registerPlugin(ST);

/* ---------- catalogue ---------- */
const P = [
  { id: 'umber-crew', name: 'Umber Merino Crew', cat: 'knitwear', price: 180, img: 'gen-umber', cut: 'umber', ar: .739, desc: 'Fine-gauge merino crew in deep umber. Soft, warm and light enough to layer.' },
  { id: 'ivory-cable', name: 'Ivory Cable Knit', cat: 'knitwear', price: 210, img: 'gen-ivory', cut: 'ivory', ar: .704, desc: 'Chunky fisherman cable in undyed ivory wool. A forever piece.' },
  { id: 'rust-bomber', name: 'Rust Satin Bomber', cat: 'coats', price: 340, img: 'gen-rust', cut: 'rust', ar: .833, desc: 'Liquid satin bomber with ribbed trims and a metal zip. Water-repellent.' },
  { id: 'navy-tee', name: 'Navy Heavy Tee', cat: 'shirts', price: 60, img: 'gen-navy', cut: 'navy', ar: .791, desc: 'Heavyweight cotton tee with a relaxed, boxy fit. Holds its shape.' },
  { id: 'sage-linen', name: 'Sage Linen Shirt', cat: 'shirts', price: 140, img: 'gen-sage', cut: 'sage', ar: .852, desc: 'Short-sleeve camp-collar shirt in washed sage linen.' },
  { id: 'noir-blazer', name: 'Noir Double-Breasted Blazer', cat: 'tailoring', price: 520, img: 'gen-blazer', cut: 'blazer', ar: .769, desc: 'Peak-lapel double-breasted blazer in jet wool. Sharp, never stiff.' },
  { id: 'lilac-rib', name: 'Lilac Rib Knit', cat: 'knitwear', price: 170, img: 'gen-lilac', cut: 'lilac', ar: .771, desc: 'Chunky rib in soft lilac with raglan sleeves.' },
  { id: 'sand-trench', name: 'Sand Trench', cat: 'coats', price: 590, img: 'gen-trench', cut: 'trench', ar: .58, desc: 'Belted double-breasted trench in dense cotton gabardine.' },
  { id: 'white-poplin', name: 'White Poplin Shirt', cat: 'shirts', price: 120, img: 'gen-white', cut: 'white', ar: .76, desc: 'Crisp cotton poplin with a clean point collar. The everyday essential.' },
  { id: 'indigo-chore', name: 'Indigo Chore Jacket', cat: 'coats', price: 260, img: 'gen-denim', cut: 'denim', ar: .832, desc: 'Rigid indigo denim chore jacket with four patch pockets.' },
  { id: 'atlas-shirt', name: 'Atlas Print Shirt', cat: 'shirts', price: 140, img: 'photo-1671736661957-60d25c55e17a', desc: 'Relaxed camp-collar shirt in a fine botanical print. Pure cotton.' },
  { id: 'fern-cardigan', name: 'Fern Cardigan', cat: 'knitwear', price: 210, img: 'photo-1687275162316-a7aa04b036d3', desc: 'Soft mohair-blend cardigan with horn buttons. Wear open or closed.' },
  { id: 'cloud-mohair', name: 'Cloud Mohair', cat: 'knitwear', price: 240, img: 'photo-1773747310674-b42a55d72003', desc: 'Featherlight open-knit mohair jumper. Layer over everything.' },
  { id: 'fringe-poncho', name: 'Fringe Poncho', cat: 'knitwear', price: 220, img: 'photo-1434389677669-e08b4cac3105', desc: 'Hand-crocheted cotton poncho with a fringed edge.' },
  { id: 'camel-coat', name: 'Camel Wrap Coat', cat: 'coats', price: 690, img: 'photo-1678700266327-8959be9622fd', badge: 'Bestseller', desc: 'Double-faced camel wool with a removable belt. Cut long and easy.' },
  { id: 'sand-suit', name: 'Sand Suit', cat: 'tailoring', price: 820, img: 'photo-1668952135120-7d997b1b3778', badge: 'New', desc: 'Soft-shouldered suit in sand wool twill. Wide, high-waisted trouser.' },
  { id: 'ivory-blazer', name: 'Ivory Blazer', cat: 'tailoring', price: 480, img: 'photo-1632149877166-f75d49000351', desc: 'Oversized double-breasted blazer in ivory crepe.' },
  { id: 'scarlet-blazer', name: 'Scarlet Blazer', cat: 'tailoring', price: 520, img: 'photo-1765044145286-2320351f2f03', badge: 'New', desc: 'Sharp single-breasted blazer in scarlet wool.' },
  { id: 'noir-coat', name: 'Noir Wool Coat', cat: 'coats', price: 720, img: 'photo-1626576352171-211d1cc5ec73', desc: 'A straight, dark overcoat in brushed wool. Notch lapel.' },
  { id: 'slate-overcoat', name: 'Slate Overcoat', cat: 'coats', price: 640, img: 'photo-1640817104629-503b41def570', desc: 'Long slate-grey overcoat in a wool-cashmere blend.' },
  { id: 'charcoal-coat', name: 'Charcoal Coat & Scarf', cat: 'coats', price: 760, img: 'photo-1644269444230-c6d1f2722e10', desc: 'Tailored charcoal coat, styled with a chunky knit scarf.' },
  { id: 'blush-set', name: 'Blush Knit Set', cat: 'knitwear', price: 290, img: 'photo-1765044006785-4b25587747c1', desc: 'Matching knit tee and wide trouser in blush.' },
];
const byId = id => P.find(p => p.id === id);
const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const soldOut = p => [p.name.length % 5]; // one sample size sold out per piece

/* ---------- nav, bag, toast (shared behaviour with the landing page) ---------- */
const nav = $('.nav'), prog = $('.progress i');
addEventListener('scroll', () => requestAnimationFrame(() => {
  const h = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
  const y = nav.getBoundingClientRect().bottom - 4; nav.classList.toggle('dark', $$('.svc').some(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; }));
}), { passive: true });
$('#burger').addEventListener('click', () => document.body.classList.toggle('menu'));
$$('#mnav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu')));
let tT; const toast = h => { const t = $('#toast'); t.innerHTML = h; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); };
$('#toast').addEventListener('click', e => { if (e.target.closest('button')) openCart(true); });
let cart = []; try { cart = JSON.parse(localStorage.getItem('elza-bag')) || []; } catch (e) {}
const save = () => { try { localStorage.setItem('elza-bag', JSON.stringify(cart)); } catch (e) {} };
const bagBtn = $('#bagBtn');
function render() {
  const n = cart.reduce((a, c) => a + c.qty, 0), t = cart.reduce((a, c) => a + c.qty * c.price, 0);
  $('#bagCount').textContent = n; $('#dCount').textContent = `(${n})`; $('#dTotal').textContent = money(t);
  $('#shipTxt').textContent = t >= 150 ? 'Free express shipping unlocked ✦' : `Add ${money(150 - t)} for free express shipping`;
  $('#shipBar').style.width = Math.min(100, t / 1.5) + '%';
  $('#dItems').innerHTML = cart.length ? cart.map((c, i) => `<div class="line"><img src="${IMG(c.img)}" alt=""><div><b>${c.name}</b><small>${c.cat}${c.size ? ' · ' + c.size : ''}</small>
    <div class="q"><button data-q="${i}" data-d="-1" aria-label="Decrease">−</button>${c.qty}<button data-q="${i}" data-d="1" aria-label="Increase">+</button></div></div>
    <div class="p">${money(c.price * c.qty)}<button class="rm" data-rm="${i}">Remove</button></div></div>`).join('') : '<p class="empty">Your bag is empty.</p>';
}
$('#dItems').addEventListener('click', e => {
  const q = e.target.closest('[data-q]'), rm = e.target.closest('[data-rm]');
  if (q) { const c = cart[+q.dataset.q]; c.qty += +q.dataset.d; if (c.qty < 1) cart.splice(+q.dataset.q, 1); }
  if (rm) cart.splice(+rm.dataset.rm, 1); if (q || rm) { save(); render(); }
});
function openCart(o) { document.body.classList.toggle('cart', o); $('#drawer').setAttribute('aria-hidden', String(!o)); }
bagBtn.addEventListener('click', () => openCart(true));
$('#dClose').addEventListener('click', () => openCart(false)); $('#scrim').addEventListener('click', () => openCart(false));
function add(items, fromEls) {
  const done = () => {
    items.forEach(it => { const key = it.name + (it.size || ''); const ex = cart.find(c => c.name + (c.size || '') === key); ex ? ex.qty++ : cart.push({ ...it, qty: 1 }); });
    save(); render(); bagBtn.classList.remove('bump'); void bagBtn.offsetWidth; bagBtn.classList.add('bump');
    toast(`${items.length > 1 ? items.length + ' pieces' : items[0].name} added <button>View bag</button>`);
  };
  if (!anim) return done();
  const b = bagBtn.getBoundingClientRect(), tl = G.timeline({ onComplete: done });
  fromEls.forEach((el, k) => {
    const a = el.getBoundingClientRect(), S = 72, f = document.createElement('img'); f.className = 'fly'; f.src = IMG(items[k] ? items[k].img : items[0].img);
    Object.assign(f.style, { width: S + 'px', height: S + 'px', left: a.left + a.width / 2 - S / 2 + 'px', top: a.top + a.height / 2 - S / 2 + 'px' }); document.body.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    tl.to(f, { x: dx, duration: .9, ease: 'power1.inOut' }, k * .08).to(f, { keyframes: [{ y: Math.min(-90, dy - 90), duration: .4, ease: 'power2.out' }, { y: dy, duration: .5, ease: 'power2.in' }] }, k * .08)
      .to(f, { scale: .2, opacity: .6, duration: .9, ease: 'power1.in', onComplete: () => f.remove() }, k * .08);
  });
}
const item = (p, size) => ({ name: p.name, cat: 'Clothing', price: p.price, img: p.img, size });
const sizeButtons = (p, sel) => SIZES.map((s, i) => `<button data-s="${s}"${soldOut(p).includes(i) ? ' disabled' : ''}${s === sel ? ' class="on"' : ''}>${s}</button>`).join('');

/* ---------- quick view ---------- */
const qv = $('#qv'); let qvP = null, qvSize = 'M';
function openQV(id) {
  qvP = byId(id); if (!qvP) return; qvSize = soldOut(qvP).includes(2) ? 'S' : 'M';
  $('#qvImg').src = IMG(qvP.img); $('#qvImg').alt = qvP.name; $('#qvCat').textContent = qvP.cat[0].toUpperCase() + qvP.cat.slice(1);
  $('#qvName').textContent = qvP.name; $('#qvPrice').textContent = money(qvP.price); $('#qvDesc').textContent = qvP.desc;
  $('#qvSizes').innerHTML = sizeButtons(qvP, qvSize); qv.hidden = false; document.body.style.overflow = 'hidden'; $('#qvClose').focus();
  if (anim) G.fromTo('.qv-box', { y: 40, scale: .96, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .5, ease: 'power3.out' });
}
const closeQV = () => { qv.hidden = true; document.body.style.overflow = ''; };
$('#qvClose').addEventListener('click', closeQV); qv.addEventListener('click', e => { if (e.target === qv) closeQV(); });
$('#qvSizes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; qvSize = b.dataset.s; $$('#qvSizes button').forEach(x => x.classList.toggle('on', x === b)); });
$('#qvAdd').addEventListener('click', () => { add([item(qvP, qvSize)], [$('#qvImg')]); closeQV(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { closeQV(); openCart(false); document.body.classList.remove('menu'); } });
document.addEventListener('click', e => { const q = e.target.closest('[data-qv]'); if (q) openQV(q.dataset.qv); });

/* ---------- THE RAIL: garments hang side-on, turn to face you on hover, click to focus ---------- */
const railP = P.filter(p => p.cut), hangers = $('#hangers'), CUT = p => `img/cut/${p.cut}.png`;
const pad = n => String(n).padStart(2, '0');
hangers.innerHTML = railP.map((p, i) => `<button class="hg" style="--ar:${p.ar}" data-i="${i}" aria-label="${p.name}, ${money(p.price)}"><i class="hook"></i><span class="g"><img src="${CUT(p)}" alt="" draggable="false"></span></button>`).join('');
const hgs = $$('.hg', hangers);
let cur = -1;
function turn(i) {
  if (i === cur) return; cur = i; const p = railP[i];
  hgs.forEach((h, k) => { h.classList.toggle('on', k === i); h.classList.toggle('l1', k === i - 1); h.classList.toggle('r1', k === i + 1); });
  $('#capName').textContent = p.name; $('#capPrice').textContent = money(p.price); $('#capN').textContent = `${pad(i + 1)} / ${pad(railP.length)}`;
  const rack = $('.rack'); if (rack.scrollWidth > rack.clientWidth + 4) setTimeout(() => rack.scrollTo({ left: hgs[i].offsetLeft + hgs[i].offsetWidth / 2 - rack.clientWidth / 2, behavior: RM ? 'auto' : 'smooth' }), 820);
  if (anim) G.fromTo('#cap .ci', { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: .35, stagger: .04, ease: 'power2.out', overwrite: true });
}
let lastPt = 'mouse'; ['pointerover', 'pointerdown'].forEach(t => addEventListener(t, e => { lastPt = e.pointerType; }, true));
hgs.forEach((h, i) => {
  h.addEventListener('mouseenter', () => lastPt !== 'touch' && turn(i));
  h.addEventListener('focus', () => h.matches(':focus-visible') && turn(i));
  h.addEventListener('click', () => { if (lastPt === 'touch' && cur !== i) return turn(i); openFocus(i, h); });
});
$('#capBtn').addEventListener('click', () => openFocus(cur, hgs[cur]));

/* focus mode: the rail blurs back, the garment comes forward */
const fx = $('#focus'); let fi = 0, fSize = 'M', busy = false;
function fill(i) {
  fi = (i + railP.length) % railP.length; const p = railP[fi];
  fSize = soldOut(p).includes(2) ? 'S' : 'M';
  $('#fImg').src = CUT(p); $('#fImg').alt = p.name;
  $('#fCount').textContent = `${pad(fi + 1)} / ${pad(railP.length)}`; $('#fName').textContent = p.name;
  $('#fDesc').textContent = p.desc; $('#fPrice').textContent = money(p.price); $('#fSizes').innerHTML = sizeButtons(p, fSize);
}
function openFocus(i, from) {
  fill(i); fx.hidden = false; document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => {
    fx.classList.add('in'); $('#fClose').focus({ preventScroll: true });
    if (!anim || !from) return;
    const a = $('img', from).getBoundingClientRect(), b = $('#fImg').getBoundingClientRect();
    G.fromTo('#fImg', { x: a.left + a.width / 2 - (b.left + b.width / 2), y: a.top - b.top, scale: a.height / b.height, opacity: 1 }, { x: 0, y: 0, scale: 1, duration: .85, ease: 'power3.inOut' });
    G.fromTo('.f-ui', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .6, stagger: .06, delay: .35, ease: 'power3.out' });
  });
}
function closeFocus() {
  if (fx.hidden) return; fx.classList.remove('in'); turn(fi);
  const end = () => { fx.hidden = true; document.body.style.overflow = ''; hgs[fi].focus({ preventScroll: true }); };
  if (!anim) return end();
  G.to('#fImg, .f-ui', { opacity: 0, y: 20, duration: .3, onComplete: () => { G.set('#fImg, .f-ui', { clearProps: 'all' }); end(); } });
}
function step(d) {
  if (!anim) return fill(fi + d);
  if (busy) return; busy = true;
  G.timeline({ onComplete: () => { busy = false; } })
    .to('#fImg', { x: -110 * d, rotationY: 40 * d, opacity: 0, duration: .3, ease: 'power2.in' })
    .to('.f-swap', { opacity: 0, y: -8, duration: .2 }, 0)
    .add(() => fill(fi + d))
    .fromTo('#fImg', { x: 110 * d, rotationY: -40 * d, opacity: 0 }, { x: 0, rotationY: 0, opacity: 1, duration: .6, ease: 'power3.out' })
    .fromTo('.f-swap', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .4, stagger: .04 }, '<.1');
}
$('#fPrev').addEventListener('click', () => step(-1)); $('#fNext').addEventListener('click', () => step(1));
$('#fClose').addEventListener('click', closeFocus); fx.addEventListener('click', e => { if (e.target === fx || e.target.classList.contains('fstage')) closeFocus(); });
fx.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); if (e.key === 'Escape') closeFocus(); });
$('#fSizes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; fSize = b.dataset.s; $$('#fSizes button').forEach(x => x.classList.toggle('on', x === b)); });
$('#fAdd').addEventListener('click', () => add([item(railP[fi], fSize)], [$('#fImg')]));
turn(Math.floor(railP.length / 2));

/* ---------- SHOP THE LOOK ---------- */
const LOOK = [
  { name: 'Cream Cropped Blazer', price: 460, x: 39, y: 40 }, { name: 'Noir Boxy Blazer', price: 480, x: 60, y: 38 },
  { name: 'Black Flared Trouser', price: 210, x: 37, y: 72 }, { name: 'Sand Wide Trouser', price: 230, x: 58, y: 74 }];
const lookImgId = 'photo-1715559522419-db7face19c1c';
$('#litems').innerHTML = LOOK.map((l, i) => `<li data-i="${i}"><span class="th" style="background-image:url(${IMG(lookImgId)});background-position:${l.x}% ${l.y}%"></span><div><b>${l.name}</b><small>Tailoring</small></div><em>${money(l.price)}</em></li>`).join('');
$('#lTotal').textContent = money(LOOK.reduce((a, l) => a + l.price, 0));
const pop = $('#pop');
const hl = i => {
  $$('.hot').forEach((h, k) => h.classList.toggle('on', k === i)); $$('#litems li').forEach((l, k) => l.classList.toggle('on', k === i));
  if (i < 0) return pop.classList.remove('on');
  Object.assign(pop.style, { left: LOOK[i].x + '%', top: LOOK[i].y + '%' }); $('b', pop).textContent = LOOK[i].name; $('span', pop).textContent = money(LOOK[i].price); pop.classList.add('on');
};
$$('.hot').forEach((h, i) => { h.addEventListener('mouseenter', () => hl(i)); h.addEventListener('focus', () => hl(i)); h.addEventListener('mouseleave', () => hl(-1)); h.addEventListener('blur', () => hl(-1)); });
$$('#litems li').forEach((l, i) => { l.addEventListener('mouseenter', () => hl(i)); l.addEventListener('mouseleave', () => hl(-1)); });
$('#lAdd').addEventListener('click', () => add(LOOK.map(l => ({ name: l.name, cat: 'Clothing', price: l.price, img: lookImgId })), $$('#litems .th')));

/* ---------- SHOP GRID: filter + sort + quick add ---------- */
let filter = 'all', sortBy = 'feat';
function drawGrid() {
  let list = P.filter(p => filter === 'all' || p.cat === filter);
  if (sortBy === 'low') list = [...list].sort((a, b) => a.price - b.price);
  if (sortBy === 'high') list = [...list].sort((a, b) => b.price - a.price);
  $('#grid').innerHTML = list.map(p => `<article class="pc" data-qv="${p.id}" tabindex="0" aria-label="${p.name}, ${money(p.price)}"><div class="im"><img src="${IMG(p.img)}" alt="${p.name}" loading="lazy">${p.badge ? `<span class="badge">${p.badge}</span>` : ''}
    <div class="qa"><span>Quick add</span>${SIZES.slice(1, 5).map((s, i) => `<button data-add="${p.id}" data-s="${s}"${soldOut(p).includes(i + 1) ? ' disabled' : ''} aria-label="Add ${p.name} size ${s}">${s}</button>`).join('')}</div></div>
    <div class="meta"><div>${p.name}<small>${p.cat[0].toUpperCase() + p.cat.slice(1)}</small></div><b>${money(p.price)}</b></div></article>`).join('');
  if (anim) G.fromTo('#grid .pc', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .05, ease: 'power3.out' });
}
$('#grid').addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (!b) return; e.stopPropagation();
  add([item(byId(b.dataset.add), b.dataset.s)], [b.closest('.im').querySelector('img')]);
}, true);
$('#grid').addEventListener('keydown', e => { const c = e.target.closest('.pc'); if (c && e.key === 'Enter' && e.target === c) openQV(c.dataset.qv); });
const setFilter = f => { filter = f; $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.f === f)); drawGrid(); };
$$('#tabs button').forEach(b => b.addEventListener('click', () => setFilter(b.dataset.f)));
$$('#heroChips a').forEach(a => a.addEventListener('click', () => setFilter(a.dataset.f)));
$('#sort').addEventListener('change', e => { sortBy = e.target.value; drawGrid(); });
$('#newsForm').addEventListener('submit', e => { e.preventDefault(); e.target.reset(); toast('You’re on the list ✦'); });
render(); drawGrid();
if (!anim) return;

/* ================= SCROLL CHOREOGRAPHY ================= */
$$('.chars .ln').forEach(ln => { ln.innerHTML = `<span class="wm">${[...ln.textContent].map(c => `<span class="c">${c}</span>`).join('')}</span>`; });
$$('.words').forEach(h => { h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="wm"><span class="w">${w}</span></span>`).join(' '); });
$$('.words').forEach(h => G.from($$('.w', h), { yPercent: 110, rotation: 4, duration: 1, stagger: .06, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 85%', toggleActions: 'play none none reverse' } }));

// hero
G.timeline({ defaults: { ease: 'power4.out' } })
  .from('.crumbs', { y: -12, opacity: 0, duration: .7 }, .1)
  .from('.chero .c', { yPercent: 115, duration: 1.1, stagger: .045 }, .15)
  .from('.chero .sub', { y: 20, opacity: 0, duration: .9 }, .55)
  .from('#heroChips a', { y: 16, opacity: 0, duration: .6, stagger: .06 }, .65)
  .from('.chero .ctas > *', { y: 16, opacity: 0, duration: .7, stagger: .08 }, .8)
  .fromTo('#heroImg', { clipPath: 'inset(18% 12% 18% 12% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 32px)', duration: 1.6, ease: 'power3.inOut' }, .1)
  .from('#heroImg img', { scale: 1.3, duration: 1.8, ease: 'power3.out' }, .1)
  .from('.htag', { y: 20, opacity: 0, duration: .7 }, 1.2);
G.fromTo('#heroImg img', { yPercent: 0 }, { yPercent: -12, ease: 'none', scrollTrigger: { trigger: '.chero', start: 'top top', end: 'bottom top', scrub: true } });
G.to('.ctext', { y: -60, opacity: .3, ease: 'none', scrollTrigger: { trigger: '.chero', start: 'top top', end: 'bottom top', scrub: true } });

// rail: the rod draws in, garments drop onto it one by one and sway to rest
G.timeline({ scrollTrigger: { trigger: '#rail', start: 'top 65%' } })
  .from('#rod', { scaleX: 0, duration: 1.1, ease: 'power3.inOut' })
  .from('#hangers .hg', { y: -140, opacity: 0, rotation: i => (i % 2 ? 9 : -9), duration: 1.6, ease: 'elastic.out(1,.35)', stagger: .07, clearProps: 'transform,opacity' }, .45)
  .from('#cap', { y: 30, opacity: 0, duration: .8, ease: 'power3.out' }, 1.2);

// shop the look: photo opens, hotspots pop in turn, list slides
G.timeline({ scrollTrigger: { trigger: '#look', start: 'top 65%' } })
  .fromTo('#lookImg', { clipPath: 'inset(10% 10% 10% 10% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 32px)', duration: 1.3, ease: 'power3.inOut' })
  .from('#lookImg img', { scale: 1.25, duration: 1.5, ease: 'power3.out' }, 0)
  .from('.hot', { scale: 0, duration: .6, stagger: .15, ease: 'back.out(2.4)' }, .9)
  .from('#litems li', { x: 50, opacity: 0, duration: .7, stagger: .08, ease: 'power3.out' }, .5)
  .from('.ltotal, #lAdd', { y: 20, opacity: 0, duration: .6, stagger: .08 }, 1);
G.fromTo('#lookImg img', { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: '#look', start: 'top bottom', end: 'bottom top', scrub: true } });

// shop grid tools + service band
G.from('.tools > *', { y: 20, opacity: 0, duration: .7, stagger: .08, scrollTrigger: { trigger: '.shophd', start: 'top 85%' } });
G.from('.svc-row > div', { y: 40, opacity: 0, duration: .9, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '.svc-row', start: 'top 85%' } });
$$('.svc-row svg').forEach(svg => $$('path,rect', svg).forEach(p => { const L = p.getTotalLength(); G.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', scrollTrigger: { trigger: svg, start: 'top 88%' } }); }));
G.from('.svc-cta .row > *', { y: 20, opacity: 0, stagger: .1, duration: .7, scrollTrigger: { trigger: '.svc-cta .row', start: 'top 92%' } });
addEventListener('load', () => ST.refresh());
})();
