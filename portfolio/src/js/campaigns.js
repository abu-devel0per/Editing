/* AI ads page: campaigns laid out as editorial chapters, with a film, a still gallery and a lightbox. */
import '../css/campaigns.css';
import { gsap, ScrollTrigger, reduced, scrollTo, lenis } from './common.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const soundOff = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
const soundOn = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
const expand = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
const play = '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';

export function renderCampaigns(list) {
  /* at a glance: counted from the data, never typed by hand */
  const films = list.filter(c => c.film).length;
  const stills = list.reduce((n, c) => n + c.stills.length + (c.lead ? 1 : 0), 0);
  document.querySelector('.cstats').innerHTML =
    [[list.length, 'Campaigns'], [films, 'Product films'], [stills, 'Key visuals']]
      .map(([n, l]) => `<div><strong>${String(n).padStart(2, '0')}</strong><span class="mono">${l}</span></div>`).join('');

  /* index of campaigns */
  const idx = document.querySelector('.cindex');
  idx.innerHTML = list.map(c => `<a href="#${c.id}" style="--cc:${c.color}"><i>${c.no}</i>${esc(c.brand)}</a>`).join('');
  idx.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    e.preventDefault(); scrollTo(a.getAttribute('href'));
  });

  /* chapters */
  const root = document.querySelector('.campaigns');
  root.innerHTML = list.map((c, ci) => {
    const lead = c.film
      ? `<div class="film">
          <video muted loop playsinline preload="none" poster="${c.poster}" aria-label="${esc(c.brand)} product film"><source src="${c.film}" type="video/mp4"></video>
          <button class="f-play" type="button" aria-label="Play ${esc(c.brand)} film">${play}</button>
          <div class="f-ui">
            <span class="f-tag mono">9:16 · Film</span>
            <span class="f-btns">
              <button class="f-sound glass" type="button" aria-label="Turn sound on" aria-pressed="false">${soundOff}</button>
              <button class="f-full glass" type="button" aria-label="Open ${esc(c.brand)} film full screen" data-open="${ci}:film">${expand}</button>
            </span>
          </div>
        </div>`
      : `<button class="film still-lead" type="button" data-open="${ci}:lead" aria-label="View ${esc(c.lead.alt)}">
          <img src="${c.lead.thumb}" alt="${esc(c.lead.alt)}" loading="lazy" decoding="async">
          <div class="f-ui"><span class="f-tag mono">Key visual</span></div>
        </button>`;
    const shots = c.stills.map((s, si) => `<button class="shot ${s.ratio}" type="button" data-open="${ci}:${si}" aria-label="View larger: ${esc(s.alt)}">
        <img src="${s.thumb}" alt="${esc(s.alt)}" loading="lazy" decoding="async"><span class="n mono">${String(si + 1).padStart(2, '0')}</span></button>`).join('');
    const count = `${c.film ? '1 film · ' : ''}${c.stills.length + (c.lead ? 1 : 0)} visuals`;
    return `<section class="camp ${ci % 2 ? 'flip' : ''} n${c.stills.length}" id="${c.id}" style="--cc:${c.color}" aria-labelledby="${c.id}-h">
      <header class="c-head">
        <span class="c-no">${c.no}</span>
        <div class="c-title">
          <p class="mono">${esc(c.product)}${c.concept ? ' · <b>Concept</b>' : ''}</p>
          <h2 id="${c.id}-h">${esc(c.brand)}</h2>
        </div>
        <div class="c-copy">
          <p class="c-tag"><em>“${esc(c.tagline)}”</em></p>
          <p class="c-desc">${esc(c.desc)}</p>
          <span class="mono c-count">${count}</span>
        </div>
      </header>
      <div class="c-body">
        <div class="c-lead"><div class="glow" aria-hidden="true"></div>${lead}</div>
        <div class="c-shots">${shots}</div>
      </div>
    </section>`;
  }).join('');

  initFilms(root);
  initLightbox(root, list);
  initReveal(root);
}

