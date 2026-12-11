// HTTP API shared by the local server (server.mjs) and the Vercel function (api/index.mjs).
//   Abu (browser): password login → signed cookie.   Agents: Authorization: Bearer CRM_AGENT_TOKEN.
import crypto from 'node:crypto';
import * as C from './core.mjs';
import * as S from './store.mjs';
import { run } from './commands.mjs';
import { buildDemo } from './seed.mjs';
import * as U from './unipile.mjs';
import CONFIG from '../config.json' with { type: 'json' };

const E = process.env, PASSWORD = E.CRM_PASSWORD, AGENT_TOKEN = E.CRM_AGENT_TOKEN, SESSION = E.CRM_SESSION_SECRET || 'local';
const MODEL = E.CHAT_MODEL || 'google/gemini-2.5-flash';
const sign = (v) => crypto.createHmac('sha256', SESSION).update(v).digest('hex');
const same = (a, b) => a && b && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const cookie = (h) => Object.fromEntries((h || '').split(/;\s*/).filter(Boolean).map((c) => c.split('=').map(decodeURIComponent)));

const tokenOf = (h) => (h.authorization || '').trim().replace(/^(bearer\s+)+/i, '').replace(/^["'\s]+|["'\s]+$/g, '');
const fp = (v) => v ? crypto.createHash('sha256').update(v).digest('hex').slice(0, 8) : 'none';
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

function context(db, agent) {
  const s = C.stats(db), L = db.leads.filter((l) => !l.mergedInto);
  const line = (l) => `${l.id}|${l.company || l.name}|${l.city}|${l.stage}|${l.channel || '-'}|${l.owner || '-'}${l.needsAbu ? '|NEEDS ABU: ' + l.needsAbu : ''}`;
  if (agent === 'crm-manager') return `Totals: ${s.total} leads; stages ${JSON.stringify(s.byStage)}; channels ${JSON.stringify(Object.fromEntries(Object.entries(s.channels).map(([k, v]) => [k, `${v.replied}/${v.leads} replied`])))}; pipeline $${s.pipelineValue}; won $${s.wonValue}; ${s.dupBlocked} duplicates blocked; ${s.pendingDrafts} drafts pending.\nLeads (id|name|city|stage|channel|owner):\n${L.slice(-400).map(line).join('\n')}`;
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
Only act when Abu clearly asks; if a name matches several leads, ask which one and send no actions.` : ''}
DATA:\n${context(db, agent)}`;
  const history = (db.chat || []).slice(-14).map((m) => ({ role: m.from === agent ? 'assistant' : 'user', content: m.from === agent ? m.text : `${m.from === 'abu' ? 'Abu' : C.AGENTS[m.from]?.label || m.from}${m.to !== 'all' && m.to !== agent ? ' (to ' + m.to + ')' : ''}: ${m.text}` }));
  if (!history.length || history.at(-1).content.indexOf(msg.text) < 0) history.push({ role: 'user', content: 'Abu: ' + msg.text });
  let out = await ask(system, history);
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
async function suggest(id) {
  const db = await S.load(), l = C.getLead(db, id), agent = l.owner;
  if (!agent || agent === 'crm-manager' || !l.channel) return { skipped: 'no owning outreach agent' };
  const thread = db.touches.filter((t) => t.leadId === l.id).slice(-8).map((t) => `${t.dir === 'in' ? 'THEM' : 'US'}: ${t.text}`).join('\n');
  const sys = `You are ${ROLE[agent]} ${SERVICES} You write as Abu (first person, friendly, concise, plain English, max 60 words, no links unless they asked, no prices ever).
Hand off instead of replying when they: ask about price/rates/budget/quote, want a call or meeting, describe detailed project scope, accept a free sample/audit/demo (Abu must make it: confirm warmly, say it will arrive within 48 hours, and hand off), are angry or ask to stop (then action "stop"), or this is the 3rd+ back-and-forth. Never repeat the pitch they already answered.
For a price question, still give a short holding reply: thank them, say it depends on scope, ask one scoping question, and say Abu will send options.
Return JSON only: {"action":"reply"|"handoff"|"stop","text":"<message to send, empty for stop>","reason":"<why, for Abu, max 15 words>","sentiment":"positive"|"neutral"|"negative"}`;
  const out = parse(await ask(sys, [{ role: 'user', content: `Lead: ${l.company || l.name} (${l.type}, ${l.city || '?'}). Insight: ${l.insight || '-'}. Services pitched: ${l.services.join(', ')}. Channel: ${l.channel}.\nConversation:\n${thread}` }]) || '');
  if (!out) return { skipped: 'model unavailable' };
  const res = await S.tx((db) => {
    if (out.action === 'stop') { C.dnc(db, l.id, 'asked to stop: ' + (out.reason || '')); return { action: 'stop' }; }
    let d = null;
    if (out.text) { d = C.addDraft(db, l.id, agent, l.channel, out.text, 'reply'); if (d.mode !== 'auto') d.status = 'pending'; }
    if (out.action === 'handoff') C.handoff(db, l.id, out.reason || 'needs Abu', agent);
    else C.say(db, agent, 'abu', d?.status === 'approved' ? `${l.company || l.name} replied; I answered: "${out.text}"` : `${l.company || l.name} replied. I drafted an answer for you to check in Needs you${out.reason ? ' (' + out.reason + ')' : ''}.`, { leadId: l.id });
    return { action: out.action, draft: d?.id, auto: d?.status === 'approved', reason: out.reason };
  });
  if (res.auto && res.draft && l.channel === 'instagram') res.sent = await sendDraft(res.draft);
  return res;
}

// ---------- Instagram sending through Unipile ----------
async function sendDraft(did) {
  const got = await S.tx((db) => { const d = db.drafts.find((x) => x.id === did); if (!d || d.status !== 'approved' || d.channel !== 'instagram') return null;
    d.status = 'sending'; d.tries = (d.tries || 0) + 1; return { d: { ...d }, l: JSON.parse(JSON.stringify(C.getLead(db, d.leadId))) }; });
  if (!got) return null;
  try {
    const r = await U.sendInstagram(got.l, got.d.text);
    return await S.tx((db) => { const l = C.getLead(db, got.d.leadId); if (r.chatId) l.ids.igChat = r.chatId; if (r.pid) l.ids.igPid = r.pid;
      const d = C.setDraft(db, did, 'sent'); d.msgId = r.messageId; return { sent: did, lead: l.id }; });
  } catch (e) {
    await S.tx((db) => { const d = db.drafts.find((x) => x.id === did); const dead = d.tries >= 3 || [400, 403, 404, 422].includes(e.status); d.status = dead ? 'failed' : 'approved'; d.error = e.message;
      if (dead) { const l = C.getLead(db, d.leadId); C.say(db, d.agent, 'abu', `I couldn't DM ${l.company || l.name} on Instagram (${e.message}). Draft ${d.id} is parked; send it yourself or ask me to retry.`, { kind: 'alert', leadId: l.id }); } });
    return { error: e.message };
  }
}
const localHour = () => Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: CONFIG.owner.timezone || 'Asia/Kolkata' }).format(new Date()));
// Sends at most `max` approved Instagram drafts: replies any time; first messages and follow-ups only inside the send window and under the daily cap.
async function dispatch({ max = 1 } = {}) {
  if (!U.ready()) return { skipped: 'Instagram not connected (UNIPILE_DSN / UNIPILE_API_KEY missing)' };
  const db = await S.load(), [a, b] = CONFIG.sendWindowLocal, inWindow = E.SEND_WINDOW_OFF === '1' || (localHour() >= a && localHour() < b);
  let left = (CONFIG.dailyCaps.instagram || 15) - C.usage(db).instagram;
  const ok = db.drafts.filter((d) => d.channel === 'instagram' && d.status === 'approved').filter((d) => { const l = db.leads.find((x) => x.id === d.leadId);
    return l && !l.dnc && !l.demo && !l.mergedInto && (d.kind === 'reply' || (inWindow && !l.needsAbu)); })
    .sort((x, y) => (x.kind === 'reply' ? 0 : 1) - (y.kind === 'reply' ? 0 : 1) || x.at.localeCompare(y.at));
  const out = [];
  for (const d of ok) { if (out.length >= max) break; if (d.kind !== 'reply' && left <= 0) continue; const r = await sendDraft(d.id); out.push(r); if (r?.sent && d.kind !== 'reply') left--; }
  return { sent: out.filter((r) => r?.sent).length, errors: out.filter((r) => r?.error).map((r) => r.error), waiting: ok.length - out.length, inWindow, capLeft: left };
}
const HOOK_KEY = () => crypto.createHmac('sha256', SESSION).update('unipile-hook').digest('hex').slice(0, 32);
// Unipile calls this for every Instagram message, received or sent from Abu's phone.
async function hook(p) {
  const m = U.parseHook(p);
  if (m.accountType && m.accountType !== 'INSTAGRAM') return { ignored: 'not instagram' };
  if (!m.text && !m.chatId) return { ignored: 'empty' };
  const handle = (m.fromUrl.match(/instagram\.com\/([^/?#]+)/) || [])[1];
  const res = await S.tx((db) => {
    const L = db.leads.filter((l) => !l.mergedInto);
    const l = L.find((x) => m.chatId && x.ids.igChat === m.chatId) || L.find((x) => m.fromPid && x.ids.igPid === m.fromPid) || (handle && L.find((x) => C.norm.handle(x.ids.instagram || '') === C.norm.handle(handle)));
    if (!l) return { ignored: 'not a lead' };
    if (m.chatId && !l.ids.igChat) l.ids.igChat = m.chatId;
    if (m.fromSelf) { if (db.drafts.some((d) => d.msgId && d.msgId === m.messageId) || db.touches.some((t) => t.leadId === l.id && t.dir === 'out' && t.text === m.text && Date.now() - Date.parse(t.at) < 600e3)) return { ignored: 'our own send' };
      C.touch(db, l.id, 'abu', 'instagram', 'out', m.text); return { logged: 'abu wrote', lead: l.id }; }
    if (!m.fromSelf && m.fromPid && !l.ids.igPid) l.ids.igPid = m.fromPid;
    C.touch(db, l.id, l.owner || 'abu', 'instagram', 'in', m.text);
    if (l.needsAbu) { C.say(db, l.owner || 'crm-manager', 'abu', `${l.company || l.name} wrote again: "${m.text.slice(0, 200)}" (waiting for you: ${l.needsAbu})`, { kind: 'alert', leadId: l.id }); return { lead: l.id, waitingForAbu: true }; }
    return { lead: l.id, answer: true };
  });
  if (res.answer) res.next = await suggest(res.lead);
  return res;
}

const NET_OPS = new Set(['instagram', 'dispatch']); // these call Unipile, so they run outside the CRM transaction
const OPS = {
  stage: (db, a) => C.setStage(db, a.id, a.stage, { value: a.value, note: a.note }), note: (db, a) => C.note(db, a.id, a.text),
  assign: (db, a) => C.assignChannel(db, a.id, a.channel, 'set by Abu'), dnc: (db, a) => C.dnc(db, a.id, 'set by Abu'),
  resolve: (db, a) => C.resolve(db, a.id), handoff: (db, a) => C.handoff(db, a.id, a.reason, 'abu'),
  draft: (db, a) => C.setDraft(db, a.id, a.status, a.text), touch: (db, a) => C.touch(db, a.id, 'abu', a.channel, a.dir, a.text, { sentiment: a.sentiment }),
  add: (db, a) => C.addLead(db, a.lead, 'manual'), sweep: (db) => C.sweep(db), dedupe: (db, a) => C.dedupeScan(db, !!a.merge),
  cleardemo: (db) => C.clearDemo(db),
  seeddemo: (db) => { if (db.leads.length) throw new Error('CRM already has leads'); buildDemo(db); return true; },
  instagram: async () => {
    if (!U.ready()) return { connected: false, help: 'Add UNIPILE_DSN and UNIPILE_API_KEY in Vercel, then redeploy.' };
    const accts = await U.accounts(), url = `https://${E.PUBLIC_HOST || 'abu-outreach-crm.vercel.app'}/api/hooks/unipile?k=${HOOK_KEY()}`;
    const ig = accts.find((x) => (x.type || '').toUpperCase() === 'INSTAGRAM'); if (ig) await U.registerWebhook(url);
    return { connected: !!ig, account: ig ? { name: ig.name, status: ig.status } : null, webhook: !!ig, others: accts.filter((x) => x !== ig).map((x) => x.type) };
  },
  dispatch: async () => dispatch({ max: 1 }),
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
    if (pathname === '/api/hooks/unipile' && method === 'POST') {
      if (!same(new URLSearchParams(query || '').get('k') || '', HOOK_KEY())) return json(401, { error: 'bad hook key' });
      return json(200, await hook(body || {}));
    }
    if (pathname === '/api/dispatch' && method === 'POST') { if (!actor) return json(401, { error: 'unauthorized' }); return json(200, await dispatch({ max: Math.min(Number(body?.max) || 1, 5) })); }
    if (pathname === '/api/cli' && method === 'POST') {
      if (!actor) return json(401, { error: 'unauthorized', got: fp(tokenOf(headers)), len: tokenOf(headers).length, want: AGENT_TOKEN ? fp(AGENT_TOKEN) : 'unset' });
      return json(200, { out: await run(body.argv || [], actor === 'abu' && !PASSWORD ? 'abu' : 'agent') });
    }
    if (actor !== 'abu') return json(401, { error: 'unauthorized' });
    if (pathname === '/api/db') { const db = await S.load(); return json(200, { ...db, config: C.CONFIG, stats: C.stats(db), agents: C.AGENTS }); }
    if (pathname === '/api/chat' && method === 'POST') return json(200, await chat(body));
    if (pathname === '/api/op' && method === 'POST') { if (!OPS[body.op]) throw new Error('unknown op'); const result = NET_OPS.has(body.op) ? await OPS[body.op](body) : await S.tx((db) => OPS[body.op](db, body));
      const next = body.op === 'touch' && body.dir === 'in' ? await suggest(body.id).catch((e) => ({ error: e.message })) : undefined;
      return json(200, { ok: true, result, next }); }
    return json(404, { error: 'not found' });
  } catch (e) { return json(400, { ok: false, error: e.message }); }
}
