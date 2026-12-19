/* ELZA — Sunglasses page */
(() => {
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const money = n => '$' + n.toLocaleString('en-US');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap, ST = window.ScrollTrigger, anim = !!(G && ST && !RM);
if (G && ST) G.registerPlugin(ST);
const PNG = s => `img/sun/${s.id}.png`, JPG = PNG;

/* ---------- catalogue ---------- */
const S = [
  { id: 'riviera', name: 'Riviera', cat: 'round', price: 220, tint: 'brown', fc: '#5a3a22', lens: 'Brown gradient · polarised' },
  { id: 'capri', name: 'Capri Aviator', cat: 'aviator', price: 260, tint: 'green', fc: '#b8913f', lens: 'Classic green · polarised' },
  { id: 'noir', name: 'Noir Cat-eye', cat: 'cateye', price: 240, tint: 'grey', fc: '#151515', lens: 'Smoke grey · polarised' },
  { id: 'amalfi', name: 'Amalfi Square', cat: 'square', price: 230, tint: 'brown', fc: '#a8692a', lens: 'Amber brown · polarised' },
  { id: 'rosa', name: 'Rosa', cat: 'round', price: 210, tint: 'rose', fc: '#e3a3b1', lens: 'Rose tint · UV400' },
  { id: 'azure', name: 'Azure Pilot', cat: 'aviator', price: 280, tint: 'blue', fc: '#a7adb4', lens: 'Blue mirror · polarised' },
  { id: 'sable', name: 'Sable Square', cat: 'square', price: 250, tint: 'green', fc: '#151515', lens: 'Bottle green · polarised' },
  { id: 'ivory', name: 'Ivory Cat-eye', cat: 'cateye', price: 240, tint: 'brown', fc: '#e2d3b8', lens: 'Brown gradient · polarised' },
];
const SHAPE_NAME = { round: 'Round', aviator: 'Aviator', cateye: 'Cat-eye', square: 'Square' };
const SUITS = { round: 'Softens square and angular faces.', aviator: 'Flatters oval and heart-shaped faces.', cateye: 'Lifts round and diamond faces.', square: 'Sharpens round and oval faces.' };
const SH_TINT = { round: '#b07a4a', aviator: '#4f7a52', cateye: '#3a3a3c', square: '#a8692a' };
const byId = id => S.find(s => s.id === id);
const pad = n => String(n).padStart(2, '0');

/* ---------- nav, bag, toast (shared behaviour) ---------- */
const nav = $('.nav'), prog = $('.progress i');
const onScroll = () => {
  const h = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
  const y = nav.getBoundingClientRect().bottom + 1; nav.classList.toggle('dark', $$('.dk, .svc').some(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; }));
};
addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true }); onScroll();
$('#burger').addEventListener('click', () => document.body.classList.toggle('menu'));
let tT; const toast = h => { const t = $('#toast'); t.innerHTML = h; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); };
$('#toast').addEventListener('click', e => { if (e.target.closest('button')) openCart(true); });
let cart = []; try { cart = JSON.parse(localStorage.getItem('elza-bag')) || []; } catch (e) {}
const save = () => { try { localStorage.setItem('elza-bag', JSON.stringify(cart)); } catch (e) {} };
const bagBtn = $('#bagBtn');
const lineImg = c => c.img && c.img.startsWith('img/') ? c.img : `img/${c.img}.jpg`;
function render() {
  const n = cart.reduce((a, c) => a + c.qty, 0), t = cart.reduce((a, c) => a + c.qty * c.price, 0);
  $('#bagCount').textContent = n; $('#dCount').textContent = `(${n})`; $('#dTotal').textContent = money(t);
  $('#shipTxt').textContent = t >= 150 ? 'Free express shipping unlocked ✦' : `Add ${money(150 - t)} for free express shipping`;
  $('#shipBar').style.width = Math.min(100, t / 1.5) + '%';
  $('#dItems').innerHTML = cart.length ? cart.map((c, i) => `<div class="line"><img src="${lineImg(c)}" alt=""><div><b>${c.name}</b><small>${c.cat}${c.size ? ' · ' + c.size : ''}</small>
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
addEventListener('keydown', e => { if (e.key === 'Escape') { openCart(false); document.body.classList.remove('menu'); } });
function add(w, fromEl, size) {
  const done = () => {
    const ex = cart.find(c => c.name === w.name && c.size === (size ? 'EU ' + size : undefined)); ex ? ex.qty++ : cart.push({ name: w.name, cat: 'Sunglasses', price: w.price, img: JPG(w), size: size ? 'EU ' + size : undefined, qty: 1 });
    save(); render(); bagBtn.classList.remove('bump'); void bagBtn.offsetWidth; bagBtn.classList.add('bump');
    toast(`${w.name} added <button>View bag</button>`);
  };
  if (!anim || !fromEl) return done();
  const a = fromEl.getBoundingClientRect(), b = bagBtn.getBoundingClientRect(), S = 72, f = document.createElement('img');
  f.className = 'fly'; f.src = JPG(w); Object.assign(f.style, { width: S + 'px', height: S + 'px', left: a.left + a.width / 2 - S / 2 + 'px', top: a.top + a.height / 2 - S / 2 + 'px' }); document.body.appendChild(f);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  G.timeline({ onComplete: () => { f.remove(); done(); } })
    .to(f, { x: dx, duration: .9, ease: 'power1.inOut' }, 0)
    .to(f, { keyframes: [{ y: Math.min(-90, dy - 90), duration: .4, ease: 'power2.out' }, { y: dy, duration: .5, ease: 'power2.in' }] }, 0)
    .to(f, { scale: .2, opacity: .6, duration: .9, ease: 'power1.in' }, 0);
}

/* ---------- frame geometry: one lens outline per shape, mirrored for the right eye (viewBox 300 × 110) ---------- */
const SHAPE = {
  round: X => `M${X(-46)} 55A46 46 0 1 0 ${X(46)} 55A46 46 0 1 0 ${X(-46)} 55Z`,
  aviator: X => `M${X(-58)} 26C${X(-30)} 16 ${X(30)} 16 ${X(50)} 24C${X(58)} 50 ${X(44)} 86 ${X(14)} 96C${X(-20)} 104 ${X(-54)} 88 ${X(-58)} 58Z`,
  cateye: X => `M${X(-60)} 16C${X(-30)} 24 ${X(20)} 22 ${X(52)} 28C${X(56)} 62 ${X(40)} 88 ${X(6)} 92C${X(-30)} 96 ${X(-52)} 78 ${X(-54)} 50C${X(-55)} 38 ${X(-58)} 26 ${X(-60)} 16Z`,
  square: X => `M${X(-40)} 18H${X(40)}Q${X(54)} 18 ${X(54)} 32V78Q${X(54)} 92 ${X(40)} 92H${X(-40)}Q${X(-54)} 92 ${X(-54)} 78V32Q${X(-54)} 18 ${X(-40)} 18Z`,
};
const lenses = s => SHAPE[s](d => 80 + d) + SHAPE[s](d => 220 - d);
const frame = s => lenses(s) + 'M128 42Q150 30 172 42';
const maskUrl = s => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 110'><path d='${lenses(s)}' fill='black'/></svg>`)}")`;
const TINT = {
  brown: 'sepia(.45) saturate(1.5) brightness(.8) contrast(1.15)',
  green: 'sepia(.35) hue-rotate(45deg) saturate(1.2) brightness(.76) contrast(1.15)',
  grey: 'grayscale(.15) brightness(.66) contrast(1.25) saturate(1.1)',
  rose: 'sepia(.3) hue-rotate(-35deg) saturate(1.5) brightness(.88) contrast(1.1)',
  blue: 'sepia(.9) hue-rotate(172deg) saturate(1.5) brightness(.85) contrast(1.1)',
};

