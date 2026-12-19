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
  tw.style.transition = 'opacity .35s ease';
  for (;;) {
    // new verb lights up and its line starts typing on the same frame
    tw.textContent = ''; tw.style.opacity = '1';
    show(wi);
    const t = WORDS[wi].t;
    for (let n = 1; n <= t.length; n++) { tw.textContent = t.slice(0, n); await sleep(t[n - 1] === ' ' ? 34 : 20 + Math.random() * 14); }
    await sleep(1700);
    // line fades out (no backspacing), then the next one comes in
    tw.style.opacity = '0';
    await sleep(380);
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
// each card: intro offset (x, y, r, s, o) driven by scroll, plus a spring swing (a, v) driven by scroll speed
const st = tags.map(t => ({ el: t, base: +t.dataset.rot || 0, a: 0, v: 0, x: 0, y: 0, r: 0, s: 1, o: 1 }));
const paint = s => {
  s.el.style.transform = `translate(${s.x}px, ${s.y}px) rotate(${s.base + s.r + s.a}deg) scale(${s.s})`;
  s.el.style.opacity = s.o;
};
st.forEach(paint);
if (!reduced) {
  // intro: cards are thrown in from below and land on their pins as the section scrolls in
  mm.add('(min-width: 981px)', () => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.proc', start: 'top 92%', end: 'top 20%', scrub: 0.8 } });
    st.forEach((s, i) => tl.fromTo(s,
      { x: (1.5 - i) * 90, y: 360, r: i % 2 ? 38 : -38, s: 0.72, o: 0 },
      { x: 0, y: 0, r: 0, s: 1, o: 1, ease: 'back.out(1.4)', duration: 1 }, i * 0.32));
  });
  mm.add('(max-width: 980px)', () => {
    st.forEach((s, i) => gsap.fromTo(s,
      { x: (i % 2 ? 1 : -1) * innerWidth * 0.7, y: 40, r: i % 2 ? 26 : -26, s: 0.9, o: 0 },
      { x: 0, y: 0, r: 0, s: 1, o: 1, ease: 'back.out(1.2)', scrollTrigger: { trigger: s.el, start: 'top 100%', end: 'top 60%', scrub: 0.6 } }));
  });

  let vel = 0;
  if (lenis) lenis.on('scroll', e => { vel = e.velocity; });
  gsap.ticker.add(() => {
    st.forEach((s, i) => {
      const f = -vel * (0.08 + i * 0.015);
      s.v += (f - s.a) * 0.06; s.v *= 0.86; s.a += s.v;
      paint(s);
    });
    vel *= 0.9;
  });
  const kick = t => { const s = st.find(x => x.el === t); s.v += 2.6; };
  tags.forEach(t => { t.addEventListener('pointerenter', () => kick(t)); t.addEventListener('pointerdown', () => kick(t)); });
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
