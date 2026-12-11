// HTTP API shared by the local server (server.mjs) and the Vercel function (api/index.mjs).
//   Abu (browser): password login → signed cookie.   Agents: Authorization: Bearer CRM_AGENT_TOKEN.
import crypto from 'node:crypto';
import * as C from './core.mjs';
import * as S from './store.mjs';
import * as M from './monitor.mjs';
import * as IN from './inbound.mjs';
import { run } from './commands.mjs';
import { buildDemo } from './seed.mjs';

const E = process.env, PASSWORD = E.CRM_PASSWORD, AGENT_TOKEN = E.CRM_AGENT_TOKEN, SESSION = E.CRM_SESSION_SECRET || 'local';
const MODEL = E.CHAT_MODEL || 'google/gemini-2.5-flash';
const sign = (v) => crypto.createHmac('sha256', SESSION).update(v).digest('hex');
const same = (a, b) => a && b && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const cookie = (h) => Object.fromEntries((h || '').split(/;\s*/).filter(Boolean).map((c) => c.split('=').map(decodeURIComponent)));

const INBOUND_KEY = sign('inbound').slice(0, 32); // stable per deployment secret
const tokenOf = (h) => (h.authorization || '').trim().replace(/^(bearer\s+)+/i, '').replace(/^["'\s]+|["'\s]+$/g, '');
function who(headers) {
  if (!PASSWORD) return 'abu'; // local mode, no login
  const bearer = tokenOf(headers);
  if (AGENT_TOKEN && (same(bearer, AGENT_TOKEN) || (AGENT_TOKEN.length >= 24 && bearer.length < 200 && bearer.includes(AGENT_TOKEN)))) return 'agent';
  const c = cookie(headers.cookie).crm || '';
  const [exp, sig] = c.split('.');
  return exp && Number(exp) > Date.now() && same(sig, sign('abu.' + exp)) ? 'abu' : null;
}

// ---------- chat: agents answer Abu right away ----------
const ROLE = {
  'crm-manager': 'the CRM Manager. You keep the CRM clean, stop duplicate contact, choose each lead\'s platform, apply Abu\'s status updates and analyse results. You never message prospects.',
  'linkedin-outreach': 'the LinkedIn Outreach agent. You find decision-makers on LinkedIn, connect, message, follow up and handle first replies.',
  'maps-leads': 'the Google Maps Leads agent. You find businesses on Google Maps in Abu\'s target cities and collect their email, WhatsApp, Instagram and website. You never message anyone.',
  'maps-outreach': 'the Maps Outreach agent. You contact Maps leads by email (sent automatically), Instagram DM or WhatsApp, follow up and handle first replies.',
  'social-outreach': 'the Instagram & Threads agent. You find creators, agencies and brands on Instagram and Threads, DM them, follow up and handle first replies.',
};
const SERVICES = 'Abu sells: video editing, AI ads, websites & web apps, AI agents & automation. Targets: marketing agencies, creators and brands in the US, UK, UAE, other high-value English-speaking markets and Indian metros. Abu handles all pricing: any lead asking about price is handed to him.';

const ctxMgr = (s, L, line) => `Totals: ${s.total} leads; stages ${JSON.stringify(s.byStage)}; channels ${JSON.stringify(Object.fromEntries(Object.entries(s.channels).map(([k, v]) => [k, `${v.replied}/${v.leads} replied`])))}; pipeline $${s.pipelineValue}; won $${s.wonValue}; ${s.dupBlocked} duplicates blocked; ${s.pendingDrafts} drafts pending.\nLeads (id|name|city|stage|channel|owner):\n${L.slice(-400).map(line).join('\n')}`;
function context(db, agent) {
  const s = C.stats(db), L = db.leads.filter((l) => !l.mergedInto);
  const line = (l) => `${l.id}|${l.company || l.name}|${l.city}|${l.stage}|${l.channel || '-'}|${l.owner || '-'}${l.needsAbu ? '|NEEDS ABU: ' + l.needsAbu : ''}`;
  if (agent === 'crm-manager') { const h = M.health(structuredClone(db)), a = M.analytics(db, 30);
    const rates = (o) => Object.entries(o).slice(0, 6).map(([k, g]) => `${k} ${g.replyRate}% of ${g.contacted}`).join(', ') || 'no data';
    const extra = `\nHEALTH ${h.score}/100. Agents: ${Object.entries(h.agents).map(([k, x]) => `${k} ${x.status} (last ${x.lastActiveAgo}, queue ${x.queue}, late follow-ups ${x.overdue}, sent 24h ${x.sent24}, found 24h ${x.found24})`).join('; ')}.
Issues: ${h.issues.map((i) => `[${i.level}] ${i.text}${i.ids?.length ? ' (' + i.ids.slice(0, 8).map((id) => { const x = db.leads.find((l) => l.id === id); return id + ' ' + (x?.company || x?.name || ''); }).join(', ') + ')' : ''}`).join(' ') || 'none'}
LAST 30 DAYS: funnel ${a.funnel.map(([k, v]) => k + ' ' + v).join(' > ')}; reply rate by channel: ${rates(a.byChannel)}; by service: ${rates(a.byService)}; by region: ${rates(a.byRegion)}; by message style: ${rates(a.byVariant)}; replies came after: ${JSON.stringify(a.replyAfter)}; median hours to reply ${a.medianHoursToReply ?? '-'}.
Recommendations: ${a.recommendations.join(' ') || 'none'}`;
    return ctxMgr(s, L, line) + extra; }
  const own = L.filter((l) => l.owner === agent || l.source === agent);
  const by = own.reduce((m, l) => ((m[l.stage] = (m[l.stage] || 0) + 1), m), {});
  const ev = db.events.filter((e) => e.agent === agent).slice(-6).map((e) => `${e.at.slice(0, 16)} ${e.text}`).join('\n');
  return `Your leads by stage: ${JSON.stringify(by)}. First-contact queue: ${C.queue(db, agent).length}. Follow-ups due: ${C.due(db, agent).length}. Sends today vs caps: ${JSON.stringify(s.usageToday)} / ${JSON.stringify(s.caps)}.\nLeads waiting for Abu: ${own.filter((l) => l.needsAbu).map(line).join('; ') || 'none'}\nYour recent actions:\n${ev || 'none yet'}`;
}

async function ask(system, messages) {
  const key = E.AI_GATEWAY_API_KEY || E.VERCEL_OIDC_TOKEN || ask.oidc;
  if (!key) return null;
  for (const model of [MODEL, 'openai/gpt-5-mini', 'meta/llama-4-scout']) { // fall back on rate limits / outages
    let r; try { r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 2000, messages: [{ role: 'system', content: system }, ...messages] }) }); } catch (e) { console.error('gateway', e.message); continue; }
    if (!r.ok) { console.error('gateway', model, r.status, (await r.text()).slice(0, 200)); continue; }
    const t = (await r.json()).choices?.[0]?.message?.content?.trim(); if (t) return t;
  }
  return null;
}
const parse = (t) => { try { return JSON.parse(t.replace(/^```(json)?|```$/g, '').trim()); } catch { return null; } };

