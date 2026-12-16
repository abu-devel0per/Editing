import '../css/main.css';
import '../css/work.css';
import { initCommon, setAccent, reduced, gsap, layer } from './common.js';
import { SERVICES } from './config.js';
import { PAGES } from './projects.js';
import { renderCampaigns } from './campaigns.js';
import { renderAgents } from './agents.js';

const id = document.body.dataset.service;
const page = PAGES[id];
const svc = SERVICES.find(s => s.id === id);
setAccent(svc.color);
initCommon();

/* switcher */
document.querySelector('.switch').innerHTML = SERVICES.map(s =>
  `<a href="/work/${s.id}.html" class="${s.id === id ? 'on' : ''}" ${s.id === id ? 'aria-current="page"' : ''}><i class="dot" style="--c:${s.color}"></i>${s.short}</a>`).join('');

if (page.campaigns) renderCampaigns(page.campaigns);
else if (page.agents) renderAgents(page);
else {
/* filters */
const fl = document.querySelector('.filters');
// only offer filters that have projects; hide the row when there is nothing to choose between
const usedFilters = page.filters.filter(f => (page.projects || []).some(p => p.type === f));
if (page.projects && usedFilters.length < 2) fl.style.display = 'none';
fl.innerHTML = ['All', ...(page.projects ? usedFilters : page.filters)].map((f, i) => `<button type="button" class="${i ? '' : 'on'}" aria-pressed="${i ? 'false' : 'true'}" data-f="${f}">${f}</button>`).join('');

/* grid */
const hues = { 'video-editing': ['#FF9A62,#C2410C', '#8B7CF6,#3B2C8F', '#2B2B30,#0E0E10', '#5EEAD4,#0F766E', '#FFD39A,#D97706', '#93C5FD,#1D4ED8'],
  'ai-ads': ['#D8B4FE,#7C3AED', '#F0ABFC,#A21CAF', '#2B2B30,#0E0E10', '#C4B5FD,#4C1D95', '#FBCFE8,#BE185D', '#A78BFA,#312E81'],
  automation: ['#E4FF8A,#65A30D', '#2B2B30,#0E0E10', '#BEF264,#3F6212', '#D9F99D,#4D7C0F', '#86EFAC,#15803D', '#2B2B30,#111'],
  'websites-apps': ['#93C5FD,#1D4ED8', '#2B2B30,#0E0E10', '#7DD3FC,#0369A1', '#BFDBFE,#3B82F6', '#A5B4FC,#3730A3', '#38BDF8,#0C4A6E'] }[id];
const viewIc = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
const play = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
const openIc = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
const grid = document.querySelector('.grid');
grid.dataset.page = id;   // lets a page have its own grid layout (see work.css)
grid.innerHTML = page.projects.map((p, i) => {
  // no thumb but a YouTube link? use YouTube's own thumbnail
  const ytId = typeof p.video === 'string' && (p.video.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/) || [])[1];
  const thumb = p.thumb || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '');
  const media = thumb ? `<img src="${thumb}" alt="" loading="lazy" decoding="async">` : `<span class="ph" style="background:linear-gradient(160deg,${hues[i % hues.length]})"></span>`;
  const icon = p.video ? play : p.shots ? viewIc : openIc;
  const hint = p.placeholder ? `<span class="up">${p.video ? 'Your video goes here' : 'Your project goes here'}</span>` : '';
  const inner = `<div class="th">${media}<span class="fmt">${p.format}</span>${p.concept || p.badge ? `<span class="concept">${p.badge || 'Concept'}</span>` : ''}<span class="pl">${icon}</span>${hint}</div><h3>${p.title}${p.link ? '<span class="ext" aria-hidden="true">↗</span>' : ''}</h3><p>${p.client}</p>${p.desc ? `<p class="desc">${p.desc}</p>` : ''}`;
  const action = (typeof p.video === 'string') ? `<button type="button" class="open" data-video="${p.video}"${p.size === 'tall' ? ' data-tall' : ''} aria-label="Play ${p.title}">${inner}</button>`
    : p.shots ? `<button type="button" class="open" data-shots="${i}" aria-label="View ${p.title}">${inner}</button>`
    : p.link ? `<a class="open" href="${p.link}" target="_blank" rel="noopener" aria-label="Open ${p.title}">${inner}</a>` : `<div>${inner}</div>`;
  return `<article class="proj ${p.size || 'square'}" data-type="${p.type}">${action}</article>`;
}).join('');

