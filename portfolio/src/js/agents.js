// Automation page: the five agents of my outreach CRM as cards (what it is for, workflow, benefit).
// Data lives in projects.js (PAGES.automation); styles in css/agents.css.
import '../css/agents.css';

const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  crm: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M9 9v11"/>'),
  maps: svg('<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>'),
  mail: svg('<path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z"/>'),
  linkedin: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 10.5V16M8 7.8v.1M12 16v-3.2a2.3 2.3 0 0 1 4.6 0V16M12 10.5V16"/>'),
  social: svg('<rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" fill="currentColor"/>'),
};
const tick = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function renderAgents(page) {
  const filters = document.querySelector('.filters');
  const grid = document.querySelector('.grid');
  const n = page.note;

  const note = `
  <div class="ag-note">
    <div class="ag-note-text">
      <span class="ag-tag"><i></i>${esc(n.tag)}</span>
      <h2>${esc(n.title)}</h2>
      <p>${esc(n.text)}</p>
    </div>
    <ol class="ag-flow" aria-label="How the agents work together">
      ${page.flow.map((f, i) => `<li><span class="mono">${String(i + 1).padStart(2, '0')}</span>${esc(f)}</li>`).join('')}
    </ol>
  </div>`;

  const cards = page.agents.map((a, i) => `
  <article class="agent${i === 0 ? ' lead' : ''}">
    <header>
      <span class="ag-ic">${ICONS[a.icon] || ''}</span>
      <div class="ag-name">
        <span class="mono">Agent ${String(i + 1).padStart(2, '0')}</span>
        <h3>${esc(a.name)}</h3>
      </div>
      <span class="ag-when">${esc(a.when)}</span>
    </header>
    <div class="ag-body">
      <section class="ag-for"><h4>What it's for</h4><p>${esc(a.purpose)}</p></section>
      <section class="ag-work"><h4>Workflow</h4><ol>${a.workflow.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>
      <section class="ag-ben"><h4>Benefit</h4><ul>${a.benefits.map(s => `<li>${tick}<span>${esc(s)}</span></li>`).join('')}</ul></section>
    </div>
  </article>`).join('');

  const wrap = document.createElement('div');
  wrap.className = 'agents-page';
  wrap.innerHTML = note + `<div class="agents">${cards}</div>`;
  filters.remove();
  grid.replaceWith(wrap);
}
