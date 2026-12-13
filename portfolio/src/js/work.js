import '../css/main.css';
import '../css/work.css';
import '../css/agents.css';
import { initCommon, setAccent, reduced, gsap } from './common.js';
import { SERVICES } from './config.js';
import { PAGES } from './projects.js';
import { agentViz } from './agent-viz.js';

const id = document.body.dataset.service;
const page = PAGES[id];
const svc = SERVICES.find(s => s.id === id);
setAccent(svc.color);
initCommon();

/* switcher */
document.querySelector('.switch').innerHTML = SERVICES.map(s =>
  `<a href="/work/${s.id}.html" class="${s.id === id ? 'on' : ''}" ${s.id === id ? 'aria-current="page"' : ''}><i class="dot" style="--c:${s.color}"></i>${s.short}</a>`).join('');

/* category filter (only on pages that define filters) */
const fl = page.filters && document.createElement('div');
if (fl) {
  fl.className = 'filters'; fl.setAttribute('role', 'group'); fl.setAttribute('aria-label', 'Filter projects');
  fl.innerHTML = ['All', ...page.filters].map((f, i) => `<button type="button" class="${i ? '' : 'on'}" aria-pressed="${i ? 'false' : 'true'}" data-f="${f}">${f}</button>`).join('');
  document.querySelector('.grid').before(fl);
}

/* grid */
const hues = { 'video-editing': ['#FF9A62,#C2410C', '#8B7CF6,#3B2C8F', '#2B2B30,#0E0E10', '#5EEAD4,#0F766E', '#FFD39A,#D97706', '#93C5FD,#1D4ED8'],
  'ai-ads': ['#D8B4FE,#7C3AED', '#F0ABFC,#A21CAF', '#2B2B30,#0E0E10', '#C4B5FD,#4C1D95', '#FBCFE8,#BE185D', '#A78BFA,#312E81'],
  automation: ['#E4FF8A,#65A30D', '#2B2B30,#0E0E10', '#BEF264,#3F6212', '#D9F99D,#4D7C0F', '#86EFAC,#15803D', '#2B2B30,#111'],
  'websites-apps': ['#93C5FD,#1D4ED8', '#2B2B30,#0E0E10', '#7DD3FC,#0369A1', '#BFDBFE,#3B82F6', '#A5B4FC,#3730A3', '#38BDF8,#0C4A6E'] }[id];
const play = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
const openIc = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
const grid = document.querySelector('.grid');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
if (!page.projects.length) {
  grid.outerHTML = '<div class="empty-state"><b>New work coming soon.</b>Fresh projects are on the way. Want yours to be one of them?</div>';
} else if (page.layout === 'agents') {
  grid.classList.add('agents');
  if (page.flow) grid.insertAdjacentHTML('beforebegin', `<div class="flow" aria-label="How the agents work together">${page.flow.map((f, i) =>
    `<div class="st${i === page.flow.length - 1 ? ' me' : ''}"><div class="k">0${i + 1} · ${f.k}</div><div class="ns">${f.n.map(n => `<span>${esc(n)}</span>`).join('')}</div></div>`).join('')}</div>
    <p class="flow-note">Five agents, one shared CRM. Built for and running in my own freelance business.</p>`);
  grid.innerHTML = page.projects.map(p => `<article class="agent" data-type="${p.type}">
    <div class="viz-wrap"><span class="fmt">${p.format}</span>${agentViz(p.viz)}</div>
    <div class="info">
      <div class="meta"><span class="live">Live</span><span>${esc(p.cadence)}</span><span>${esc(p.type)}</span></div>
      <h3>${esc(p.title)}</h3>
      <p class="role">${esc(p.role)}</p>
      <p class="desc">${esc(p.desc)}</p>
      <h4>Benefits</h4>
      <ul class="ben">${p.benefits.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
      <h4>Tools connected</h4>
      <div class="tools">${p.tools.map(([n, d]) => `<div><b>${esc(n)}</b><span>${esc(d)}</span></div>`).join('')}</div>
    </div></article>`).join('');
} else grid.innerHTML = page.projects.map((p, i) => {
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
}).join('');

if (fl) fl.addEventListener('click', e => {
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
let lastFocus = null;
grid.addEventListener('click', e => {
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
