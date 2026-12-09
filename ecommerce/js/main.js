/* ÉTAGE — landing interactions (vanilla JS + GSAP/ScrollTrigger) */
(() => {
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const IMG = (id, w = 1600) => `https://images.unsplash.com/${id}?w=${w}&q=80&auto=format&fit=crop`;
const money = n => '$' + n.toLocaleString('en-US');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = window.gsap; // may be missing if the CDN fails: everything below degrades to static
if (G && window.ScrollTrigger) G.registerPlugin(ScrollTrigger);

/* ---------- nav: hide on scroll down, theme per section, progress ---------- */
const nav = $('#nav'), bar = $('.progress i');
let lastY = 0, ticking = false;
function onScroll() {
  const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
  nav.classList.toggle('hid', y > 500 && y > lastY && !document.body.classList.contains('menu'));
  lastY = y;
  const probe = nav.getBoundingClientRect().bottom - 10;
  const sec = $$('[data-nav]').find(s => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; });
  nav.classList.toggle('dark', !!sec && sec.dataset.nav === 'dark');
  ticking = false;
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

/* mobile menu */
$('#burger').addEventListener('click', () => document.body.classList.toggle('menu'));
$$('#mnav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu')));

/* ---------- HERO: five-department carousel ---------- */
const slides = [
  { cat: 'Sneakers', eye: 'ÉTAGE Running — Drop 04', title: 'Aero Strata 01', line: 'Carbon-plated daily trainer', price: 240, img: 'photo-1710553455491-482fa1751dc4', ghosts: ['photo-1786379582231-f4a593cacf2d', 'photo-1625860191460-10a66c7384fb'], bg: '#ececf2', ink: '#0e0e10', w: 880, top: 20, href: '#sneakers' },
  { cat: 'Timepieces', eye: 'Maison ÉTAGE — Limited to 250', title: 'Nocturne 40', line: 'Self-winding · 72-hour reserve', price: 4850, img: 'photo-1636639818651-d97365346a5c', ghosts: ['photo-1749831754129-3a84b9fdeb87', 'photo-1603850179998-3a57f293b2c5'], bg: '#000000', ink: '#ece8df', w: 920, top: -10, href: '#timepieces', dark: true },
  { cat: 'Apparel', eye: 'ÉTAGE Atelier — AW26', title: 'Ivory Blazer', line: 'Oversized wool-blend tailoring', price: 480, img: 'photo-1632149877166-f75d49000351', ghosts: ['photo-1591047139829-d91aecb6caea', 'photo-1434389677669-e08b4cac3105'], bg: '#e1b9a1', ink: '#2a1710', w: 470, top: 0, href: '#apparel' },
  { cat: 'Audio', eye: 'ÉTAGE Audio — Over-ear', title: 'Halo Studio', line: 'Adaptive noise-cancelling wireless', price: 449, img: 'photo-1693621947585-7b7d94149af4', ghosts: ['photo-1612116454817-2b0841e30eaf', 'photo-1693621947585-7b7d94149af4'], bg: '#abb7a4', ink: '#1d2419', w: 900, top: 0, href: '#audio' },
  { cat: 'Skincare', eye: 'ÉTAGE Skin — Brightening', title: 'Lumière Serum', line: 'Vitamin C + 24k gold squalane', price: 96, img: 'photo-1781346325200-61cef7b29d76', ghosts: ['photo-1781344116880-029945a42b75', 'photo-1710410815589-dd83514104d0'], bg: '#dcd8cf', ink: '#1d1b18', w: 820, top: 10, href: '#skincare' },
];
const hero = $('#hero'), heroMain = $('#heroMain'), wrapEl = $('#heroMainWrap'), gL = $('#ghostL'), gR = $('#ghostR');
let cur = 0, auto, busy = false;
slides.forEach(s => { const i = new Image(); i.src = IMG(s.img, 2000); }); // preload
const isMob = () => innerWidth <= 820;
function paintSlide(i) {
  const s = slides[i], n = slides.length;
  hero.style.setProperty('--hbg', s.bg); hero.style.setProperty('--hink', s.ink);
  hero.classList.toggle('inv', !!s.dark); hero.dataset.nav = s.dark ? 'dark' : 'light';
  heroMain.src = IMG(s.img, 2000); heroMain.alt = s.title;
  wrapEl.style.width = (isMob() ? Math.min(s.w * .64, 560) : s.w) + 'px';
  wrapEl.style.top = (isMob() ? 130 + s.top : s.top) + 'px';
  gL.src = IMG(s.ghosts[0], 900); gR.src = IMG(s.ghosts[1], 900);
  $('#heroEye').textContent = s.eye; $('#heroTitle span').textContent = s.title;
  $('#heroLine').innerHTML = `${s.line} &nbsp;·&nbsp; <b>${money(s.price)}</b>`;
  $('#heroIdx').textContent = String(i + 1).padStart(2, '0');
  $('#heroGo').href = s.href;
  Object.assign($('#heroAdd').dataset, { name: s.title, price: s.price, img: s.img });
  $$('#heroCats li').forEach(li => li.classList.toggle('on', +li.dataset.i === i));
  $('#heroBar').style.transform = `scaleX(${(i + 1) / n})`;
  onScroll();
}
function go(i) {
  i = (i + slides.length) % slides.length;
  if (i === cur || busy) return;
  const dir = i > cur ? 1 : -1; cur = i;
  if (!G || RM) return paintSlide(i);
  busy = true;
  G.timeline({ onComplete: () => (busy = false) })
    .to('#heroTitle span', { yPercent: -110 * dir, duration: .45, ease: 'power3.in' }, 0)
    .to(heroMain, { opacity: 0, xPercent: -12 * dir, scale: .92, duration: .45, ease: 'power3.in' }, 0)
    .to(['#heroEye', '#heroLine'], { opacity: 0, duration: .3 }, 0)
    .to([gL, gR], { opacity: 0, duration: .3 }, 0)
    .add(() => paintSlide(i))
    .fromTo('#heroTitle span', { yPercent: 110 * dir }, { yPercent: 0, duration: .8, ease: 'power4.out' })
    .fromTo(heroMain, { opacity: 0, xPercent: 14 * dir, scale: .94 }, { opacity: 1, xPercent: 0, scale: 1, duration: 1.1, ease: 'power3.out' }, '<')
    .to(['#heroEye', '#heroLine'], { opacity: 1, duration: .5 }, '<.2')
    .to([gL, gR], { opacity: .7, duration: .8 }, '<');
}
const restart = () => { clearInterval(auto); if (!RM) auto = setInterval(() => go(cur + 1), 6500); };
$('#heroNext').addEventListener('click', () => { go(cur + 1); restart(); });
$('#heroPrev').addEventListener('click', () => { go(cur - 1); restart(); });
$$('#heroCats li').forEach(li => li.addEventListener('click', () => { go(+li.dataset.i); restart(); }));
hero.addEventListener('mouseenter', () => clearInterval(auto)); hero.addEventListener('mouseleave', restart);
let sx = 0; hero.addEventListener('touchstart', e => (sx = e.touches[0].clientX), { passive: true });
hero.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) { go(cur + (d < 0 ? 1 : -1)); restart(); } });
paintSlide(0); restart();
new IntersectionObserver(([en]) => (en.isIntersecting ? restart() : clearInterval(auto))).observe(hero);