fl.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  fl.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
  const f = b.dataset.f;
  const items = [...grid.children];
  items.forEach(it => it.classList.toggle('hide', f !== 'All' && it.dataset.type !== f));
  if (!reduced) gsap.fromTo(items.filter(i => !i.classList.contains('hide')), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.04, ease: 'power3.out' });
});

/* video modal */
const modal = document.querySelector('.modal');
const box = modal.querySelector('.media');
function embed(url) {
  const yt = url.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/);
  if (yt) return `<iframe src="https://www.youtube.com/embed/${yt[1]}?autoplay=1" allow="autoplay; fullscreen" allowfullscreen title="Video"></iframe>`;
  const vm = url.match(/vimeo\.com\/(\d+)/);
  if (vm) return `<iframe src="https://player.vimeo.com/video/${vm[1]}?autoplay=1" allow="autoplay; fullscreen" allowfullscreen title="Video"></iframe>`;
  return `<video src="${url}" controls autoplay playsinline preload="metadata"></video>`;
}
let lastFocus = null, shots = [], si = 0;
const cap = modal.querySelector('.m-cap');
function showShot(n) {
  si = (n + shots.length) % shots.length;
  const it = shots[si];
  box.innerHTML = `<img src="${it.src}" alt="${it.alt}">`;
  cap.innerHTML = `<span>${it.alt}</span><b class="mono">${String(si + 1).padStart(2, '0')} / ${String(shots.length).padStart(2, '0')}</b>`;
  if (!reduced) gsap.fromTo(box.firstElementChild, { opacity: 0 }, { opacity: 1, duration: .35 });
}
function close() { modal.classList.remove('open', 'gallery', 'tall'); box.innerHTML = ''; cap.innerHTML = ''; shots = []; lastFocus?.focus(); }
// the open player or gallery is one history step: Back (or a back swipe) closes it
const step = layer(close);
grid.addEventListener('click', e => {
  const b = e.target.closest('[data-video],[data-shots]'); if (!b) return;
  lastFocus = b;
  if (b.dataset.video) { box.innerHTML = embed(b.dataset.video); modal.classList.toggle('tall', 'tall' in b.dataset); }
  else {
    const p = page.projects[b.dataset.shots];
    shots = p.shots; modal.classList.add('gallery'); showShot(0);
  }
  modal.classList.add('open'); modal.querySelector('.close').focus();
  step.open();
});
modal.querySelector('.close').addEventListener('click', () => step.dismiss());
modal.querySelector('.m-prev').addEventListener('click', () => showShot(si - 1));
modal.querySelector('.m-next').addEventListener('click', () => showShot(si + 1));
modal.addEventListener('click', e => { if (e.target === modal) step.dismiss(); });
addEventListener('keydown', e => {
  if (!modal.classList.contains('open')) return;
  if (e.key === 'Escape') step.dismiss();
  else if (shots.length && e.key === 'ArrowRight') showShot(si + 1);
  else if (shots.length && e.key === 'ArrowLeft') showShot(si - 1);
});
let x0 = null;
box.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
box.addEventListener('touchend', e => {
  if (x0 === null || !shots.length) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
  if (Math.abs(dx) > 50) showShot(si + (dx < 0 ? 1 : -1));
});
}

/* next service */
const n = SERVICES[(SERVICES.indexOf(svc) + 1) % SERVICES.length];
const next = document.querySelector('.next');
next.href = `/work/${n.id}.html`; next.style.setProperty('--c', n.color);
next.querySelector('strong').textContent = n.name;

/* entrance */
if (!reduced) {
  if (page.agents) gsap.from('.ag-note, .agent', { y: 28, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.07, delay: .1 });
  gsap.from('.whead > *', { y: 24, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08 });
}
