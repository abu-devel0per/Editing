// Outreach CRM core: storage, identity resolution (dedup), channel arbitration,
// caps, cadence, drafts and stats. Shared by the CLI (crm.mjs) and the server.
// Pure functions over a db object; storage lives in store.mjs.
import CONFIG from '../config.json' with { type: 'json' };
export { CONFIG };

export const CHANNELS = ['linkedin', 'instagram', 'email', 'whatsapp', 'threads'];
export const SERVICES = ['editing', 'ai-ads', 'websites', 'automation'];
export const STAGES = ['new', 'contacted', 'replied', 'interested', 'call', 'proposal', 'won', 'lost', 'no_response', 'nurture'];
export const AGENTS = {
  'crm-manager': { label: 'CRM Manager', channels: CHANNELS },
  'linkedin-outreach': { label: 'LinkedIn Outreach', channels: ['linkedin'] },
  'maps-leads': { label: 'Google Maps Leads', channels: [] },
  'maps-outreach': { label: 'Gmail Outreach', channels: ['email'] },
  'social-outreach': { label: 'Instagram, Threads & WhatsApp', channels: ['instagram', 'threads', 'whatsapp'] },
};
// Instagram, Threads and WhatsApp are sent by Abu by hand: one shared daily target and cap (dailyCaps.handsend).
export const HANDSEND = ['instagram', 'threads', 'whatsapp'];
const META = ['instagram', 'threads'];
const family = (c) => META.includes(c) ? 'meta' : c;
const FREE_MAIL = /^(gmail|yahoo|hotmail|outlook|icloud|live|aol|proton|protonmail|zoho|gmx|yandex|rediffmail)\./;
const DAY = 864e5;
const now = () => new Date().toISOString();
const today = () => new Date().toISOString().slice(0, 10);

export const empty = () => ({ seq: { L: 0, T: 0, D: 0, E: 0, R: 0, M: 0 }, leads: [], touches: [], drafts: [], events: [], reports: [], chat: [] });
const nextId = (db, k) => k + String(++db.seq[k]).padStart(4, '0');
function event(db, kind, leadId, agent, text) {
  db.events.push({ id: nextId(db, 'E'), at: now(), kind, leadId, agent, text });
  if (db.events.length > 3000) db.events.splice(0, db.events.length - 3000);
}