/* ---------- SNEAKERS: colourways + drag-to-spin ---------- */
const s1img = $('#s1img'), s1add = $('#s1add'), shoe = $('#s1shoe'), dial = $('#s1dial');
function colourway(btn) {
  const id = btn.dataset.img, name = btn.dataset.name;
  $$('#s1rail .it').forEach((b, k) => { b.classList.toggle('on', b === btn); $$('#s1sw span')[k].classList.toggle('on', b === btn); });
  Object.assign(s1add.dataset, { img: id, name: 'Aero Strata — ' + name.split(' ')[1] });
  if (!G || RM) { s1img.src = IMG(id, 1800); return; }
  G.timeline().to(s1img, { opacity: 0, x: -40, duration: .3, ease: 'power2.in' })
    .add(() => (s1img.src = IMG(id, 1800)))
    .fromTo(s1img, { opacity: 0, x: 60 }, { opacity: 1, x: 0, duration: .7, ease: 'power3.out' });
}
$$('#s1rail .it').forEach(b => b.addEventListener('click', () => colourway(b)));
$$('#s1sw span').forEach(s => s.addEventListener('click', () => colourway($$('#s1rail .it')[+s.dataset.i])));
let dragX = null, spin = 0;
shoe.addEventListener('pointerdown', e => { dragX = e.clientX; shoe.setPointerCapture(e.pointerId); G && G.killTweensOf(shoe); });
shoe.addEventListener('pointermove', e => {
  if (dragX === null) return;
  spin += (e.clientX - dragX) * .6; dragX = e.clientX;
  shoe.style.transform = `perspective(1400px) rotateY(${spin}deg)`;
  dial.textContent = Math.round(((spin % 360) + 360) % 360) + '°';
});
const release = () => {
  if (dragX === null) return; dragX = null;
  const target = Math.round(spin / 360) * 360;
  if (G && !RM) G.to({ v: spin }, { v: target, duration: 1.2, ease: 'elastic.out(1,.5)', onUpdate() { spin = this.targets()[0].v; shoe.style.transform = `perspective(1400px) rotateY(${spin}deg)`; dial.textContent = Math.round(((spin % 360) + 360) % 360) + '°'; } });
  else { spin = target; shoe.style.transform = ''; }
};
shoe.addEventListener('pointerup', release); shoe.addEventListener('pointercancel', release);

