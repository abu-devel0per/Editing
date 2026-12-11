// Outreach CRM UI — no framework, no build. Data comes from /api/db; writes go to /api/op.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = {
  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
  instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  whatsapp: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
  threads: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-4-.9L3 20l1.1-4.2A8.4 8.4 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z"/><path d="M8 10h8M8 14h5"/>',
  overview: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  leads: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  pipeline: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 7v7M12 7v4M16 7v9"/>',
  agents: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4M8 16h.01M16 16h.01"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  analytics: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-6"/>',
  reports: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>', flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>', website: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>', spark: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>', note: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};
const I = (n, c) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${c ? `style="color:${c}"` : ''}>${P[n] || P.spark}</svg>`;
const CH = { linkedin: ['LinkedIn', '--li'], instagram: ['Instagram', '--ig'], email: ['Email', '--em'], whatsapp: ['WhatsApp', '--wa'], threads: ['Threads', '--th'] };
const SV = { editing: ['Video editing', '--editing'], 'ai-ads': ['AI ads', '--ai-ads'], websites: ['Websites & apps', '--websites'], automation: ['AI agents & automation', '--automation'] };
const ST = { new: ['New', '#8a8a98'], contacted: ['Contacted', '#4D8DFF'], replied: ['Replied', '#a78bfa'], interested: ['Interested', '#e0a63a'], call: ['Call booked', '#2fb5c9'], proposal: ['Proposal', '#f0812a'], won: ['Won', '#3fbf7f'], lost: ['Lost', '#e5534b'], no_response: ['No response', '#6c6c78'], nurture: ['Nurture', '#6c6c78'] };
const AG = { 'crm-manager': ['overview', 'Owns the CRM: dedup, channel decisions, rotation, analysis and briefs.'], 'linkedin-outreach': ['linkedin', 'Finds decision-makers, connects, messages, follows up and handles first replies.'], 'maps-leads': ['pin', 'Mines Google Maps in your regions; enriches email, WhatsApp, Instagram from websites.'], 'maps-outreach': ['send', 'Contacts Maps leads by email, WhatsApp or Instagram, with follow-ups.'], 'social-outreach': ['instagram', 'Finds creators and brands on Instagram & Threads; DMs and follows up.'] };
const NAV = [['overview', 'Overview'], ['chat', 'Team chat'], ['inbox', 'Needs you'], ['leads', 'Leads'], ['pipeline', 'Pipeline'], ['agents', 'Agents'], ['analytics', 'Analytics'], ['activity', 'Activity'], ['reports', 'Briefs']];
const money = (n) => '$' + Number(n || 0).toLocaleString();
const pct = (n) => Math.round(n * 100) + '%';
const rel = (iso) => { if (!iso) return '—'; const s = (Date.now() - Date.parse(iso)) / 1e3; if (s < 0) return 'upcoming'; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
const nm = (l) => l.company || l.name;
const av = (l) => { const h = [...nm(l)].reduce((a, c) => a + c.charCodeAt(0), 0); const p = [['#4D8DFF', '#8B7CF0'], ['#F0612A', '#D9508C'], ['#2EA86B', '#84A61A'], ['#B26BFF', '#4D8DFF'], ['#C98A26', '#F0612A']][h % 5];
  return `<div class="av" style="--a1:${p[0]};--a2:${p[1]}">${esc(nm(l).split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase())}</div>`; };
const pill = (s) => `<span class="pill" style="--c:${ST[s]?.[1]}">${ST[s]?.[0] || s}</span>`;
const chan = (c, label = true) => c ? `<span class="ch" style="--c:var(${CH[c][1]})">${I(c)}${label ? CH[c][0] : ''}</span>` : '<span class="dim">—</span>';
const svc = (s) => `<span class="chip" style="--c:var(${SV[s]?.[1]})"><i></i>${SV[s]?.[0] || s}</span>`;

let room = 'all', sending = false; const unreadN = () => (D?.chat || []).filter((m) => m.from !== 'abu' && !m.readBy.includes('abu')).length;
let D = null, view = (location.hash.slice(1) || 'overview').split('/')[0], openId = null, F = { q: '', stage: '', service: '', channel: '', owner: '', sort: 'fit', dir: -1 }, inboxTab = 'drafts', actFilter = '';

async function load() { const r = await fetch('/api/db'); if (r.status === 401) return login(); D = await r.json(); D.byId = Object.fromEntries(D.leads.map((l) => [l.id, l])); D.live = D.leads.filter((l) => !l.mergedInto); render(); }
async function op(o, msg) { const r = await fetch('/api/op', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }).then((x) => x.json()); if (!r.ok) return toast(r.error); const n = r.next; if (n && !n.action) msg = 'Reply logged'; if (n?.action) msg = n.action === 'stop' ? 'They asked to stop · suppressed everywhere' : n.action === 'handoff' ? 'Needs you: ' + (n.reason || 'reply') + (n.draft ? ' · holding reply drafted' : '') : o.op === 'accepted' ? 'First message ready in Needs you' : 'Answer drafted · check Needs you'; if (msg) toast(msg); await load(); return r.result; }
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }

function render() {
  const s = D.stats, needs = s.needsAbu + s.pendingDrafts;
  $('#side').innerHTML = `<div class="brand"><i></i><div>Outreach CRM<small>${esc(D.config.owner.name)} · 5 agents</small></div></div>` +
    NAV.map(([k, t]) => `<a class="nav ${view === k ? 'on' : ''}" href="#${k}">${I(k)}<span>${t}</span>${k === 'inbox' && needs ? `<span class="badge">${needs}</span>` : ''}${k === 'chat' && unreadN() ? `<span class="badge">${unreadN()}</span>` : ''}</a>`).join('') +
    `<div class="foot"><b><span class="pulse"></span>Agents synced</b>${D.events.length ? 'Last update ' + rel(D.events.at(-1).at) : 'No activity yet'}<br>${s.dupBlocked} duplicate contacts prevented${D.config && location.hostname !== 'localhost' ? '<br><a href="#" id="logout" class="dim">Sign out</a>' : ''}</div>`;
  if ($('#logout')) $('#logout').onclick = async (e) => { e.preventDefault(); await fetch('/api/logout'); location.reload(); };
  const T = [['overview', 'Home'], ['chat', 'Chat'], ['inbox', 'Needs you'], ['leads', 'Leads']], more = ['pipeline', 'analytics', 'agents', 'activity', 'reports'], dark = document.documentElement.dataset.theme !== 'light';
  $('#tabbar').innerHTML = T.map(([k, t]) => `<a href="#${k}" class="${view === k ? 'on' : ''}">${I(k)}<span>${t}</span>${k === 'inbox' && needs ? `<span class="badge">${needs}</span>` : ''}${k === 'chat' && unreadN() ? `<span class="badge">${unreadN()}</span>` : ''}</a>`).join('') +
    `<button id="moreBtn" class="${more.includes(view) ? 'on' : ''}">${I('more')}<span>More</span></button>`;
  $('#sheet').innerHTML = '<div class="grab"></div>' + more.map((k) => `<a href="#${k}">${I(k)}${NAV.find((n) => n[0] === k)[1]}</a>`).join('') +
    `<button id="sTheme">${I(dark ? 'sun' : 'moon')}${dark ? 'Light mode' : 'Dark mode'}</button><button id="sSweep">${I('refresh')}Run manager sweep</button>${location.hostname !== 'localhost' ? `<button id="sOut">${I('x')}Sign out</button>` : ''}`;
  $('#moreBtn').onclick = () => { $('#sheet').classList.add('on'); $('#scrim').classList.add('on'); };
  $$('#sheet a').forEach((a) => (a.onclick = closeSheet));
  $('#sTheme').onclick = () => { closeSheet(); $('#theme').click(); };
  $('#sSweep').onclick = () => { closeSheet(); $('#sweep').click(); };
  if ($('#sOut')) $('#sOut').onclick = async () => { await fetch('/api/logout'); location.reload(); };
  $('#title').textContent = NAV.find((n) => n[0] === view)?.[1] || 'Overview';
  $('#theme').innerHTML = I(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon');
  $('#sweep').innerHTML = I('refresh');
  $('#page').innerHTML = (V[view] || V.overview)();
  bind();
  if (openId) drawer(openId, true);
}

// ---------- views ----------
const reach = (l) => ({ new: 0, contacted: 1, no_response: 1, nurture: 1, replied: 2, lost: l.repliedOn ? 2 : 1, interested: 3, call: 4, proposal: 5, won: 6 }[l.stage] ?? 0);
const barRow = (label, v, max, txt, color, tip) => `<div class="bar" data-tip="${esc(tip || '')}"><span>${label}</span><div class="track"><div class="fill" style="width:${max ? Math.max(2, (v / max) * 100) : 0}%;${color ? `--c:${color}` : ''}"></div></div><span class="v num">${txt}</span></div>`;
const V = {
  overview() {
    const s = D.stats, L = D.live, contacted = L.filter((l) => reach(l) >= 1).length, replied = L.filter((l) => reach(l) >= 2).length;
    const h = new Date().getHours(), greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const fun = [['Contacted', 1], ['Replied', 2], ['Interested', 3], ['Call booked', 4], ['Proposal', 5], ['Won', 6]].map(([n, r]) => [n, L.filter((l) => reach(l) >= r).length]);
    const chs = Object.entries(s.channels), svcs = Object.entries(s.byService).filter(([k]) => SV[k]), maxSv = Math.max(...svcs.map((x) => x[1]), 1);
    const regs = Object.entries(s.byRegion).sort((a, b) => b[1] - a[1]).slice(0, 6), maxR = Math.max(...regs.map((x) => x[1]), 1);
    const flagged = L.filter((l) => l.needsAbu), rep = D.reports.at(-1);
    const demo = D.leads.filter((l) => l.demo).length;
    if (!D.leads.length) return `<div class="card empty" style="padding:60px 30px"><h2 style="color:var(--tx);font-size:22px;letter-spacing:-.02em">Your CRM is live and empty</h2><p style="margin:10px auto 22px;max-width:520px">Leads appear here as soon as the agents start their shifts. Say hi to them in <a href="#chat" style="text-decoration:underline">Team chat</a>, or load fictional demo data to explore. Agents never contact demo leads.</p><button class="btn pri" id="seedDemo">${I('spark')}Load demo data</button></div>`;
    return `${demo ? `<div class="callout">${I('flag')}<div style="flex:1"><b>You are looking at ${demo} fictional demo leads.</b> Agents never contact them. Clear them when you are ready for real data.</div><button class="btn sm" id="clearDemo">Clear demo data</button></div>` : ''}<div class="hello"><div><h2>${greet}, ${esc(D.config.owner.name)}</h2><p>${flagged.length ? `<b>${flagged.length} conversation${flagged.length > 1 ? 's' : ''}</b> need you and ` : ''}${s.pendingDrafts} draft${s.pendingDrafts === 1 ? '' : 's'} wait for approval.</p></div><a class="btn pri" href="#inbox">${I('inbox')}Open Needs you</a></div>
    <div class="grid g5">
      ${kpi('Active leads', L.filter((l) => !['won', 'lost'].includes(l.stage)).length, `${L.filter((l) => l.stage === 'new').length} not yet contacted`)}
      ${kpi('Reply rate', contacted ? pct(replied / contacted) : '—', `${replied} of ${contacted} contacted replied`)}
      ${kpi('Open pipeline', money(s.pipelineValue), `${L.filter((l) => ['interested', 'call', 'proposal'].includes(l.stage)).length} deals in play`)}
      ${kpi('Won', money(s.wonValue), `${L.filter((l) => l.stage === 'won').length} clients closed`)}
      ${kpi('Duplicates blocked', s.dupBlocked, 'Same business never hit twice')}
    </div>
    <div class="grid g2">
      <div class="card"><h3>Funnel<span class="sub">Leads that reached each stage</span></h3><div class="bars funnel">${fun.map(([n, v], i) => barRow(n, v, fun[0][1], v + (i ? ` <span class="dim">${fun[0][1] ? pct(v / fun[0][1]) : ''}</span>` : ''), null, `${n}: ${v} leads`)).join('')}</div></div>
      <div class="card"><h3>Reply rate by channel<span class="sub">Replied ÷ leads contacted there</span></h3><div class="bars">${chs.map(([c, v]) => barRow(chan(c), v.rate, 1, v.leads ? pct(v.rate) : '—', `var(${CH[c][1]})`, `${CH[c][0]}: ${v.replied} replied of ${v.leads} leads · ${v.sent} messages sent (30d) · ${v.won} won`)).join('')}</div>
      <p class="small dim" style="margin-top:14px">The CRM manager uses these rates to pick each new lead's channel once a channel has 20+ sends.</p></div>
    </div>
    <div class="grid g3">
      <div class="card"><h3>${I('flag', 'var(--warn)')}Needs you<span class="sub"><a href="#inbox">View all</a></span></h3><div class="list">${flagged.slice(0, 5).map((l) => `<div class="row" data-lead="${l.id}">${av(l)}<div class="grow"><div class="t">${esc(nm(l))}</div><div class="s">${esc(l.needsAbu)}</div></div>${chan(l.channel, false)}</div>`).join('') || '<div class="empty">All clear</div>'}</div></div>
      <div class="card"><h3>${I('spark', 'var(--acc)')}Manager brief<span class="sub">${rep ? rel(rep.at) : ''}</span></h3><div class="md small">${rep ? md(rep.body) : '<div class="empty">The CRM manager writes a brief after each run.</div>'}</div></div>
      <div class="card"><h3>Today's send limits<span class="sub">Keeps your accounts safe</span></h3><div class="bars">${Object.keys(CH).map((c) => { const u = s.usageToday[c], cap = s.caps[c]; return `<div class="meter" data-tip="${CH[c][0]}: ${u} of ${cap} daily messages used">${chan(c)}<div class="track"><div class="fill" style="width:${(u / cap) * 100}%;--c:var(${CH[c][1]})"></div></div><span class="num" style="text-align:right">${u}/${cap}</span></div>`; }).join('')}</div></div>
    </div>
    <div class="grid g21">
      <div class="card feed"><h3>Live agent activity<span class="sub"><a href="#activity">Full log</a></span></h3><div class="list">${D.events.slice(-7).reverse().map(evRow).join('')}</div></div>
      <div class="card"><h3>Leads by service</h3><div class="bars wide">${svcs.map(([k, v]) => barRow(svc(k), v, maxSv, v, `var(${SV[k][1]})`, `${SV[k][0]}: ${v} leads`)).join('')}</div>
      <h3 style="margin-top:22px">Leads by region</h3><div class="bars wide">${regs.map(([k, v]) => barRow(esc(k), v, maxR, v, 'var(--tx2)', `${k}: ${v} leads`)).join('')}</div></div>
    </div>`;
  },
  inbox() {
    const drafts = D.drafts.filter((d) => d.status === 'pending' || (d.status === 'approved' && d.mode !== 'auto')), queued = D.drafts.filter((d) => d.status === 'approved' && d.mode === 'auto'), flagged = D.live.filter((l) => l.needsAbu);
    const waiting = D.live.filter((l) => l.channel === 'linkedin' && l.liRequestedAt && !l.liConnectedAt && !l.dnc && l.stage === 'contacted');
    const tab = (k, t, n) => `<button class="${inboxTab === k ? 'on' : ''}" data-tab="${k}">${t}${n ? `<span class="badge">${n}</span>` : ''}</button>`;
    return `<div class="tabs">${tab('drafts', 'To send', D.drafts.filter((d) => d.status === 'pending').length)}${tab('handoffs', 'For you', flagged.length)}${waiting.length ? tab('linkedin', 'Requests', 0) : ''}</div>` +
      (inboxTab === 'linkedin' ? `<p class="muted small">Requests you sent that haven't been accepted yet. When LinkedIn tells you someone accepted, tap <b>They accepted</b>: the agent writes the first message straight away. Requests nobody accepts close by themselves after 14 days.</p><div class="grid g2">${waiting.map(waitCard).join('') || '<div class="card empty">No open requests.</div>'}</div>`
      : inboxTab === 'drafts' ? `<p class="muted small">Tap <b>Send</b>: the message is copied and the chat opens. Long-press the message box, paste, send. Instagram, Threads and LinkedIn don't let any link fill the text in for you, so it's one paste. WhatsApp opens with the message already typed.</p>${queued.length ? `<div class="card" style="padding:12px 16px"><span class="small">${I('send')} <b>${queued.length}</b> email${queued.length > 1 ? 's' : ''} queued: the agent sends ${queued.length > 1 ? 'them' : 'it'} itself during the recipient's working hours.</span></div>` : ''}<div class="grid g2">${drafts.map(draftCard).join('') || '<div class="card empty">No messages waiting. Agents put each one they write here, ready to send.</div>'}</div>`
        : `<div class="grid g2">${flagged.map(handCard).join('') || '<div class="card empty">Nothing needs you right now.</div>'}</div>`);
  },
  leads() {
    const q = F.q.toLowerCase();
    let L = D.live.filter((l) => (!F.stage || l.stage === F.stage) && (!F.service || l.services.includes(F.service)) && (!F.channel || l.channel === F.channel) && (!F.owner || l.owner === F.owner || l.source === F.owner)
      && (!q || JSON.stringify([l.name, l.company, l.city, l.category, l.ids]).toLowerCase().includes(q)));
    const key = { fit: (l) => l.fit ?? -1, lead: (l) => nm(l).toLowerCase(), stage: (l) => Object.keys(ST).indexOf(l.stage), last: (l) => l.lastTouchAt || '', value: (l) => l.value || 0 }[F.sort];
    L.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * F.dir);
    const sel = (k, opts, ph) => `<select class="sel" data-f="${k}"><option value="">${ph}</option>${opts.map(([v, t]) => `<option value="${v}" ${F[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const th = (k, t) => `<th data-sort="${k}">${t}${F.sort === k ? (F.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`;
    return `<div class="toolbar"><input class="input" style="max-width:280px" id="q" placeholder="Filter by name, city, handle…" value="${esc(F.q)}">
      ${sel('stage', Object.entries(ST).map(([k, v]) => [k, v[0]]), 'All stages')}${sel('service', Object.entries(SV).map(([k, v]) => [k, v[0]]), 'All services')}
      ${sel('channel', Object.entries(CH).map(([k, v]) => [k, v[0]]), 'All channels')}${sel('owner', Object.keys(D.agents).map((k) => [k, D.agents[k].label]), 'All agents')}
      <span class="dim small" style="margin-left:auto">${L.length} leads</span><button class="btn" id="addLead">${I('note')}Add lead</button><a class="btn ghost" href="/api/db" download="crm.json">Export</a></div>
      <div class="lcards">${L.map((l) => `<div class="lcard" data-lead="${l.id}">${av(l)}<div class="grow"><b>${esc(nm(l))}</b><div class="s">${esc([l.role || l.category, l.city].filter(Boolean).join(' · '))}</div><div class="m">${pill(l.stage)}${chan(l.channel)}</div></div><div class="r">${l.value ? `<b class="num">${money(l.value)}</b>` : ''}<span>${rel(l.lastTouchAt)}</span></div></div>`).join('') || '<div class="card empty">No leads match these filters.</div>'}</div>
      <div class="card tbl-wrap" style="padding:0;overflow:clip"><table class="tbl"><thead><tr>${th('lead', 'Lead')}<th>Services</th><th>Channel</th><th>Agent</th>${th('stage', 'Stage')}${th('fit', 'Fit')}${th('value', 'Value')}${th('last', 'Last touch')}</tr></thead><tbody>
      ${L.map((l) => `<tr data-lead="${l.id}"><td><div class="lead-cell">${av(l)}<div><b>${esc(nm(l))} ${l.needsAbu ? `<span class="flag" title="${esc(l.needsAbu)}">${I('flag')}</span>` : ''}</b><span>${esc([l.company && l.name, l.role || l.category, l.city].filter(Boolean).join(' · '))}</span></div></div></td>
        <td>${l.services.map(svc).join(' ')}</td><td>${chan(l.channel)}</td><td class="small muted">${esc(D.agents[l.owner]?.label || '—')}</td><td>${pill(l.stage)}</td>
        <td><div class="fit"><div class="track"><div class="fill" style="width:${l.fit || 0}%"></div></div><span class="num">${l.fit ?? '—'}</span></div></td><td class="num">${l.value ? money(l.value) : '<span class="dim">—</span>'}</td><td class="small muted">${rel(l.lastTouchAt)}</td></tr>`).join('')}
      </tbody></table>${L.length ? '' : '<div class="empty">No leads match these filters.</div>'}</div>`;
  },
  pipeline() {
    const cols = ['new', 'contacted', 'replied', 'interested', 'call', 'proposal', 'won', 'lost'];
    return `<p class="muted small">Drag a card to change its stage. Agents see the change on their next run.</p><div class="board">${cols.map((c) => { const L = D.live.filter((l) => l.stage === c || (c === 'lost' && l.stage === 'no_response')); const val = L.reduce((a, l) => a + (l.value || 0), 0);
      return `<div class="col" data-col="${c}"><header>${pill(c)}<span class="num dim">${L.length}${val ? ' · ' + money(val) : ''}</span></header><div class="cards">${L.map((l) => `<div class="kc" draggable="true" data-lead="${l.id}"><div class="t">${esc(nm(l))}</div><div class="s">${esc(l.insight || l.category || l.role || l.city)}</div><div class="f">${chan(l.channel, false)}${l.services.slice(0, 2).map(svc).join('')}${l.value ? `<span class="small num" style="margin-left:auto">${money(l.value)}</span>` : ''}${l.needsAbu ? `<span class="flag" style="margin-left:auto">${I('flag')}</span>` : ''}</div></div>`).join('')}</div></div>`; }).join('')}</div>`;
  },
  agents() {
    const today = new Date().toISOString().slice(0, 10);
    return `${healthCard()}${phoneCard()}<div class="card"><h3>How work flows</h3><div class="flow"><span class="n">${I('pin')} Maps Leads</span><span class="a">+</span><span class="n">LinkedIn</span><span class="a">+</span><span class="n">Instagram & Threads</span><span class="a">→ find</span><span class="n" style="border-color:var(--acc)">CRM Manager · dedup + pick channel</span><span class="a">→ one owner per lead →</span><span class="n">Agents draft · email sends itself · you tap Send for WhatsApp, Instagram, Threads & LinkedIn</span><span class="a">→ replies →</span><span class="n" style="border-color:var(--warn)">You, when needed</span></div></div>
    <div class="grid g3">${Object.entries(D.agents).map(([k, a]) => { const own = D.live.filter((l) => l.owner === k), found = D.live.filter((l) => l.source === k).length;
      const sent = D.touches.filter((t) => t.agent === k && t.dir === 'out').length, sentToday = D.touches.filter((t) => t.agent === k && t.dir === 'out' && t.at.startsWith(today)).length;
      const replies = own.filter((l) => l.repliedOn).length, last = D.events.filter((e) => e.agent === k).at(-1);
      const st = k === 'crm-manager' ? [[D.stats.dupBlocked, 'dupes blocked'], [D.events.filter((e) => e.kind === 'assign').length, 'channel calls'], [D.reports.length, 'briefs']]
        : k === 'maps-leads' ? [[found, 'leads found'], [D.live.filter((l) => l.source === k && l.ids.email).length, 'with email'], [D.live.filter((l) => l.source === k && l.ids.phone).length, 'with phone']]
        : [[own.length, 'leads owned'], [sent, `sent · ${sentToday} today`], [own.length ? pct(replies / Math.max(1, own.filter((l) => l.channelsTried.length).length)) : '—', 'reply rate']];
      return `<div class="card agent"><div class="hd"><div class="ai">${I(AG[k][0])}</div><div><b>${a.label}</b><div class="small dim">${agentStatus(k)}</div></div></div><p>${AG[k][1]}</p>
        <div class="stats">${st.map(([v, t]) => `<div><b class="num">${v}</b><span>${t}</span></div>`).join('')}</div>
        <div class="f" style="display:flex;gap:10px;flex-wrap:wrap">${a.channels.length ? a.channels.map((c) => chan(c)).join('') : '<span class="small dim">Finds leads only, never messages</span>'}</div>
        <div class="small dim">${last ? esc(last.text) : ''}</div></div>`; }).join('')}</div>`;
  },
  analytics() {
    const A = D.analytics, H = D.health, f0 = A.funnel[0][1] || 1;
    const rows = (o, color) => { const e = Object.entries(o).filter(([k]) => k !== 'unknown').slice(0, 8);
      return e.length ? `<div class="bars rates">${e.map(([k, g]) => barRow(color === 'ch' ? chan(k) : color === 'sv' && SV[k] ? svc(k) : esc(k), g.replyRate, 100, `${g.replyRate}% <span class="dim">· ${g.contacted}</span>`, color === 'ch' && CH[k] ? `var(${CH[k][1]})` : color === 'sv' && SV[k] ? `var(${SV[k][1]})` : 'var(--acc)',
        `${k}: ${g.replied} replied of ${g.contacted} contacted · ${g.positiveRate}% positive · ${g.won} won${g.value ? ' · ' + money(g.value) : ''}`)).join('')}</div>` : '<div class="dim small">No messages sent in this period yet.</div>'; };
    const mx = Math.max(1, ...A.daily.map((d) => Math.max(d.found, d.sent)));
    return `<div class="grid g5">
      ${kpi('Contacted', A.funnel[1][1], `of ${A.funnel[0][1]} leads found (${A.days}d)`)}
      ${kpi('Reply rate', A.funnel[1][1] ? pct(A.funnel[2][1] / A.funnel[1][1]) : '—', `${A.funnel[2][1]} replied`)}
      ${kpi('Positive', A.funnel[1][1] ? pct(A.funnel[3][1] / A.funnel[1][1]) : '—', 'interested or further')}
      ${kpi('Time to reply', A.medianHoursToReply == null ? '—' : A.medianHoursToReply < 48 ? A.medianHoursToReply + 'h' : Math.round(A.medianHoursToReply / 24) + 'd', 'median, after first message')}
      ${kpi('Won', money(A.pipeline.won), `open pipeline ${money(A.pipeline.open)}`)}
    </div>
    ${A.recommendations.length ? `<div class="card"><h3>${I('spark', 'var(--acc)')}What the data says</h3><ul class="small" style="margin:0;padding-left:18px;line-height:1.7">${A.recommendations.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}
    <div class="grid g2">
      <div class="card"><h3>Funnel<span class="sub">Leads found in the last ${A.days} days</span></h3><div class="bars funnel">${A.funnel.map(([n, v], i) => barRow(n[0].toUpperCase() + n.slice(1), v, f0, v + (i ? ` <span class="dim">${pct(v / f0)}</span>` : ''), null, `${n}: ${v}`)).join('')}</div></div>
      <div class="card"><h3>Last 14 days<span class="sub">found · sent · replies</span></h3><div class="spark14">${A.daily.map((d) => `<div class="d" data-tip="${d.day}: ${d.found} found, ${d.sent} sent, ${d.replies} replies"><i style="height:${(d.found / mx) * 100}%;background:var(--tx3)"></i><i style="height:${(d.sent / mx) * 100}%;background:var(--acc)"></i><i style="height:${(d.replies / mx) * 100}%;background:var(--good)"></i></div>`).join('')}</div>
        <div class="small dim" style="margin-top:10px">Replies came after: ${Object.entries(A.replyAfter).map(([k, v]) => `${k} <b>${v}</b>`).join(' · ') || '—'}</div></div>
    </div>
    <div class="grid g2">
      <div class="card"><h3>Reply rate by channel<span class="sub">first message in the period</span></h3>${rows(A.byChannel, 'ch')}</div>
      <div class="card"><h3>Reply rate by service</h3>${rows(A.byService, 'sv')}</div>
      <div class="card"><h3>Reply rate by region</h3>${rows(A.byRegion)}</div>
      <div class="card"><h3>Reply rate by message style</h3>${rows(A.byVariant)}</div>
      <div class="card"><h3>Reply rate by lead finder</h3>${rows(Object.fromEntries(Object.entries(A.bySource).map(([k, g]) => [D.agents[k]?.label || k, g])))}</div>
      <div class="card"><h3>CRM health<span class="sub"><a href="#agents">Agents</a></span></h3><div class="num" style="font-size:34px;font-weight:700;letter-spacing:-.03em">${H.score}<span class="dim" style="font-size:16px">/100</span></div><div class="small muted">${H.issues.filter((i) => i.level !== 'info').length} problem(s) · checked ${rel(H.at)}</div></div>
    </div>
    <p class="small dim">Rates are per lead: replied ÷ leads whose first message went out in the period. Trust a rate once it has about ${D.config.learnFromReplies?.minSends || 20} leads behind it.</p>`;
  },
  activity() {
    const kinds = [['', 'All'], ['conflict', 'Conflicts & dedup'], ['sent', 'Sent'], ['reply', 'Replies'], ['stage', 'Stage changes'], ['handoff', 'Handoffs']];
    const E = D.events.filter((e) => !actFilter || (actFilter === 'conflict' ? ['dedup', 'deny', 'assign'].includes(e.kind) : e.kind === actFilter)).slice(-200).reverse();
    return `<div class="seg">${kinds.map(([k, t]) => `<button class="${actFilter === k ? 'on' : ''}" data-act="${k}">${t}</button>`).join('')}</div><div class="card feed"><div class="list">${E.map(evRow).join('') || '<div class="empty">No events</div>'}</div></div>`;
  },
  chat() {
    const rooms = [['all', 'Everyone', 'All five agents'], ...Object.keys(D.agents).map((k) => [k, D.agents[k].label, AG[k][1].split('.')[0]])];
    const M = (D.chat || []).filter((m) => room === 'all' || m.from === room || m.to === room).slice(-150);
    const last = (k) => (D.chat || []).filter((m) => k === 'all' || m.from === k || m.to === k).at(-1);
    const head = room === 'all' ? ['Everyone', 'You + 5 agents · a message here is answered by all'] : [D.agents[room].label, 'Private thread · ' + AG[room][1]];
    return `<div class="chatwrap card"><aside class="rooms">${rooms.map(([k, t, sub]) => { const l = last(k), un = (D.chat || []).filter((m) => m.from !== 'abu' && !m.readBy.includes('abu') && (k === 'all' || m.from === k)).length;
      return `<button class="room ${room === k ? 'on' : ''}" data-room="${k}"><div class="rav ${k}">${I(k === 'all' ? 'chat' : AG[k][0])}</div><div class="grow"><b>${t}</b><span>${esc(l ? (l.from === 'abu' ? 'You: ' : '') + l.text : sub)}</span></div>${un ? `<span class="badge">${un}</span>` : ''}</button>`; }).join('')}</aside>
    <section class="thread"><header><div class="rav ${room}">${I(room === 'all' ? 'chat' : AG[room][0])}</div><div><b>${head[0]}</b><div class="small dim">${esc(head[1])}</div></div></header>
    <div class="msgs" id="msgs">${M.map(bubble).join('') || '<div class="empty">Say hi. Give instructions like “Focus on agencies in London this week” or “Mark Saffron Table as won, $900”.</div>'}${sending ? `<div class="bub them typing"><span></span><span></span><span></span></div>` : ''}</div>
    <div class="chips">${(room === 'all' ? ['Status update, everyone?', 'Focus on marketing agencies in London and Dubai this week', 'Pause all outreach until Monday'] : room === 'crm-manager' ? ['Give me today’s summary', 'Which channel replies best?', 'Mark Saffron Table as won, $900'] : ['What’s in your queue today?', 'Use a more casual tone in first messages', 'Prioritise leads with fit above 80']).map((c) => `<button class="chipbtn" data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <form class="composer" id="composer"><textarea id="msgIn" rows="1" placeholder="Message ${esc(head[0])}…" title="Enter to send, Shift+Enter for a new line"></textarea><button class="btn pri" aria-label="Send" ${sending ? 'disabled' : ''}>${I('send')}<span>Send</span></button></form></section></div>`;
  },
  reports() { return D.reports.slice().reverse().map((r) => `<div class="card"><h3>${I('spark', 'var(--acc)')}${esc(r.title)}<span class="sub">${new Date(r.at).toLocaleString()}</span></h3><div class="md">${md(r.body)}</div></div>`).join('') || '<div class="card empty">No briefs yet. Run the CRM manager.</div>'; },
};
const kpi = (l, v, d) => `<div class="card kpi"><div class="lbl">${l}</div><div class="val num">${v}</div><div class="delta">${d}</div></div>`;
const EV = { dedup: ['shield', 'var(--acc)'], deny: ['ban', 'var(--bad)'], assign: ['lock', 'var(--websites)'], sent: ['send', 'var(--tx2)'], reply: ['whatsapp', 'var(--good)'], handoff: ['flag', 'var(--warn)'], stage: ['pipeline', 'var(--tx2)'], lead: ['leads', 'var(--tx2)'], draft: ['note', 'var(--tx2)'], claim: ['check', 'var(--tx2)'] };
function evRow(e) { const l = D.byId[e.leadId], [ic, c] = EV[e.kind] || ['spark'];
  return `<div class="row" ${l ? `data-lead="${l.id}" style="cursor:pointer"` : ''}><div class="dot" style="--c:${c}">${I(ic)}</div><div class="grow"><div class="t" style="white-space:normal;font-weight:500">${l ? `<b>${esc(nm(l))}</b> · ` : ''}${esc(e.text)}</div><div class="s">${esc(D.agents[e.agent]?.label || e.agent)} · ${rel(e.at)}</div></div></div>`; }
function bubble(m) {
  const me = m.from === 'abu', a = D.agents[m.from], l = m.leadId && D.byId[m.leadId];
  const to = m.to === 'all' ? 'Everyone' : m.to === 'abu' ? '' : D.agents[m.to]?.label;
  return `<div class="bub ${me ? 'me' : 'them'} ${m.kind === 'alert' ? 'alert' : ''}">${me ? '' : `<div class="who"><span class="rav sm ${m.from}">${I(AG[m.from]?.[0] || 'spark')}</span>${esc(a?.label || m.from)}${m.kind === 'alert' ? ' <span class="flag">' + I('flag') + ' needs you</span>' : ''}</div>`}
    ${me && to ? `<div class="to">to ${esc(to)}</div>` : ''}<div class="tx">${esc(m.text).replace(/\n/g, '<br>').replace(/\b(L\d{4})\b/g, '<a data-lead="$1">$1</a>')}</div>
    ${l ? `<button class="btn sm" data-lead="${l.id}" style="margin-top:8px">Open ${esc(nm(l))}</button>` : ''}<div class="tm">${new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${me ? ' ✓✓' : ''}</div></div>`;
}
async function sendChat(text) {
  if (!text.trim() || sending) return; sending = true;
  D.chat.push({ id: 'tmp', at: new Date().toISOString(), from: 'abu', to: room, text, kind: 'instruction', readBy: ['abu'] }); render();
  const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: room, text }) }).then((x) => x.json()).catch(() => ({ error: 'network' }));
  sending = false; if (r.error) toast(r.error); await load();
}
function login() {
  document.body.innerHTML = `<div class="login"><form class="card" id="lf"><div class="brand"><i></i><div>Outreach CRM<small>Private workspace</small></div></div><input class="input" type="password" id="pw" placeholder="Password" autofocus><button class="btn pri" style="justify-content:center">Sign in</button><p class="small dim" id="lerr"></p></form></div>`;
  $('#lf').onsubmit = async (e) => { e.preventDefault(); const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) }); if (r.ok) location.reload(); else $('#lerr').textContent = 'Wrong password'; };
}
function md(t) { return esc(t).split(/\n\n+/).map((b) => /^\s*- /m.test(b) ? '<ul>' + b.split('\n').filter((x) => x.trim()).map((x) => `<li>${x.replace(/^\s*- /, '')}</li>`).join('') + '</ul>' : /^#{1,3} /.test(b) ? `<h3>${b.replace(/^#+ /, '')}</h3>` : `<p>${b}</p>`).join('').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); }
// Handle from "@name", "name" or a profile URL on instagram.com / threads.com.
const igH = (v) => (v || '').trim().replace(/^https?:\/\/(www\.)?(instagram|threads)\.(com|net)\/@?/i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
const SOCIAL = ['instagram', 'threads'];
function link(l, c, text = '', how) {
  const i = l.ids, t = encodeURIComponent(text);
  if (c === 'linkedin' && how === 'comment' && /linkedin\.com\//.test(l.signal || '')) return l.signal;
  return { email: i.email && `mailto:${i.email}?subject=${encodeURIComponent('Quick idea for ' + nm(l))}&body=${t}`, whatsapp: i.phone && `https://wa.me/${i.phone.replace(/\D/g, '')}${t ? '?text=' + t : ''}`,
    instagram: igH(i.instagram) && `https://ig.me/m/${igH(i.instagram)}`, threads: igH(i.threads || i.instagram) && `https://www.threads.com/@${igH(i.threads || i.instagram)}`, linkedin: i.linkedin, website: i.website && (i.website.startsWith('http') ? i.website : 'https://' + i.website) }[c];
}
function agentStatus(k) { const h = D.health.agents[k]; if (!h) return '';
  const c = h.status === 'ok' ? 'var(--good)' : h.status === 'late' ? 'var(--warn)' : 'var(--bad)';
  return `<span class="pill" style="--c:${c}">${h.status === 'ok' ? 'Running' : h.status === 'late' ? 'Late' : 'Not running'}</span> last active ${h.lastActiveAgo} · every ${h.everyHours}h`; }
// Replies on WhatsApp, Instagram, Threads and LinkedIn reach the CRM from Abu's Android notifications.
const hookUrl = () => `${location.origin}/api/inbound?k=${D.inboundKey}`;
function copyHook() { copy(hookUrl()); toast('Link copied. Paste it in MacroDroid (see the steps)'); }
function phoneCard() { const ib = D.inbound || {}, un = ib.unmatched || [];
  return `<div class="card"><h3>${I('send')}Replies logged automatically<span class="sub">${ib.last ? 'last one ' + rel(ib.last.at) : 'phone not connected yet'}</span></h3>
  <p class="small muted" style="margin-top:0">Email replies are read from Gmail. For WhatsApp, Instagram, Threads and LinkedIn, your Android phone forwards each new-message notification here: the CRM finds the lead, logs the reply and the agent drafts your answer in <b>Needs you</b>. Works whenever your phone is on; nothing is lost while it's off, notifications are sent when it's back.</p>
  <ol class="small" style="padding-left:18px;line-height:1.7;margin:8px 0">
    <li>Install <b>MacroDroid</b> (free) from the Play Store.</li>
    <li>Add macro → Trigger <b>Notification received</b> → apps: WhatsApp, WhatsApp Business, Instagram, Threads, LinkedIn · tick <b>Ignore ongoing notifications</b>.</li>
    <li>Action <b>HTTP request</b> → POST to your link below → body <b>Form</b> with <code>app</code> = <code>{not_app_package}</code>, <code>title</code> = <code>{not_title}</code>, <code>text</code> = <code>{notification}</code>, <code>big</code> = <code>{not_text_big}</code>.</li>
    <li>Allow MacroDroid notification access and turn off battery optimisation for it.</li></ol>
  <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri sm" onclick="copyHook()">${I('send')}Copy my phone link</button><span class="small dim">Private: anyone with it can add replies.</span></div>
  ${un.length ? `<div class="small dim" style="margin-top:14px">Ignored lately (not someone the agents messaged):</div><div class="list">${un.slice(0, 5).map((u) => `<div class="row small"><span class="grow">${chan(u.channel)} <b>${esc(u.who)}</b> <span class="dim">${esc(u.text.slice(0, 60))}</span></span><span class="dim">${rel(u.at)}</span></div>`).join('')}</div>` : ''}</div>`; }
function healthCard() { const H = D.health, col = { error: 'var(--bad)', warn: 'var(--warn)', info: 'var(--tx3)' };
  return `<div class="card"><h3>${I('agents')}System health<span class="sub">checked ${rel(H.at)}</span></h3>
  <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:10px"><span class="num" style="font-size:34px;font-weight:700;letter-spacing:-.03em;color:${H.score >= 85 ? 'var(--good)' : H.score >= 60 ? 'var(--warn)' : 'var(--bad)'}">${H.score}</span><span class="dim">/100</span></div>
  ${H.issues.length ? `<div class="list">${H.issues.map((i) => `<div class="row" style="align-items:flex-start"><span style="width:8px;height:8px;border-radius:50%;background:${col[i.level]};margin-top:7px;flex:none"></span><div class="grow small">${esc(i.text)}${i.ids.length ? `<div class="dim" style="margin-top:3px">${i.ids.map((id) => D.byId[id] ? `<a data-lead="${id}" style="cursor:pointer">${esc(nm(D.byId[id]))}</a>` : id).join(', ')}</div>` : ''}</div></div>`).join('')}</div>` : '<div class="small muted">Everything looks right: agents running, nothing stuck, nothing double-booked.</div>'}</div>`; }
function draftCard(d) { const l = D.byId[d.leadId];
  return `<div class="card dcard" data-draft="${d.id}"><div class="hd">${av(l)}<div class="grow" style="flex:1"><b data-lead="${l.id}" style="cursor:pointer">${esc(nm(l))}</b><div class="small dim">${esc(D.agents[d.agent]?.label)} · ${d.kind} message${d.variant ? ' · ' + esc(d.variant) : ''}</div></div>${chan(d.channel)}</div>
  ${l.insight ? `<div class="small muted">${I('spark', 'var(--acc)').replace('<svg', '<svg width="13" height="13"')} ${esc(l.insight)}</div>` : ''}
  ${d.channel === 'linkedin' ? `<div class="small muted">${LI_TIP[d.how || 'message']}</div>` : ''}
  <textarea rows="${Math.min(9, Math.ceil(d.text.length / 34) + 1)}"${d.how === 'connect' ? ' maxlength="200"' : ''}>${esc(d.text)}</textarea><div class="acts">${d.channel === 'linkedin'
    ? `<button class="btn ghost danger sm" data-d="rejected">${I('x')}Skip</button><button class="btn pri sm" data-d="self">${I('linkedin')}${LI_BTN[d.how || 'message']}</button>`
    : d.channel === 'whatsapp' ? `<button class="btn ghost danger sm" data-d="rejected">${I('x')}Skip</button><button class="btn pri sm" data-d="self">${I('whatsapp')}Send on WhatsApp</button>`
    : SOCIAL.includes(d.channel)
    ? `<button class="btn ghost danger sm" data-d="rejected">${I('x')}Skip</button>${[d.channel, ...SOCIAL.filter((x) => x !== d.channel)].map((c) => link(l, c) ? `<button class="btn ${c === d.channel ? 'pri' : ''} sm" data-d="self" data-via="${c}">${I(c)}Send on ${c === 'instagram' ? 'Instagram' : 'Threads'}</button>` : '').join('')}`
    : `${d.status === 'approved' ? '<span class="pill" style="--c:var(--good);margin-right:auto">Approved · agent will send</span>' : `<button class="btn ghost danger sm" data-d="rejected">${I('x')}Reject</button>`}
  <button class="btn sm" data-d="self">${I('send')}Send myself</button>${d.status === 'pending' ? `<button class="btn pri sm" data-d="approved">${I('check')}Approve</button>` : ''}`}</div></div>`; }
const LI_BTN = { connect: 'Connect on LinkedIn', comment: 'Comment on their post', message: 'Message on LinkedIn' };
const LI_TIP = { connect: 'Step 1 · connection request. Tap below, then <b>Connect → Add a note → paste → Send</b>. If LinkedIn offers no note, just tap Send. (Max 200 characters.)',
  comment: 'Public comment on their post. Tap below, then tap <b>Comment</b>, paste, post.',
  message: 'Tap below, then <b>Message</b> on their profile, paste, send.' };
function waitCard(l) { const sent = Math.max(0, Math.round((Date.now() - Date.parse(l.liRequestedAt)) / 864e5));
  return `<div class="card dcard"><div class="hd">${av(l)}<div style="flex:1"><b data-lead="${l.id}" style="cursor:pointer">${esc(nm(l))}</b><div class="small dim">${esc(l.role || l.insight || '')}</div></div>${chan('linkedin', false)}</div>
  <div class="small muted">Request sent ${sent ? sent + ' day' + (sent > 1 ? 's' : '') + ' ago' : 'today'}</div>
  <div class="acts"><a class="btn sm" target="_blank" rel="noopener" href="${esc(link(l, 'linkedin') || '#')}">Open profile</a><button class="btn pri sm" data-accepted="${l.id}">${I('check')}They accepted</button></div></div>`; }
function copy(t) { if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(t).catch(() => copyOld(t)); copyOld(t); }
function copyOld(t) { const x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;opacity:0'; document.body.append(x); x.select(); try { document.execCommand('copy'); } catch {} x.remove(); }
function handCard(l) { const last = D.touches.filter((t) => t.leadId === l.id && t.dir === 'in').at(-1);
  return `<div class="card dcard"><div class="hd">${av(l)}<div style="flex:1"><b>${esc(nm(l))}</b><div class="small dim">${esc(D.agents[l.owner]?.label || '')} · ${pill(l.stage)}</div></div>${chan(l.channel)}</div>
  <div class="callout">${I('flag')}<div><b>${esc(l.needsAbu)}</b>${last ? `<div class="muted" style="margin-top:4px">“${esc(last.text)}”</div>` : ''}</div></div>
  <div class="acts"><a class="btn sm" target="_blank" rel="noopener" href="${esc(link(l, l.channel) || '#')}">${I(l.channel)}Open chat</a><button class="btn sm" data-lead="${l.id}">Details</button><button class="btn pri sm" data-resolve="${l.id}">${I('check')}Done, hand back</button></div></div>`; }

// ---------- drawer ----------
function drawer(id, keepScroll) {
  const l = D.byId[id]; if (!l) return; openId = id;
  const el = $('#drawer'), top = keepScroll ? $('.bd', el)?.scrollTop : 0;
  const T = D.touches.filter((t) => t.leadId === id).map((t) => ({ at: t.at, html: `<div class="it ${t.dir}"><div class="ic" style="--c:var(${CH[t.channel][1]})">${I(t.channel)}</div><div><div class="small"><b>${t.dir === 'out' ? esc(D.agents[t.agent]?.label || 'You') : esc(nm(l))}</b> <span class="dim">· ${t.kind} · ${rel(t.at)}</span></div><div class="msg">${esc(t.text)}</div></div></div>` }));
  const E = D.events.filter((e) => e.leadId === id && !['sent', 'reply'].includes(e.kind)).map((e) => ({ at: e.at, html: `<div class="it"><div class="ic" style="--c:${(EV[e.kind] || [])[1]}">${I((EV[e.kind] || ['spark'])[0])}</div><div class="small"><span class="muted">${esc(e.text)}</span> <span class="dim">· ${esc(D.agents[e.agent]?.label || e.agent)} · ${rel(e.at)}</span></div></div>` }));
  const ids = ['email', 'whatsapp', 'instagram', 'threads', 'linkedin', 'website'].filter((c) => (c === 'whatsapp' ? l.ids.phone : l.ids[c]));
  el.innerHTML = `<div class="grab"></div><div class="hd">${av(l)}<div style="flex:1;min-width:0"><h2>${esc(nm(l))}</h2><div class="muted small">${esc([l.company && l.name, l.role || l.category, [l.city, l.country].filter(Boolean).join(', ')].filter(Boolean).join(' · '))}</div>
    <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">${l.services.map(svc).join('')}${l.dnc ? '<span class="pill" style="--c:var(--bad)">Do not contact</span>' : ''}</div></div><button class="icon-btn" id="closeD" aria-label="Close">${I('x')}</button></div>
  <div class="bd">
    ${l.needsAbu ? `<div class="callout">${I('flag')}<div style="flex:1"><b>Needs you:</b> ${esc(l.needsAbu)}</div><button class="btn sm" data-resolve="${l.id}">Resolve</button></div>` : ''}
    <div class="sec"><h4>Stage</h4><div class="stages">${Object.keys(ST).map((s) => `<button class="${l.stage === s ? 'on' : ''}" data-stage="${s}">${ST[s][0]}</button>`).join('')}</div>
      <div style="display:flex;gap:8px;margin-top:10px"><input class="input num" id="val" placeholder="Deal value, e.g. 900" value="${l.value ?? ''}" style="max-width:200px"><button class="btn sm" id="saveVal">Save value</button></div></div>
    <div class="sec"><h4>Channel lock</h4><p class="small muted" style="margin-bottom:10px">${l.channel ? `Only <b>${esc(D.agents[l.owner]?.label)}</b> may message this lead, on ${CH[l.channel][0]}.` : 'No reachable channel yet.'} Tried: ${l.channelsTried.map((c) => CH[c][0]).join(', ') || 'none'}.</p>
      <div class="idl">${ids.map((c) => `<a href="${esc(link(l, c) || '#')}" target="_blank" rel="noopener" class="${l.channel === c ? 'lock' : ''}" style="--c:var(${(CH[c] || ['', '--tx2'])[1]})">${I(c)}<span>${esc(c === 'whatsapp' ? l.ids.phone : l.ids[c])}</span><span class="dim">${l.channel === c ? 'Active channel' : CH[c] ? `<button class="btn sm ghost" data-assign="${c}">Switch here</button>` : ''}</span></a>`).join('')}</div></div>
    <div class="sec"><h4>About</h4><dl class="kv">${[['Insight', l.insight], ['Source', /^https:\/\//.test(l.signal || '') && `<a href="${esc(l.signal)}" target="_blank" rel="noopener">${/google\.com\/maps/.test(l.signal) ? 'Google Maps listing' : 'Their post'} ↗</a>`], ['Fit score', l.fit], ['Type', l.type], ['Found by', (l.sources || [l.source]).map((s) => D.agents[s]?.label || s).join(', ')], ['Rating', l.rating && `${l.rating} ★ (${l.reviews} reviews)`], ['Followers', l.followers?.toLocaleString()], ['Next follow-up', l.nextDue && new Date(l.nextDue).toLocaleDateString()], ['Added', new Date(l.createdAt).toLocaleDateString()]].filter((r) => r[1] != null && r[1] !== '' && r[1] !== false).map(([k, v]) => `<dt>${k}</dt><dd>${k === 'Source' ? v : esc(v)}</dd>`).join('')}</dl></div>
    <div class="sec"><h4>Notes</h4>${l.notes ? `<div class="small muted" style="white-space:pre-wrap;margin-bottom:10px">${esc(l.notes)}</div>` : ''}<textarea id="noteIn" placeholder="Tell the agents something: “Budget is $800, wants Reels only, call Friday”"></textarea>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn sm" id="addNote">${I('note')}Add note</button><button class="btn sm" id="logIn">Log their reply</button>${l.channel === 'linkedin' && l.liRequestedAt && !l.liConnectedAt ? `<button class="btn sm" data-accepted="${l.id}">${I('check')}They accepted</button>` : ''}${l.needsAbu ? '' : `<button class="btn sm" id="flagMe">${I('flag')}Flag for me</button>`}<button class="btn sm ghost danger" id="dncBtn" style="margin-left:auto">${I('ban')}Do not contact</button></div></div>
    <div class="sec"><h4>Timeline</h4><div class="tl">${[...T, ...E].sort((a, b) => b.at.localeCompare(a.at)).map((x) => x.html).join('') || '<div class="dim small">Nothing yet</div>'}</div></div>
  </div>`;
  el.classList.add('on'); $('#scrim').classList.add('on'); if (top) $('.bd', el).scrollTop = top;
  $('#closeD').onclick = closeDrawer;
  let y0 = null;
  [$('.hd', el), $('.grab', el)].forEach((h) => {
    h.ontouchstart = (e) => { y0 = e.touches[0].clientY; el.style.transition = 'none'; };
    h.ontouchmove = (e) => { const dy = e.touches[0].clientY - y0; if (y0 != null && dy > 0) el.style.transform = `translateY(${dy}px)`; };
    h.ontouchend = (e) => { const dy = e.changedTouches[0].clientY - y0; el.style.transition = ''; el.style.transform = ''; y0 = null; if (dy > 90) closeDrawer(); };
  });
  $$('[data-stage]', el).forEach((b) => (b.onclick = () => op({ op: 'stage', id, stage: b.dataset.stage }, 'Stage → ' + ST[b.dataset.stage][0])));
  $('#saveVal').onclick = () => op({ op: 'stage', id, stage: l.stage, value: $('#val').value || null }, 'Value saved');
  $$('[data-assign]', el).forEach((b) => (b.onclick = (e) => { e.preventDefault(); op({ op: 'assign', id, channel: b.dataset.assign }, 'Channel switched'); }));
  $('#addNote').onclick = () => $('#noteIn').value.trim() && op({ op: 'note', id, text: $('#noteIn').value.trim() }, 'Note added');
  $('#logIn').onclick = () => $('#noteIn').value.trim() && l.channel && op({ op: 'touch', id, channel: l.channel, dir: 'in', text: $('#noteIn').value.trim() }, 'Reply logged · agent is drafting an answer');
  if ($('#flagMe')) $('#flagMe').onclick = () => op({ op: 'handoff', id, reason: $('#noteIn').value.trim() || 'Flagged by Abu' }, 'Flagged');
  $('#dncBtn').onclick = () => confirm(`Never contact ${nm(l)} again, on any platform?`) && op({ op: 'dnc', id }, 'Suppressed on every channel');
  bindCommon(el);
}
function closeSheet() { $('#sheet').classList.remove('on'); if (!openId) $('#scrim').classList.remove('on'); }
function closeDrawer() { openId = null; $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); }

// ---------- events ----------
function bindCommon(root) {
  $$('[data-lead]', root).forEach((r) => (r.onclick = (e) => { if (e.target.closest('a,button:not([data-lead])')) return; drawer(r.dataset.lead); }));
  $$('[data-resolve]', root).forEach((b) => (b.onclick = () => op({ op: 'resolve', id: b.dataset.resolve }, 'Handed back to the agent')));
  $$('[data-accepted]', root).forEach((b) => (b.onclick = () => { b.disabled = true; b.textContent = 'Writing first message…'; op({ op: 'accepted', id: b.dataset.accepted }, 'Marked as connected'); }));
}
function bind() {
  const pg = $('#page'); bindCommon(pg);
  if ($('#seedDemo')) $('#seedDemo').onclick = () => op({ op: 'seeddemo' }, 'Demo data loaded');
  if ($('#clearDemo')) $('#clearDemo').onclick = () => confirm('Delete all demo leads, chats and briefs?') && op({ op: 'cleardemo' }, 'Demo data cleared');
  $$('[data-room]').forEach((b) => (b.onclick = () => { room = b.dataset.room; render(); }));
  $$('[data-chip]').forEach((b) => (b.onclick = () => sendChat(b.dataset.chip)));
  if ($('#composer')) { const ta = $('#msgIn'); $('#composer').onsubmit = (e) => { e.preventDefault(); const t = ta.value; ta.value = ''; sendChat(t); };
    ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#composer').requestSubmit(); } };
    ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; };
    const ms = $('#msgs'); ms.scrollTop = ms.scrollHeight; if (!sending) ta.focus();
    if (unreadN() && view === 'chat') fetch('/api/op', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'read' }) }).then(() => { D.chat.forEach((m) => m.readBy.includes('abu') || m.readBy.push('abu')); }); }
  $$('[data-tip]', pg).forEach((el) => { el.onmousemove = (e) => { const t = $('#tip'); if (!el.dataset.tip) return; t.textContent = el.dataset.tip; t.style.opacity = 1; t.style.left = Math.min(e.clientX + 14, innerWidth - 250) + 'px'; t.style.top = e.clientY + 14 + 'px'; }; el.onmouseleave = () => ($('#tip').style.opacity = 0); });
  $$('[data-tab]').forEach((b) => (b.onclick = () => { inboxTab = b.dataset.tab; render(); }));
  $$('[data-act]').forEach((b) => (b.onclick = () => { actFilter = b.dataset.act; render(); }));
  $$('[data-f]').forEach((s) => (s.onchange = () => { F[s.dataset.f] = s.value; render(); }));
  $$('[data-sort]').forEach((h) => (h.onclick = () => { F.dir = F.sort === h.dataset.sort ? -F.dir : -1; F.sort = h.dataset.sort; render(); }));
  const q = $('#q'); if (q) q.oninput = () => { F.q = q.value; clearTimeout(bind.t); bind.t = setTimeout(() => { render(); const n = $('#q'); n.focus(); n.setSelectionRange(99, 99); }, 180); };
  if ($('#addLead')) $('#addLead').onclick = () => { const co = prompt('Business or person name'); if (!co) return; const h = prompt('Email, @instagram, phone or LinkedIn URL'); const k = !h ? {} : h.includes('@') && h.includes('.') && !h.startsWith('@') ? { email: h } : h.startsWith('@') ? { instagram: h } : h.includes('linkedin') ? { linkedin: h } : { phone: h };
    op({ op: 'add', lead: { company: co, ids: k, type: k.linkedin ? 'b2b' : 'local' } }).then((r) => r && toast(r.status === 'merged' ? `Already in CRM as ${r.lead.id} — not added twice` : 'Lead added')); };
  $$('[data-draft]').forEach((c) => $$('[data-d]', c).forEach((b) => (b.onclick = () => { const id = c.dataset.draft, text = $('textarea', c).value, a = b.dataset.d, d = D.drafts.find((x) => x.id === id), l = D.byId[d.leadId];
    if (a === 'self') { const via = b.dataset.via || d.channel; copy(text); const u = link(l, via, text, d.how); if (u) open(u, '_blank');
      op({ op: 'draft', id, status: 'sent', text, via }, via === 'whatsapp' ? 'WhatsApp opened with the message. Tap send there' : SOCIAL.includes(via) || via === 'linkedin' ? `Copied. Paste it in ${CH[via][0]} and send` : 'Message copied · logged as sent'); }
    else op({ op: 'draft', id, status: a, text }, a === 'approved' ? 'Approved — agent will send it' : 'Draft rejected'); })));
  // kanban drag & drop
  $$('.kc').forEach((k) => { k.ondragstart = (e) => { e.dataTransfer.setData('text', k.dataset.lead); k.classList.add('drag'); }; k.ondragend = () => k.classList.remove('drag'); });
  $$('.col').forEach((c) => { c.ondragover = (e) => { e.preventDefault(); c.classList.add('over'); }; c.ondragleave = () => c.classList.remove('over');
    c.ondrop = (e) => { e.preventDefault(); c.classList.remove('over'); const id = e.dataTransfer.getData('text'); if (D.byId[id].stage !== c.dataset.col) op({ op: 'stage', id, stage: c.dataset.col }, `${nm(D.byId[id])} → ${ST[c.dataset.col][0]}`); }; });
}
// ---------- command palette ----------
let palIdx = 0;
function palRender() { const q = $('#palIn').value.toLowerCase().trim();
  const pages = NAV.filter(([, t]) => !q || t.toLowerCase().includes(q)).map(([k, t]) => ({ k: 'page', id: k, html: `<div class="dot" style="width:28px;height:28px;display:grid;place-items:center">${I(k)}</div><div class="grow"><div class="t">${t}</div><div class="s">Go to page</div></div>` }));
  const leads = D.live.filter((l) => q && JSON.stringify([l.name, l.company, l.city, l.ids]).toLowerCase().includes(q)).slice(0, 8).map((l) => ({ k: 'lead', id: l.id, html: `${av(l)}<div class="grow"><div class="t">${esc(nm(l))}</div><div class="s">${esc(l.city)} · ${ST[l.stage][0]}</div></div>${chan(l.channel, false)}` }));
  palRender.items = [...leads, ...pages]; palIdx = Math.min(palIdx, palRender.items.length - 1);
  $('#palRes').innerHTML = palRender.items.map((x, i) => `<div class="row ${i === palIdx ? 'on' : ''}" data-i="${i}">${x.html}</div>`).join('') || '<div class="empty">No results</div>';
  $$('#palRes .row').forEach((r) => (r.onclick = () => palGo(+r.dataset.i)));
}
function palGo(i) { const x = palRender.items[i]; if (!x) return; $('#pal').classList.remove('on'); if (x.k === 'page') location.hash = x.id; else drawer(x.id); }
function palOpen() { $('#pal').classList.add('on'); $('#palIn').value = ''; palIdx = 0; palRender(); $('#palIn').focus(); }
$('#openPal').onclick = palOpen;
$('#palIn').oninput = () => { palIdx = 0; palRender(); };
$('#pal').onclick = (e) => e.target.id === 'pal' && $('#pal').classList.remove('on');
addEventListener('keydown', (e) => {
  if (!$('#pal')) return;
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); palOpen(); }
  if (e.key === 'Escape') { $('#pal').classList.remove('on'); closeDrawer(); }
  if ($('#pal')?.classList.contains('on')) { if (e.key === 'ArrowDown') { palIdx++; palRender(); } if (e.key === 'ArrowUp') { palIdx = Math.max(0, palIdx - 1); palRender(); } if (e.key === 'Enter') palGo(palIdx); }
});
$('#scrim').onclick = () => { closeSheet(); closeDrawer(); };
$('#theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('crm-theme', t); render(); };
$('#sweep').onclick = () => op({ op: 'sweep' }).then((r) => r && toast(r.length ? r.length + ' leads updated by sweep' : 'Sweep: nothing to do'));
addEventListener('hashchange', () => { view = location.hash.slice(1) || 'overview'; closeDrawer(); render(); scrollTo(0, 0); });
load().catch(() => ($('#page').innerHTML = '<div class="card empty">Can’t reach the CRM server. Start it with <code>node server.mjs</code>.</div>'));
setInterval(() => { if (!document.hidden && $('#pal') && !$('#pal').classList.contains('on') && document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT' && !sending) load(); }, view === 'chat' ? 8000 : 15000);
