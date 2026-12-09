/* AURELLE — landing page interactions (vanilla JS + GSAP ScrollTrigger) */
(() => {
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const IMG = (id, w = 600) => `https://images.unsplash.com/${id}?w=${w}&q=80&auto=format&fit=crop`;
const money = n => '$' + n.toLocaleString('en-US');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap, ST = window.ScrollTrigger;
const anim = !!(G && ST && !RM);
if (G && ST) G.registerPlugin(ST);

/* ---------- mobile menu ---------- */
$('#burger').addEventListener('click', () => document.body.classList.toggle('menu'));
$$('#mnav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu')));

/* ---------- toast ---------- */
let tT;
const toast = html => { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); };
$('#toast').addEventListener('click', e => { if (e.target.closest('button')) openCart(true); });

/* ---------- bag ---------- */
let cart = [];
try { cart = JSON.parse(localStorage.getItem('aurelle-bag')) || []; } catch (e) {}
const save = () => { try { localStorage.setItem('aurelle-bag', JSON.stringify(cart)); } catch (e) {} };
const bagBtn = $('#bagBtn');
function render() {
  const count = cart.reduce((a, c) => a + c.qty, 0), total = cart.reduce((a, c) => a + c.qty * c.price, 0);
  $('#bagCount').textContent = count; $('#dCount').textContent = `(${count})`; $('#dTotal').textContent = money(total);
  $('#shipTxt').textContent = total >= 150 ? 'You’ve unlocked free express shipping ✦' : `Add ${money(150 - total)} for free express shipping`;
  $('#shipBar').style.width = Math.min(100, total / 1.5) + '%';
  $('#dItems').innerHTML = cart.length ? cart.map((c, i) => `<div class="line"><img src="${IMG(c.img, 160)}" alt=""><div><b>${c.name}</b><small>${c.cat}</small>
    <div class="q"><button data-q="${i}" data-d="-1" aria-label="Decrease">−</button>${c.qty}<button data-q="${i}" data-d="1" aria-label="Increase">+</button></div></div>
    <div class="p">${money(c.price * c.qty)}<button class="rm" data-rm="${i}">Remove</button></div></div>`).join('')
    : '<p class="empty">Your bag is empty. Start with a look in the Style Studio — or explore a category.</p>';
}
$('#dItems').addEventListener('click', e => {
  const q = e.target.closest('[data-q]'), rm = e.target.closest('[data-rm]');
  if (q) { const c = cart[+q.dataset.q]; c.qty += +q.dataset.d; if (c.qty < 1) cart.splice(+q.dataset.q, 1); }
  if (rm) cart.splice(+rm.dataset.rm, 1);
  if (q || rm) { save(); render(); }
});
function openCart(o) { document.body.classList.toggle('cart', o); $('#drawer').setAttribute('aria-hidden', String(!o)); }
bagBtn.addEventListener('click', () => openCart(true));
$('#dClose').addEventListener('click', () => openCart(false)); $('#scrim').addEventListener('click', () => openCart(false));
addEventListener('keydown', e => { if (e.key === 'Escape') { openCart(false); document.body.classList.remove('menu'); } });
function addItems(items, fromEls) {
  const done = () => {
    items.forEach(it => { const ex = cart.find(c => c.name === it.name); ex ? ex.qty++ : cart.push({ ...it, qty: 1 }); });
    save(); render(); bagBtn.classList.remove('bump'); void bagBtn.offsetWidth; bagBtn.classList.add('bump');
    toast(items.length > 1 ? `Complete look added — ${items.length} pieces <button>View bag</button>` : `Added ${items[0].name} <button>View bag</button>`);
  };
  if (!anim) return done();
  const b = bagBtn.getBoundingClientRect(), tl = G.timeline({ onComplete: done });
  fromEls.forEach((el, k) => {
    const a = el.getBoundingClientRect(), S = 72, f = document.createElement('img');
    f.className = 'fly'; f.src = el.src || IMG(items[k].img, 160);
    Object.assign(f.style, { width: S + 'px', height: S + 'px', left: a.left + a.width / 2 - S / 2 + 'px', top: a.top + a.height / 2 - S / 2 + 'px' });
    document.body.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    tl.to(f, { x: dx, duration: .9, ease: 'power1.inOut' }, k * .08)
      .to(f, { keyframes: [{ y: Math.min(-90, dy - 90), duration: .4, ease: 'power2.out' }, { y: dy, duration: .5, ease: 'power2.in' }] }, k * .08)
      .to(f, { scale: .2, opacity: .6, duration: .9, ease: 'power1.in', onComplete: () => f.remove() }, k * .08);
  });
}