/* ---------- TIMEPIECES: magnifier lens + next watch ---------- */
const watches = [
  { img: 'photo-1636639818651-d97365346a5c', title: 'Nocturne<br>Automatic<small>40mm steel</small>', name: 'Nocturne Automatic', ref: 'REF. ET-4021 · LIMITED TO 250 PIECES', price: 4850 },
  { img: 'photo-1749831754129-3a84b9fdeb87', title: 'Meridian<br>Chronograph<small>42mm · rubber strap</small>', name: 'Meridian Chronograph', ref: 'REF. ET-5110 · COLUMN-WHEEL CHRONOGRAPH', price: 6200 },
  { img: 'photo-1603850179998-3a57f293b2c5', title: 'Abysse<br>300<small>42mm diver</small>', name: 'Abysse 300', ref: 'REF. ET-3300 · 300M WATER RESISTANCE', price: 3900 },
];
let wi = 0;
const s2img = $('#s2img'), lens = $('#s2lens'), lensImg = $('#s2lens img'), s2watch = $('#s2watch'), s2main = $('#s2main');
function setWatch(i) {
  const w = watches[i], nx = watches[(i + 1) % watches.length];
  s2img.src = IMG(w.img, 2000); lensImg.src = IMG(w.img, 2600);
  $('#s2title').innerHTML = w.title; $('#s2ref').textContent = w.ref;
  $('#s2add').innerHTML = `Add to bag — ${money(w.price)} <span>+</span>`;
  Object.assign($('#s2add').dataset, { name: w.name, price: w.price, img: w.img });
  $('#s2panel').src = IMG(nx.img, 1000); $('#s2nextName').textContent = nx.name;
  $$('#s2dots i').forEach((d, k) => d.classList.toggle('on', k === i));
}
lensImg.src = IMG(watches[0].img, 2600);
$('#s2next').addEventListener('click', () => {
  wi = (wi + 1) % watches.length;
  if (!G || RM) return setWatch(wi);
  G.timeline().to([s2img, '#s2title', '#s2ref'], { opacity: 0, y: 20, duration: .35, ease: 'power2.in', stagger: .04 })
    .add(() => setWatch(wi))
    .fromTo(s2img, { opacity: 0, scale: .9, rotation: -8, y: 0 }, { opacity: 1, scale: 1, rotation: 0, duration: 1, ease: 'power3.out' })
    .fromTo(['#s2title', '#s2ref'], { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .6, stagger: .06 }, '<.15');
});
s2watch.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const r = s2img.getBoundingClientRect(), m = s2main.getBoundingClientRect(), Z = 2.6, L = 190;
  const px = e.clientX - r.left, py = e.clientY - r.top;
  lens.style.left = e.clientX - m.left - L / 2 + 'px'; lens.style.top = e.clientY - m.top - L / 2 + 'px';
  lensImg.style.width = r.width * Z + 'px';
  lensImg.style.left = -(px * Z - L / 2) + 'px'; lensImg.style.top = -(py * Z - L / 2) + 'px';
  lens.classList.add('on');
});
s2watch.addEventListener('pointerleave', () => lens.classList.remove('on'));

