/* ELZA — Shoes page */
(() => {
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const money = n => '$' + n.toLocaleString('en-US');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap, ST = window.ScrollTrigger, anim = !!(G && ST && !RM);
if (G && ST) G.registerPlugin(ST);
const PNG = s => `img/shoe/${s.id}.png`, JPG = PNG;

/* ---------- catalogue ---------- */
const S = [
  { id: 'cloud', name: 'Cloud Court', cat: 'sneakers', price: 240, bg: '#a9cbe8', word: 'COURT', cw: 1, box: 1, desc: 'Full-grain white leather on a cushioned cup sole.' },
  { id: 'cerise', name: 'Cerise Pump', cat: 'heels', price: 410, bg: '#f3c9cc', word: 'PUMP', cw: 1, box: 1, desc: 'Cherry satin, pointed toe, a 70 mm heel you can walk in.' },
  { id: 'saddle', name: 'Saddle Chelsea', cat: 'boots', price: 380, bg: '#e8a07c', word: 'CHELSEA', cw: 1, desc: 'Tan suede on a natural crepe sole. Pull on, go.' },
  { id: 'cobalt', name: 'Cobalt Runner', cat: 'sneakers', price: 260, bg: '#f2d77e', word: 'RUNNER', cw: 1, desc: 'Retro suede runner in electric cobalt with a cream sole.' },
  { id: 'penny', name: 'Noir Penny', cat: 'dress', price: 320, bg: '#c5d0bd', word: 'PENNY', cw: 1, desc: 'Black patent penny loafer on a slim leather sole.' },
  { id: 'sol', name: 'Sol Sandal', cat: 'sandals', price: 190, bg: '#f0b48a', word: 'SANDAL', cw: 1, desc: 'Fine crossing straps in vegetable-tanned leather.' },
  { id: 'cocoa', name: 'Cocoa Derby', cat: 'dress', price: 340, bg: '#e7d9c6', box: 1, desc: 'Hand-polished chocolate leather derby. Goodyear welted.' },
  { id: 'sage', name: 'Sage Mule', cat: 'sandals', price: 280, bg: '#dfe6d8', box: 1, desc: 'Square-toe leather mule on a low block heel.' },
];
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
    const ex = cart.find(c => c.name === w.name && c.size === (size ? 'EU ' + size : undefined)); ex ? ex.qty++ : cart.push({ name: w.name, cat: 'Shoes', price: w.price, img: JPG(w), size: size ? 'EU ' + size : undefined, qty: 1 });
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

/* ---------- THE COLOURWAY: each pair on its own colour field ---------- */
const CW = S.filter(s => s.cw), EU = [38, 39, 40, 41, 42];
const track = $('#cwTrack');
track.innerHTML = CW.map((s, i) => `<article class="cw-s" style="--bg:${s.bg}" data-i="${i}">
  <span class="cw-word" aria-hidden="true">${s.word}</span>
  <div class="cw-shoe"><img src="${PNG(s)}" alt="${s.name}"><i class="cw-shadow"></i></div>
  <div class="cw-info"><small>${pad(i + 1)} · ${s.cat}</small><h3>${s.name}</h3><p>${s.desc}</p>
   <div class="cw-buy"><b>${money(s.price)}</b><button class="pill" data-add="${s.id}">Add to bag</button></div></div>
  <div class="cw-sw"><span>Size (EU)</span><div class="eu">${EU.map((n, k) => `<button data-eu="${n}"${k === 2 ? ' class="on"' : ''}${(s.name.length + k) % 7 === 0 ? ' disabled' : ''}>${n}</button>`).join('')}</div></div>
 </article>`).join('');
track.addEventListener('click', e => {
  const eu = e.target.closest('[data-eu]'); if (eu && !eu.disabled) { $$('[data-eu]', eu.parentNode).forEach(b => b.classList.toggle('on', b === eu)); return; }
  const a = e.target.closest('[data-add]'); if (a) { const sl = a.closest('.cw-s'); add(byId(a.dataset.add), $('.cw-shoe img', sl), ($('[data-eu].on', sl) || {}).dataset?.eu); }
});
const cwCount = i => { $('#cwN').textContent = `${pad(i + 1)} / ${pad(CW.length)}`; $('#cwBar').style.transform = `scaleX(${(i + 1) / CW.length})`; };
track.addEventListener('scroll', () => cwCount(Math.round(track.scrollLeft / track.clientWidth)), { passive: true });

/* ---------- THE SHOEBOX: hover to lift the lid ---------- */
const BOX = S.filter(s => s.box);
$('#boxes').innerHTML = BOX.map(s => `<div class="bx" tabindex="0" data-id="${s.id}" aria-label="${s.name}, ${money(s.price)}. Open the box">
  <div class="bx-stage"><div class="bx-shoe"><img src="${PNG(s)}" alt=""></div><div class="bx-base"><span>ELZA</span></div><div class="bx-lid"><span>ELZA</span></div></div>
  <div class="bx-meta"><div>${s.name}<small>${s.cat[0].toUpperCase() + s.cat.slice(1)}</small></div><div><b>${money(s.price)}</b><button class="lnk" data-add="${s.id}">Add</button></div></div></div>`).join('');
let lastPt = 'mouse'; ['pointerover', 'pointerdown'].forEach(t => addEventListener(t, e => { lastPt = e.pointerType; }, true));
$('#boxes').addEventListener('click', e => {
  const a = e.target.closest('[data-add]'); if (a) return add(byId(a.dataset.add), $('.bx-shoe img', a.closest('.bx')));
  const b = e.target.closest('.bx'); if (b && lastPt === 'touch') { const o = !b.classList.contains('open'); $$('.bx').forEach(x => x.classList.remove('open')); b.classList.toggle('open', o); }
});

/* ---------- GRID ---------- */
let filter = 'all', sortBy = 'feat';
function drawGrid() {
  let list = S.filter(s => filter === 'all' || s.cat === filter);
  if (sortBy === 'low') list = [...list].sort((a, b) => a.price - b.price);
  if (sortBy === 'high') list = [...list].sort((a, b) => b.price - a.price);
  $('#grid').innerHTML = list.map(s => `<article class="pc" tabindex="0" aria-label="${s.name}, ${money(s.price)}"><div class="im" style="--bg:${s.bg}"><img src="${PNG(s)}" alt="${s.name}" loading="lazy">
    <div class="qa"><button data-add="${s.id}" aria-label="Add ${s.name} to bag">Add to bag</button></div></div>
    <div class="meta"><div>${s.name}<small>${s.cat[0].toUpperCase() + s.cat.slice(1)}</small></div><b>${money(s.price)}</b></div></article>`).join('');
  if (anim) G.fromTo('#grid .pc', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .05, ease: 'power3.out' });
}
$('#grid').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) add(byId(b.dataset.add), b.closest('.im').querySelector('img')); });
const setFilter = f => { filter = f; $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.f === f)); drawGrid(); };
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setFilter(b.dataset.f); });
$$('#heroChips a').forEach(a => a.addEventListener('click', () => setFilter(a.dataset.f)));
$('#sort').addEventListener('change', e => { sortBy = e.target.value; drawGrid(); });
render(); drawGrid(); cwCount(0);

