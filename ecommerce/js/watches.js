/* ELZA — Watches page */
(() => {
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const money = n => '$' + n.toLocaleString('en-US');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap, ST = window.ScrollTrigger, anim = !!(G && ST && !RM);
if (G && ST) G.registerPlugin(ST);
const PNG = w => `img/watch/${w.id}.png`, JPG = w => `img/watch/${w.id}-card.jpg`;

/* ---------- catalogue ---------- */
const W = [
  { id: 'noir', name: 'Noir Automatic', cat: 'automatic', price: 1250, tag: 'Black sunburst dial, polished steel.', spec: [['Case', '40 mm steel'], ['Movement', 'Automatic, 42 h'], ['Water', '100 m'], ['Strap', 'Black calfskin']] },
  { id: 'meridian', name: 'Meridian Chronograph', cat: 'chronograph', price: 1890, tag: 'Panda dial, tachymeter bezel.', spec: [['Case', '41 mm steel'], ['Movement', 'Automatic chrono'], ['Water', '100 m'], ['Strap', 'Steel bracelet']] },
  { id: 'ivory', name: 'Ivory Dress', cat: 'dress', price: 2400, tag: 'Cream dial, slim yellow-gold case.', spec: [['Case', '38 mm gold'], ['Movement', 'Hand-wound, 60 h'], ['Water', '30 m'], ['Strap', 'Brown alligator']] },
  { id: 'abyss', name: 'Abyss Diver', cat: 'diver', price: 1450, tag: 'Navy dial, ceramic dive bezel.', spec: [['Case', '42 mm steel'], ['Movement', 'Automatic, 70 h'], ['Water', '300 m'], ['Strap', 'Steel bracelet']] },
  { id: 'verde', name: 'Verde GMT', cat: 'automatic', price: 1980, tag: 'Emerald dial, second time zone.', spec: [['Case', '40 mm steel'], ['Movement', 'Automatic GMT'], ['Water', '100 m'], ['Strap', 'Five-link steel']] },
  { id: 'rose', name: 'Rosé Petite', cat: 'dress', price: 1150, tag: 'Mother-of-pearl, rose-gold mesh.', spec: [['Case', '32 mm rose gold'], ['Movement', 'Quartz'], ['Water', '30 m'], ['Strap', 'Milanese mesh']] },
  { id: 'sable', name: 'Sable Field', cat: 'automatic', price: 690, tag: 'Khaki dial, built for weekends.', spec: [['Case', '39 mm brushed steel'], ['Movement', 'Automatic, 40 h'], ['Water', '100 m'], ['Strap', 'Olive canvas']] },
  { id: 'atelier', name: 'Atelier Skeleton', cat: 'automatic', price: 3200, tag: 'Open-worked, every gear on show.', spec: [['Case', '40 mm rose gold'], ['Movement', 'Skeleton automatic'], ['Water', '50 m'], ['Strap', 'Black calfskin']] },
];
const N = W.length, pad = n => String(n).padStart(2, '0');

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
function add(w, fromEl) {
  const done = () => {
    const ex = cart.find(c => c.name === w.name); ex ? ex.qty++ : cart.push({ name: w.name, cat: 'Watches', price: w.price, img: JPG(w), qty: 1 });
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

/* ---------- THE CROWN: watches sit on the dial like hour markers ---------- */
const ring = $('#ring'), STEP = 360 / N;
ring.insertAdjacentHTML('beforeend', W.map((w, i) => `<button class="cr-orb" data-i="${i}" aria-label="${w.name}, ${money(w.price)}" style="background-image:url(${PNG(w)})"></button>`).join(''));
const orbs = $$('.cr-orb', ring);
let sel = 0, turns = 0; // turns: cumulative step count, so the ring always rotates the short way
function place() {
  const R = ring.offsetWidth * .46;
  orbs.forEach((o, i) => { const a = i * STEP * Math.PI / 180; o.style.transform = `translate(${Math.sin(a) * R}px, ${-Math.cos(a) * R}px) rotate(${turns * STEP}deg)`; });
}
function show(i, dir = 0) {
  turns += dir || 0; sel = ((i % N) + N) % N; const w = W[sel];
  ring.style.transform = `rotate(${-turns * STEP}deg)`; place();
  orbs.forEach((o, k) => o.classList.toggle('on', k === sel));
  $('#crN').textContent = `${pad(sel + 1)} / ${pad(N)}`; $('#crName').textContent = w.name; $('#crTag').textContent = w.tag;
  $('#crSpec').innerHTML = w.spec.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join(''); $('#crPrice').textContent = money(w.price);
  const img = $('#crImg');
  if (anim && dir) G.timeline().to(img, { rotation: -dir * 25, scale: .82, opacity: 0, duration: .3, ease: 'power2.in' })
    .add(() => { img.src = PNG(w); }).fromTo(img, { rotation: dir * 25, scale: .82, opacity: 0 }, { rotation: 0, scale: 1, opacity: 1, duration: .7, ease: 'power3.out' });
  else img.src = PNG(w);
  if (anim && dir) G.fromTo('.cr-info > *', { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .45, stagger: .04, ease: 'power2.out', overwrite: true });
}
const step = d => show(sel + d, d);
$('#crNext').addEventListener('click', () => step(1)); $('#crPrev').addEventListener('click', () => step(-1));
$('#crownBtn').addEventListener('click', () => step(1));
$('#crownBtn').addEventListener('wheel', e => { e.preventDefault(); if (Math.abs(e.deltaY) > 4) step(Math.sign(e.deltaY)); }, { passive: false });
orbs.forEach((o, i) => o.addEventListener('click', () => { let d = i - sel; if (d > N / 2) d -= N; if (d < -N / 2) d += N; if (d) show(i, d); }));
$('#crown').addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
// drag the dial to turn it
let drag = null; const dial = $('#dial');
const ang = e => { const r = dial.getBoundingClientRect(); return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI; };
dial.addEventListener('pointerdown', e => { if (e.target.closest('.cr-orb')) return; drag = { a: ang(e), acc: 0 }; dial.setPointerCapture(e.pointerId); });
dial.addEventListener('pointermove', e => { if (!drag) return; let d = ang(e) - drag.a; if (d > 180) d -= 360; if (d < -180) d += 360; drag.a = ang(e); drag.acc += d; if (Math.abs(drag.acc) >= STEP * .6) { step(drag.acc > 0 ? -1 : 1); drag.acc = 0; } });
dial.addEventListener('pointerup', () => { drag = null; });
$('#crAdd').addEventListener('click', () => add(W[sel], $('#crImg')));
addEventListener('resize', place);
show(0);

/* ---------- SIZE FINDER ---------- */
const MM = [32, 36, 38, 40, 42];
function fit(v, pick) {
  const cm = +v; $('#wOut').textContent = cm.toFixed(1) + ' cm';
  const lo = cm < 15 ? 32 : cm < 16 ? 36 : cm < 17.5 ? 38 : cm < 19 ? 40 : 42, hi = MM[Math.min(MM.length - 1, MM.indexOf(lo) + 1)];
  $$('#caseSizes button').forEach(b => b.classList.toggle('rec', +b.dataset.mm === lo || +b.dataset.mm === hi));
  const mm = pick || lo; $$('#caseSizes button').forEach(b => b.classList.toggle('on', +b.dataset.mm === mm));
  // wrist band ~ wrist width (cm * 3.2), case drawn to the same scale
  // top view: forearm runs across, its height is the wrist width (~32% of circumference); case drawn to the same scale
  const k = 150 / (cm * 10 * .32), sw = 20 * k;
  $('#vizCase').setAttribute('r', (mm / 2) * k); $('#vizDial').setAttribute('r', (mm / 2) * k * .8);
  $('#vizStrap').setAttribute('x', 210 - sw / 2); $('#vizStrap').setAttribute('width', sw);
  $('#fitRec').innerHTML = `For a ${cm.toFixed(1)} cm wrist we suggest <b>${lo}–${hi} mm</b>.`;
}
$('#wrist').addEventListener('input', e => fit(e.target.value));
$('#caseSizes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) fit($('#wrist').value, +b.dataset.mm); });
fit(16.5);

/* ---------- GRID ---------- */
let filter = 'all', sortBy = 'feat';
function drawGrid() {
  let list = W.filter(w => filter === 'all' || w.cat === filter);
  if (sortBy === 'low') list = [...list].sort((a, b) => a.price - b.price);
  if (sortBy === 'high') list = [...list].sort((a, b) => b.price - a.price);
  $('#grid').innerHTML = list.map(w => `<article class="pc" data-id="${w.id}" tabindex="0" aria-label="${w.name}, ${money(w.price)}"><div class="im"><img src="${JPG(w)}" alt="${w.name}" loading="lazy">
    <div class="qa"><button data-add="${w.id}" aria-label="Add ${w.name} to bag">Add to bag</button></div></div>
    <div class="meta"><div>${w.name}<small>${w.spec[0][1]} · ${w.spec[1][1]}</small></div><b>${money(w.price)}</b></div></article>`).join('');
  if (anim) G.fromTo('#grid .pc', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .05, ease: 'power3.out' });
}
$('#grid').addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (b) return add(W.find(w => w.id === b.dataset.add), b.closest('.im').querySelector('img'));
  const c = e.target.closest('.pc'); if (c) { show(W.findIndex(w => w.id === c.dataset.id), 1); $('#crown').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); }
});
const setFilter = f => { filter = f; $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.f === f)); drawGrid(); };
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