/* ---------- AUDIO: colour switcher ---------- */
const s4 = $('#audio'), s4img = $('#s4img');
$$('#s4colors button').forEach(b => b.addEventListener('click', () => {
  $$('#s4colors button').forEach(x => x.classList.toggle('on', x === b));
  s4.style.setProperty('--bg4', b.dataset.bg); s4.style.setProperty('--ink4', b.dataset.ink);
  s4.dataset.nav = b.dataset.c === 'Noir' ? 'dark' : 'light'; onScroll();
  $('#s4cname').textContent = b.dataset.c;
  Object.assign($('#s4add').dataset, { name: 'Halo Studio — ' + b.dataset.c, img: b.dataset.img });
  s4img.style.opacity = 0;
  setTimeout(() => { s4img.src = IMG(b.dataset.img, 2400); s4img.style.objectPosition = b.dataset.pos; s4img.onload = () => (s4img.style.opacity = 1); }, 350);
}));

/* ---------- BESTSELLERS: filter ---------- */
$$('#bestTabs button').forEach(t => t.addEventListener('click', () => {
  $$('#bestTabs button').forEach(x => x.classList.toggle('on', x === t));
  const f = t.dataset.f, cards = $$('#bestGrid .card');
  cards.forEach(c => (c.style.display = f === 'all' || c.dataset.cat === f ? '' : 'none'));
  if (G && !RM) G.fromTo(cards.filter(c => c.style.display !== 'none'), { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .6, stagger: .06, ease: 'power3.out' });
}));