/* ================= SCROLL CHOREOGRAPHY ================= */
$$('.chars .ln').forEach(ln => { ln.innerHTML = `<span class="wm">${[...ln.textContent].map(c => c === ' ' ? ' ' : `<span class="c">${c}</span>`).join('')}</span>`; });
$$('.words').forEach(h => { h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="wm"><span class="w">${w}</span></span>`).join(' '); });
if (!anim) return;
document.body.classList.add('anim');
$$('.words').forEach(h => G.from($$('.w', h), { yPercent: 110, rotation: 4, duration: 1, stagger: .06, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 85%', toggleActions: 'play none none reverse' } }));

// hero: photo opens from a card, sticker spins in, headline rises
G.timeline({ defaults: { ease: 'power4.out' } })
  .from('.stext .crumbs', { y: -12, opacity: 0, duration: .7 }, .1)
  .from('.stext .c', { yPercent: 115, duration: 1.1, stagger: .04, clearProps: 'transform' }, .15)
  .from('.stext .sub', { y: 20, opacity: 0, duration: .9 }, .6)
  .from('#heroChips a', { y: 16, opacity: 0, duration: .6, stagger: .05 }, .7)
  .from('.stext .ctas > *', { y: 16, opacity: 0, duration: .7, stagger: .08 }, .85)
  .fromTo('#sHeroImg', { clipPath: 'inset(16% 14% 16% 14% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 32px)', duration: 1.6, ease: 'power3.inOut' }, .1)
  .from('#sHeroImg img', { scale: 1.3, duration: 1.8, ease: 'power3.out' }, .1)
  .from('.sticker', { scale: 0, rotation: -120, duration: 1, ease: 'back.out(2)' }, 1.2);
G.fromTo('#sHeroImg img', { yPercent: 0 }, { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.shero', start: 'top top', end: 'bottom top', scrub: true } });

// colourway (desktop): the section pins and the colour fields slide past; each shoe drifts and tilts through its field
const mm = G.matchMedia();
mm.add('(min-width: 821px)', () => {
  const dist = () => track.scrollWidth - innerWidth;
  const tw = G.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#colourway', start: () => `top ${$('.nav').offsetHeight}px`, end: () => '+=' + dist(), pin: true, scrub: .8, invalidateOnRefresh: true,
    onUpdate: self => cwCount(Math.min(CW.length - 1, Math.round(self.progress * (CW.length - 1)))) } });
  $$('.cw-s').forEach(s => {
    G.fromTo($('.cw-shoe', s), { xPercent: 26, rotation: 10, y: 30 }, { xPercent: -26, rotation: -6, y: -20, ease: 'none', scrollTrigger: { trigger: s, containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } });
    G.fromTo($('.cw-word', s), { xPercent: -30 }, { xPercent: -70, ease: 'none', scrollTrigger: { trigger: s, containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } });
    G.from([$('.cw-info', s), $('.cw-sw', s)], { y: 40, opacity: 0, duration: .7, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: s, containerAnimation: tw, start: 'left 60%', toggleActions: 'play none none reverse' } });
  });
});
G.from('.cw-head > *', { y: 24, opacity: 0, duration: .8, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '#colourway', start: 'top 70%' } });

// shoebox: boxes slide up in turn, then the first lid pops once to show what happens on hover
G.timeline({ scrollTrigger: { trigger: '#shoebox', start: 'top 60%' } })
  .from('.bx', { y: 80, opacity: 0, duration: .9, stagger: .1, ease: 'power3.out' })
  .add(() => { const b = $('.bx'); if (lastPt !== 'touch') { b.classList.add('open'); setTimeout(() => b.classList.remove('open'), 1400); } }, '+=.2')
  .from('.box-note', { y: 16, opacity: 0, duration: .6 }, '<');

// parallax depth (desktop): hero layers drift at different speeds, the boxes float at their own pace
const px = (el, trig, vars, from) => G.fromTo(el, from || {}, { ...vars, ease: 'none', scrollTrigger: { trigger: trig, start: from ? 'top bottom' : 'top top', end: 'bottom top', scrub: true } });
G.matchMedia().add('(min-width: 821px)', () => {
  px('.stext', '.shero', { y: -40 });
  px('.stext .ln:first-child', '.shero', { y: -30 });
  px('.stext .ln.grad', '.shero', { y: -80 });
  px('.sticker', '.shero', { y: -170 });
  $$('.bx-stage').forEach((s, i) => { const d = [70, 130, 50, 110][i % 4]; px(s, '#shoebox', { y: -d }, { y: d }); });
  px('.box-note', '#shoebox', { y: -30 }, { y: 30 });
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