// ---------- identity normalization ----------
const host = (u) => { try { return new URL(/^https?:/.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
export const norm = {
  email: (v) => String(v || '').trim().toLowerCase(),
  phone: (v) => String(v || '').replace(/[^\d]/g, '').replace(/^00/, ''),
  handle: (v) => String(v || '').trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?(instagram|threads)\.(com|net)\/@?/, '').replace(/^@/, '').replace(/[/?#].*$/, ''),
  linkedin: (v) => { const m = String(v || '').toLowerCase().match(/linkedin\.com\/(in|company)\/([^/?#]+)/); return m ? m[1] + '/' + decodeURIComponent(m[2]) : String(v || '').toLowerCase().trim(); },
  website: (v) => host(v),
  company: (v) => String(v || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/\b(the|llc|ltd|limited|inc|pvt|private|co|company|studio|studios|group|fz|fze|llp)\b/g, '').replace(/[^a-z0-9]/g, ''),
};
// Every key that identifies a lead. Two leads sharing any key are the same business.
export function keysOf(l) {
  const id = l.ids || {}, k = [];
  if (id.email) { const e = norm.email(id.email); k.push('email:' + e); const d = e.split('@')[1]; if (d && !FREE_MAIL.test(d)) k.push('domain:' + d); }
  if (id.phone && norm.phone(id.phone).length >= 8) k.push('phone:' + norm.phone(id.phone).slice(-10));
  if (id.instagram) k.push('ig:' + norm.handle(id.instagram));
  if (id.threads) k.push('ig:' + norm.handle(id.threads)); // Threads handles are Instagram handles
  if (id.linkedin) k.push('li:' + norm.linkedin(id.linkedin));
  if (id.website) { const h = norm.website(id.website); if (h && !/(instagram|facebook|linktr|wa\.me|google|business\.site)/.test(h)) k.push('domain:' + h); }
  if (id.mapsPlaceId) k.push('place:' + id.mapsPlaceId);
  if (l.company && l.city) k.push('co:' + norm.company(l.company) + '@' + norm.company(l.city));
  return [...new Set(k)];
}
export function findMatch(db, cand) {
  const ck = new Set(keysOf(cand));
  const sup = (db.suppress || []).find((k) => ck.has(k));
  if (sup) return { suppressed: sup };
  for (const l of db.leads) { if (l.mergedInto) continue; const hit = keysOf(l).find((k) => ck.has(k)); if (hit) return { lead: l, on: hit.split(':')[0] }; }
  return null;
}

// ---------- channel arbitration ----------
// One owner per channel: LinkedIn agent → LinkedIn, Gmail agent → email, Instagram/Threads/WhatsApp agent → the hand-send apps.
export const ownerFor = (ch) => ch === 'linkedin' ? 'linkedin-outreach' : ch === 'email' ? 'maps-outreach' : 'social-outreach';
const hasId = (l, ch) => { const i = l.ids || {}; return ch === 'whatsapp' ? !!(i.phone && i.whatsapp !== false) : !!i[ch]; };
export function replyRates(db) {
  const r = {};
  for (const l of db.leads) for (const ch of l.channelsTried || []) {
    const k = (l.type || 'local') + '|' + ch; r[k] ||= { sent: 0, replied: 0 }; r[k].sent++;
    if (l.repliedOn === ch) r[k].replied++;
  }
  return r;
}
// Answer where they asked: someone found through their own post on Threads, Instagram or LinkedIn is contacted there first.
const ASKED_ON = [[/threads\.(net|com)\//i, 'threads'], [/instagram\.com\//i, 'instagram'], [/linkedin\.com\//i, 'linkedin']];
export function suggestChannel(db, lead) {
  const pri = CONFIG.channelPriority[lead.type || 'local'] || CHANNELS;
  const tried = new Set((lead.channelsTried || []).flatMap((c) => META.includes(c) ? META : [c])); // Instagram and Threads are one account
  const rates = replyRates(db), { minSends, swapIfBetterBy } = CONFIG.learnFromReplies;
  const scored = pri.filter((c) => hasId(lead, c) && !tried.has(c)).map((c, i) => {
    const r = rates[(lead.type || 'local') + '|' + c];
    const learned = r && r.sent >= minSends ? r.replied / r.sent : null;
    return { c, s: (pri.length - i) * swapIfBetterBy + (learned ?? 0) };
  }).sort((a, b) => b.s - a.s);
  const asked = ASKED_ON.find(([re]) => re.test(lead.signal || ''))?.[1];
  if (asked && scored.some((x) => x.c === asked)) return asked;
  return scored[0]?.c || null;
}
function assign(db, lead, ch, why) {
  lead.channel = ch; lead.owner = ch ? ownerFor(ch, lead) : null;
  event(db, 'assign', lead.id, 'crm-manager', ch ? `→ ${ch} (${lead.owner}) · ${why}` : `no reachable channel · ${why}`);
}

// ---------- leads ----------
// Drops empty values and email addresses that can't be real (page-code junk, placeholders, image names).
const BAD_EMAIL = /(mhtml|blink|sentry|wixpress|example\.|yourname|@mysite\.|@yoursite|@yourdomain|@domain\.com|@company\.com|@website\.com|noreply|no-reply|\.(png|jpe?g|gif|svg|webp)$)/i;
const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => v !== '' && v != null
  && !(k === 'email' && (typeof v !== 'string' || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v) || BAD_EMAIL.test(v)))));
export function addLead(db, input, agent = 'manual') {
  const cand = { ...input, ids: clean(input.ids) };
  const m = findMatch(db, cand);
  if (m?.suppressed) return { status: 'suppressed', on: m.suppressed };
  if (m) {
    const l = m.lead, added = Object.keys(cand.ids).filter((k) => !l.ids[k]);
    l.ids = { ...cand.ids, ...l.ids };
    l.services = [...new Set([...(l.services || []), ...(cand.services || [])])];
    l.sources = [...new Set([...(l.sources || [l.source]), agent])];
    if (cand.notes) l.notes = (l.notes ? l.notes + '\n' : '') + `[${agent}] ${cand.notes}`;
    l.updatedAt = now();
    if (agent !== l.source) l.dupHits = (l.dupHits || 0) + 1;
    event(db, 'dedup', l.id, agent, `duplicate blocked (matched ${m.on})${added.length ? ', added ' + added.join('/') : ''}; stays with ${l.owner || 'unassigned'}`);
    if (!l.channel && l.stage === 'new') assign(db, l, suggestChannel(db, l), 'new identity after merge');
    return { status: 'merged', lead: l, on: m.on, added };
  }
  const l = {
    id: nextId(db, 'L'), name: cand.name || '', company: cand.company || '', role: cand.role || '',
    type: cand.type || (agent === 'maps-leads' ? 'local' : agent === 'linkedin-outreach' ? 'b2b' : 'creator'),
    category: cand.category || '', city: cand.city || '', country: cand.country || '', region: cand.region || '',
    ids: cand.ids, services: cand.services || [], fit: cand.fit ?? null, insight: cand.insight || '', signal: cand.signal || '',
    rating: cand.rating ?? null, reviews: cand.reviews ?? null, followers: cand.followers ?? null,
    source: agent, sources: [agent], stage: 'new', channel: null, owner: null, channelsTried: [],
    touchCount: 0, lastTouchAt: null, nextDue: null, value: null, needsAbu: null, notes: cand.notes || '',
    createdAt: now(), updatedAt: now(),
  };
  db.leads.push(l);
  event(db, 'lead', l.id, agent, `new lead ${l.company || l.name}`);
  assign(db, l, cand.channel && hasId(l, cand.channel) ? cand.channel : suggestChannel(db, l), cand.channel ? 'requested by finder' : 'priority + identities');
  return { status: 'added', lead: l };
}
export const getLead = (db, id) => db.leads.find((l) => l.id === id.toUpperCase()) || (() => { throw new Error('no lead ' + id); })();

// ---------- caps ----------
export function usage(db, day = today()) {
  const u = Object.fromEntries(CHANNELS.map((c) => [c, 0]));
  for (const t of db.touches) if (t.dir === 'out' && t.at.startsWith(day)) u[t.channel]++;
  return u;
}
export const handsendUsed = (u) => HANDSEND.reduce((s, c) => s + (u[c] || 0), 0);
// Email: the daily 20 counts NEW emails only. Follow-ups and replies go on top, and every email together stays
// under the email limit (config emailLimit), which the CRM Manager moves between min and max with `emaillimit`.
export function emailUsage(db, day = today()) {
  const e = { first: 0, followup: 0, reply: 0, total: 0 };
  for (const t of db.touches) if (t.channel === 'email' && t.dir === 'out' && t.at.startsWith(day)) { e.total++; e[t.kind === 'first' || t.kind === 'reply' ? t.kind : 'followup']++; }
  return e;
}
const EL = () => ({ start: 40, min: 20, max: 60, step: 5, perRun: 12, dropFollowupAfterDays: 7, ...(CONFIG.emailLimit || {}) });
const clampLimit = (n) => Math.max(EL().min, Math.min(EL().max, Math.round(n)));
export const emailLimit = (db) => clampLimit(db.settings?.emailLimit ?? EL().start);
export function setEmailLimit(db, n, agent = 'crm-manager', why = '') {
  if (!Number.isFinite(Number(n))) throw new Error('email limit must be a number');
  const from = emailLimit(db), to = clampLimit(Number(n));
  (db.settings ||= {}).emailLimit = to;
  if (to !== from) { db.settings.emailLimitChanged = { at: now(), from, to, why: String(why).slice(0, 300), seenM: db.seq.M || 0, seenE: db.seq.E || 0 }; // reports up to these ids are handled
    event(db, 'limit', null, agent, `email limit ${from} → ${to} a day${why ? ': ' + why : ''}`);
    say(db, agent, 'abu', `Email limit ${from} → ${to} emails a day (new emails + follow-ups + replies)${why ? ': ' + why : ''}`, { kind: to < from ? 'alert' : 'msg' }); }
  return { from, to, min: EL().min, max: EL().max };
}
// Did all of today's (or yesterday's) emails fill the email limit? Then late email follow-ups are waiting for room.
export function emailLimitHit(db) {
  const limit = emailLimit(db), ch = db.settings?.emailLimitChanged, yday = new Date(Date.now() - DAY).toISOString().slice(0, 10);
  return emailUsage(db).total >= limit || emailUsage(db, yday).total >= (ch && ch.at.slice(0, 10) === today() ? ch.from : limit);
}
// The CRM Manager's check before changing the email limit (`emaillimit` prints it as "Advice: ...").
// Lower by 10 on trouble: bounce rate above 5% over 7 days (at most once a day), or a sending problem or spam complaint
// reported since the last change. Raise by `step`, at most once every 7 days, only when follow-ups wait for room
// (the limit was full today or yesterday and a follow-up is 2+ days late) and the week was clean.
export function emailLimitReview(db) {
  const t = Date.now(), W = 7 * DAY, cfg = EL(), limit = emailLimit(db), ch = db.settings?.emailLimitChanged || null, lastAt = ch ? Date.parse(ch.at) : 0;
  const recent = (iso) => t - Date.parse(iso) < W, emailLead = (id) => db.leads.find((l) => l.id === id)?.channel === 'email';
  const sent7 = db.touches.filter((x) => x.channel === 'email' && x.dir === 'out' && x.kind === 'first' && recent(x.at)).length;
  const bounces7 = db.events.filter((x) => x.kind === 'bounce' && recent(x.at)).length, rate = sent7 ? bounces7 / sent7 : bounces7 ? 1 : 0;
  const problems = (db.chat || []).filter((m) => m.from === 'maps-outreach' && /^\s*SENDING PROBLEM\b/.test(m.text) && recent(m.at));
  const spam = db.events.filter((x) => x.kind === 'dnc' && /spam/i.test(x.text || '') && emailLead(x.leadId) && recent(x.at));
  const due = db.leads.filter((l) => !l.mergedInto && !l.demo && !l.dnc && !l.needsAbu && l.channel === 'email' && l.stage === 'contacted' && l.nextDue && Date.parse(l.nextDue) <= t);
  const oldestLate = Math.max(0, ...due.map((l) => Math.floor((t - Date.parse(l.nextDue)) / DAY))), hit = emailLimitHit(db);
  const r = { limit, min: cfg.min, max: cfg.max, step: cfg.step, sent7, bounces7, bounceRate: Math.round(rate * 1000) / 10, problems: problems.length, spam: spam.length,
    followupsDue: due.length, oldestLate, dropped7: db.events.filter((x) => x.kind === 'skip' && /^email follow-up dropped/.test(x.text || '') && recent(x.at)).length,
    limitHit: hit, lastChange: ch, advice: 'keep', to: limit, why: '' };
  const keep = (why) => ({ ...r, why });
  const highBounce = sent7 >= 10 && rate > 0.05, num = (id) => Number(String(id).slice(1)),
    fresh = !ch || problems.some((m) => num(m.id) > (ch.seenM ?? Infinity)) || spam.some((x) => num(x.id) > (ch.seenE ?? Infinity)) || [...problems, ...spam].some((x) => Date.parse(x.at) > lastAt);
  const trouble = [highBounce && `bounce rate ${r.bounceRate}% over 7 days (above 5%)`, problems.length && `${problems.length} sending problem${problems.length > 1 ? 's' : ''} reported by the Gmail agent`,
    spam.length && `${spam.length} spam complaint${spam.length > 1 ? 's' : ''}`].filter(Boolean).join(', ');
  if (trouble) {
    const loweredToday = ch && ch.to < ch.from && t - lastAt < DAY;
    if (fresh || (highBounce && !loweredToday)) return limit > cfg.min ? { ...r, advice: 'lower', to: Math.max(cfg.min, limit - 10), why: trouble } : keep(`${trouble}; already at the minimum (${cfg.min}): tell Abu`);
    return keep(`${trouble} this week; no raise until 7 clean days`);
  }
  if (!hit || oldestLate < 2) return keep('follow-ups are not waiting for room');
  if (limit >= cfg.max) return keep(`at the maximum (${cfg.max}) and follow-ups still wait for room: tell Abu (fewer follow-ups per lead, or a second sending address)`);
  if (rate >= 0.03) return keep(`bounce rate ${r.bounceRate}% over 7 days (raise only under 3%)`);
  if (ch && t - lastAt < W) return keep(`changed ${ch.at.slice(0, 10)}; next raise possible from ${new Date(lastAt + W).toISOString().slice(0, 10)}`);
  return { ...r, advice: 'raise', to: Math.min(cfg.max, limit + cfg.step), why: `follow-ups waiting for room (oldest ${oldestLate} days late), clean week: bounces ${r.bounceRate}%, no sending problems or spam complaints` };
}

// ---------- claim: the single gate every outreach agent passes before a first message ----------
export function claim(db, id, agent, ch) {
  const l = getLead(db, id); ch ||= l.channel;
  if (l.dnc) return deny('do-not-contact');
  if (l.demo) return deny('demo lead (fictional) - never contact');
  if (l.mergedInto) return deny('merged into ' + l.mergedInto);
  if (!AGENTS[agent]?.channels.includes(ch)) return deny(`${agent} may not use ${ch}`);
  if (l.owner && l.owner !== agent && agent !== 'crm-manager') return deny(`owned by ${l.owner} on ${l.channel}`);
  if (l.channel && l.channel !== ch && agent !== 'crm-manager') return deny(`CRM assigned ${l.channel}; ask crm-manager to reassign`);
  if (!['new', 'no_response', 'nurture'].includes(l.stage) && l.channel === ch && l.owner === agent) return { ok: true, lead: l, note: 'already yours' };
  const u = usage(db);
  if (ch === 'email') { const e = emailUsage(db);
    if (e.first >= CONFIG.dailyCaps.email) return deny(`today's ${CONFIG.dailyCaps.email} new emails are done`);
    if (e.total >= emailLimit(db)) return deny(`today's email limit (${emailLimit(db)} emails) is reached`);
  } else if (u[ch] >= CONFIG.dailyCaps[ch]) return deny(`daily cap reached for ${ch}`);
  if (HANDSEND.includes(ch) && handsendUsed(u) >= (CONFIG.dailyCaps.handsend ?? Infinity)) return deny(`daily cap reached for Instagram + Threads + WhatsApp together (${CONFIG.dailyCaps.handsend})`);
  if ((l.channelsTried || []).length >= CONFIG.maxChannelsPerLead && !l.channelsTried.includes(ch)) return deny('max channels per lead reached');
  l.channel = ch; l.owner = agent; l.claimedAt = now();
  event(db, 'claim', l.id, agent, `claimed on ${ch}`);
  return { ok: true, lead: l };
  function deny(reason) { event(db, 'deny', l.id, agent, `claim denied: ${reason}`); return { ok: false, reason }; }
}

// ---------- touches & cadence ----------
// LinkedIn steps. connect: request with a note (free accounts: max 200 characters). comment: public comment on their post.
// message: a DM, only possible once they accepted. Only messages count toward the follow-up cadence.
export const LI_HOW = ['connect', 'comment', 'message'], PRE_CONNECT = ['connect', 'comment'];
export function accepted(db, id, agent = 'abu') {
  const l = getLead(db, id); if (l.liConnectedAt) return l;
  l.liConnectedAt = now(); l.sequenceEndsAt = null; l.updatedAt = l.liConnectedAt;
  event(db, 'accepted', l.id, agent, 'accepted the LinkedIn connection request'); return l;
}
// Connected on LinkedIn but no message sent or drafted yet: the agent writes the first DM.
export const toMessage = (db, agent) => db.leads.filter((l) => l.owner === agent && l.liConnectedAt && !l.dnc && !l.needsAbu && !l.mergedInto
  && !db.touches.some((t) => t.leadId === l.id && t.dir === 'out' && t.channel === 'linkedin' && t.how === 'message' && t.at >= l.liConnectedAt)
  && !db.drafts.some((d) => d.leadId === l.id && d.channel === 'linkedin' && d.how === 'message' && ['pending', 'approved'].includes(d.status)));
export function touch(db, id, agent, ch, dir, text, extra = {}) {
  const l = getLead(db, id);
  if (dir === 'out' && l.owner && l.owner !== agent && agent !== 'abu') throw new Error(`${l.id} is owned by ${l.owner}`);
  const t = { id: nextId(db, 'T'), leadId: l.id, agent, channel: ch, dir, kind: extra.kind || (dir === 'in' ? 'reply' : l.touchCount ? 'followup' : 'first'), text, variant: extra.variant || null, sentiment: extra.sentiment || null, how: extra.how || null, at: now() };
  db.touches.push(t);
  l.lastTouchAt = t.at; l.updatedAt = t.at;
  if (dir === 'out') {
    if (!l.channelsTried.includes(ch)) l.channelsTried.push(ch);
    if (l.stage === 'new' || l.stage === 'no_response' || l.stage === 'nurture') l.stage = 'contacted';
    if (PRE_CONNECT.includes(t.how)) { // LinkedIn: can't message until they accept, so no follow-ups yet; give up after 14 days
      l.liRequestedAt ||= t.at; l.nextDue = null; if (!l.liConnectedAt) l.sequenceEndsAt = new Date(Date.now() + 14 * DAY).toISOString();
    } else {
      const outs = db.touches.filter((x) => x.leadId === l.id && x.dir === 'out' && x.channel === ch && !PRE_CONNECT.includes(x.how)).length;
      l.touchCount = outs; l.sequenceEndsAt = null;
      const gap = CONFIG.cadenceDays[outs - 1];
      l.nextDue = l.stage === 'contacted' && gap ? new Date(Date.now() + gap * DAY).toISOString() : null;
      if (l.stage === 'contacted' && !gap) l.sequenceEndsAt = new Date(Date.now() + 4 * DAY).toISOString();
    }
  } else {
    l.repliedOn = ch; l.nextDue = null; l.sequenceEndsAt = null;
    if (['new', 'contacted', 'no_response', 'nurture'].includes(l.stage)) l.stage = 'replied';
    if (extra.sentiment === 'neg') l.stage = 'lost';
    if (extra.sentiment === 'stop') { l.dnc = true; l.stage = 'lost'; suppress(db, l); }
  }
  event(db, dir === 'out' ? 'sent' : 'reply', l.id, agent, `${ch}: ${text.slice(0, 90)}`);
  return t;
}
// Leads whose next follow-up is due for this agent
export function due(db, agent) {
  const t = Date.now();
  return db.leads.filter((l) => l.owner === agent && !l.demo && !l.dnc && !l.needsAbu && l.stage === 'contacted' && l.nextDue && Date.parse(l.nextDue) <= t)
    .sort((a, b) => (a.touchCount || 0) - (b.touchCount || 0) || a.nextDue.localeCompare(b.nextDue)); // first follow-ups first, oldest first
}
// First-contact queue for this agent
export const queue = (db, agent) => db.leads.filter((l) => l.owner === agent && l.stage === 'new' && !l.demo && !l.dnc && !l.mergedInto && !l.needsAbu)
  .sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0));

// Manager sweep: close exhausted sequences, rotate cooled-down leads to a second channel
export function sweep(db) {
  const t = Date.now(), out = [], drop = EL().dropFollowupAfterDays;
  for (const l of db.leads) {
    // An email follow-up still unsent this many days after it was due (no room under the email limit) is dropped and the sequence ends.
    if (drop && l.stage === 'contacted' && l.channel === 'email' && l.nextDue && t - Date.parse(l.nextDue) > drop * DAY) {
      db.drafts.filter((d) => d.leadId === l.id && d.channel === 'email' && d.kind === 'followup' && ['pending', 'approved'].includes(d.status)).forEach((d) => { d.status = 'rejected'; d.decidedAt = now(); });
      l.nextDue = null; l.sequenceEndsAt = new Date(t).toISOString();
      event(db, 'skip', l.id, 'crm-manager', `email follow-up dropped: still unsent ${drop} days after it was due (email limit)`); out.push(`${l.id} email follow-up dropped (unsent ${drop}+ days after due)`);
    }
    if (l.stage === 'contacted' && l.sequenceEndsAt && Date.parse(l.sequenceEndsAt) <= t) {
      l.stage = 'no_response'; l.closedAt = now(); event(db, 'stage', l.id, 'crm-manager', 'sequence finished without reply → no_response'); out.push(`${l.id} → no_response`);
    }
    if (l.stage === 'no_response' && !l.dnc && Date.parse(l.closedAt || l.updatedAt) + CONFIG.cooldownDays * DAY <= t
        && l.channelsTried.length < CONFIG.maxChannelsPerLead) {
      const ch = suggestChannel(db, l);
      if (ch) { assign(db, l, ch, `rotation after ${CONFIG.cooldownDays}-day cooldown`); l.stage = 'new'; l.touchCount = 0; out.push(`${l.id} rotated → ${ch}`); }
      else { l.stage = 'nurture'; out.push(`${l.id} → nurture (no other channel)`); }
    }
  }
  return out;
}

// ---------- email helpers (Maps Outreach) ----------
const COUNTRY_TZ = { usa: 'America/New_York', uk: 'Europe/London', uae: 'Asia/Dubai', canada: 'America/Toronto', australia: 'Australia/Sydney', singapore: 'Asia/Singapore', ireland: 'Europe/Dublin', 'new zealand': 'Pacific/Auckland', india: 'Asia/Kolkata' };
// The lead's own time zone, from its region in config.json (or its country).
export function leadTz(l) {
  const r = CONFIG.regions.find((x) => x.name === l.region) || CONFIG.regions.find((x) => l.city && x.name.toLowerCase().startsWith(String(l.city).toLowerCase()));
  return r?.tz || COUNTRY_TZ[String(l.country || '').toLowerCase()] || CONFIG.owner.timezone || 'UTC';
}
export function leadClock(l) {
  const tz = leadTz(l), d = new Date(), fmt = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...o }).format(d);
  const h = Number(fmt({ hour: 'numeric', hourCycle: 'h23' })), wd = fmt({ weekday: 'short' }), [a, b] = CONFIG.sendWindowLocal;
  return { tz, time: fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), ok: h >= a && h < b && !['Sat', 'Sun'].includes(wd) };
}
// Which approved emails go out now. Order: replies, then new emails (best fit first, never more than 20 new a day),
// then follow-ups (first follow-ups before later ones, oldest first) in the room left under the email limit.
// Room for the day's remaining new emails is kept so follow-ups never crowd them out. At most perRun per run.
export function emailPlan(db, agent) {
  const e = emailUsage(db), limit = emailLimit(db), rank = (d) => (d.kind === 'reply' ? 0 : d.kind === 'first' ? 1 : 2);
  const rows = db.drafts.filter((d) => d.channel === 'email' && d.status === 'approved' && (!agent || d.agent === agent))
    .map((d) => ({ d, l: getLead(db, d.leadId) })).filter(({ l }) => l.ids.email && !l.dnc && !l.needsAbu)
    .map((x) => ({ ...x, c: leadClock(x.l), step: x.l.touchCount || 0 }))
    .sort((a, b) => rank(a.d) - rank(b.d) || (rank(a.d) === 1 ? (b.l.fit ?? 0) - (a.l.fit ?? 0) : rank(a.d) === 2 ? a.step - b.step || String(a.l.nextDue).localeCompare(String(b.l.nextDue)) : 0) || a.d.at.localeCompare(b.d.at));
  let newLeft = Math.max(0, CONFIG.dailyCaps.email - e.first), room = Math.max(0, limit - e.total), run = EL().perRun;
  let keep = Math.min(newLeft, rows.filter((r) => r.d.kind === 'first').length);
  for (const r of rows) {
    const k = r.d.kind;
    if (k === 'reply') { r.status = 'SEND NOW'; room--; run--; continue; } // people who wrote back always get their answer
    if (!r.c.ok) { r.status = 'wait: outside their 9-18 weekday hours'; continue; }
    if (k === 'first') {
      if (newLeft <= 0) r.status = `tomorrow: today's ${CONFIG.dailyCaps.email} new emails are done`;
      else if (room <= 0) r.status = `tomorrow: email limit (${limit}) reached`;
      else if (run <= 0) r.status = 'next run';
      else { r.status = 'SEND NOW'; newLeft--; room--; run--; keep--; }
    } else if (room - Math.max(0, keep) <= 0) r.status = room > 0 ? 'later: room kept for today\'s new emails' : `tomorrow: email limit (${limit}) reached`;
    else if (run <= 0) r.status = 'next run';
    else { r.status = 'SEND NOW'; room--; run--; }
  }
  const now = rows.filter((r) => r.status === 'SEND NOW'), n = (k) => now.filter((r) => (r.d.kind === 'first' || r.d.kind === 'reply' ? r.d.kind : 'followup') === k).length;
  return { used: e, limit, newTarget: CONFIG.dailyCaps.email, perRun: EL().perRun, rows, now: { total: now.length, reply: n('reply'), first: n('first'), followup: n('followup') },
    followupsWaiting: rows.filter((r) => r.d.kind !== 'first' && r.d.kind !== 'reply' && r.status !== 'SEND NOW').length };
}
// A bounced address: drop it, remember it, and move the lead to its next reachable channel.
export function bounce(db, id, agent = 'maps-outreach') {
  const l = getLead(db, id); if (!l.ids.email) return l;
  l.ids.emailBounced = l.ids.email; delete l.ids.email;
  db.drafts.filter((d) => d.leadId === l.id && d.channel === 'email' && ['pending', 'approved'].includes(d.status)).forEach((d) => { d.status = 'rejected'; d.decidedAt = now(); });
  event(db, 'bounce', l.id, agent, `email bounced: ${l.ids.emailBounced}`);
  const next = suggestChannel(db, l);
  if (l.channel === 'email') { assign(db, l, next, 'email bounced'); l.nextDue = null; if (next && l.stage === 'contacted') l.stage = 'new'; }
  return l;
}

// ---------- portfolio links: every message to a lead carries two ----------
// 1) the portfolio home page, 2) the work page for the service the lead most likely needs (config.json → portfolioLinks).
const LINKS = CONFIG.portfolioLinks || {};
const HOME_RE = /https?:\/\/abu-portfolio-ten\.vercel\.app\/?(?![\w/-])/i;
const WORK_RE = /https?:\/\/abu-portfolio-ten\.vercel\.app\/work\/[a-z-]+\.html/i;
const SERVICE_WORDS = [['websites', /\b(websites?|homepage|landing pages?|web ?apps?|web design)\b/i], ['automation', /\b(automat\w*|booking bots?|chat ?bots?|ai agents?|workflows?|n8n|zapier)\b/i],
  ['ai-ads', /\b(ads?|ad creatives?|ugc|commercials?)\b/i], ['editing', /\b(edit\w*|reels?|shorts|videos?|youtube|podcasts?)\b/i]];
export function workLink(lead, text = '') {
  const s = (lead?.services || []).find((x) => LINKS[x]);
  if (s) return LINKS[s];
  return LINKS[SERVICE_WORDS.find(([, re]) => re.test(text))?.[0] || 'editing'];
}
const eol = (t, i) => { const j = t.indexOf('\n', i); return j < 0 ? t.length : j; };
export function withLinks(text, lead, sep = '\n\n') {
  if (!LINKS.home) return text;
  const t = String(text).replace(/(abu-portfolio-ten\.vercel\.app\/work\/[a-z-]+)(?![a-z-]|\.html)/gi, '$1.html'); // /work/ pages 404 without .html
  const home = HOME_RE.exec(t), work = WORK_RE.exec(t);
  if (home && work) return t;
  if (home) { const i = eol(t, home.index); return t.slice(0, i) + '\n' + workLink(lead, t) + t.slice(i); } // work page on the line after the home link
  if (work) { const i = t.lastIndexOf('\n', work.index) + 1; return t.slice(0, i) + LINKS.home + '\n' + t.slice(i); } // home link on the line before
  const block = LINKS.home + '\n' + workLink(lead, t);
  const opt = t.search(/\n[^\n]*\bnot relevant\?/i); // email: links right under the sign-off, the opt-out line stays last
  if (opt >= 0) return t.slice(0, opt).trimEnd() + '\n' + block + '\n' + t.slice(opt);
  return t.trimEnd() + sep + block;
}
export const hasLinks = (text) => HOME_RE.test(text) && WORK_RE.test(text);

// ---------- drafts (approval queue) ----------
// Instagram and Threads are 'manual': the agent drafts, Abu taps Send in the CRM (copies the text and opens the chat).
export const sendModeOf = (ch) => CONFIG.sendMode[ch] || 'approve';
export function addDraft(db, id, agent, ch, text, kind = 'first', variant = null, how = null) {
  const l = getLead(db, id); if (l.demo && agent !== 'seed') throw new Error('demo lead (fictional) - never contact');
  if (l.owner !== agent && agent !== 'seed') throw new Error(`${l.id} is owned by ${l.owner}; claim first`);
  const meta = ['instagram', 'threads']; // one handle, one account family: drafting on either is fine
  if (l.channel && ch !== l.channel && meta.includes(ch) && meta.includes(l.channel) && l.ids?.[ch]) l.channel = ch;
  if (l.channel && ch !== l.channel && agent !== 'seed') throw new Error(`${l.id} is locked to ${l.channel}; draft there, or ask crm-manager to reassign`);
  if (ch === 'linkedin') {
    how ||= l.liConnectedAt ? 'message' : 'connect';
    if (!LI_HOW.includes(how)) throw new Error('--how must be connect, comment or message');
    if (how === 'comment' && !/linkedin\.com\/(posts|feed)\//.test(l.signal || '')) throw new Error('comment needs the lead\'s LinkedIn post URL in signal');
  } else how = null;
  // One first contact per lead: no second first message on the same platform (follow-ups and replies are fine).
  if (kind === 'first' && agent !== 'seed') {
    const step = (x) => family(x.channel) === family(ch) && (ch !== 'linkedin' || (x.how || 'message') === how);
    const waiting = db.drafts.find((d) => d.leadId === l.id && d.kind === 'first' && ['pending', 'approved'].includes(d.status) && step(d));
    if (waiting) throw new Error(`${l.id} already has a first message waiting (${waiting.id}); one first contact per lead`);
    const sent = db.touches.find((x) => x.leadId === l.id && x.dir === 'out' && step(x));
    if (sent) throw new Error(`${l.id} was already contacted on ${sent.channel}${ch === 'linkedin' ? ' (' + how + ')' : ''} on ${sent.at.slice(0, 10)}; write a follow-up (--kind followup) instead`);
  }
  // Every message carries both portfolio links (home page + the lead's service page); missing ones are added here.
  text = withLinks(text, l, how === 'connect' ? '\n' : '\n\n');
  if (how === 'connect' && text.length > 200) throw new Error(`connection note is ${text.length} characters with the two portfolio links (they take about 100 of LinkedIn's 200); keep your own words to about 95 characters`);
  const mode = sendModeOf(ch);
  const d = { id: nextId(db, 'D'), leadId: l.id, agent, channel: ch, kind, text, variant, how, status: mode === 'auto' ? 'approved' : 'pending', mode, at: now() };
  db.drafts.push(d);
  event(db, 'draft', l.id, agent, `${kind} draft for ${ch} (${d.status})`);
  return d;
}
// via: Abu may send an Instagram draft on Threads or the reverse (same handle); the lead then stays on that app.
export function setDraft(db, did, status, text, via) {
  const d = db.drafts.find((x) => x.id === did.toUpperCase()); if (!d) throw new Error('no draft ' + did);
  if (d.status === 'sent' && status === 'sent') throw new Error(`${d.id} was already sent`);
  if (text) d.text = text;
  const social = ['instagram', 'threads'];
  if (status === 'sent' && via && via !== d.channel && social.includes(via) && social.includes(d.channel)) { const l = getLead(db, d.leadId); d.channel = via; l.channel = via; if (via === 'threads' && !l.ids.threads) l.ids.threads = l.ids.instagram; }
  d.status = status; d.decidedAt = now();
  if (status === 'sent') { const l = getLead(db, d.leadId); // a lead may have moved to another agent since the draft was written
    touch(db, d.leadId, l.owner && l.owner !== d.agent ? l.owner : d.agent, d.channel, 'out', d.text, { kind: d.kind, variant: d.variant, how: d.how }); }
  return d;
}

// ---------- human-in-the-loop & manual edits ----------
export function handoff(db, id, reason, agent) { const l = getLead(db, id); l.needsAbu = reason; l.updatedAt = now(); event(db, 'handoff', l.id, agent, reason);
  if (agent !== 'abu') say(db, agent, 'abu', `${l.company || l.name} needs you: ${reason}`, { kind: 'alert', leadId: l.id }); return l; }
export function resolve(db, id) { const l = getLead(db, id); l.needsAbu = null; event(db, 'resolved', l.id, 'abu', 'handoff resolved'); return l; }
export function setStage(db, id, stage, { value, note, agent = 'abu' } = {}) {
  if (!STAGES.includes(stage)) throw new Error('stage must be one of ' + STAGES.join(','));
  const l = getLead(db, id); const from = l.stage; l.stage = stage; l.updatedAt = now();
  if (value != null) l.value = Number(value);
  if (['won', 'lost', 'interested', 'call', 'proposal'].includes(stage)) l.nextDue = null;
  if (note) l.notes = (l.notes ? l.notes + '\n' : '') + `[${agent}] ${note}`;
  event(db, 'stage', l.id, agent, `${from} → ${stage}${value != null ? ' · ' + value : ''}${note ? ' · ' + note : ''}`);
  return l;
}
export function assignChannel(db, id, ch, why = 'manual override') {
  const l = getLead(db, id); if (!CHANNELS.includes(ch)) throw new Error('bad channel'); if (!hasId(l, ch)) throw new Error(`${l.id} has no ${ch} identity`);
  assign(db, l, ch, why); if (l.stage === 'no_response') l.stage = 'new'; return l;
}
function suppress(db, l) { db.suppress = [...new Set([...(db.suppress || []), ...keysOf(l)])]; }
export function dnc(db, id, reason = 'requested') { const l = getLead(db, id); l.dnc = true; l.stage = 'lost'; l.nextDue = null; l.needsAbu = null; suppress(db, l);
  db.drafts.filter((d) => d.leadId === l.id && ['pending', 'approved'].includes(d.status)).forEach((d) => { d.status = 'rejected'; d.decidedAt = now(); d.error = 'do not contact'; }); event(db, 'dnc', l.id, 'crm-manager', reason); return l; }
export function note(db, id, text, agent = 'abu') { const l = getLead(db, id); l.notes = (l.notes ? l.notes + '\n' : '') + `[${agent}] ${text}`; l.updatedAt = now(); event(db, 'note', l.id, agent, text.slice(0, 90)); return l; }

// Full-table duplicate scan (catches dupes that slipped in before identities were known)
export function dedupeScan(db, merge = false) {
  const seen = new Map(), pairs = [];
  for (const l of db.leads.filter((x) => !x.mergedInto)) for (const k of keysOf(l)) {
    const o = seen.get(k); if (o && o !== l && !pairs.find((p) => p[1] === l)) pairs.push([o, l, k]); else seen.set(k, l);
  }
  if (merge) for (const [keep, dup] of pairs) {
    keep.ids = { ...dup.ids, ...keep.ids }; keep.services = [...new Set([...keep.services, ...dup.services])];
    dup.mergedInto = keep.id; dup.dnc = true;
    db.touches.forEach((t) => { if (t.leadId === dup.id) t.leadId = keep.id; });
    event(db, 'dedup', keep.id, 'crm-manager', `merged ${dup.id} into ${keep.id}`);
  }
  return pairs.map(([a, b, k]) => `${b.id} = ${a.id} (${k})`);
}

// ---------- daily plan: 20 email + 20 LinkedIn + 30 Instagram/Threads/WhatsApp ----------
// Leads not contacted yet carry over to the next day; Google Maps Leads collects only what is still missing.
export function plan(db) {
  const T = CONFIG.dailyTargets || {}, u = usage(db), e = emailUsage(db), live = db.leads.filter((l) => !l.mergedInto && !l.demo && !l.dnc);
  const ready = (f) => live.filter((l) => l.stage === 'new' && !l.needsAbu && l.channel && f(l)).length;
  const waiting = (f) => db.drafts.filter((d) => ['pending', 'approved'].includes(d.status) && f(d)).length;
  const p = {
    day: today(),
    targets: { email: T.email ?? 0, linkedin: T.linkedin ?? 0, handsend: T.handsend ?? 0 },
    sent: { email: e.first, linkedin: u.linkedin, handsend: handsendUsed(u), instagram: u.instagram, threads: u.threads, whatsapp: u.whatsapp },
    waiting: { email: waiting((d) => d.channel === 'email' && d.kind === 'first'), linkedin: waiting((d) => d.channel === 'linkedin'), handsend: waiting((d) => HANDSEND.includes(d.channel)) },
    ready: {
      email: ready((l) => l.channel === 'email'),
      mapsHandsend: ready((l) => HANDSEND.includes(l.channel) && l.source === 'maps-leads'),
      socialHandsend: ready((l) => HANDSEND.includes(l.channel) && l.source !== 'maps-leads'),
      linkedin: ready((l) => l.channel === 'linkedin'),
    },
  };
  p.collect = { email: Math.max(0, (T.mapsEmailLeads ?? p.targets.email) - p.ready.email), handsend: Math.max(0, (T.mapsHandsendLeads ?? 0) - p.ready.mapsHandsend) };
  const t = Date.now(), emailLeads = live.filter((l) => l.channel === 'email' && l.stage === 'contacted' && !l.needsAbu && l.nextDue);
  p.email = { ...e, limit: emailLimit(db), followupsDue: emailLeads.filter((l) => Date.parse(l.nextDue) <= t).length,
    followupsWaiting: waiting((d) => d.channel === 'email' && d.kind === 'followup' && d.status === 'approved'),
    oldestDueDays: Math.max(0, ...emailLeads.filter((l) => Date.parse(l.nextDue) <= t).map((l) => Math.floor((t - Date.parse(l.nextDue)) / DAY))) };
  return p;
}

// ---------- analytics ----------
export function stats(db, days = 30) {
  const since = Date.now() - days * DAY, L = db.leads.filter((l) => !l.mergedInto);
  const by = (f) => L.reduce((m, l) => { for (const k of [].concat(f(l) || 'none')) m[k] = (m[k] || 0) + 1; return m; }, {});
  const ch = {};
  for (const c of CHANNELS) {
    const leads = L.filter((l) => l.channelsTried?.includes(c));
    const replied = leads.filter((l) => l.repliedOn === c).length;
    const sent = db.touches.filter((t) => t.channel === c && t.dir === 'out' && Date.parse(t.at) >= since).length;
    ch[c] = { leads: leads.length, sent, replied, rate: leads.length ? replied / leads.length : 0, won: leads.filter((l) => l.stage === 'won').length };
  }
  const variants = {};
  for (const t of db.touches) if (t.variant && t.dir === 'out' && t.kind === 'first') {
    const v = (variants[t.variant] ||= { sent: 0, replied: 0 }); v.sent++;
    if (db.leads.find((l) => l.id === t.leadId)?.repliedOn === t.channel) v.replied++;
  }
  return {
    total: L.length, byStage: by((l) => l.stage), byService: by((l) => l.services), bySource: by((l) => l.source), byRegion: by((l) => l.region || l.country),
    channels: ch, variants, pipelineValue: L.filter((l) => ['interested', 'call', 'proposal'].includes(l.stage)).reduce((s, l) => s + (l.value || 0), 0),
    wonValue: L.filter((l) => l.stage === 'won').reduce((s, l) => s + (l.value || 0), 0),
    needsAbu: L.filter((l) => l.needsAbu).length, pendingDrafts: db.drafts.filter((d) => d.status === 'pending').length,
    dupBlocked: db.events.filter((e) => e.kind === 'dedup').length, usageToday: usage(db), caps: CONFIG.dailyCaps, emailToday: emailUsage(db), emailLimit: emailLimit(db),
  };
}
export function addReport(db, title, body, agent = 'crm-manager') { const r = { id: nextId(db, 'R'), at: now(), title, body, agent }; db.reports.push(r); return r; }

// ---------- team chat (Abu + agents) ----------
export function say(db, from, to, text, { kind = 'msg', leadId = null } = {}) {
  db.chat ||= []; db.seq.M ||= 0;
  const m = { id: nextId(db, 'M'), at: now(), from, to, text: String(text).slice(0, 4000), kind, leadId, readBy: [from] };
  db.chat.push(m); if (db.chat.length > 2000) db.chat.splice(0, db.chat.length - 2000);
  return m;
}
// Messages an agent has not read yet: from Abu (to it or to everyone) or from the CRM Manager to it (e.g. today's lead plan). Marks them read.
export function unread(db, agent) {
  const m = (db.chat || []).filter((x) => ((x.from === 'abu' && (x.to === 'all' || x.to === agent)) || (x.from === 'crm-manager' && x.to === agent && agent !== 'crm-manager')) && !x.readBy.includes(agent));
  m.forEach((x) => x.readBy.push(agent)); return m;
}
export function clearDemo(db) {
  const ids = new Set(db.leads.filter((l) => l.demo).map((l) => l.id)), n = ids.size;
  db.leads = db.leads.filter((l) => !ids.has(l.id)); db.touches = db.touches.filter((t) => !ids.has(t.leadId)); db.drafts = db.drafts.filter((d) => !ids.has(d.leadId));
  db.events = db.events.filter((e) => !ids.has(e.leadId)); db.chat = (db.chat || []).filter((m) => !m.demo); db.reports = db.reports.filter((r) => !r.demo); db.suppress = [];
  return n;
}