/* ---------- CART: state, fly-to-cart, drawer ---------- */
let cart = [];
try { cart = JSON.parse(localStorage.getItem('etage-cart')) || []; } catch (e) { cart = []; }
const save = () => { try { localStorage.setItem('etage-cart', JSON.stringify(cart)); } catch (e) {} };
const bagBtn = $('#bagBtn');
function render() {
  const count = cart.reduce((a, c) => a + c.qty, 0), total = cart.reduce((a, c) => a + c.qty * c.price, 0);
  $('#bagCount').textContent = count; $('#dCount').textContent = `(${count})`; $('#dTotal').textContent = money(total);
  const left = 200 - total;
  $('#shipTxt').textContent = left > 0 ? `You're ${money(left)} away from free express shipping` : 'You have free express shipping ✦';
  $('#shipBar').style.width = Math.min(100, total / 2) + '%';
  $('#dItems').innerHTML = cart.length ? cart.map((c, i) => `
    <div class="line"><img src="${IMG(c.img, 200)}" alt=""><div><b>${c.name}</b><small>${money(c.price)}</small>
    <div class="q"><button data-q="${i}" data-d="-1" aria-label="Decrease">−</button>${c.qty}<button data-q="${i}" data-d="1" aria-label="Increase">+</button></div></div>
    <div class="p">${money(c.price * c.qty)}<button class="rm" data-rm="${i}">Remove</button></div></div>`).join('')
    : '<p class="empty">Your bag is empty. Every product here has its own stage — go find yours.</p>';
}
$('#dItems').addEventListener('click', e => {
  const q = e.target.closest('[data-q]'), rm = e.target.closest('[data-rm]');
  if (q) { const c = cart[+q.dataset.q]; c.qty += +q.dataset.d; if (c.qty < 1) cart.splice(+q.dataset.q, 1); }
  if (rm) cart.splice(+rm.dataset.rm, 1);
  if (q || rm) { save(); render(); }
});
const openCart = o => { document.body.classList.toggle('cart', o); $('#drawer').setAttribute('aria-hidden', !o); };
bagBtn.addEventListener('click', () => openCart(true));
$('#dClose').addEventListener('click', () => openCart(false)); $('#scrim').addEventListener('click', () => openCart(false));
addEventListener('keydown', e => { if (e.key === 'Escape') { openCart(false); document.body.classList.remove('menu'); } });
let toastT;
function toast(html) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
$('#toast').addEventListener('click', e => { if (e.target.closest('button')) openCart(true); });
function add(d, from) {
  const done = () => {
    const ex = cart.find(c => c.name === d.name);
    ex ? ex.qty++ : cart.push({ name: d.name, price: +d.price, img: d.img, qty: 1 });
    save(); render(); bagBtn.classList.remove('bump'); void bagBtn.offsetWidth; bagBtn.classList.add('bump');
    toast(`Added <b>${d.name}</b> <button>View bag</button>`);
  };
  if (!G || RM) return done();
  nav.classList.remove('hid');
  const a = from.getBoundingClientRect(), b = $('#bagCount').getBoundingClientRect(), S = 84;
  const f = document.createElement('img'); f.className = 'fly'; f.src = IMG(d.img, 200);
  Object.assign(f.style, { width: S + 'px', height: S + 'px', left: a.left + a.width / 2 - S / 2 + 'px', top: a.top + a.height / 2 - S / 2 + 'px' });
  document.body.appendChild(f);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  G.timeline({ onComplete: () => { f.remove(); done(); } })
    .from(f, { scale: 0, duration: .25, ease: 'back.out(2)' })
    .to(f, { x: dx, duration: .9, ease: 'power1.inOut' }, .2)
    .to(f, { keyframes: [{ y: Math.min(-120, dy - 120), duration: .38, ease: 'power2.out' }, { y: dy, duration: .52, ease: 'power2.in' }] }, .2)
    .to(f, { scale: .22, duration: .9, ease: 'power1.in' }, .2);
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-add]'); if (!el) return;
  e.preventDefault(); add(el.dataset, el);
});
$('#newsForm').addEventListener('submit', e => { e.preventDefault(); e.target.reset(); toast('You\'re on the backstage list ✦'); });
render();

/* ---------- SCROLL ANIMATIONS (GSAP) ---------- */
// count-up numbers (also runs without GSAP / with reduced motion as a plain set)
const counters = $$('.num');
if (!G || RM) { counters.forEach(n => (n.textContent = n.dataset.to)); }
if (!G || !window.ScrollTrigger || RM) return;

// split headings into masked words
$$('.split').forEach(h => {
  const walk = node => [...node.childNodes].forEach(ch => {
    if (ch.nodeType === 3) {
      const frag = document.createDocumentFragment();
      ch.textContent.split(/(\s+)/).forEach(t => { if (!t) return; if (/^\s+$/.test(t)) frag.append(t); else { const w = document.createElement('span'); w.className = 'w'; w.innerHTML = `<span>${t}</span>`; frag.append(w); } });
      ch.replaceWith(frag);
    } else if (ch.nodeType === 1) walk(ch);
  });
  walk(h);
});
counters.forEach(n => ScrollTrigger.create({ trigger: n, start: 'top 88%', once: true, onEnter: () => G.to({ v: 0 }, { v: +n.dataset.to, duration: 1.6, ease: 'power3.out', onUpdate() { n.textContent = Math.round(this.targets()[0].v); } }) }));