/* ---------- THE LENS: look at the view through the chosen pair ---------- */
const stage = $('#lnStage'), tintImg = $('#lnTint');
$('#lnPicks').innerHTML = S.map((s, i) => `<button class="ln-pick" role="option" data-i="${i}" aria-label="${s.name}, ${s.lens}" style="background-image:url(${PNG(s)})"></button>`).join('');
let cur = 0;
function pick(i, animate = true) {
  cur = i; const s = S[i];
  $$('.ln-pick').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-selected', k === i); });
  tintImg.style.webkitMaskImage = tintImg.style.maskImage = maskUrl(s.cat);
  tintImg.style.filter = TINT[s.tint]; $('#lnPath').setAttribute('d', frame(s.cat)); stage.style.setProperty('--fc', s.fc);
  $('#lnBadge').textContent = s.lens; $('#lnCat').textContent = SHAPE_NAME[s.cat]; $('#lnName').textContent = s.name; $('#lnPrice').textContent = money(s.price);
  if (anim && animate) G.fromTo('.ln-info > *', { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: .35, stagger: .04, overwrite: true });
}
$('#lnPicks').addEventListener('click', e => { const b = e.target.closest('.ln-pick'); if (b) pick(+b.dataset.i); });
$('#lnAdd').addEventListener('click', () => add(S[cur], $(`.ln-pick[data-i="${cur}"]`)));
// the lens eases toward the pointer; when nobody is looking it drifts slowly across the view
let tx = 0, ty = 0, cx = 0, cy = 0, idle = true, idleT = 0, seen = false;
const size = () => stage.getBoundingClientRect();
const point = e => { const r = size(); tx = e.clientX - r.left; ty = e.clientY - r.top; idle = false; clearTimeout(idleT); idleT = setTimeout(() => { idle = true; }, 2600); };
stage.addEventListener('pointermove', e => { if (e.pointerType !== 'touch' || e.buttons) point(e); });
stage.addEventListener('pointerdown', point);
function tick(t) {
  const r = size();
  if (r.bottom > 0 && r.top < innerHeight) {
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    if (idle) { tx = RM ? r.width / 2 : r.width * (.14 + .72 * p) + 16 * Math.sin(t / 900); ty = RM ? r.height / 2 : r.height * (.5 + .14 * Math.sin(t / 1700)); }
    if (!RM) stage.style.setProperty('--py', ((p - .5) * -80).toFixed(1) + 'px');
    if (!seen) { cx = tx; cy = ty; seen = true; }
    const k = RM ? 1 : .12; cx += (tx - cx) * k; cy += (ty - cy) * k;
    stage.style.setProperty('--x', cx.toFixed(1) + 'px'); stage.style.setProperty('--y', cy.toFixed(1) + 'px');
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
pick(0, false);

/* ---------- FRAME SHAPES ---------- */
$('#shRow').innerHTML = Object.keys(SHAPE).map(k => `<article class="sh" style="--tint:${SH_TINT[k]}"><svg viewBox="-6 -6 312 122" aria-hidden="true"><path class="lensfill" d="${lenses(k)}"/><path class="outline" d="${frame(k)}"/></svg>
  <h3>${SHAPE_NAME[k]}</h3><p>${SUITS[k]}</p><a class="lnk" href="#gshop" data-f="${k}">Shop ${SHAPE_NAME[k].toLowerCase()}</a></article>`).join('');
$$('#shRow [data-f]').forEach(a => a.addEventListener('click', () => setFilter(a.dataset.f)));

/* ---------- GRID ---------- */
let filter = 'all', sortBy = 'feat';
function drawGrid() {
  let list = S.filter(s => filter === 'all' || s.cat === filter);
  if (sortBy === 'low') list = [...list].sort((a, b) => a.price - b.price);
  if (sortBy === 'high') list = [...list].sort((a, b) => b.price - a.price);
  $('#grid').innerHTML = list.map(s => `<article class="pc" tabindex="0" aria-label="${s.name}, ${money(s.price)}"><div class="im"><img src="${PNG(s)}" alt="${s.name}" loading="lazy">
    <div class="qa"><button data-add="${s.id}" aria-label="Add ${s.name} to bag">Add to bag</button></div></div>
    <div class="meta"><div>${s.name}<small>${SHAPE_NAME[s.cat]} · ${s.lens.split(' · ')[0]}</small></div><b>${money(s.price)}</b></div></article>`).join('');
  if (anim) G.fromTo('#grid .pc', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .05, ease: 'power3.out' });
}
$('#grid').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) add(byId(b.dataset.add), b.closest('.im').querySelector('img')); });
function setFilter(f) { filter = f; $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.f === f)); drawGrid(); }
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setFilter(b.dataset.f); });
$$('#heroChips a').forEach(a => a.addEventListener('click', () => setFilter(a.dataset.f)));
$('#sort').addEventListener('change', e => { sortBy = e.target.value; drawGrid(); });
render(); drawGrid();