/* films: play muted while on screen; sound toggles in place */
function initFilms(root) {
  const films = [...root.querySelectorAll('.film video')];
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    const v = en.target;
    if (en.isIntersecting && !reduced) { v.preload = 'auto'; v.play().then(() => v.parentElement.classList.add('on')).catch(() => {}); }
    else if (!en.isIntersecting) v.pause();
  }), { threshold: 0.35 });
  films.forEach(v => io.observe(v));

  root.addEventListener('click', e => {
    const p = e.target.closest('.f-play');
    if (p) { const v = p.parentElement.querySelector('video'); v.play(); p.parentElement.classList.add('on'); return; }
    const s = e.target.closest('.f-sound'); if (!s) return;
    const v = s.closest('.film').querySelector('video');
    const on = v.muted;
    // only one film speaks at a time
    if (on) films.forEach(o => { if (o !== v) { o.muted = true; const b = o.closest('.film').querySelector('.f-sound'); b.innerHTML = soundOff; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Turn sound on'); } });
    v.muted = !on; if (on) { v.play(); s.closest('.film').classList.add('on'); }
    s.innerHTML = on ? soundOn : soundOff;
    s.setAttribute('aria-pressed', String(on));
    s.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
  });
}

/* lightbox: every film and visual of a campaign, with arrows, keys and swipe */
function initLightbox(root, list) {
  const lb = document.querySelector('.lb');
  const stage = lb.querySelector('.lb-stage');
  const cap = lb.querySelector('.lb-cap');
  const cnt = lb.querySelector('.lb-count');
  let items = [], i = 0, last = null;

  const itemsOf = c => [
    ...(c.film ? [{ type: 'film', src: c.film, poster: c.poster, alt: `${c.brand} product film` }] : []),
    ...(c.lead ? [{ type: 'img', ...c.lead }] : []),
    ...c.stills.map(s => ({ type: 'img', ...s })),
  ];
  function show(n) {
    i = (n + items.length) % items.length;
    const it = items[i];
    stage.innerHTML = it.type === 'film'
      ? `<video src="${it.src}" poster="${it.poster}" controls autoplay playsinline></video>`
      : `<img src="${it.src}" alt="${esc(it.alt)}">`;
    cap.textContent = it.alt;
    cnt.textContent = `${String(i + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
    if (!reduced) gsap.fromTo(stage.firstElementChild, { opacity: 0, scale: .985 }, { opacity: 1, scale: 1, duration: .45, ease: 'power3.out' });
  }
  function open(ci, key) {
    const c = list[ci];
    items = itemsOf(c);
    lb.style.setProperty('--cc', c.color);
    const start = key === 'film' ? 0 : key === 'lead' ? (c.film ? 1 : 0) : (c.film ? 1 : 0) + (c.lead ? 1 : 0) + Number(key);
    root.querySelectorAll('.film video').forEach(v => v.pause());
    lb.classList.add('open'); document.documentElement.classList.add('lb-lock'); lenis?.stop();
    show(start); lb.querySelector('.lb-close').focus();
  }
  function close() {
    lb.classList.remove('open'); document.documentElement.classList.remove('lb-lock'); lenis?.start();
    stage.innerHTML = ''; last?.focus();
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-open]'); if (!b) return;
    last = b; const [ci, key] = b.dataset.open.split(':'); open(Number(ci), key);
  });
  lb.querySelector('.lb-close').addEventListener('click', close);
  lb.querySelector('.lb-prev').addEventListener('click', () => show(i - 1));
  lb.querySelector('.lb-next').addEventListener('click', () => show(i + 1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target === stage) close(); });
  addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(i + 1);
    else if (e.key === 'ArrowLeft') show(i - 1);
  });
  let x0 = null;
  stage.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1));
  });
}

/* scroll choreography: chapters rise in, the big number drifts */
function initReveal(root) {
  if (reduced) return;
  root.querySelectorAll('.camp').forEach(sec => {
    gsap.from(sec.querySelectorAll('.c-head > *'), { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: sec, start: 'top 80%' } });
    gsap.from(sec.querySelector('.c-lead'), { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: sec.querySelector('.c-body'), start: 'top 85%' } });
    gsap.from(sec.querySelectorAll('.shot'), { y: 50, opacity: 0, duration: 1, ease: 'expo.out', stagger: .06, scrollTrigger: { trigger: sec.querySelector('.c-shots'), start: 'top 88%' } });
    gsap.fromTo(sec.querySelector('.c-no'), { yPercent: 18 }, { yPercent: -18, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  gsap.from('.cstats > div, .cindex a', { y: 20, opacity: 0, duration: .9, ease: 'expo.out', stagger: .04, delay: .2 });
  addEventListener('load', () => ScrollTrigger.refresh());
}
