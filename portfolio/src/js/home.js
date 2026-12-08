import '../css/main.css';
import '../css/home.css';
import { initCommon, gsap, ScrollTrigger, reduced, lenis, setAccent } from './common.js';
import { CONTACT } from './config.js';

const cursor = initCommon();
const hero = document.querySelector('.hero');

/* ================================================================ lanyard */
let card = null;
if (!reduced) {
  import('./lanyard.js').then(({ initLanyard }) => {
    card = initLanyard({
      hero,
      stage: hero.querySelector('.stage'),
      slot: hero.querySelector('.card-slot'),
      onReady: () => hero.classList.add('gl'),
      onHover: h => cursor.setGrab(h),
    });
    if (lenis && card) lenis.on('scroll', e => card.nudge(e.velocity));
    else if (card) { let ly = scrollY; addEventListener('scroll', () => { card.nudge((scrollY - ly) * 0.5); ly = scrollY; }, { passive: true }); }
  }).catch(() => {});
}

/* ================================================================ typing */
const WORDS = [
  { c: '#FF6B2C', t: 'Reels, YouTube and ads, edited so people watch to the end.' },
  { c: '#B26BFF', t: 'AI ads and visuals that stop the scroll and sell the product.' },
  { c: '#C6F432', t: 'AI agents that answer, qualify and book while you sleep.' },
  { c: '#4D8DFF', t: 'Custom websites and apps that turn visitors into clients.' },
];
const verbs = [...document.querySelectorAll('.verbs span')];
const tw = document.getElementById('tw');
let heroInView = true;
let wi = 0;
function show(i) {
  verbs.forEach((s, j) => s.classList.toggle('on', i === j));
  if (heroInView) setAccent(WORDS[i].c);
}
async function typeLoop() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  if (reduced) { // no typing: just swap the line every few seconds
    show(0); tw.textContent = WORDS[0].t;
    setInterval(() => { wi = (wi + 1) % 4; show(wi); tw.textContent = WORDS[wi].t; }, 4000);
    return;
  }
  for (;;) {
    show(wi);
    const t = WORDS[wi].t;
    for (let n = 0; n <= t.length; n++) { tw.textContent = t.slice(0, n); await sleep(28 + Math.random() * 30); }
    await sleep(1900);
    for (let n = t.length; n >= 0; n -= 2) { tw.textContent = t.slice(0, n); await sleep(12); }
    await sleep(250);
    wi = (wi + 1) % WORDS.length;
  }
}
typeLoop();

/* ================================================================ hero entrance + scroll */
const mm = gsap.matchMedia();
if (!reduced) {
  gsap.from('.giant.l', { xPercent: -12, opacity: 0, duration: 1.3, ease: 'expo.out', delay: 0.1 });
  gsap.from('.giant.r', { xPercent: 12, opacity: 0, duration: 1.3, ease: 'expo.out', delay: 0.18 });
  gsap.from(['.side', '.intro', '.info', '.drag-hint', '.hero-foot'], { y: 18, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.06, delay: 0.45 });

  mm.add('(min-width: 981px)', () => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } });
    tl.to('.giant.l', { xPercent: -30, ease: 'none' }, 0)
      .to('.giant.r', { xPercent: 30, ease: 'none' }, 0)
      .to(['.intro', '.info', '.side'], { y: -60, opacity: 0, ease: 'none' }, 0);
  });
}
ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom 30%', onToggle: s => { heroInView = s.isActive; if (heroInView) setAccent(WORDS[wi].c); } });

/* ================================================================ about: words light up */
document.querySelectorAll('.reveal-words').forEach(p => {
  const words = p.textContent.trim().split(/\s+/);
  p.innerHTML = words.map(w => `<span class="w">${w}</span>`).join(' ');
  const spans = p.querySelectorAll('.w');
  if (reduced) { spans.forEach(s => s.classList.add('lit')); return; }
  ScrollTrigger.create({
    trigger: p, start: 'top 80%', end: 'bottom 45%', scrub: true,
    onUpdate: s => { const n = Math.round(s.progress * spans.length); spans.forEach((sp, i) => sp.classList.toggle('lit', i < n)); },
  });
});

/* ================================================================ services: accent + image pans in numbers */
document.querySelectorAll('.svc').forEach(svc => {
  ScrollTrigger.create({ trigger: svc, start: 'top 55%', end: 'bottom 45%', onToggle: s => s.isActive && setAccent(svc.dataset.accent) });
  if (reduced) return;
  gsap.fromTo(svc.querySelector('.num'), { backgroundPosition: '50% 0%' }, { backgroundPosition: '50% 100%', ease: 'none', scrollTrigger: { trigger: svc, start: 'top bottom', end: 'bottom top', scrub: true } });
});
['#process', '#contact'].forEach(id => ScrollTrigger.create({ trigger: id, start: 'top 55%', end: 'bottom 45%', onToggle: s => s.isActive && setAccent('#FF6B2C') }));

/* ================================================================ process: path draws, tags swing with scroll speed */
const draw = document.querySelector('.proc .draw');
if (draw && !reduced) gsap.to(draw, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.proc', start: 'top 75%', end: 'bottom 60%', scrub: true } });
const tags = [...document.querySelectorAll('.tagcard')];
const st = tags.map(t => ({ el: t, base: +t.dataset.rot || 0, a: 0, v: 0 }));
st.forEach(s => (s.el.style.transform = `rotate(${s.base}deg)`));
if (!reduced) {
  let vel = 0;
  if (lenis) lenis.on('scroll', e => { vel = e.velocity; });
  gsap.ticker.add(() => {
    st.forEach((s, i) => {
      const f = -vel * (0.08 + i * 0.015);
      s.v += (f - s.a) * 0.06; s.v *= 0.86; s.a += s.v;
      s.el.style.transform = `rotate(${s.base + s.a}deg)`;
    });
    vel *= 0.9;
  });
  tags.forEach(t => t.addEventListener('pointerenter', () => { const s = st.find(x => x.el === t); s.v += 2.2; }));
}

/* ================================================================ contact form */
const form = document.querySelector('.form');
form?.addEventListener('submit', e => {
  e.preventDefault();
  const name = form.querySelector('#f-name'), email = form.querySelector('#f-email');
  let ok = true;
  [name, email].forEach(f => {
    const bad = !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value));
    f.closest('.field').classList.toggle('bad', bad);
    if (bad) ok = false;
  });
  if (!ok) { form.querySelector('.bad input')?.focus(); return; }
  const service = form.querySelector('input[name=service]:checked')?.value || '';
  const msg = form.querySelector('#f-msg').value.trim();
  const subject = `New project: ${service}`;
  const body = `Hi Abu,\n\nI need help with: ${service}\n\n${msg}\n\n${name.value.trim()}\n${email.value.trim()}`;
  window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  form.querySelector('.note').textContent = 'Your email app should open with the message ready. Press send there and I\'ll reply soon.';
});
form?.querySelectorAll('input').forEach(i => i.addEventListener('input', () => i.closest('.field')?.classList.remove('bad')));