// intro load
G.timeline({ defaults: { ease: 'power4.out' } })
  .from('#heroCats li', { x: -40, opacity: 0, duration: 1, stagger: .07 }, .1)
  .from('#heroTitle span', { yPercent: 110, duration: 1.1 }, .2)
  .from(heroMain, { y: 90, opacity: 0, scale: .9, duration: 1.4 }, .1)
  .from(['#heroEye', '#heroLine', '#hero .btns', '#hero .count', '#hero .tick'], { y: 20, opacity: 0, duration: .9, stagger: .06 }, .5);
G.to(heroMain, { yPercent: -2.5, rotation: -1.2, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: -1 });

// reveals
$$('.split').forEach(h => G.from($$('.w>span', h), { yPercent: 115, duration: 1.1, ease: 'power4.out', stagger: .05, scrollTrigger: { trigger: h, start: 'top 85%' } }));
$$('.split-l').forEach(h => G.from($$(':scope>span', h).map(s => { s.innerHTML = `<span>${s.innerHTML}</span>`; return s.firstChild; }), { yPercent: 105, duration: 1.1, ease: 'power4.out', stagger: .1, scrollTrigger: { trigger: h, start: 'top 85%' } }));
$$('.rv').forEach(el => G.from(el, { y: 40, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));
$$('.rvg').forEach(el => G.from(el.children, { y: 34, opacity: 0, duration: .9, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: el, start: 'top 80%' } }));
G.from('.dept', { y: 90, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: '.depts', start: 'top 85%' } });
G.from('.card', { y: 60, opacity: 0, duration: 1, ease: 'power3.out', stagger: .06, scrollTrigger: { trigger: '#bestGrid', start: 'top 85%' } });

// marquees: constant drift, sped up and reversed by scroll velocity
function marquee(sel, dur, dir = 1) {
  const tw = dir > 0 ? G.to(sel, { xPercent: -50, duration: dur, ease: 'none', repeat: -1 }) : G.fromTo(sel, { xPercent: -50 }, { xPercent: 0, duration: dur, ease: 'none', repeat: -1 });
  ScrollTrigger.create({ onUpdate: s => { const v = s.getVelocity() / 300; G.to(tw, { timeScale: (s.direction) * (1 + Math.min(Math.abs(v), 4)), duration: .3, overwrite: true }); G.to(tw, { timeScale: s.direction, duration: 1.2, delay: .3 }); } });
}
marquee('#marq', 30); marquee('#band', 26, -1);

