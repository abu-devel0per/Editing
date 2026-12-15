// CRM Manager's eyes: agent health, CRM integrity (with safe auto-fixes) and analytics.
// Used by the CLI (crm health / crm analytics) and the dashboard (/api/db → health, analytics).
import { CONFIG, AGENTS, CHANNELS, HANDSEND, usage, handsendUsed, ownerFor, emailUsage, emailLimit, emailLimitHit } from './core.mjs';

const H = 3600e3, DAY = 24 * H;
const now = () => new Date().toISOString();
// How often each agent is meant to run (hours). An agent is "late" after 2× this without a run summary.
// Hours between scheduled runs. LinkedIn and Instagram & Threads run 5 times in Abu's day (8:00–20:00 IST), so up to a 12h night gap: counted as 7h, late after 14h.
export const CADENCE = { 'crm-manager': 3, 'maps-leads': 24, 'maps-outreach': 2, 'social-outreach': 7, 'linkedin-outreach': 7 };
const ownerOf = (ch) => ownerFor(ch);
const ago = (iso) => { if (!iso) return 'never'; const m = Math.round((Date.now() - Date.parse(iso)) / 60e3); return m < 60 ? `${m}m ago` : m < 2880 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// ---------- health ----------
export function health(db, { fix = false } = {}) {
  const t = Date.now(), L = db.leads.filter((l) => !l.mergedInto && !l.demo), issues = [], fixed = [];
  const issue = (level, area, text, ids = []) => issues.push({ level, area, text, ids: ids.slice(0, 12), count: ids.length || undefined });

  // Agents: last run summary, last activity, backlog
  // A late email follow-up is not the agent's fault when it is written and approved, or when the email limit was full today or yesterday.
  const limitHit = emailLimitHit(db);
  const waitsForRoom = (l) => l.channel === 'email' && (limitHit || db.drafts.some((d) => d.leadId === l.id && d.channel === 'email' && d.kind === 'followup' && d.status === 'approved'));
  const agents = {};
  for (const a of Object.keys(AGENTS)) {
    const lastSay = (db.chat || []).filter((m) => m.from === a && m.to !== a).at(-1)?.at || null;
    const lastEvent = db.events.filter((e) => e.agent === a).at(-1)?.at || null;
    const last = [lastSay, lastEvent].filter(Boolean).sort().at(-1) || null;
    const late = !last || t - Date.parse(last) > 2 * CADENCE[a] * H;
    const own = L.filter((l) => l.owner === a);
    const queue = own.filter((l) => l.stage === 'new' && !l.dnc && !l.needsAbu).length;
    const overdue = own.filter((l) => l.stage === 'contacted' && l.nextDue && t - Date.parse(l.nextDue) > DAY && !l.needsAbu && !waitsForRoom(l)).map((l) => l.id);
    const pending = db.drafts.filter((d) => d.agent === a && d.status === 'pending').length;
    const sent24 = db.touches.filter((x) => x.agent === a && x.dir === 'out' && t - Date.parse(x.at) < DAY).length;
    const found24 = db.leads.filter((l) => l.source === a && t - Date.parse(l.createdAt) < DAY).length;
    agents[a] = { label: AGENTS[a].label, lastRun: lastSay, lastActive: last, lastActiveAgo: ago(last), status: !last ? 'never ran' : late ? 'late' : 'ok', everyHours: CADENCE[a], queue, overdue: overdue.length, pending, sent24, found24 };
    if (!last) issue('warn', 'agents', `${AGENTS[a].label} has never run. Its schedule is probably off.`);
    else if (late) issue('warn', 'agents', `${AGENTS[a].label} last active ${ago(last)} (runs every ${CADENCE[a]}h). Check its schedule.`);
    if (overdue.length) issue('warn', 'agents', `${AGENTS[a].label} has ${overdue.length} follow-up${overdue.length > 1 ? 's' : ''} more than a day late.`, overdue);
    if (a !== 'crm-manager' && a !== 'maps-leads' && queue === 0 && !L.some((l) => l.owner === a && l.stage === 'contacted')) issue('info', 'agents', `${AGENTS[a].label} has no leads to work. The lead finders need to run.`);
  }

  // Abu's backlog
  const oldDrafts = db.drafts.filter((d) => d.status === 'pending' && t - Date.parse(d.at) > DAY);
  if (oldDrafts.length) issue('warn', 'abu', `${oldDrafts.length} message${oldDrafts.length > 1 ? 's have' : ' has'} waited over a day in To send. Leads cool off fast.`, oldDrafts.map((d) => d.leadId));
  const slowHandoffs = L.filter((l) => l.needsAbu && t - Date.parse(l.updatedAt) > DAY);
  if (slowHandoffs.length) issue('warn', 'abu', `${slowHandoffs.length} conversation${slowHandoffs.length > 1 ? 's have' : ' has'} waited over a day for you (price, call or sample).`, slowHandoffs.map((l) => l.id));
  const liWaiting = L.filter((l) => l.channel === 'linkedin' && l.liRequestedAt && !l.liConnectedAt && l.stage === 'contacted');
  if (liWaiting.length >= 15) issue('info', 'abu', `${liWaiting.length} LinkedIn requests are open. If some were accepted, tap "They accepted" in Needs you → Requests.`);

  // Sending health
  const stuckEmail = db.drafts.filter((d) => d.channel === 'email' && d.status === 'approved' && d.kind !== 'followup' && t - Date.parse(d.at) > 2 * DAY);
  if (stuckEmail.length) issue('error', 'sending', `${stuckEmail.length} approved new email${stuckEmail.length > 1 ? 's or replies are' : ' or reply is'} unsent after 2 days. Gmail Outreach may be off, Zapier Gmail may be disconnected, or the daily email limit is too tight.`, stuckEmail.map((d) => d.leadId));
  const failed = db.drafts.filter((d) => d.status === 'failed' && t - Date.parse(d.decidedAt || d.at) < 7 * DAY);
  if (failed.length) issue('warn', 'sending', `${failed.length} message${failed.length > 1 ? 's' : ''} failed to send this week.`, failed.map((d) => d.leadId));
  const bounces = db.events.filter((e) => e.kind === 'bounce' && t - Date.parse(e.at) < 7 * DAY).length, emails7 = db.touches.filter((x) => x.channel === 'email' && x.dir === 'out' && x.kind === 'first' && t - Date.parse(x.at) < 7 * DAY).length;
  if (emails7 >= 10 && bounces / emails7 > 0.08) issue('error', 'sending', `Email bounce rate is ${pct(bounces, emails7)}% this week (keep it under 5%). Slow down and check the Maps email finder.`);
  const u = usage(db), e = emailUsage(db), lim = emailLimit(db);
  for (const c of CHANNELS) if (c !== 'email' && u[c] >= CONFIG.dailyCaps[c]) issue('info', 'sending', `${c} reached today's cap (${CONFIG.dailyCaps[c]}).`);
  if (e.first >= CONFIG.dailyCaps.email) issue('info', 'sending', `Today's ${CONFIG.dailyCaps.email} new emails are done.`);
  if (e.total >= lim) issue('info', 'sending', `Today's email limit (${lim} emails) is reached; the rest go tomorrow.`);
  const lateEmail = L.filter((l) => l.channel === 'email' && l.stage === 'contacted' && l.nextDue && t - Date.parse(l.nextDue) > DAY && !l.needsAbu && !l.dnc), room = Math.max(0, lim - CONFIG.dailyCaps.email);
  if (lateEmail.length && limitHit) issue('warn', 'sending', `${lateEmail.length} email follow-up${lateEmail.length > 1 ? 's are' : ' is'} more than a day late because the ${lim}-a-day email limit is full (about ${room} a day go out after the ${CONFIG.dailyCaps.email} new emails). A follow-up still unsent ${CONFIG.emailLimit?.dropFollowupAfterDays ?? 7} days after it was due is dropped. CRM Manager: run \`emaillimit\` and follow its advice.`, lateEmail.map((l) => l.id));
  if (CONFIG.dailyCaps.handsend && handsendUsed(u) >= CONFIG.dailyCaps.handsend) issue('info', 'sending', `Instagram + Threads + WhatsApp reached today's ${CONFIG.dailyCaps.handsend}.`);

  // Integrity, with safe automatic fixes
  const dead = db.drafts.filter((d) => ['pending', 'approved'].includes(d.status) && (() => { const l = db.leads.find((x) => x.id === d.leadId); return !l || l.dnc || l.mergedInto || ['won', 'lost'].includes(l.stage); })());
  if (dead.length) { if (fix) { dead.forEach((d) => { d.status = 'rejected'; d.decidedAt = now(); d.error = 'lead closed, merged or do-not-contact'; }); fixed.push(`withdrew ${dead.length} draft(s) for closed/suppressed leads`); }
    else issue('error', 'integrity', `${dead.length} draft(s) are queued for leads that are closed, merged or do-not-contact.`, dead.map((d) => d.leadId)); }
  const seen = {}, dupDrafts = [];
  for (const d of db.drafts.filter((x) => ['pending', 'approved'].includes(x.status)).sort((a, b) => b.at.localeCompare(a.at))) { const k = d.leadId + d.channel + (d.how || ''); if (seen[k]) dupDrafts.push(d); else seen[k] = 1; }
  if (dupDrafts.length) { if (fix) { dupDrafts.forEach((d) => { d.status = 'rejected'; d.decidedAt = now(); d.error = 'older duplicate draft'; }); fixed.push(`withdrew ${dupDrafts.length} older duplicate draft(s)`); }
    else { const ids = [...new Set(dupDrafts.map((d) => d.leadId))]; issue('warn', 'integrity', `${ids.length} lead(s) have two drafts queued at once (would double-message).`, ids); } }
  const wrongOwner = L.filter((l) => l.channel && l.owner !== ownerOf(l.channel, l));
  if (wrongOwner.length) { if (fix) { wrongOwner.forEach((l) => { l.owner = ownerOf(l.channel, l);
      db.drafts.forEach((d) => { if (d.leadId === l.id && ['pending', 'approved'].includes(d.status)) d.agent = l.owner; }); }); fixed.push(`fixed the owner of ${wrongOwner.length} lead(s)`); }
    else issue('error', 'integrity', `${wrongOwner.length} lead(s) are owned by an agent that doesn't work their channel.`, wrongOwner.map((l) => l.id)); }
  const unreachable = L.filter((l) => !l.channel && l.stage === 'new' && !l.dnc);
  if (unreachable.length) issue('info', 'integrity', `${unreachable.length} lead(s) have no way to contact them. Add an email, handle or phone, or let them go.`, unreachable.map((l) => l.id));
  const stuck = L.filter((l) => l.stage === 'contacted' && !l.nextDue && !l.sequenceEndsAt && !l.needsAbu && !(l.liRequestedAt && !l.liConnectedAt)
    && !db.drafts.some((d) => d.leadId === l.id && ['pending', 'approved'].includes(d.status)));
  if (stuck.length) { if (fix) { stuck.forEach((l) => { l.sequenceEndsAt = new Date(t + 4 * DAY).toISOString(); }); fixed.push(`closed the sequence of ${stuck.length} stuck lead(s) in 4 days`); }
    else issue('warn', 'integrity', `${stuck.length} contacted lead(s) have no next step scheduled.`, stuck.map((l) => l.id)); }
  const twoAtOnce = L.filter((l) => new Set(db.drafts.filter((d) => d.leadId === l.id && ['pending', 'approved'].includes(d.status)).map((d) => HANDSEND.includes(d.channel) && d.channel !== 'whatsapp' ? 'meta' : d.channel)).size > 1);
  if (twoAtOnce.length) issue('error', 'integrity', `${twoAtOnce.length} lead(s) have messages queued on two platforms at once.`, twoAtOnce.map((l) => l.id));
  const overChan = L.filter((l) => (l.channelsTried || []).length > CONFIG.maxChannelsPerLead);
  if (overChan.length) issue('error', 'integrity', `${overChan.length} lead(s) were contacted on more than ${CONFIG.maxChannelsPerLead} platforms.`, overChan.map((l) => l.id));
  const noReplyAfterIn = L.filter((l) => { if (!['replied', 'contacted'].includes(l.stage)) return false; const last = db.touches.filter((x) => x.leadId === l.id).at(-1); return last?.dir === 'in' && !l.needsAbu && !l.dnc && t - Date.parse(last.at) > 12 * H
    && !db.drafts.some((d) => d.leadId === l.id && d.at >= last.at); });
  if (noReplyAfterIn.length) issue('error', 'integrity', `${noReplyAfterIn.length} lead(s) replied over 12h ago and nobody has answered.`, noReplyAfterIn.map((l) => l.id));

  const order = { error: 0, warn: 1, info: 2 };
  issues.sort((a, b) => order[a.level] - order[b.level]);
  return { at: now(), agents, issues, fixed, score: Math.max(0, 100 - issues.reduce((s, i) => s + (i.level === 'error' ? 15 : i.level === 'warn' ? 6 : 1), 0)) };
}

// ---------- analytics ----------
const STAGE_RANK = { new: 0, contacted: 1, no_response: 1, nurture: 1, replied: 2, interested: 3, call: 4, proposal: 5, won: 6, lost: 0 }; // lost counts as contacted only through its touches
export function analytics(db, days = 30) {
  const t = Date.now(), since = t - days * DAY, L = db.leads.filter((l) => !l.mergedInto && !l.demo);
  const firstOut = {}, firstIn = {};
  for (const x of db.touches) { if (x.dir === 'out' && !firstOut[x.leadId] && !['connect', 'comment'].includes(x.how)) firstOut[x.leadId] = x; if (x.dir === 'in' && !firstIn[x.leadId]) firstIn[x.leadId] = x; }
  const posLead = new Set(db.touches.filter((x) => x.dir === 'in' && x.sentiment === 'pos').map((x) => x.leadId));
  const rank = (l) => Math.max(STAGE_RANK[l.stage] ?? 0, l.repliedOn ? 2 : 0, l.touchCount || l.channelsTried?.length ? 1 : 0, l.value && l.stage !== 'lost' ? 3 : 0);
  const cohort = L.filter((l) => Date.parse(l.createdAt) >= since);
  const funnel = ['found', 'contacted', 'replied', 'interested', 'call', 'proposal', 'won'].map((name, i) => [name, cohort.filter((l) => rank(l) >= i).length]);
  // Reply rate per group: leads contacted in the window, replied = they wrote back on any channel.
  const group = (keyOf) => {
    const m = {};
    for (const l of L) { const fo = firstOut[l.id]; if (!fo || Date.parse(fo.at) < since) continue;
      for (const k of [].concat(keyOf(l, fo) || 'unknown')) { const g = (m[k] ||= { contacted: 0, replied: 0, positive: 0, won: 0, value: 0 }); g.contacted++;
        if (firstIn[l.id]) g.replied++; if (rank(l) >= 3 || posLead.has(l.id)) g.positive++; if (l.stage === 'won') { g.won++; g.value += l.value || 0; } } }
    return Object.fromEntries(Object.entries(m).map(([k, g]) => [k, { ...g, replyRate: pct(g.replied, g.contacted), positiveRate: pct(g.positive, g.contacted) }]).sort((a, b) => b[1].contacted - a[1].contacted));
  };
  const byChannel = group((l, fo) => fo.channel), byService = group((l) => l.services), bySource = group((l) => l.source), byRegion = group((l) => l.region || l.country || l.city),
    byVariant = group((l, fo) => fo.variant || 'none'), byType = group((l) => l.type);
  // Which message got the reply (first message vs follow-up n)
  const replyAfter = {};
  for (const l of L) { const fi = firstIn[l.id]; if (!fi || Date.parse(fi.at) < since) continue; const n = db.touches.filter((x) => x.leadId === l.id && x.dir === 'out' && x.at < fi.at && !['connect', 'comment'].includes(x.how)).length;
    const k = n <= 1 ? 'first message' : `follow-up ${n - 1}`; replyAfter[k] = (replyAfter[k] || 0) + 1; }
  const hours = Object.keys(firstIn).filter((id) => firstOut[id] && Date.parse(firstIn[id].at) >= since).map((id) => (Date.parse(firstIn[id].at) - Date.parse(firstOut[id].at)) / H).filter((h) => h >= 0).sort((a, b) => a - b);
  // Daily activity for the last 14 days
  const daily = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(t - i * DAY).toISOString().slice(0, 10);
    daily.push({ day: d, found: L.filter((l) => l.createdAt.startsWith(d)).length, sent: db.touches.filter((x) => x.dir === 'out' && x.at.startsWith(d)).length, replies: db.touches.filter((x) => x.dir === 'in' && x.at.startsWith(d)).length }); }
  // Recommendations: only with enough data
  const recs = [], MIN = CONFIG.learnFromReplies.minSends || 20;
  const best = (obj, label) => { const ok = Object.entries(obj).filter(([k, g]) => g.contacted >= MIN && k !== 'unknown' && k !== 'none'); if (ok.length < 2) return;
    ok.sort((a, b) => b[1].replyRate - a[1].replyRate); const [hi, lo] = [ok[0], ok.at(-1)];
    if (hi[1].replyRate - lo[1].replyRate >= 5) recs.push(`${label}: ${hi[0]} gets ${hi[1].replyRate}% replies vs ${lo[0]} ${lo[1].replyRate}% (${hi[1].contacted} and ${lo[1].contacted} contacted). Lean towards ${hi[0]}.`); };
  best(byChannel, 'Channel'); best(byService, 'Service'); best(byRegion, 'Region'); best(byVariant, 'Message style');
  for (const [k, g] of Object.entries(byRegion)) if (g.contacted >= MIN && g.replied === 0) recs.push(`${k}: ${g.contacted} contacted, no replies. Pause it or change the offer there.`);
  if (replyAfter['follow-up 1'] || replyAfter['follow-up 2']) { const fu = Object.entries(replyAfter).filter(([k]) => k !== 'first message').reduce((s, [, v]) => s + v, 0), all = fu + (replyAfter['first message'] || 0);
    if (all >= 5) recs.push(`${pct(fu, all)}% of replies came after a follow-up. Keep following up.`); }
  const contacted = Object.values(byChannel).reduce((s, g) => s + g.contacted, 0);
  if (contacted < MIN) recs.push(`Only ${contacted} leads contacted in ${days} days. Rates need about ${MIN} per group before they mean anything.`);
  return {
    days, funnel, byChannel, byService, bySource, byRegion, byVariant, byType, replyAfter, daily, recommendations: recs,
    medianHoursToReply: hours.length ? Math.round(hours[Math.floor(hours.length / 2)]) : null,
    pipeline: { open: L.filter((l) => ['interested', 'call', 'proposal'].includes(l.stage)).reduce((s, l) => s + (l.value || 0), 0), won: L.filter((l) => l.stage === 'won' && Date.parse(l.updatedAt) >= since).reduce((s, l) => s + (l.value || 0), 0) },
  };
}