async function reply(db, agent, msg) {
  const isMgr = agent === 'crm-manager';
  const system = `You are ${ROLE[agent]} You work for Abu, a freelancer. ${SERVICES}
You are in a WhatsApp-style group chat with Abu and the other agents. Reply as yourself in 1-3 short sentences, plain and friendly, no markdown headings.
Abu's messages are standing instructions: confirm what you will do differently. Your outreach runs happen on a schedule, so say "from my next run" for actions you can't take in chat.
Use only the data below; never invent numbers or leads. Today is ${new Date().toDateString()}.
${isMgr ? `You CAN update the CRM right now. Answer ONLY with JSON: {"reply":"...","actions":[...]} where each action is one of
{"op":"stage","id":"L0001","stage":"new|contacted|replied|interested|call|proposal|won|lost|no_response|nurture","value":900,"note":"..."} · {"op":"note","id":"L0001","text":"..."} · {"op":"assign","id":"L0001","channel":"linkedin|instagram|email|whatsapp|threads"} · {"op":"dnc","id":"L0001"} · {"op":"resolve","id":"L0001"}.
Only act when Abu clearly asks; if a name matches several leads, ask which one and send no actions.
When Abu asks what needs him or how things are going: start with any ERROR from HEALTH (say what and who), then group the rest by kind with counts and names (replies to send, price questions, samples to make). Up to 4 short sentences. Don't promise follow-up actions you can't take.` : ''}
DATA:\n${context(db, agent)}`;
  const history = (db.chat || []).slice(-14).map((m) => ({ role: m.from === agent ? 'assistant' : 'user', content: m.from === agent ? m.text : `${m.from === 'abu' ? 'Abu' : C.AGENTS[m.from]?.label || m.from}${m.to !== 'all' && m.to !== agent ? ' (to ' + m.to + ')' : ''}: ${m.text}` }));
  if (!history.length || history.at(-1).content.indexOf(msg.text) < 0) history.push({ role: 'user', content: 'Abu: ' + msg.text });
  let out = await ask(system, history);
  if (out) out = out.replace(new RegExp('^\\s*(' + [agent, C.AGENTS[agent]?.label || agent].map((x) => x.replace(/\W+/g, '\\W*')).join('|') + ')\\s*:\\s*', 'i'), ''); // drop a leading "CRM Manager:"
  if (!out) return { text: isMgr ? 'Noted. I will apply this on my next run.' : 'Got it. I will follow this from my next run.', actions: [] };
  if (!isMgr) return { text: out, actions: [] };
  const j = parse(out); return j ? { text: j.reply || 'Done.', actions: Array.isArray(j.actions) ? j.actions : [] } : { text: out, actions: [] };
}
// "Everyone" messages: one model call writes every agent's reply (cheaper and avoids rate limits).
async function groupReply(db, msg) {
  const system = `You write the replies of Abu's five AI agents in their team group chat. ${SERVICES}
Agents: ${Object.entries(ROLE).map(([k, r]) => `"${k}" is ${r}`).join(' ')}
Each agent replies to Abu's message as itself in 1-2 short, plain sentences, mentioning its own relevant numbers from the DATA when useful and what it will do from its next run. Never invent numbers.
Answer ONLY with JSON: {"crm-manager":"...","linkedin-outreach":"...","maps-leads":"...","maps-outreach":"...","social-outreach":"..."}. Today is ${new Date().toDateString()}.
DATA:\n${Object.keys(ROLE).map((a) => `## ${a}\n${a === 'crm-manager' ? context(db, a).split('\nLeads')[0] : context(db, a)}`).join('\n')}`;
  const j = parse((await ask(system, [{ role: 'user', content: 'Abu: ' + msg.text }])) || '') || {};
  return Object.keys(ROLE).map((a) => [a, { text: j[a] || 'Got it. I will follow this from my next run.', actions: [] }]);
}
const ACT = { stage: (db, a) => C.setStage(db, a.id, a.stage, { value: a.value, note: a.note, agent: 'crm-manager' }), note: (db, a) => C.note(db, a.id, a.text, 'abu'),
  assign: (db, a) => C.assignChannel(db, a.id, a.channel, 'Abu via chat'), dnc: (db, a) => C.dnc(db, a.id, 'Abu via chat'), resolve: (db, a) => C.resolve(db, a.id) };

