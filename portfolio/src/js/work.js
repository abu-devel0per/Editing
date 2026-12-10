import '../css/main.css';
import '../css/work.css';
import { initCommon, setAccent, reduced, gsap } from './common.js';
import { SERVICES } from './config.js';
import { PAGES } from './projects.js';

const id = document.body.dataset.service;
const page = PAGES[id];
const svc = SERVICES.find(s => s.id === id);
setAccent(svc.color);
initCommon();

/* switcher */
document.querySelector('.switch').innerHTML = SERVICES.map(s =>
  `<a href="/work/${s.id}.html" class="${s.id === id ? 'on' : ''}" ${s.id === id ? 'aria-current="page"' : ''}><i class="dot" style="--c:${s.color}"></i>${s.short}</a>`).join('');

/* card markup */
const play = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
const openIc = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
const hues = { 'video-editing': ['#FF9A62,#C2410C', '#8B7CF6,#3B2C8F', '#2B2B30,#0E0E10', '#5EEAD4,#0F766E', '#FFD39A,#D97706', '#93C5FD,#1D4ED8'],
  'ai-ads': ['#D8B4FE,#7C3AED', '#F0ABFC,#A21CAF', '#2B2B30,#0E0E10', '#C4B5FD,#4C1D95', '#FBCFE8,#BE185D', '#A78BFA,#312E81'],
  automation: ['#E4FF8A,#65A30D', '#2B2B30,#0E0E10', '#BEF264,#3F6212', '#D9F99D,#4D7C0F', '#86EFAC,#15803D', '#2B2B30,#111'],
  'websites-apps': ['#93C5FD,#1D4ED8', '#2B2B30,#0E0E10', '#7DD3FC,#0369A1', '#BFDBFE,#3B82F6', '#A5B4FC,#3730A3', '#38BDF8,#0C4A6E'] }[id];
function card(p, i) {
  // no thumb but a YouTube link? use YouTube's own thumbnail
  const ytId = typeof p.video === 'string' && (p.video.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/) || [])[1];
  const thumb = p.thumb || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '');
  const media = thumb ? `<img src="${thumb}" alt="" loading="lazy" decoding="async">` : `<span class="ph" style="background:linear-gradient(160deg,${hues[i % hues.length]})"></span>`;
  const icon = p.video ? play : openIc;
  const hint = p.placeholder ? `<span class="up">${p.video ? 'Your video goes here' : 'Your project goes here'}</span>` : '';
  const inner = `<div class="th">${media}<span class="fmt">${p.format}</span>${p.concept ? '<span class="concept">Concept</span>' : ''}<span class="pl">${icon}</span>${hint}</div><h3>${p.title}${p.link ? '<span class="ext" aria-hidden="true">↗</span>' : ''}</h3><p>${p.client}</p>${p.desc ? `<p class="desc">${p.desc}</p>` : ''}`;
  const action = (typeof p.video === 'string') ? `<button type="button" class="open" data-video="${p.video}" aria-label="Play ${p.title}">${inner}</button>`
    : p.link ? `<a class="open" href="${p.link}" target="_blank" rel="noopener" aria-label="Open ${p.title}">${inner}</a>` : `<div>${inner}</div>`;
  return `<article class="proj ${p.size || 'square'}" data-type="${p.type}">${action}</article>`;
}

/* one filter row + grid; pages with `groups` get one of these per group, kept apart */
function mount(fl, grid, projects) {
  const types = page.filters.filter(f => projects.some(p => p.type === f));
  if (types.length > 1) {
    fl.innerHTML = ['All', ...types].map((f, i) => `<button type="button" class="${i ? '' : 'on'}" aria-pressed="${i ? 'false' : 'true'}" data-f="${f}">${f}</button>`).join('');
  } else fl.remove();
  grid.innerHTML = projects.map(card).join('');
  fl.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    fl.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    const f = b.dataset.f;
    const items = [...grid.children];
    items.forEach(it => it.classList.toggle('hide', f !== 'All' && it.dataset.type !== f));
    if (!reduced) gsap.fromTo(items.filter(i => !i.classList.contains('hide')), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.04, ease: 'power3.out' });
  });
}

const fl0 = document.querySelector('.filters');
const grid0 = document.querySelector('.grid');
if (page.groups) {
  const groups = page.groups.map(g => ({ ...g, items: page.projects.filter(p => p.group === g.id) })).filter(g => g.items.length);
  const jump = groups.length > 1 ? `<nav class="gjump" aria-label="Jump to">${groups.map(g => `<a href="#${g.id}">${g.title}<span>${g.items.length}</span></a>`).join('')}</nav>` : '';
  const html = jump + groups.map(g => `<section class="wgroup" id="${g.id}" aria-labelledby="${g.id}-h">
      <div class="ghead"><h2 id="${g.id}-h">${g.title}<sup>${String(g.items.length).padStart(2, '0')}</sup></h2><p>${g.intro || ''}</p></div>
      <div class="filters" role="group" aria-label="Filter ${g.title.toLowerCase()}"></div><div class="grid"></div></section>`).join('');
  fl0.insertAdjacentHTML('beforebegin', html);
  fl0.remove(); grid0.remove();
  document.querySelectorAll('.wgroup').forEach((sec, k) => mount(sec.querySelector('.filters'), sec.querySelector('.grid'), groups[k].items));
} else {
  mount(fl0, grid0, page.projects);
}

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
let lastFocus = null;
document.querySelector('main').addEventListener('click', e => {
  const b = e.target.closest('[data-video]'); if (!b) return;
  lastFocus = b; box.innerHTML = embed(b.dataset.video); modal.classList.add('open'); modal.querySelector('.close').focus();
});
function close() { modal.classList.remove('open'); box.innerHTML = ''; lastFocus?.focus(); }
modal.querySelector('.close').addEventListener('click', close);
modal.addEventListener('click', e => { if (e.target === modal) close(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) close(); });

/* next service */
const n = SERVICES[(SERVICES.indexOf(svc) + 1) % SERVICES.length];
const next = document.querySelector('.next');
next.href = `/work/${n.id}.html`; next.style.setProperty('--c', n.color);
next.querySelector('strong').textContent = n.name;

/* entrance */
if (!reduced) {
  gsap.from('.whead > *', { y: 24, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08 });
}