/* ================= SCROLL CHOREOGRAPHY ================= */
$$('.chars .ln').forEach(ln => { ln.innerHTML = `<span class="wm">${[...ln.textContent].map(c => c === ' ' ? ' ' : `<span class="c">${c}</span>`).join('')}</span>`; });
$$('.words').forEach(h => { h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="wm"><span class="w">${w}</span></span>`).join(' '); });
if (!anim) return;
document.body.classList.add('anim');
$$('.words').forEach(h => G.from($$('.w', h), { yPercent: 110, rotation: 4, duration: 1, stagger: .06, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 85%', toggleActions: 'play none none reverse' } }));

// hero: sunlight blooms in, headline rises
G.timeline({ defaults: { ease: 'power4.out' } })
  .fromTo('#gHeroImg img', { scale: 1.2, filter: 'brightness(1.6) saturate(.4)' }, { scale: 1, filter: 'brightness(1) saturate(1)', duration: 2.2, ease: 'power3.out' }, 0)
  .from('.gtext .crumbs', { y: -12, opacity: 0, duration: .7 }, .2)
  .from('.gtext .c', { yPercent: 115, duration: 1.1, stagger: .035, clearProps: 'transform' }, .25)
  .from('.gtext .sub', { y: 20, opacity: 0, duration: .9 }, .8)
  .from('#heroChips a', { y: 16, opacity: 0, duration: .6, stagger: .06 }, .9)
  .from('.gtext .ctas > *', { y: 16, opacity: 0, duration: .7, stagger: .08 }, 1.05);
G.to('#gHeroImg img', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.ghero', start: 'top top', end: 'bottom top', scrub: true } });

// the lens: view opens out of the glare, frame draws itself, pairs line up
G.timeline({ scrollTrigger: { trigger: '#lens', start: 'top 62%' } })
  .fromTo('#lnStage', { clipPath: 'inset(10% 8% 10% 8% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 32px)', duration: 1.3, ease: 'power3.inOut' })
  .fromTo('#lnPath', { strokeDasharray: 1400, strokeDashoffset: 1400 }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' }, .5)
  .from('.ln-badge', { y: 20, opacity: 0, duration: .6 }, 1)
  .from('.ln-pick', { y: 24, opacity: 0, duration: .6, stagger: .05, ease: 'power3.out' }, .7)
  .from('.ln-info > *', { y: 16, opacity: 0, duration: .6, stagger: .06 }, 1);

// frame shapes: each outline draws, then its lens tint fills in
$$('.sh').forEach((c, i) => {
  const o = $('.outline', c), L = o.getTotalLength();
  G.timeline({ scrollTrigger: { trigger: '#shRow', start: 'top 75%' }, delay: i * .15 })
    .from(c, { y: 50, opacity: 0, duration: .8, ease: 'power3.out' })
    .fromTo(o, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' }, .2)
    .from($('.lensfill', c), { opacity: 0, duration: .8 }, 1.1)
    .from($$('h3, p, .lnk', c), { y: 12, opacity: 0, duration: .5, stagger: .06 }, .6);
});

// parallax depth (desktop): sun flare sinks as you scroll, hero copy lifts away, frame cards sway
const px = (el, trig, vars, from) => G.fromTo(el, from || {}, { ...vars, ease: 'none', scrollTrigger: { trigger: trig, start: from ? 'top bottom' : 'top top', end: 'bottom top', scrub: true } });
G.matchMedia().add('(min-width: 821px)', () => {
  px('.flare', '.ghero', { y: 260, scale: 1.35 });
  px('.gtext', '.ghero', { y: -60 });
  px('.gtext .ln.grad', '.ghero', { y: -40 });
  $$('.sh svg').forEach((s, i) => px(s, '#shapes', { y: -30, rotation: i % 2 ? 4 : -4 }, { y: 30, rotation: i % 2 ? -4 : 4 }));
});
// kinetic band: the two rows slide in opposite directions as you scroll past
G.fromTo('.mq-row:not(.rev)', { xPercent: 0 }, { xPercent: -33.3, ease: 'none', scrollTrigger: { trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: .5 } });
G.fromTo('.mq-row.rev', { xPercent: -33.3 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: .5 } });

// grid tools + service band
G.from('.tools > *', { y: 20, opacity: 0, duration: .7, stagger: .08, scrollTrigger: { trigger: '.shophd', start: 'top 85%' } });
G.from('.svc-row > div', { y: 40, opacity: 0, duration: .9, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '.svc-row', start: 'top 85%' } });
$$('.svc-row svg').forEach(svg => $$('path,rect,circle', svg).forEach(p => { const L = p.getTotalLength(); G.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', scrollTrigger: { trigger: svg, start: 'top 88%' } }); }));
G.from('.svc-cta .row > *', { y: 20, opacity: 0, stagger: .1, duration: .7, scrollTrigger: { trigger: '.svc-cta .row', start: 'top 92%' } });
addEventListener('load', () => ST.refresh());
})();