// apparel rail: hangers drop onto the rod and swing to rest
G.from('.rod', { scaleX: 0, duration: 1.2, ease: 'power3.inOut', scrollTrigger: { trigger: '.rodwrap', start: 'top 80%' } });
G.from('.hg', { y: -160, opacity: 0, rotation: i => (i % 2 ? 14 : -14), transformOrigin: '50% 0', duration: 2, ease: 'elastic.out(1,.3)', stagger: .1, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.rodwrap', start: 'top 72%' } });

// journal + footer
G.fromTo('#jrImg', { scale: 1.18, yPercent: -6 }, { scale: 1.05, yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.jr', start: 'top bottom', end: 'bottom top', scrub: true } });
G.from('#fword', { yPercent: 60, letterSpacing: '.4em', opacity: 0, ease: 'none', scrollTrigger: { trigger: '#fword', start: 'top bottom', end: 'bottom 85%', scrub: true } });
G.from('.serv > div', { y: 30, opacity: 0, stagger: .08, duration: .8, scrollTrigger: { trigger: '.serv', start: 'top 90%' } });

const mm = G.matchMedia();
mm.add({ desk: '(min-width: 821px)', mob: '(max-width: 820px)' }, ctx => {
  const { desk } = ctx.conditions;
  G.set(wrapEl, { xPercent: -50, x: 0 });

  // hero: product lifts away and copy fades as you scroll out
  G.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
    .to(wrapEl, { y: desk ? -160 : -80, scale: .86, ease: 'none' }, 0)
    .to('#heroCopy', { y: -80, opacity: 0, ease: 'none' }, 0)
    .to(gL, { xPercent: -40, ease: 'none' }, 0).to(gR, { xPercent: 40, ease: 'none' }, 0);

  // sneakers: pinned turntable — the shoe swings into place while the dial counts the turn
  G.timeline({ scrollTrigger: { trigger: '#sneakers', start: desk ? 'top top' : 'top 70%', end: desk ? '+=110%' : 'bottom 40%', scrub: 1, pin: desk,
      onUpdate: s => { if (dragX === null) dial.textContent = Math.round(s.progress * 360) + '°'; } } })
    .fromTo(s1img, { rotation: -32, xPercent: -18, scale: .82, transformPerspective: 1400, rotationY: -55 }, { rotation: -10, xPercent: 0, scale: 1, rotationY: 0, ease: 'power2.out' }, 0)
    .fromTo('#s1ghost', { xPercent: 10 }, { xPercent: -28, ease: 'none' }, 0)
    .from('#s1rail .it', { x: -60, opacity: 0, stagger: .08, ease: 'power2.out', duration: .4 }, 0);

  // timepieces: watch rises out of the dark, light sweeps the crystal
  G.timeline({ scrollTrigger: { trigger: '#timepieces', start: 'top 85%', end: 'center center', scrub: 1 } })
    .fromTo(s2img, { scale: .78, rotation: -10, opacity: .2 }, { scale: 1, rotation: 0, opacity: 1, ease: 'power2.out' }, 0)
    .fromTo('.s2 .sweep', { backgroundPosition: '120% 0' }, { backgroundPosition: '-60% 0', ease: 'none' }, 0)
    .from('.s2 .panel', { xPercent: 100, ease: 'power2.out' }, 0);

  // apparel: the rail drifts sideways with scroll
  G.fromTo('#hangers', { x: desk ? 60 : 0 }, { x: desk ? -60 : -260, ease: 'none', scrollTrigger: { trigger: '#apparel', start: 'top bottom', end: 'bottom top', scrub: true } });

  // audio: parallax photo, stats and pins
  G.fromTo('#s4ph', { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '#audio', start: 'top bottom', end: 'bottom top', scrub: true } });
  G.from('.s4 .stat', { y: 70, opacity: 0, stagger: .1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.s4 .stats', start: 'top 92%' } });
  G.from('.s4 .pin', { scale: 0, opacity: 0, stagger: .2, duration: .8, ease: 'back.out(2)', scrollTrigger: { trigger: '#audio', start: 'top 50%' } });

  // skincare: rack focus — foreground bottle blurs as the serum sharpens
  G.set('#s5main', { xPercent: -50 });
  G.timeline({ scrollTrigger: { trigger: '#skincare', start: desk ? 'top top' : 'top 80%', end: desk ? '+=90%' : 'bottom 60%', scrub: 1, pin: desk } })
    .fromTo('#s5main', { filter: 'blur(12px)', scale: 1.12 }, { filter: 'blur(0px)', scale: 1, ease: 'none' }, 0)
    .fromTo('#s5fg', { filter: 'blur(2px)', xPercent: 12, opacity: .95 }, { filter: 'blur(24px)', xPercent: -8, opacity: .8, ease: 'none' }, 0)
    .fromTo('#s5bg', { filter: 'blur(0px)', opacity: .9 }, { filter: 'blur(10px)', opacity: .55, ease: 'none' }, 0)
    .from('.s5 .info', { y: 60, opacity: 0, ease: 'power2.out' }, .4)
    .from('.s5 .ingr span', { x: -40, opacity: 0, stagger: .1, ease: 'power2.out' }, .4);
});
addEventListener('load', () => ScrollTrigger.refresh());
})();