/* ---------- STYLE STUDIO (get ready with me) ---------- */
const DATA = {
  sunglasses: { label: 'Sunglasses', more: 38, page: 'sunglasses.html', items: [
    { name: 'Club Round', price: 189, img: 'photo-1584036553516-bf83210aa16c' },
    { name: 'Havana Round', price: 165, img: 'photo-1587310311582-aa7610e90826' },
    { name: 'Rosé Cat-eye', price: 210, img: 'photo-1508296695146-257a814070b4' }] },
  clothing: { label: 'Clothing', more: 120, page: 'clothing.html', items: [
    { name: 'Halden Camel Coat', price: 690, img: 'photo-1678700266327-8959be9622fd' },
    { name: 'Ivory Blazer', price: 480, img: 'photo-1632149877166-f75d49000351' },
    { name: 'Noir Wool Coat', price: 720, img: 'photo-1626576352171-211d1cc5ec73' }] },
  watch: { label: 'Watch', more: 64, page: 'watches.html', items: [
    { name: 'Nocturne Steel', price: 4850, img: 'photo-1636639818651-d97365346a5c' },
    { name: 'Aurum Gold', price: 1290, img: 'photo-1638471649011-342a0f809762' },
    { name: 'Meridian Chrono', price: 3400, img: 'photo-1639736922209-793b59a41572' }] },
  shoes: { label: 'Shoes', more: 92, page: 'shoes.html', items: [
    { name: 'Court Blanc', price: 190, img: 'photo-1625860191460-10a66c7384fb' },
    { name: 'Noir Leather', price: 240, img: 'photo-1632497775897-815042a13216' },
    { name: 'Strata Runner', price: 240, img: 'photo-1710553455491-482fa1751dc4' }] },
};
const sel = { sunglasses: 0, clothing: 0, watch: 0, shoes: 0 };
const board = $('#board'), lookImg = $('#lookImg'), ring = $('#ring'), ringNum = $('#ringNum');
let mode = 'after', glow = { v: 0 };
const setRing = v => { glow.v = v; ring.style.setProperty('--p', v + '%'); ringNum.textContent = Math.round(v) + '%'; };
$$('.pick').forEach(p => {
  const cat = p.dataset.cat, d = DATA[cat];
  $('.opts', p).innerHTML = d.items.map((it, i) => `<button data-i="${i}" aria-label="${it.name}, ${money(it.price)}"${i === 0 ? ' class="on"' : ''}><img src="${IMG(it.img, 240)}" alt="" loading="lazy"></button>`).join('') + `<a class="more" href="${d.page}">+${d.more}</a>`;
  $('.opts', p).addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(cat, +b.dataset.i); });
});
function paintStudio() {
  let total = 0;
  Object.keys(DATA).forEach(cat => {
    const it = DATA[cat].items[sel[cat]]; total += it.price;
    const p = $(`.pick[data-cat="${cat}"]`);
    $('.sel', p).textContent = `${it.name} — ${money(it.price)}`;
    $$('.opts button', p).forEach((b, i) => b.classList.toggle('on', i === sel[cat]));
    const chip = $(`.chip[data-cat="${cat}"]`);
    if (chip) { $('img', chip).src = IMG(it.img, 240); $('b', chip).textContent = it.name; }
  });
  $('#lookTotal').textContent = money(total);
}
function choose(cat, i) {
  if (sel[cat] === i && mode === 'after') return;
  sel[cat] = i; paintStudio();
  if (mode === 'before') return setMode('after');
  if (!anim) { if (cat === 'clothing') lookImg.src = IMG(DATA.clothing.items[i].img, 900); return; }
  if (cat === 'clothing') {
    G.timeline().to('.board .look', { scale: .96, opacity: 0, duration: .3, ease: 'power2.in' })
      .add(() => (lookImg.src = IMG(DATA.clothing.items[i].img, 900)))
      .to('.board .look', { scale: 1, opacity: 1, duration: .7, ease: 'power3.out' });
  } else {
    G.fromTo(`.chip[data-cat="${cat}"]`, { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: .7, ease: 'back.out(1.8)' });
  }
  G.fromTo(glow, { v: 82 }, { v: 100, duration: .8, ease: 'power2.out', onUpdate: () => setRing(glow.v) });
}
function setMode(m) {
  mode = m; board.classList.toggle('before', m === 'before');
  $$('#seg button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  const chips = $$('.chip[data-cat]');
  if (!anim) { chips.forEach(c => (c.style.opacity = m === 'before' ? 0 : 1)); setRing(m === 'before' ? 0 : 100); return; }
  if (m === 'before') {
    G.to(chips, { scale: .5, opacity: 0, duration: .4, stagger: .05, ease: 'power2.in' });
    G.to(glow, { v: 0, duration: .6, onUpdate: () => setRing(glow.v) });
  } else glowUp();
}
function glowUp() {
  if (!anim) return setMode('after');
  G.timeline()
    .fromTo('.chip[data-cat]', { scale: .5, opacity: 0, y: 20 }, { scale: 1, opacity: 1, y: 0, duration: .8, stagger: .18, ease: 'back.out(1.7)' })
    .fromTo(glow, { v: 0 }, { v: 100, duration: 1.2, ease: 'power2.inOut', onUpdate: () => setRing(glow.v) }, 0);
}
$$('#seg button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#addLook').addEventListener('click', () => {
  const items = Object.keys(DATA).map(cat => ({ ...DATA[cat].items[sel[cat]], cat: DATA[cat].label }));
  if (mode === 'before') setMode('after');
  addItems(items, [lookImg, ...$$('.chip[data-cat] img')]);
});
$('#saveLook').addEventListener('click', () => toast('Look saved to your Aurelle account ✦'));
paintStudio(); setRing(anim ? 0 : 100);

/* ---------- reviews row ---------- */
const rg = $('#rgrid');
$('#revNext').addEventListener('click', () => rg.scrollBy({ left: 400, behavior: RM ? 'auto' : 'smooth' }));
$('#revPrev').addEventListener('click', () => rg.scrollBy({ left: -400, behavior: RM ? 'auto' : 'smooth' }));
let dx0 = null, sl0 = 0;
rg.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; dx0 = e.clientX; sl0 = rg.scrollLeft; rg.style.scrollSnapType = 'none'; });
addEventListener('pointermove', e => { if (dx0 !== null) rg.scrollLeft = sl0 - (e.clientX - dx0); });
addEventListener('pointerup', () => { if (dx0 !== null) { dx0 = null; rg.style.scrollSnapType = ''; } });

