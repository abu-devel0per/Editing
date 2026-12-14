import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CONTACT } from './config.js';

gsap.registerPlugin(ScrollTrigger);

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
export { gsap, ScrollTrigger };

/* ---------- smooth scroll */
export let lenis = null;
if (!reduced) {
  lenis = new Lenis({ duration: 1.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
export function scrollTo(target) {
  if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.3 });
  else (typeof target === 'string' ? document.querySelector(target) : target)?.scrollIntoView();
}

/* ---------- accent colour (changes with the service in view) */
export function setAccent(c) { document.documentElement.style.setProperty('--accent', c); }

/* ---------- back button / back swipe: each open overlay is one step in history
   layer(close) returns { open(url), dismiss() }. open() adds a history entry; Back (or a swipe)
   then runs close(). dismiss() is for the overlay's own close button: it steps back so no stray
   entry is left behind, and resolves once the overlay is closed. */
const layers = [];
addEventListener('popstate', () => { const l = layers.pop(); l?.close(); l?.done?.(); });
export function layer(close) {
  const me = { close };
  return {
    open(url) {
      if (layers.includes(me)) return;
      history.pushState({ layer: layers.length + 1 }, '', url ?? location.href);
      layers.push(me);
    },
    dismiss() {
      const i = layers.indexOf(me);
      if (i < 0) { close(); return Promise.resolve(); }
      if (i !== layers.length - 1) { layers.splice(i, 1); close(); return Promise.resolve(); }
      return new Promise(res => { me.done = () => { me.done = null; res(); }; history.back(); });
    },
    // leave the page: the new page takes this overlay's history entry instead of stacking on it
    leave(href) { if (layers.includes(me)) location.replace(href); else location.href = href; },
    get on() { return layers.includes(me); },
  };
}

/* ---------- nav */
export function initNav() {
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // in-page links scroll smoothly
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2 || !document.querySelector(id)) return;
    e.preventDefault();
    menu.dismiss().then(() => {
      scrollTo(id);
      history.replaceState(history.state, '', id === '#top' ? location.pathname : id);
    });
  }));

  // sliding pill under the current tab
  const tabs = nav.querySelector('.tabs');
  const pill = tabs?.querySelector('.pill');
  const links = tabs ? [...tabs.querySelectorAll('a')] : [];
  function movePill(a) {
    if (!pill || !a) { if (pill) pill.style.opacity = 0; return; }
    const r = a.getBoundingClientRect(), tr = tabs.getBoundingClientRect();
    pill.style.opacity = 1;
    pill.style.width = r.width + 'px';
    pill.style.transform = `translateX(${r.left - tr.left - 5}px)`;
    pill.style.left = '5px';
  }
  let current = links.find(a => a.classList.contains('on'));
  links.forEach(a => {
    a.addEventListener('mouseenter', () => movePill(a));
    a.addEventListener('focus', () => movePill(a));
  });
  tabs?.addEventListener('mouseleave', () => movePill(current));
  // scroll spy
  const spies = links.filter(a => a.dataset.spy);
  spies.forEach(a => {
    const sec = document.getElementById(a.dataset.spy);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 50%', end: 'bottom 50%',
      onToggle: s => { if (s.isActive) { links.forEach(l => l.classList.toggle('on', l === a)); current = a; movePill(a); } },
    });
  });
  requestAnimationFrame(() => movePill(current));
  window.addEventListener('resize', () => movePill(current));
  document.fonts?.ready.then(() => movePill(current));

  // mobile sheet: opening it is one history step, so Back closes it
  const btn = nav.querySelector('.menu-btn');
  const sheet = document.getElementById('sheet');
  function setMenu(open) {
    document.documentElement.classList.toggle('menu-open', open);
    btn?.setAttribute('aria-expanded', String(open)); btn?.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    open ? lenis?.stop() : lenis?.start();
  }
  const menu = layer(() => setMenu(false));
  const menuOpen = () => document.documentElement.classList.contains('menu-open');
  btn?.addEventListener('click', () => {
    if (menuOpen()) menu.dismiss();
    else { setMenu(true); menu.open(); }
  });
  // links to other pages replace the menu's history entry, so Back from there returns here
  sheet?.querySelectorAll('a:not([href^="#"])').forEach(a => a.addEventListener('click', e => {
    if (!menu.on || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); setMenu(false); menu.leave(a.href);
  }));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen()) menu.dismiss(); });
  window.addEventListener('pageshow', e => { if (e.persisted) { layers.length = 0; if (menuOpen()) setMenu(false); } });
}

