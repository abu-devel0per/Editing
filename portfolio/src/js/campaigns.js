/* AI ads page: each campaign is a folder. Clicking one opens it full screen with its film, gallery and a lightbox. */
import '../css/campaigns.css';
import { gsap, reduced, lenis, layer } from './common.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const soundOff = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
const soundOn = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
const expand = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
const play = '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
const filmIcon = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';

const visuals = c => c.stills.length + (c.lead ? 1 : 0);
const countText = c => `${c.film ? '1 film · ' : ''}${visuals(c)} visuals`;

export function renderCampaigns(list) {
  const grid = document.querySelector('.folders');
  const view = document.querySelector('.fview');

  /* the folders */
  grid.innerHTML = list.map((c, ci) => {
    // three sheets peek out of each folder: the film's poster (or the lead image) and the first two visuals
    const sheets = [c.film ? c.poster : c.lead.thumb, ...c.stills.slice(0, 2).map(s => s.thumb)];
    return `<button class="folder" type="button" data-folder="${ci}" style="--cc:${c.color}" aria-label="Open ${esc(c.brand)}: ${esc(c.product)}, ${countText(c)}">
      <span class="fd-back" aria-hidden="true"></span>
      <span class="fd-sheets" aria-hidden="true">${sheets.map((src, i) => `<span class="fd-sheet s${i}"><img src="${src}" alt="" loading="lazy" decoding="async"></span>`).join('')}</span>
      <span class="fd-front">
        <span class="fd-top"><span class="mono">${esc(c.product)}${c.concept ? ' · <b>Concept</b>' : ''}</span><span class="fd-no">${c.no}</span></span>
        <span class="fd-name">${esc(c.brand)}</span>
        <span class="fd-bot"><span class="mono fd-count">${c.film ? `<i>${filmIcon}</i>` : ''}${countText(c)}</span><span class="fd-open">Open <span aria-hidden="true">↗</span></span></span>
      </span>
    </button>`;
  }).join('');

  initFolders(grid, view, list);
  initFilms(view);
  initLightbox(view, list);
}