/* ---------- forms ---------- */
$('#newsForm').addEventListener('submit', e => { e.preventDefault(); e.target.reset(); toast('You’re on the list. Welcome to Aurelle ✦'); });
$('#joinBtn').addEventListener('click', () => toast('Welcome to Aurelle Circle — perks unlocked ✦'));
render();

/* ================= SCROLL ANIMATION ================= */
if (!anim) return;

// count-ups: start from 0 when the number enters the viewport
$$('.num').forEach(n => {
  const to = +n.dataset.to, dec = +(n.dataset.dec || 0); n.textContent = (0).toFixed(dec);
  ST.create({ trigger: n, start: 'top 90%', once: true, onEnter: () => G.fromTo({ v: 0 }, { v: 0 }, { v: to, duration: 1.8, ease: 'power3.out', onUpdate() { n.textContent = this.targets()[0].v.toFixed(dec); } }) });
});

// hero intro
G.timeline({ defaults: { ease: 'power4.out' } })
  .from('.hero .trust', { y: 20, opacity: 0, duration: .9 }, .1)
  .from('.hero h1 .ln > span', { yPercent: 110, duration: 1.2, stagger: .12 }, .15)
  .from('.hero .sub', { y: 24, opacity: 0, duration: 1 }, .45)
  .from('.hero .ctas > *', { y: 20, opacity: 0, duration: .9, stagger: .08 }, .6)
  .from('.hero .proof > div', { y: 16, opacity: 0, duration: .8, stagger: .08 }, .75)
  .from('#stageCard', { y: 120, opacity: 0, duration: 1.4 }, .5);

