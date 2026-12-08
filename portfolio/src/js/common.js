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

/* ---------- nav */
export function initNav() {
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // in-page links scroll smoothly
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2 || !document.querySelector(id)) return;
    e.preventDefault(); closeMenu(); scrollTo(id);
    history.replaceState(null, '', id === '#top' ? location.pathname : id);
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

  // mobile sheet
  const btn = nav.querySelector('.menu-btn');
  const sheet = document.getElementById('sheet');
  function closeMenu() {
    document.documentElement.classList.remove('menu-open');
    btn?.setAttribute('aria-expanded', 'false'); btn?.setAttribute('aria-label', 'Open menu');
    lenis?.start();
  }
  btn?.addEventListener('click', () => {
    const open = !document.documentElement.classList.contains('menu-open');
    document.documentElement.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    open ? lenis?.stop() : lenis?.start();
  });
  sheet?.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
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
  gsap.ticker.add(() => {
    cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
    cur.style.transform = `translate(${cx}px, ${cy}px)`;
  });
  const sel = 'a, button, label, input, textarea, .tile';
  document.addEventListener('pointerover', e => { if (e.target.closest(sel)) cur.classList.add('big'); });
  document.addEventListener('pointerout', e => { if (e.target.closest(sel)) cur.classList.remove('big'); });
  document.addEventListener('pointerdown', () => gsap.to(cur, { scale: 0.8, duration: 0.15, yoyo: true, repeat: 1 }));
  return { setGrab(on) { cur.classList.toggle('grab', on); document.body.style.cursor = on ? 'grab' : ''; } };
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
  document.querySelectorAll('[data-contact]').forEach(a => {
    const k = a.dataset.contact, span = a.querySelector('span');
    if (k === 'email') { a.href = `mailto:${CONTACT.email}`; span.textContent = CONTACT.email; }
    if (k === 'whatsapp') {
      if (CONTACT.whatsapp) a.href = `https://wa.me/${CONTACT.whatsapp}`; else a.removeAttribute('href');
      span.textContent = CONTACT.whatsappLabel;
    }
    if (k === 'instagram') { a.href = CONTACT.instagram; span.textContent = CONTACT.instagramHandle; }
    if (k === 'linkedin') { a.href = CONTACT.linkedin; }
  });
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