/* one campaign, as shown inside an open folder */
function campaignHTML(c, ci) {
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
        <img src="${c.lead.thumb}" alt="${esc(c.lead.alt)}" decoding="async">
        <div class="f-ui"><span class="f-tag mono">Key visual</span></div>
      </button>`;
  const shots = c.stills.map((s, si) => `<button class="shot ${s.ratio}" type="button" data-open="${ci}:${si}" aria-label="View larger: ${esc(s.alt)}">
      <img src="${s.thumb}" alt="${esc(s.alt)}" loading="lazy" decoding="async"><span class="n mono">${String(si + 1).padStart(2, '0')}</span></button>`).join('');
  return `<article class="camp n${c.stills.length}" style="--cc:${c.color}" aria-labelledby="fv-h">
    <header class="c-head">
      <span class="c-no" aria-hidden="true">${c.no}</span>
      <div class="c-title">
        <p class="mono">${esc(c.product)}${c.concept ? ' · <b>Concept</b>' : ''}</p>
        <h2 id="fv-h">${esc(c.brand)}</h2>
      </div>
      <div class="c-copy">
        <p class="c-tag"><em>“${esc(c.tagline)}”</em></p>
        <p class="c-desc">${esc(c.desc)}</p>
        <span class="mono c-count">${countText(c)}</span>
      </div>
    </header>
    <div class="c-body">
      <div class="c-lead"><div class="glow" aria-hidden="true"></div>${lead}</div>
      <div class="c-shots">${shots}</div>
    </div>
  </article>`;
}

/* folders open into a full-screen view; the address follows (#cobalt), so Back closes it */
function initFolders(grid, view, list) {
  const body = view.querySelector('.fv-body');
  const scroller = view.querySelector('.fv-scroll');
  const crumb = view.querySelector('.fv-crumb b');
  const pos = view.querySelector('.fv-pos');
  const nextBtn = view.querySelector('.fv-next');
  const ids = list.map(c => c.id);
  let cur = -1, opener = null;
  const folderEl = i => grid.querySelector(`[data-folder="${i}"]`);
  const insetOf = el => {
    const r = el.getBoundingClientRect();
    return `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 28px)`;
  };

  function fill(ci) {
    const c = list[ci], nx = list[(ci + 1) % list.length];
    cur = ci;
    view.style.setProperty('--cc', c.color);
    crumb.textContent = c.brand;
    pos.textContent = `${c.no} / ${String(list.length).padStart(2, '0')}`;
    body.innerHTML = campaignHTML(c, ci);
    nextBtn.style.setProperty('--nc', nx.color);
    nextBtn.innerHTML = `<div><span class="mono">Next folder · ${nx.no}</span><strong>${esc(nx.brand)}</strong></div><span class="arrow" aria-hidden="true">→</span>`;
    scroller.scrollTop = 0;
    view.dispatchEvent(new CustomEvent('campaign:shown'));
    if (!reduced) {
      gsap.from(body.querySelectorAll('.c-head > *'), { y: 36, opacity: 0, duration: 1, ease: 'expo.out', stagger: .07, delay: .15 });
      gsap.from(body.querySelector('.c-lead'), { y: 50, opacity: 0, duration: 1.1, ease: 'expo.out', delay: .22 });
      gsap.from(body.querySelectorAll('.shot'), { y: 40, opacity: 0, duration: .9, ease: 'expo.out', stagger: .05, delay: .3 });
    }
  }

  function open(ci, { push = true, from = null } = {}) {
    const wasOpen = view.classList.contains('open');
    if (wasOpen) view.querySelectorAll('video').forEach(v => v.pause());
    fill(ci);
    if (wasOpen) { history.replaceState(history.state, '', `#${ids[ci]}`); return; }
    if (push) step.open(`#${ids[ci]}`);
    opener = from;
    view.classList.add('open'); view.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('fv-lock'); lenis?.stop();
    // the view grows out of the folder that was clicked
    if (!reduced && from) gsap.fromTo(view, { clipPath: insetOf(from) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: .85, ease: 'expo.inOut', clearProps: 'clipPath' });
    view.querySelector('.fv-close').focus({ preventScroll: true });
  }

  function close() {
    if (!view.classList.contains('open')) return;
    view.querySelectorAll('video').forEach(v => v.pause());
    const back = folderEl(cur);
    const done = () => {
      view.classList.remove('open'); view.setAttribute('aria-hidden', 'true');
      document.documentElement.classList.remove('fv-lock'); lenis?.start();
      gsap.set(view, { clearProps: 'clipPath' });
      body.innerHTML = ''; cur = -1;
      back?.focus({ preventScroll: true });
    };
    history.replaceState(history.state, '', location.pathname + location.search);
    // it folds back into its folder
    if (!reduced && back) gsap.to(view, { clipPath: insetOf(back), duration: .65, ease: 'expo.inOut', onComplete: done });
    else done();
  }

  // opening a folder is one history step: Back (or a back swipe) folds it shut again
  const step = layer(close);

  grid.addEventListener('click', e => {
    const f = e.target.closest('[data-folder]'); if (!f) return;
    open(Number(f.dataset.folder), { from: f });
  });
  view.querySelector('.fv-close').addEventListener('click', () => step.dismiss());
  view.querySelector('.fv-prevf').addEventListener('click', () => open((cur - 1 + list.length) % list.length));
  view.querySelector('.fv-nextf').addEventListener('click', () => open((cur + 1) % list.length));
  nextBtn.addEventListener('click', () => open((cur + 1) % list.length));
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && view.classList.contains('open') && !document.querySelector('.lb.open')) step.dismiss();
  });
  // a link straight to a campaign (…/ai-ads.html#milkkit) opens its folder, with the page
  // itself one step back, so Back shows all the folders before it leaves the site
  const start = ids.indexOf(location.hash.slice(1));
  if (start >= 0) { history.replaceState(null, '', location.pathname + location.search); open(start); }

  if (reduced) return;
  // folders rise in, then lean towards the cursor
  gsap.from(grid.querySelectorAll('.folder'), { y: 60, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .08, delay: .2 });
  grid.querySelectorAll('.folder').forEach(f => {
    f.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = f.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      gsap.to(f, { rotateY: x * 7, rotateX: -y * 7, duration: .6, ease: 'power3.out' });
      f.style.setProperty('--mx', `${(x + .5) * 100}%`); f.style.setProperty('--my', `${(y + .5) * 100}%`);
    });
    f.addEventListener('pointerleave', () => gsap.to(f, { rotateY: 0, rotateX: 0, duration: .9, ease: 'power3.out' }));
  });
}

/* films: play muted while on screen; sound toggles in place */
function initFilms(view) {
  let io = null;
  view.addEventListener('campaign:shown', () => {
    io?.disconnect();
    io = new IntersectionObserver(entries => entries.forEach(en => {
      const v = en.target;
      if (en.isIntersecting && !reduced && view.classList.contains('open')) { v.preload = 'auto'; v.play().then(() => v.parentElement.classList.add('on')).catch(() => {}); }
      else if (!en.isIntersecting) v.pause();
    }), { threshold: 0.35 });
    view.querySelectorAll('.film video').forEach(v => io.observe(v));
  });

  view.addEventListener('click', e => {
    const p = e.target.closest('.f-play');
    if (p) { const v = p.parentElement.querySelector('video'); v.play(); p.parentElement.classList.add('on'); return; }
    const s = e.target.closest('.f-sound'); if (!s) return;
    const v = s.closest('.film').querySelector('video');
    const on = v.muted;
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
    lb.classList.add('open');
    show(start); lb.querySelector('.lb-close').focus();
    step.open();
  }
  function close() {
    lb.classList.remove('open');
    stage.innerHTML = ''; last?.focus();
  }
  const step = layer(close);
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-open]'); if (!b) return;
    last = b; const [ci, key] = b.dataset.open.split(':'); open(Number(ci), key);
  });
  lb.querySelector('.lb-close').addEventListener('click', () => step.dismiss());
  lb.querySelector('.lb-prev').addEventListener('click', () => show(i - 1));
  lb.querySelector('.lb-next').addEventListener('click', () => show(i + 1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target === stage) step.dismiss(); });
  addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') step.dismiss();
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