// hero: dial macro eases out of the dark, headline rises letter by letter
G.timeline({ defaults: { ease: 'power4.out' } })
  .fromTo('#wHeroImg', { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 2.2, ease: 'power3.out' }, 0)
  .from('.wtext .crumbs', { y: -12, opacity: 0, duration: .7 }, .2)
  .from('.wtext .c', { yPercent: 115, duration: 1.1, stagger: .03 }, .25)
  .from('.wtext .sub', { y: 20, opacity: 0, duration: .9 }, .75)
  .from('#heroChips a', { y: 16, opacity: 0, duration: .6, stagger: .06 }, .85)
  .from('.wtext .ctas > *', { y: 16, opacity: 0, duration: .7, stagger: .08 }, 1)
  .from('.wproof span', { y: 14, opacity: 0, duration: .6, stagger: .08 }, 1.1);
G.to('#wHeroImg img', { yPercent: 10, scale: 1.08, ease: 'none', scrollTrigger: { trigger: '.whero', start: 'top top', end: 'bottom top', scrub: true } });
G.to('.wtext', { y: -60, opacity: .25, ease: 'none', scrollTrigger: { trigger: '.whero', start: 'top top', end: 'bottom top', scrub: true } });

// the crown: dial winds in, ticks light up, watches land on their hours, the chosen one rises to the centre
G.timeline({ scrollTrigger: { trigger: '#crown', start: 'top 62%' } })
  .from('.cr-dial', { rotation: -120, scale: .82, opacity: 0, duration: 1.6, ease: 'power3.out' })
  .from('.cr-ticks', { opacity: 0, duration: 1 }, .4)
  .from('.cr-orb', { opacity: 0, duration: .5, stagger: .07 }, .6)
  .from('.cr-marker', { y: -24, opacity: 0, duration: .6, ease: 'back.out(3)' }, 1.1)
  .from('#crImg', { scale: .6, rotation: -30, opacity: 0, duration: 1.2, ease: 'power3.out', immediateRender: false }, .8)
  .from('.cr-info > *', { x: -30, opacity: 0, duration: .7, stagger: .06, ease: 'power3.out' }, 1)
  .from('.cr-ctrl > *', { x: 30, opacity: 0, duration: .7, stagger: .08, ease: 'power3.out' }, 1.1);