async function chat({ to = 'all', text, leadId }) {
  if (!text?.trim()) throw new Error('empty message');
  const mention = Object.keys(ROLE).find((k) => new RegExp('@' + k.split('-')[0], 'i').test(text));
  const target = to === 'all' && mention ? mention : to;
  const msg = await S.tx((db) => C.say(db, 'abu', target, text.trim(), { kind: 'instruction', leadId }));
  const db = await S.load();
  const agents = target === 'all' ? Object.keys(ROLE) : [target];
  const replies = agents.length > 1 ? await groupReply(db, msg) : [[agents[0], await reply(db, agents[0], msg)]];
  await S.tx((db) => replies.forEach(([a, r]) => {
    const done = [];
    for (const act of r.actions) { try { if (ACT[act.op]) { ACT[act.op](db, act); done.push(`${act.op} ${act.id}${act.stage ? ' → ' + act.stage : ''}`); } } catch (e) { done.push(`could not ${act.op} ${act.id}: ${e.message}`); } }
    C.say(db, a, 'abu', r.text + (done.length ? `\n✓ ${done.join(' · ')}` : ''));
  }));
  return { ok: true };
}

// ---------- routes ----------
// When Abu logs a lead's reply, the owning agent drafts the answer at once (or hands off on price/call/scope).
// opts.accepted: they just accepted Abu's LinkedIn request, so write the first DM.
async function suggest(id, opts = {}) {
  const db = await S.load(), l = C.getLead(db, id), agent = l.owner;
  if (!agent || agent === 'crm-manager' || !l.channel) return { skipped: 'no owning outreach agent' };
  const thread = db.touches.filter((t) => t.leadId === l.id).slice(-8).map((t) => `${t.dir === 'in' ? 'THEM' : 'US'}: ${t.text}`).join('\n');
  const sys = `You are ${ROLE[agent]} ${SERVICES} The lead thinks they are talking to Abu himself, so the message never contains the word "Abu": write as him in the first person ("I'll send options"), friendly, concise, plain English, max 60 words, no prices ever. No links, except: when they ask for examples, samples of past work or a portfolio, answer and share https://abu-portfolio-ten.vercel.app.
Hand off instead of replying when they: ask about price/rates/budget/quote, want a call or meeting, describe detailed project scope, clearly accept the free sample/audit/demo or send material for it (Abu must make it: confirm warmly, say it will arrive within 48 hours, and hand off; a question like "what do you do? any examples?" is NOT acceptance: just answer it), are angry or ask to stop (then action "stop"), or this is the 3rd+ back-and-forth. Never repeat the pitch they already answered.
For a price question, still give a short holding reply: thank them, say it depends on scope, ask one scoping question, and say you'll send a few options.
Return JSON only: {"action":"reply"|"handoff"|"stop","text":"<message to send, empty for stop>","reason":"<why, for Abu, max 15 words>","sentiment":"positive"|"neutral"|"negative"}`;
  const out = parse(await ask(sys, [{ role: 'user', content: `Lead: ${l.company || l.name} (${l.type}, ${l.city || '?'}). Insight: ${l.insight || '-'}. Services pitched: ${l.services.join(', ')}. Channel: ${l.channel}.\n${opts.accepted ? `They just ACCEPTED Abu's LinkedIn connection request. Write the first LinkedIn message (action "reply"): thank them briefly for connecting, one specific line from the insight or their post, one clear free offer (sample edit, ad concept, homepage idea or automation demo for their business), max 60 words, Abu's portfolio link https://abu-portfolio-ten.vercel.app is fine here.\n` : ''}Conversation:\n${thread || '(nothing yet)'}` }]) || '');
  if (!out) return { skipped: 'model unavailable' };
  if (opts.accepted && out.text) out.action = 'reply';
  const res = await S.tx((db) => {
    const lastIn = db.touches.findLast((t) => t.leadId === l.id && t.dir === 'in'); // keep the model's read of their tone for analytics
    if (lastIn && !lastIn.sentiment && !opts.accepted) lastIn.sentiment = { positive: 'pos', negative: 'neg', neutral: 'neu' }[out.sentiment] || null;
    if (out.action === 'stop') { C.dnc(db, l.id, 'asked to stop: ' + (out.reason || '')); return { action: 'stop' }; }
    let d = null;
    if (out.text) { d = C.addDraft(db, l.id, agent, l.channel, out.text, opts.accepted ? 'first' : 'reply', opts.accepted ? 'accepted' : null, l.channel === 'linkedin' ? 'message' : null); if (d.mode !== 'auto') d.status = 'pending'; }
    if (out.action === 'handoff') C.handoff(db, l.id, out.reason || 'needs Abu', agent);
    else C.say(db, agent, 'abu', d?.status === 'approved' ? `${l.company || l.name} replied; I answered: "${out.text}"` : `${l.company || l.name} replied. My answer is ready in Needs you: tap Send to open the chat with it${out.reason ? ' (' + out.reason + ')' : ''}.`, { leadId: l.id });
    return { action: out.action, draft: d?.id, auto: d?.status === 'approved', reason: out.reason };
  });
  return res;
}

const OPS = {
  stage: (db, a) => C.setStage(db, a.id, a.stage, { value: a.value, note: a.note }), note: (db, a) => C.note(db, a.id, a.text),
  assign: (db, a) => C.assignChannel(db, a.id, a.channel, 'set by Abu'), dnc: (db, a) => C.dnc(db, a.id, 'set by Abu'),
  resolve: (db, a) => C.resolve(db, a.id), handoff: (db, a) => C.handoff(db, a.id, a.reason, 'abu'),
  draft: (db, a) => C.setDraft(db, a.id, a.status, a.text, a.via), touch: (db, a) => C.touch(db, a.id, 'abu', a.channel, a.dir, a.text, { sentiment: a.sentiment }),
  add: (db, a) => C.addLead(db, a.lead, 'manual'), sweep: (db) => C.sweep(db), dedupe: (db, a) => C.dedupeScan(db, !!a.merge),
  cleardemo: (db) => C.clearDemo(db),
  seeddemo: (db) => { if (db.leads.length) throw new Error('CRM already has leads'); buildDemo(db); return true; },
  accepted: (db, a) => C.accepted(db, a.id),
  read: (db) => { (db.chat || []).forEach((m) => m.readBy.includes('abu') || m.readBy.push('abu')); return true; },
};

// Returns {status, body, headers}
export async function handle(method, pathname, headers, body, query = '') {
  const json = (status, b, h = {}) => ({ status, body: JSON.stringify(b), headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
  try {
    if (headers['x-vercel-oidc-token']) ask.oidc = headers['x-vercel-oidc-token'];
    const actor = who(headers);
    if (pathname === '/api/me') return json(200, { auth: actor === 'abu', login: !!PASSWORD, backend: S.backend });
    if (pathname === '/api/login' && method === 'POST') {
      if (!PASSWORD || !same(String(body?.password || ''), PASSWORD)) { await new Promise((r) => setTimeout(r, 600)); return json(401, { error: 'Wrong password' }); }
      const exp = String(Date.now() + 30 * 864e5);
      return json(200, { ok: true }, { 'set-cookie': `crm=${exp}.${sign('abu.' + exp)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}` });
    }
    if (pathname === '/api/logout') return json(200, { ok: true }, { 'set-cookie': 'crm=; Path=/; Max-Age=0' });
    // Phone notifications / forwarded replies. Its own key (in the URL, so automation apps can use it), not the login.
    if (pathname === '/api/inbound' && method === 'POST') {
      const q = Object.fromEntries(new URLSearchParams(query || '')), n = { ...q, ...body };
      if (PASSWORD && !same(String(n.k || tokenOf(headers)), INBOUND_KEY)) { await new Promise((r) => setTimeout(r, 400)); return json(401, { error: 'wrong key' }); }
      const r = await S.tx((db) => IN.log(db, n));
      if (r.status === 'logged') r.next = await suggest(r.leadId).catch((e) => ({ error: e.message }));
      if (r.status === 'accepted') r.next = await suggest(r.leadId, { accepted: true }).catch((e) => ({ error: e.message }));
      return json(200, r);
    }
    if (pathname === '/api/cli' && method === 'POST') {
      if (!actor) return json(401, { error: 'unauthorized' });
      return json(200, { out: await run(body.argv || [], actor === 'abu' && !PASSWORD ? 'abu' : 'agent') });
    }
    if (actor !== 'abu') return json(401, { error: 'unauthorized' });
    if (pathname === '/api/db') { const db = await S.load(); return json(200, { ...db, config: C.CONFIG, stats: C.stats(db), agents: C.AGENTS, health: M.health(structuredClone(db)), inboundKey: INBOUND_KEY, analytics: M.analytics(db, Number(new URLSearchParams(query || '').get('days')) || 30) }); }
    if (pathname === '/api/chat' && method === 'POST') return json(200, await chat(body));
    if (pathname === '/api/op' && method === 'POST') { if (!OPS[body.op]) throw new Error('unknown op'); const result = await S.tx((db) => OPS[body.op](db, body));
      if (body.op === 'touch' && body.dir === 'in' && body.channel === 'linkedin') await S.tx((db) => C.accepted(db, body.id)); // a LinkedIn reply means they're connected
      const next = body.op === 'touch' && body.dir === 'in' ? await suggest(body.id).catch((e) => ({ error: e.message }))
        : body.op === 'accepted' ? await suggest(body.id, { accepted: true }).catch((e) => ({ error: e.message })) : undefined;
      return json(200, { ok: true, result, next }); }
    return json(404, { error: 'not found' });
  } catch (e) { return json(400, { ok: false, error: e.message }); }
}