// statement: words light up as you scroll
const st = $('#statement');
st.innerHTML = st.textContent.trim().split(/\s+/).map(w => `<span class="wd">${w}</span>`).join(' ');
const words = $$('.wd', st);
G.set(words, { color: '#d2d2d7' });
G.to(words, { color: '#1d1d1f', stagger: .1, ease: 'none', scrollTrigger: { trigger: st, start: 'top 80%', end: 'bottom 45%', scrub: true } });

// generic reveals for section headers
$$('.rec .hd, .cats .hd, .studio .hd, .feat .hd, .rev .top > div:first-child').forEach(h =>
  G.from(h.children, { y: 40, opacity: 0, duration: 1, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 85%' } }));
G.from('.rev .score', { y: 30, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.rev .score', start: 'top 88%' } });

// records bento: tiles rise in sequence; bars grow; press fades
G.from('#bento .tile', { y: 80, opacity: 0, scale: .96, duration: 1, stagger: .07, ease: 'power3.out', scrollTrigger: { trigger: '#bento', start: 'top 80%' } });
G.from('.bars i', { scaleX: 0, transformOrigin: '0 50%', duration: 1.2, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '.bars', start: 'top 90%' } });
G.from('.press .row span', { y: 20, opacity: 0, duration: .8, stagger: .08, scrollTrigger: { trigger: '.press', start: 'top 90%' } });

// categories: staggered rise
G.from('#cgrid .cat', { y: 100, opacity: 0, duration: 1.1, stagger: .12, ease: 'power3.out', scrollTrigger: { trigger: '#cgrid', start: 'top 82%' } });

// studio: pickers slide in, board glows up once when it enters
G.from('#picks .pick', { x: -40, opacity: 0, duration: .9, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '#picks', start: 'top 80%' } });
G.from('#board', { y: 60, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '#board', start: 'top 85%' } });
G.set('.chip[data-cat]', { opacity: 0, scale: .5 });
ST.create({ trigger: '#board', start: 'top 60%', once: true, onEnter: () => mode === 'after' && glowUp() });

// features + reviews
G.from('#fgrid .fc', { y: 70, opacity: 0, duration: 1, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '#fgrid', start: 'top 82%' } });
G.from('#rgrid .rc', { x: 80, opacity: 0, duration: 1, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '#rgrid', start: 'top 88%' } });

// CTA: image settles, copy rises
G.from('.cta .in > *', { y: 40, opacity: 0, duration: 1, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '#cta', start: 'top 70%' } });

const mm = G.matchMedia();
mm.add({ desk: '(min-width: 821px)', mob: '(max-width: 820px)' }, ctx => {
  const { desk } = ctx.conditions;
  // hero photo: grows from an inset card to full-bleed while pinned (Apple-style)
  G.timeline({ scrollTrigger: { trigger: '#stage', start: desk ? 'top 8%' : 'top 70%', end: desk ? '+=70%' : 'bottom 30%', scrub: true, pin: desk } })
    .fromTo('#stageCard', { scale: desk ? .8 : .92, borderRadius: 40 }, { scale: 1, borderRadius: desk ? 0 : 24, ease: 'none' }, 0)
    .fromTo('#stageImg', { scale: 1.25 }, { scale: 1, ease: 'none' }, 0)
    .from('.stage .tag, .stage .cap', { opacity: 0, y: 30, ease: 'none' }, .6);
  // category photos drift inside their frames
  $$('#cgrid .cat img').forEach(im => G.fromTo(im, { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1.12, ease: 'none', scrollTrigger: { trigger: im.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
  // membership card floats
  G.fromTo('.fc.mem .card', { rotation: -20, y: 40 }, { rotation: -8, y: -10, ease: 'none', scrollTrigger: { trigger: '.fc.mem', start: 'top bottom', end: 'bottom top', scrub: true } });
  // CTA image slow zoom
  G.fromTo('#ctaImg', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#cta', start: 'top bottom', end: 'bottom bottom', scrub: true } });
});
addEventListener('load', () => ST.refresh());
})();
