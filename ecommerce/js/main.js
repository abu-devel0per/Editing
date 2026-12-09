/* ELZA STORE — landing page interactions (vanilla JS + GSAP ScrollTrigger) */
(() => {
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const IMG = id => String(id).startsWith('img/') ? id : `img/${id}.jpg`; // other pages store full paths in the shared bag
const money = n => '$' + n.toLocaleString('en-US');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap, ST = window.ScrollTrigger;
const anim = !!(G && ST && !RM);
if (G && ST) G.registerPlugin(ST);

/* ---------- nav: theme over dark sections + progress ---------- */
const nav = $('.nav'), prog = $('.progress i');
function onScroll() {
  const h = document.documentElement.scrollHeight - innerHeight;
  prog.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
  const y = nav.getBoundingClientRect().bottom - 4;
  nav.classList.toggle('dark', $$('.studio').some(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; }));
}
addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true }); onScroll();
$('#burger').addEventListener('click', () => document.body.classList.toggle('menu'));
$$('#mnav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu')));

/* ---------- toast + bag ---------- */
let tT;
const toast = html => { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); };
$('#toast').addEventListener('click', e => { if (e.target.closest('button')) openCart(true); });
let cart = [];
try { cart = JSON.parse(localStorage.getItem('elza-bag')) || []; } catch (e) {}
const save = () => { try { localStorage.setItem('elza-bag', JSON.stringify(cart)); } catch (e) {} };
const bagBtn = $('#bagBtn');
function render() {
  const count = cart.reduce((a, c) => a + c.qty, 0), total = cart.reduce((a, c) => a + c.qty * c.price, 0);
  $('#bagCount').textContent = count; $('#dCount').textContent = `(${count})`; $('#dTotal').textContent = money(total);
  $('#shipTxt').textContent = total >= 150 ? 'Free express shipping unlocked ✦' : `Add ${money(150 - total)} for free express shipping`;
  $('#shipBar').style.width = Math.min(100, total / 1.5) + '%';
  $('#dItems').innerHTML = cart.length ? cart.map((c, i) => `<div class="line"><img src="${IMG(c.img, 160)}" alt=""><div><b>${c.name}</b><small>${c.cat}</small>
    <div class="q"><button data-q="${i}" data-d="-1" aria-label="Decrease">−</button>${c.qty}<button data-q="${i}" data-d="1" aria-label="Increase">+</button></div></div>
    <div class="p">${money(c.price * c.qty)}<button class="rm" data-rm="${i}">Remove</button></div></div>`).join('')
    : '<p class="empty">Your bag is empty. Start with a look in the Style Studio.</p>';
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
    toast(`Look added — ${items.length} pieces <button>View bag</button>`);
  };
  if (!anim) return done();
  const b = bagBtn.getBoundingClientRect(), tl = G.timeline({ onComplete: done });
  fromEls.forEach((el, k) => {
    const a = el.getBoundingClientRect(), S = 70, f = document.createElement('img');
    f.className = 'fly'; f.src = el.src;
    Object.assign(f.style, { width: S + 'px', height: S + 'px', left: a.left + a.width / 2 - S / 2 + 'px', top: a.top + a.height / 2 - S / 2 + 'px' });
    document.body.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    tl.to(f, { x: dx, duration: .9, ease: 'power1.inOut' }, k * .08)
      .to(f, { keyframes: [{ y: Math.min(-90, dy - 90), duration: .4, ease: 'power2.out' }, { y: dy, duration: .5, ease: 'power2.in' }] }, k * .08)
      .to(f, { scale: .2, opacity: .6, duration: .9, ease: 'power1.in', onComplete: () => f.remove() }, k * .08);
  });
}