// anatomy: the watch settles, then each callout line draws out to its part
G.timeline({ scrollTrigger: { trigger: '#anatomy', start: 'top 60%' } })
  .from('#anImg', { y: 80, opacity: 0, duration: 1.2, ease: 'power3.out' })
  .add(() => $$('.an-l').forEach((l, i) => setTimeout(() => l.classList.add('in'), i * 140)), .6)
  .from('.an-l b, .an-l span', { opacity: 0, y: 10, duration: .6, stagger: .07, ease: 'power2.out' }, .8);

// size finder: photo opens, controls follow, the case grows onto the wrist
G.timeline({ scrollTrigger: { trigger: '#fit', start: 'top 62%' } })
  .fromTo('.fit-img', { clipPath: 'inset(12% 12% 12% 12% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 32px)', duration: 1.3, ease: 'power3.inOut' })
  .from('.fit-img img', { scale: 1.25, duration: 1.5, ease: 'power3.out' }, 0)
  .from('.fit-ui .sub, .fit-l, #wrist, .fit-viz, .sizes button, .fit-rec', { y: 24, opacity: 0, duration: .7, stagger: .05, ease: 'power3.out' }, .4)
  .from('#vizCase, #vizDial', { scale: 0, transformOrigin: '50% 50%', duration: .9, ease: 'back.out(1.8)' }, 1);

// grid tools + service band
G.from('.tools > *', { y: 20, opacity: 0, duration: .7, stagger: .08, scrollTrigger: { trigger: '.shophd', start: 'top 85%' } });
G.from('.svc-row > div', { y: 40, opacity: 0, duration: .9, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '.svc-row', start: 'top 85%' } });
$$('.svc-row svg').forEach(svg => $$('path,rect,circle', svg).forEach(p => { const L = p.getTotalLength(); G.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', scrollTrigger: { trigger: svg, start: 'top 88%' } }); }));
G.from('.svc-cta .row > *', { y: 20, opacity: 0, stagger: .1, duration: .7, scrollTrigger: { trigger: '.svc-cta .row', start: 'top 92%' } });
addEventListener('load', () => ST.refresh());
})();