/* ---------- progress bar */
export function initProgress() {
  const bar = document.querySelector('.progress');
  if (!bar) return;
  const upd = () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? window.scrollY / h : 0})`;
  };
  window.addEventListener('scroll', upd, { passive: true }); upd();
}

/* ---------- cursor + magnetic buttons */
export function initCursor() {
  const cur = document.querySelector('.cursor');
  if (!cur || !finePointer) return { setGrab() {} };
  let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
  window.addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; }, { passive: true });

  // liquid trail: a chain of dots merged by an SVG "goo" filter, so it stretches and drips as it moves
  const N = reduced ? 1 : 18;
  const liq = document.createElement('div');
  liq.className = 'liquid';
  liq.setAttribute('aria-hidden', 'true');
  liq.innerHTML = `<svg width="0" height="0" style="position:absolute"><filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b"/><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -12"/></filter></svg>` + '<i></i>'.repeat(N);
  document.body.appendChild(liq);
  const dots = [...liq.querySelectorAll('i')].map((el, i) => {
    const r = 30 - i * 1.3;                // head 30px, tail ~8px
    el.style.width = el.style.height = `${r}px`;
    return { el, r, x, y };
  });
  let hidden = false;
  document.addEventListener('pointerleave', () => liq.classList.add('off'));
  document.addEventListener('pointerenter', () => !hidden && liq.classList.remove('off'));

  gsap.ticker.add(() => {
    cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
    cur.style.transform = `translate(${cx}px, ${cy}px)`;
    let px = x, py = y;
    const dr = gsap.ticker.deltaRatio(60); // same feel at any frame rate
    dots.forEach((d, i) => {
      const k = 1 - Math.pow(1 - (i === 0 ? 0.4 : 0.6), dr); // each dot chases the one before it
      d.x += (px - d.x) * k; d.y += (py - d.y) * k;
      d.el.style.transform = `translate(${d.x - d.r / 2}px, ${d.y - d.r / 2}px)`;
      px = d.x; py = d.y;
    });
  });
  const setHide = on => { hidden = on; liq.classList.toggle('off', on); };
  const sel = 'a, button, label, input, textarea, .tile';
  document.addEventListener('pointerover', e => { if (e.target.closest(sel)) { cur.classList.add('big'); setHide(true); } });
  document.addEventListener('pointerout', e => { if (e.target.closest(sel)) { cur.classList.remove('big'); setHide(false); } });
  document.addEventListener('pointerdown', () => gsap.to(cur, { scale: 0.8, duration: 0.15, yoyo: true, repeat: 1 }));
  return { setGrab(on) { cur.classList.toggle('grab', on); setHide(on); document.body.style.cursor = on ? 'grab' : ''; } };
}

export function initMagnetic() {
  if (!finePointer || reduced) return;
  document.querySelectorAll('.magnetic').forEach(el => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.22);
      yTo((e.clientY - r.top - r.height / 2) * 0.3);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

/* ---------- contact details from config */
export function fillContacts() {
  const links = {
    email: `mailto:${CONTACT.email}?subject=${encodeURIComponent('Project enquiry')}`,
    whatsapp: `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(CONTACT.whatsappText)}`,
    // ig.me/m/<user> opens the visitor's Instagram straight into a DM with you
    instagram: CONTACT.instagramUser ? `https://ig.me/m/${CONTACT.instagramUser}` : 'https://www.instagram.com/direct/inbox/',
  };
  document.querySelectorAll('[data-contact]').forEach(a => { if (links[a.dataset.contact]) a.href = links[a.dataset.contact]; });
  document.querySelectorAll('.year').forEach(y => (y.textContent = new Date().getFullYear()));
}

/* ---------- big footer word drifts with scroll */
export function initBigFoot() {
  const el = document.querySelector('.bigfoot div');
  if (!el || reduced) return;
  gsap.fromTo(el, { xPercent: 0 }, { xPercent: -28, ease: 'none', scrollTrigger: { trigger: '.bigfoot', start: 'top bottom', end: 'bottom top', scrub: true } });
}

export function initCommon() {
  initNav(); initProgress(); initMagnetic(); fillContacts(); initBigFoot();
  return initCursor();
}
