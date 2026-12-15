// All CRM commands. Used by the local CLI and by the online API (/api/cli).
import fs from 'node:fs';
import * as C from './core.mjs';
import * as S from './store.mjs';
import * as M from './monitor.mjs';
import * as IN from './inbound.mjs';

export async function run(argv, actor) {
const [cmd = 'help', ...rest] = argv; let OUT = [];
const pos = [], f = {};
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a.startsWith('--')) { const k = a.slice(2); f[k] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; } else pos.push(a);
}
const line = (l) => [l.id, l.company || l.name, l.city, l.type, (l.services || []).join('+'), l.channel || '-', l.owner || '-', l.stage, l.fit ?? '', l.needsAbu ? '⚑' + l.needsAbu : ''].join(' | ');
const idsFromFlags = () => ({ email: f.email, phone: f.phone, instagram: f.ig, threads: f.threads, linkedin: f.linkedin, website: f.web, mapsPlaceId: f.place });
if (actor !== 'abu' && (f.file || ['reset', 'seed'].includes(cmd))) throw new Error('not allowed remotely');
const out = (x) => OUT.push(typeof x === 'string' ? x : JSON.stringify(x));
const lim = (a) => a.slice(0, Number(f.limit || 15));

const H = {
  help: () => out(`crm <cmd>
  check  --email --phone --ig --threads --linkedin --web --place --company --city   → NEW | DUP <id> ...
  add    '<json>' | --file leads.json   (json: {name,company,role,type:local|b2b|creator,category,city,country,region,services[],fit:0-100,insight,ids:{email,phone,whatsapp,instagram,threads,linkedin,website,mapsPlaceId}})
  queue  <agent> [--limit 15]        first-contact work queue
  due    <agent>                     follow-ups due now
  tomessage <agent>                  LinkedIn leads who accepted and need their first DM
  accepted <id>                      mark a LinkedIn connection request as accepted
  emailplan [agent]                  approved emails and which go out now: replies, then up to 20 new a day, then follow-ups within the email limit (their local 9-18, weekdays)
  emaillimit [<n> --why "<reason>"]  show or set the daily email limit (all emails: new + follow-ups + replies); CRM Manager only
  sent <draftId> [--thread <gmailThreadId>] [--msg <gmailMessageId>]   after sending an email, keep the thread for follow-ups
  inboxquery [agent] [--days 3]      Gmail queries for replies and bounces   bounce <id>   email bounced → next channel
  inbound <linkedin|whatsapp|instagram|threads> "<sender name or handle>" "<their message>"   log a reply found elsewhere (e.g. a LinkedIn email); "accepted your invitation" marks LinkedIn accepted
  mapsdone [add "<category> | <region>"]   Maps search progress (used by scripts/maps-find.mjs next)
  claim  <id> <agent> [channel]      must pass before any first message
  lead   <id>                        lead card + last touches
  draft  <id> <agent> <channel> "<text>" [--kind first|followup|reply] [--variant v1] [--how connect|comment|message  (LinkedIn)]
  approved <agent>                   drafts approved by Abu, ready to send
  touch  <id> <agent> <channel> out|in "<text>" [--sentiment pos|neu|neg|stop]
  handoff <id> <agent> "<reason>"    flag for Abu
  stage  <id> <stage> [--value 500] [--note "..."]     stages: ${C.STAGES.join(',')}
  note   <id> "<text>"   assign <id> <channel>   dnc <id> ["reason"]
  sweep                              close finished sequences, rotate cooled-down leads
  plan [--json]                      today's 70 outreach: targets, sent, waiting, leads carried over, how many leads Google Maps Leads should collect
  health [--fix]                     agents running? backlog, sending and integrity problems (--fix repairs the safe ones)
  analytics [--days 30]              funnel, reply rates by channel/service/region/message style, recommendations
  dedupe [--merge]                   full duplicate scan
  stats  [--days 30]   caps   report "<title>" --file report.md
  find   "<text>"                    search leads   list [--stage x] [--owner a] [--limit n]
  chat <agent>  (new instructions from Abu, and from the CRM Manager)   pinned <agent>   say <agent> "<text>" [--to abu|all|<agent>] [--lead <id>] [--alert]
  export > leads.csv   seed   reset --yes`),

  check: async () => { const db = await S.load(); const m = C.findMatch(db, { ids: idsFromFlags(), company: f.company, city: f.city });
    out(!m ? 'NEW' : m.suppressed ? 'SUPPRESSED ' + m.suppressed : `DUP ${line(m.lead)} (matched ${m.on})`); },
  add: async () => { const raw = f.file ? fs.readFileSync(f.file, 'utf8') : pos[0]; const items = [].concat(JSON.parse(raw)); const agent = f.agent || 'manual';
    await S.tx((db) => items.forEach((it) => { const r = C.addLead(db, it, it.agent || agent);
      out(r.status === 'added' ? `ADDED ${r.lead.id} ${r.lead.company || r.lead.name} → ${r.lead.channel || 'no channel'} (${r.lead.owner || '-'})`
        : r.status === 'merged' ? `DUP→MERGED ${r.lead.id} on ${r.on}${r.added.length ? ' +' + r.added.join(',') : ''} (owner ${r.lead.owner || '-'})` : `SUPPRESSED ${it.company || it.name}`); })); },
  queue: async () => { const q = lim(C.queue((await S.load()), pos[0])); out(q.length ? q.map(line).join('\n') : 'empty'); },
  accepted: async () => { const l = await S.tx((db) => C.accepted(db, pos[0], pos[1] || 'abu')); out(`OK ${l.id} connected`); },
  tomessage: async () => { const q = lim(C.toMessage(await S.load(), pos[0])); out(q.length ? q.map((l) => line(l) + ' | accepted, write first DM').join('\n') : 'none'); },
  mapsdone: async () => { if (pos[0] === 'add') { await S.tx((db) => { const d = (db.mapsDone ||= []); if (!d.includes(pos[1])) d.push(pos[1]); if (d.length > 2000) d.splice(0, d.length - 2000); }); out('OK'); }
    else { const d = (await S.load()).mapsDone || []; out(d.join('\n') || ''); } },
  due: async () => { const q = lim(C.due((await S.load()), pos[0])); out(q.length ? q.map((l) => line(l) + ` | touch#${l.touchCount + 1}`).join('\n') : 'none due'); },
  claim: async () => { const r = await S.tx((db) => C.claim(db, pos[0], pos[1], pos[2])); out(r.ok ? `OK ${r.lead.id} ${r.lead.channel}${r.note ? ' (' + r.note + ')' : ''}` : 'DENY ' + r.reason); },
  lead: async () => { const db = await S.load(); const l = C.getLead(db, pos[0]);
    out(line(l)); out('ids ' + JSON.stringify(l.ids)); if (l.insight) out('insight ' + l.insight); if (l.notes) out('notes ' + l.notes.replace(/\n/g, ' / '));
    db.touches.filter((t) => t.leadId === l.id).slice(-Number(f.limit || 5)).forEach((t) => out(`${t.at.slice(0, 10)} ${t.dir === 'out' ? '→' : '←'} ${t.channel} ${t.kind}: ${t.text}`)); },
  draft: async () => { const d = await S.tx((db) => C.addDraft(db, pos[0], pos[1], pos[2], pos[3], f.kind, f.variant, f.how)); out(`${d.id} ${d.status}`); },
  approved: async () => { const db = await S.load(); const a = db.drafts.filter((d) => d.status === 'approved' && (!pos[0] || d.agent === pos[0]));
    out(a.length ? a.map((d) => { const l = C.getLead(db, d.leadId); return `${d.id} | ${l.id} ${l.company || l.name} | ${d.channel} → ${l.ids[d.channel === 'whatsapp' ? 'phone' : d.channel] || ''} | ${d.text}`; }).join('\n') : 'none'); },
  sent: async () => { const d = await S.tx((db) => { const d = C.setDraft(db, pos[0], 'sent'); const l = C.getLead(db, d.leadId);
    if (f.thread) l.ids.gmailThread = String(f.thread); if (f.msg) d.msgId = String(f.msg); return d; }); out(`SENT ${d.id} ${d.leadId}`); },
  // Approved email drafts ready to go now: lead's local time inside the send window (weekdays), under today's cap.
  emailplan: async () => { const p = C.emailPlan(await S.load(), pos[0]), e = p.used;
    out(`new emails today ${e.first}/${p.newTarget} · all emails today ${e.total}/${p.limit} (follow-ups ${e.followup}, replies ${e.reply}) · this run up to ${p.perRun}`);
    out(p.rows.length ? p.rows.map(({ d, l, c, status }) => `${d.id} ${l.id} ${l.ids.email} | ${d.kind === 'followup' ? 'follow-up ' + (l.touchCount || 1) : d.kind} | ${l.ids.gmailThread ? 'thread ' + l.ids.gmailThread : 'new thread'} | their time ${c.time} | ${status}`).join('\n') : 'nothing approved');
    out(`${p.now.total} to send now (replies ${p.now.reply}, new ${p.now.first}, follow-ups ${p.now.followup})${p.followupsWaiting ? ` · ${p.followupsWaiting} follow-ups wait for room` : ''}`); },
  emaillimit: async () => { if (!pos[0]) { const db = await S.load(), e = C.emailUsage(db), r = C.emailLimitReview(db), ch = r.lastChange;
      out(`email limit ${r.limit} a day (all emails: new + follow-ups + replies), allowed ${r.min}–${r.max} · today ${e.total} sent (new ${e.first}/${C.CONFIG.dailyCaps.email}, follow-ups ${e.followup}, replies ${e.reply}) · limit full today or yesterday: ${r.limitHit ? 'yes' : 'no'}`);
      out(`last 7 days: ${r.sent7} new emails, ${r.bounces7} bounced (${r.bounceRate}%) · sending problems reported: ${r.problems} · spam complaints: ${r.spam} · email follow-ups due now: ${r.followupsDue}${r.followupsDue ? ` (oldest ${r.oldestLate} days late)` : ''} · dropped unsent: ${r.dropped7}`);
      out(ch ? `last change ${ch.at.slice(0, 16).replace('T', ' ')} UTC: ${ch.from} → ${ch.to}${ch.why ? ' (' + ch.why + ')' : ''}` : 'never changed');
      return out(r.advice === 'keep' ? `Advice: keep ${r.limit} (${r.why})` : `Advice: ${r.advice} to ${r.to} (${r.why}). Run: node crm.mjs emaillimit ${r.to} --why "${r.why.replace(/"/g, "'")}"`); }
    const r = await S.tx((db) => C.setEmailLimit(db, pos[0], f.agent || 'crm-manager', f.why || ''));
    out(r.from === r.to ? `email limit stays ${r.to} (allowed ${r.min}–${r.max})` : `email limit ${r.from} → ${r.to} a day (allowed ${r.min}–${r.max})`); },
  // Gmail search queries that find replies and bounces from this agent's emailed leads (paste into search_threads).
  inboxquery: async () => { const db = await S.load(); const L = db.leads.filter((l) => (!pos[0] || l.owner === pos[0]) && l.ids.email && ['contacted', 'replied', 'interested', 'call', 'proposal'].includes(l.stage) && (l.channelsTried || []).includes('email'));
    const q = []; for (let i = 0; i < L.length; i += 20) q.push(`from:(${L.slice(i, i + 20).map((l) => l.ids.email).join(' OR ')}) newer_than:${f.days || 3}d`);
    q.push(`from:(mailer-daemon OR postmaster) newer_than:${f.days || 3}d`); out(q.join('\n')); },
  inbound: async () => { const r = await S.tx((db) => IN.log(db, { app: pos[0], title: pos[1], text: pos.slice(2).join(' ') }));
    out(r.status === 'logged' ? `LOGGED reply from ${r.leadId}: draft your answer (lead ${r.leadId})` : r.status === 'accepted' ? `ACCEPTED ${r.leadId}: write the first LinkedIn message` : `${r.status.toUpperCase()} ${r.why || r.who || r.leadId || ''}`); },
  bounce: async () => { const l = await S.tx((db) => C.bounce(db, pos[0])); out(`BOUNCED ${l.id} → ${l.channel || 'no channel left'}`); },
  touch: async () => { const t = await S.tx((db) => C.touch(db, pos[0], pos[1], pos[2], pos[3], pos[4], { sentiment: f.sentiment, kind: f.kind, variant: f.variant, how: f.how })); out(`${t.id} logged`); },
  handoff: async () => { await S.tx((db) => C.handoff(db, pos[0], pos[2], pos[1])); out('FLAGGED'); },
  stage: async () => { const l = await S.tx((db) => C.setStage(db, pos[0], pos[1], { value: f.value, note: f.note, agent: f.agent || 'abu' })); out(line(l)); },
  note: async () => { await S.tx((db) => C.note(db, pos[0], pos[1], f.agent || 'abu')); out('OK'); },
  assign: async () => { const l = await S.tx((db) => C.assignChannel(db, pos[0], pos[1], f.why)); out(line(l)); },
  dnc: async () => { await S.tx((db) => C.dnc(db, pos[0], pos[1])); out('SUPPRESSED'); },
  sweep: async () => { const r = await S.tx((db) => C.sweep(db)); out(r.length ? r.join('\n') : 'nothing to do'); },
  dedupe: async () => { const r = await S.tx((db) => C.dedupeScan(db, !!f.merge)); out(r.length ? r.join('\n') + (f.merge ? '\nmerged' : '\nrun with --merge to merge') : 'no duplicates'); },
  stats: async () => { const s = C.stats((await S.load()), Number(f.days || 30)); const p = (o) => Object.entries(o).map(([k, v]) => k + ':' + v).join(' ');
    out(`leads ${s.total} | needsAbu ${s.needsAbu} | drafts pending ${s.pendingDrafts} | dup blocked ${s.dupBlocked} | pipeline ${s.pipelineValue} | won ${s.wonValue}`);
    out('stage ' + p(s.byStage)); out('service ' + p(s.byService)); out('source ' + p(s.bySource)); out('region ' + p(s.byRegion));
    Object.entries(s.channels).forEach(([c, v]) => out(`${c} leads ${v.leads} sent ${v.sent} replied ${v.replied} (${Math.round(v.rate * 100)}%) won ${v.won}`));
    const vs = Object.entries(s.variants); if (vs.length) out('variants ' + vs.map(([k, v]) => `${k}:${v.replied}/${v.sent}`).join(' ')); },
  // CRM Manager: agent + CRM health. --fix applies the safe repairs (withdraw dead/duplicate drafts, fix owners, close stuck sequences).
  health: async () => { const h = f.fix ? await S.tx((db) => M.health(db, { fix: true })) : M.health(await S.load());
    const ag = Object.entries(h.agents).map(([a, x]) => `${x.status === 'ok' ? '✓' : '!'} ${a.padEnd(17)} ${x.status.padEnd(9)} last ${x.lastActiveAgo.padEnd(9)} queue ${x.queue} · late follow-ups ${x.overdue} · drafts waiting ${x.pending} · sent 24h ${x.sent24} · found 24h ${x.found24}`).join('\n');
    out(`health score ${h.score}/100\n\nAGENTS\n${ag}\n\nISSUES\n${h.issues.map((i) => `${i.level.toUpperCase().padEnd(5)} [${i.area}] ${i.text}${i.ids.length ? ' → ' + i.ids.join(' ') : ''}`).join('\n') || 'none'}${h.fixed.length ? '\n\nFIXED\n' + h.fixed.join('\n') : ''}`); },
  analytics: async () => { const a = M.analytics(await S.load(), Number(f.days || 30));
    const tbl = (o, n = 8) => Object.entries(o).slice(0, n).map(([k, g]) => `  ${String(k).slice(0, 26).padEnd(26)} ${String(g.contacted).padStart(4)} contacted · ${String(g.replyRate).padStart(3)}% replied · ${g.positiveRate}% positive · ${g.won} won${g.value ? ' $' + g.value : ''}`).join('\n') || '  (no data yet)';
    out(`LAST ${a.days} DAYS\nfunnel: ${a.funnel.map(([k, v]) => k + ' ' + v).join(' → ')}\nmedian time to reply: ${a.medianHoursToReply ?? '-'}h · replies came after: ${Object.entries(a.replyAfter).map(([k, v]) => k + ' ' + v).join(', ') || '-'}\nopen pipeline $${a.pipeline.open} · won $${a.pipeline.won}\n`
      + `\nBY CHANNEL\n${tbl(a.byChannel)}\nBY SERVICE\n${tbl(a.byService)}\nBY REGION\n${tbl(a.byRegion)}\nBY MESSAGE STYLE\n${tbl(a.byVariant)}\nBY FINDER\n${tbl(a.bySource)}`
      + `\n\nLAST 7 DAYS found/sent/replies: ${a.daily.slice(-7).map((d) => d.day.slice(5) + ' ' + d.found + '/' + d.sent + '/' + d.replies).join(' · ')}\n\nRECOMMENDATIONS\n${a.recommendations.map((r) => '- ' + r).join('\n') || '- none yet'}`); },
  caps: async () => { const db = await S.load(); const u = C.usage(db), e = C.emailUsage(db); out(C.CHANNELS.map((c) => c === 'email' ? `email new ${e.first}/${C.CONFIG.dailyCaps.email} (all emails ${e.total}/${C.emailLimit(db)})` : `${c} ${u[c]}/${C.CONFIG.dailyCaps[c]}`).join(' | ') + ` | instagram+threads+whatsapp ${C.handsendUsed(u)}/${C.CONFIG.dailyCaps.handsend}`); },
  plan: async () => { const p = C.plan(await S.load()); if (f.json) return out(p); const t = p.targets;
    out(`Daily plan ${p.day} (UTC day). Target: ${t.email} new emails + ${t.linkedin} LinkedIn + ${t.handsend} Instagram/Threads/WhatsApp = ${t.email + t.linkedin + t.handsend} outreach`);
    out(`Sent today: new emails ${p.sent.email}/${t.email} · LinkedIn ${p.sent.linkedin}/${t.linkedin} · Instagram/Threads/WhatsApp ${p.sent.handsend}/${t.handsend} (Instagram ${p.sent.instagram}, Threads ${p.sent.threads}, WhatsApp ${p.sent.whatsapp})`);
    out(`Email follow-ups (not part of the 20): sent today ${p.email.followup} · due ${p.email.followupsDue}${p.email.oldestDueDays ? ` (oldest ${p.email.oldestDueDays} days late)` : ''} · all emails today ${p.email.total}/${p.email.limit} (email limit, managed by the CRM Manager)`);
    out(`Waiting to be sent: ${p.waiting.email} new emails · ${p.waiting.linkedin} LinkedIn drafts · ${p.waiting.handsend} Instagram/Threads/WhatsApp drafts`);
    out(`Leads ready, not contacted yet (carried over): email ${p.ready.email} · WhatsApp/Instagram from Maps ${p.ready.mapsHandsend} · Instagram/Threads found on the apps ${p.ready.socialHandsend} · LinkedIn ${p.ready.linkedin}`);
    out(`Google Maps Leads should collect today: ${p.collect.email} leads with an email, ${p.collect.handsend} leads with WhatsApp or Instagram but no email`); },
  report: async () => { const r = await S.tx((db) => C.addReport(db, pos[0], f.file ? fs.readFileSync(f.file, 'utf8') : pos[1])); out('SAVED ' + r.id); },
  find: async () => { const q = pos.join(' ').toLowerCase(); const r = (await S.load()).leads.filter((l) => JSON.stringify([l.name, l.company, l.ids, l.city]).toLowerCase().includes(q)); out(r.length ? lim(r).map(line).join('\n') : 'no match'); },
  list: async () => { const r = (await S.load()).leads.filter((l) => !l.mergedInto && (!f.stage || l.stage === f.stage) && (!f.owner || l.owner === f.owner) && (!f.flag || l.needsAbu)); out(lim(r).map(line).join('\n') || 'empty'); },
  export: async () => { const L = (await S.load()).leads; const cols = ['id', 'name', 'company', 'type', 'city', 'country', 'stage', 'channel', 'owner', 'value'];
    out(cols.concat('email', 'phone', 'instagram', 'linkedin', 'website').join(','));
    L.forEach((l) => out([...cols.map((c) => l[c]), l.ids.email, l.ids.phone, l.ids.instagram, l.ids.linkedin, l.ids.website].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))); },
  chat: async () => { const m = await S.tx((db) => C.unread(db, pos[0])); out(m.length ? m.map((x) => `${x.id} ${x.at.slice(0, 16)} ${x.from === 'abu' ? 'Abu' : C.AGENTS[x.from]?.label || x.from}→${x.to}: ${x.text}`).join('\n') : 'no new messages from Abu or the CRM Manager'); },
  pinned: async () => { const db = await S.load(); const m = (db.chat || []).filter((x) => x.from === 'abu' && (x.to === 'all' || x.to === pos[0])).slice(-Number(f.limit || 12)); out(m.length ? m.map((x) => `${x.at.slice(0, 10)} ${x.text}`).join('\n') : 'none'); },
  say: async () => { const m = await S.tx((db) => C.say(db, pos[0], f.to || 'abu', pos[1], { kind: f.alert ? 'alert' : 'msg', leadId: f.lead || null })); out('POSTED ' + m.id); },
  seed: async () => { const { buildDemo } = await import('./seed.mjs'); await S.reset(); await S.tx((db) => buildDemo(db)); out('Seeded demo data (' + S.backend + ')'); },
  reset: async () => { if (!f.yes) return out('add --yes to wipe all CRM data'); await S.reset(); out('RESET'); },
};

await (H[cmd] || H.help)();
return OUT.join('\n');
}