/* ---------- STYLE STUDIO ---------- */
const DATA = {
  sunglasses: { label: 'Sunglasses', more: 38, page: 'sunglasses.html', items: [
    { name: 'Club Round', price: 189, img: 'photo-1584036553516-bf83210aa16c' }, { name: 'Havana Round', price: 165, img: 'photo-1587310311582-aa7610e90826' }, { name: 'Rosé Cat-eye', price: 210, img: 'photo-1508296695146-257a814070b4' }] },
  clothing: { label: 'Clothing', more: 120, page: 'clothing.html', items: [
    { name: 'Camel Coat', price: 690, img: 'photo-1678700266327-8959be9622fd' }, { name: 'Ivory Blazer', price: 480, img: 'photo-1632149877166-f75d49000351' }, { name: 'Noir Wool Coat', price: 720, img: 'photo-1626576352171-211d1cc5ec73' }] },
  watch: { label: 'Watch', more: 64, page: 'watches.html', items: [
    { name: 'Nocturne Steel', price: 4850, img: 'photo-1636639818651-d97365346a5c' }, { name: 'Aurum Gold', price: 1290, img: 'photo-1638471649011-342a0f809762' }, { name: 'Meridian Chrono', price: 3400, img: 'photo-1639736922209-793b59a41572' }] },
  shoes: { label: 'Shoes', more: 92, page: 'shoes.html', items: [
    { name: 'Court Blanc', price: 190, img: 'photo-1625860191460-10a66c7384fb' }, { name: 'Noir Leather', price: 240, img: 'photo-1632497775897-815042a13216' }, { name: 'Strata Runner', price: 240, img: 'photo-1710553455491-482fa1751dc4' }] },
};
const sel = { sunglasses: 0, clothing: 0, watch: 0, shoes: 0 };
const board = $('#board'), lookImg = $('#lookImg'), ring = $('#ring'), ringNum = $('#ringNum');
let mode = 'after'; const glow = { v: 0 };
const setRing = v => { glow.v = v; ring.style.setProperty('--p', v + '%'); ringNum.textContent = Math.round(v) + '%'; };
$$('.pick').forEach(p => {
  const cat = p.dataset.cat, d = DATA[cat];
  $('.opts', p).innerHTML = d.items.map((it, i) => `<button data-i="${i}" aria-label="${it.name}, ${money(it.price)}"><img src="${IMG(it.img, 200)}" alt="" loading="lazy"></button>`).join('') + `<a class="more" href="${d.page}">+${d.more}</a>`;
  $('.opts', p).addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(cat, +b.dataset.i); });
});
function paintStudio() {
  let total = 0;
  Object.keys(DATA).forEach(cat => {
    const it = DATA[cat].items[sel[cat]], p = $(`.pick[data-cat="${cat}"]`); total += it.price;
    $('.sel', p).textContent = `${it.name} · ${money(it.price)}`;
    $$('.opts button', p).forEach((b, i) => b.classList.toggle('on', i === sel[cat]));
    const chip = $(`.chip[data-cat="${cat}"]`); if (chip) { $('img', chip).src = IMG(it.img, 200); $('b', chip).textContent = it.name; }
  });
  $('#lookTotal').textContent = money(total);
}
function choose(cat, i) {
  if (sel[cat] === i && mode === 'after') return;
  sel[cat] = i; paintStudio();
  if (mode === 'before') return setMode('after');
  if (cat === 'clothing') {
    if (!anim) { lookImg.src = IMG(DATA.clothing.items[i].img, 900); return; }
    G.timeline().to('.look', { scale: .94, opacity: 0, duration: .3, ease: 'power2.in' }).add(() => (lookImg.src = IMG(DATA.clothing.items[i].img, 900))).to('.look', { scale: 1, opacity: 1, duration: .7, ease: 'power3.out' });
  } else if (anim) G.fromTo(`.chip[data-cat="${cat}"]`, { scale: .6, opacity: 0, rotation: -8 }, { scale: 1, opacity: 1, rotation: 0, duration: .7, ease: 'back.out(1.8)' });
  if (anim) G.fromTo(glow, { v: 80 }, { v: 100, duration: .8, onUpdate: () => setRing(glow.v) });
}
function glowUp() {
  if (!anim) { $$('.chip[data-cat]').forEach(c => (c.style.opacity = 1)); return setRing(100); }
  G.timeline().fromTo('.chip[data-cat]', { scale: .5, opacity: 0, y: 24, rotation: -10 }, { scale: 1, opacity: 1, y: 0, rotation: 0, duration: .8, stagger: .16, ease: 'back.out(1.7)' })
    .fromTo(glow, { v: 0 }, { v: 100, duration: 1.2, ease: 'power2.inOut', onUpdate: () => setRing(glow.v) }, 0);
}
function setMode(m) {
  mode = m; board.classList.toggle('before', m === 'before');
  $$('#seg button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  if (m === 'after') return glowUp();
  if (!anim) { $$('.chip[data-cat]').forEach(c => (c.style.opacity = 0)); return setRing(0); }
  G.to('.chip[data-cat]', { scale: .5, opacity: 0, duration: .4, stagger: .05, ease: 'power2.in' });
  G.to(glow, { v: 0, duration: .6, onUpdate: () => setRing(glow.v) });
}
$$('#seg button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#addLook').addEventListener('click', () => {
  if (mode === 'before') setMode('after');
  addItems(Object.keys(DATA).map(cat => ({ ...DATA[cat].items[sel[cat]], cat: DATA[cat].label })), [lookImg, ...$$('.chip[data-cat] img')]);
});
$('#newsForm').addEventListener('submit', e => { e.preventDefault(); e.target.reset(); toast('You’re on the list ✦'); });
$('#joinBtn').addEventListener('click', () => toast('Welcome to Elza Circle ✦'));
paintStudio(); render();
if (!anim) { setRing(100); return; }

/* ================= SCROLL CHOREOGRAPHY ================= */
setRing(0); G.set('.chip[data-cat]', { opacity: 0 });

// split helpers: characters for the hero, words for headings
$$('.chars .ln').forEach(ln => {
  const g = ln.classList.contains('grad');
  ln.innerHTML = `<span class="wm">${[...ln.textContent].map(c => `<span class="c${g ? ' grad' : ''}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</span>`;
  ln.classList.remove('grad');
});
$$('.words').forEach(h => { h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="wm"><span class="w">${w}</span></span>`).join(' '); });
const reveal = (h, start = 'top 85%') => G.from($$('.w', h), { yPercent: 110, rotation: 4, duration: 1, stagger: .06, ease: 'power4.out', scrollTrigger: { trigger: h, start, toggleActions: 'play none none reverse' } });
const count = (n, d = 1.8) => { const to = +n.dataset.to, dec = +(n.dataset.dec || 0); return G.fromTo({ v: 0 }, { v: 0 }, { v: to, duration: d, ease: 'power3.out', onUpdate() { n.textContent = this.targets()[0].v.toFixed(dec); } }); };

// 1 HERO — intro, then the whole block drifts back as you scroll away
G.timeline({ defaults: { ease: 'power4.out' } })
  .from('.trust', { y: -16, opacity: 0, duration: .8 }, .1)
  .from('.hero .c', { yPercent: 115, duration: 1.1, stagger: .035 }, .15)
  .from('.hero .sub', { y: 20, opacity: 0, duration: .9 }, .6)
  .from('.ctas > *', { y: 20, opacity: 0, duration: .8, stagger: .08 }, .7)
  .from('.proof span', { y: 14, opacity: 0, duration: .7, stagger: .08 }, .85)
  .from('.cue', { opacity: 0, duration: .6 }, 1.2);
G.to('.hero-in', { y: -90, scale: .92, opacity: .2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
G.to('.proof, .cue', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '30% top', scrub: true } });

const mm = G.matchMedia();
mm.add({ desk: '(min-width: 821px)', mob: '(max-width: 820px)' }, ctx => {
  const { desk } = ctx.conditions;

  // 2 STAGE — the photo starts inset (same values as the CSS, so nothing jumps) and only ever grows
  const inset0 = desk ? 'inset(8% 14% 8% 14% round 32px)' : 'inset(4% 6% 4% 6% round 24px)';
  const nums = $$('.over .num'), cnt = nums.map(() => ({ v: 0 }));
  const st = G.timeline({ scrollTrigger: { trigger: '#stage', start: 'top top', end: desk ? '+=160%' : '+=120%', scrub: .6, pin: true, anticipatePin: 1 } })
    .fromTo('#frame', { clipPath: inset0 }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'power1.inOut', duration: 1 }, 0)
    .fromTo('#stageImg', { scale: 1.18 }, { scale: 1, ease: 'power1.inOut', duration: 1 }, 0)
    .fromTo('#frame', { '--shade': 0 }, { '--shade': 1, duration: .3 }, .8);
  ['.o1', '.o2', '.o3'].forEach((s, k) => st.fromTo(s, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .3, ease: 'power2.out' }, 1 + k * .35));
  nums.forEach((n, k) => st.to(cnt[k], { v: +n.dataset.to, duration: .4, onUpdate: () => (n.textContent = cnt[k].v.toFixed(+(n.dataset.dec || 0))) }, 1 + k * .35));
  st.to({}, { duration: .3 });

  // 3 RECORD — tiles tilt up from the floor, scrubbed
  G.fromTo('#bento .tile', { y: 140, rotationX: 28, opacity: 0, transformOrigin: '50% 100%' }, { y: 0, rotationX: 0, opacity: 1, stagger: .12, ease: 'power2.out', scrollTrigger: { trigger: '#bento', start: 'top 98%', end: 'top 40%', scrub: 1 } });

  // 4 CATEGORIES — a stacked hand of cards fans out into the grid (pinned on desktop)
  const cards = $$('#cgrid .cat');
  const toCenter = el => { const g = $('#cgrid'); return g.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2); }; // layout positions, unaffected by transforms
  if (desk) {
    G.timeline({ scrollTrigger: { trigger: '#categories', start: 'top top', end: '+=90%', scrub: .8, pin: true, anticipatePin: 1, invalidateOnRefresh: true } })
      .fromTo(cards, { x: (i, el) => toCenter(el), rotation: i => (i - 1.5) * 7, y: i => Math.abs(i - 1.5) * 18, scale: .86 }, { x: 0, rotation: 0, y: 0, scale: 1, ease: 'power2.inOut', duration: 1 }, 0)
      .fromTo($$('#cgrid .cat .t'), { y: 30, opacity: 0 }, { y: 0, opacity: 1, stagger: .08, duration: .4 }, .7);
  } else {
    G.from(cards, { y: 80, opacity: 0, stagger: .1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#cgrid', start: 'top 85%' } });
  }
  cards.forEach(c => G.fromTo($('img', c), { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } }));

  // 5 STUDIO — board rises and straightens
  G.fromTo('#board', { y: 120, rotationX: 18, scale: .9, opacity: .3, transformPerspective: 1400 }, { y: 0, rotationX: 0, scale: 1, opacity: 1, ease: 'power2.out', scrollTrigger: { trigger: '#studio', start: 'top 90%', end: 'top 15%', scrub: 1 } });

  // 6 FEATURES — cards scale in, icons draw themselves, membership card floats
  G.fromTo('#fgrid .fc', { y: 90, scale: .9, opacity: 0 }, { y: 0, scale: 1, opacity: 1, stagger: .1, ease: 'power2.out', scrollTrigger: { trigger: '#fgrid', start: 'top 95%', end: 'top 35%', scrub: 1 } });
  G.fromTo('.fc.mem .card', { rotation: -24, x: 60, y: 30 }, { rotation: -10, x: 0, y: -6, ease: 'none', scrollTrigger: { trigger: '.fc.mem', start: 'top bottom', end: 'bottom top', scrub: true } });

  // 7 REVIEWS — the row slides sideways as you scroll down
  if (desk) {
    const tr = $('#rtrack');
    G.fromTo(tr, { x: () => innerWidth * .25 }, { x: () => -(tr.scrollWidth - $('#rrow').clientWidth) - 40, ease: 'none', scrollTrigger: { trigger: '#reviews', start: 'top 80%', end: 'bottom 20%', scrub: 1, invalidateOnRefresh: true } });
  }
  G.from('#rtrack .rc', { y: 60, opacity: 0, rotation: (i) => (i % 2 ? 3 : -3), stagger: .08, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#rrow', start: 'top 90%' } });

  // 8 CTA — the card grows to fill the screen, photo settles
  G.timeline({ scrollTrigger: { trigger: '#cta', start: 'top bottom', end: 'top top', scrub: 1 } })
    .fromTo('#ctaBox', { scale: .82, borderRadius: 60 }, { scale: 1, borderRadius: desk ? 32 : 24, ease: 'none' }, 0)
    .fromTo('#ctaImg', { scale: 1.35 }, { scale: 1, ease: 'none' }, 0);
});

// headings & small elements (all sizes)
$$('.words').forEach(h => reveal(h));
$$('.eyebrow').forEach(e => G.from(e, { y: 14, opacity: 0, duration: .7, ease: 'power2.out', scrollTrigger: { trigger: e, start: 'top 88%', toggleActions: 'play none none reverse' } }));
$$('.screen .num').forEach(n => { n.textContent = '0'; ST.create({ trigger: n, start: 'top 92%', once: true, onEnter: () => count(n) }); });
G.from('.press > *', { y: 20, opacity: 0, stagger: .07, duration: .7, scrollTrigger: { trigger: '.press', start: 'top 95%' } });
G.from('.avs span', { scale: 0, stagger: .08, duration: .6, ease: 'back.out(2)', scrollTrigger: { trigger: '.avs', start: 'top 90%' } });
G.from('.studio .sub', { y: 20, opacity: 0, duration: .8, scrollTrigger: { trigger: '.studio .sub', start: 'top 90%' } });
G.from('#picks .pick', { x: -60, opacity: 0, stagger: .1, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: '#picks', start: 'top 85%' } });
G.from('.board .bar, .seg, .ring', { y: 30, opacity: 0, stagger: .1, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '#board', start: 'top 60%' } });
ST.create({ trigger: '#board', start: 'top 55%', once: true, onEnter: () => mode === 'after' && glowUp() });
$$('.fc svg').forEach(svg => $$('path,circle,rect', svg).forEach(p => { const L = p.getTotalLength(); G.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', scrollTrigger: { trigger: svg, start: 'top 85%' } }); }));
G.from('.fc.mem li', { x: -24, opacity: 0, stagger: .08, duration: .6, scrollTrigger: { trigger: '.fc.mem ul', start: 'top 90%' } });
G.from('.score', { scale: .8, opacity: 0, duration: .9, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.score', start: 'top 90%' } });
G.from('.box .row > *', { y: 24, opacity: 0, stagger: .1, duration: .8, scrollTrigger: { trigger: '.box .row', start: 'top 92%' } });
G.from('footer .cols > div', { y: 24, opacity: 0, stagger: .06, duration: .7, scrollTrigger: { trigger: 'footer', start: 'top 95%' } });
addEventListener('load', () => ST.refresh());
})();
