// All CRM commands. Used by the local CLI and by the online API (/api/cli).
import fs from 'node:fs';
import * as C from './core.mjs';
import * as S from './store.mjs';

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
  emailplan [agent]                  approved emails, who can get one now (their local 9-18, weekdays), cap left
  sent <draftId> [--thread <gmailThreadId>] [--msg <gmailMessageId>]   after sending an email, keep the thread for follow-ups
  inboxquery [agent] [--days 3]      Gmail queries for replies and bounces   bounce <id>   email bounced → next channel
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
  dedupe [--merge]                   full duplicate scan
  stats  [--days 30]   caps   report "<title>" --file report.md
  find   "<text>"                    search leads   list [--stage x] [--owner a] [--limit n]
  chat <agent>  (new instructions from Abu)   pinned <agent>   say <agent> "<text>" [--to abu|all|<agent>] [--lead <id>] [--alert]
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
  emailplan: async () => { const db = await S.load(), left = C.CONFIG.dailyCaps.email - C.usage(db).email;
    const rows = db.drafts.filter((d) => d.channel === 'email' && d.status === 'approved' && (!pos[0] || d.agent === pos[0])).map((d) => ({ d, l: C.getLead(db, d.leadId) }))
      .filter(({ l }) => l.ids.email && !l.dnc && !l.needsAbu).map((x) => ({ ...x, c: C.leadClock(x.l) }));
    const now = rows.filter((r) => r.c.ok || r.d.kind === 'reply');
    out(`cap left today: ${left}\n` + (rows.map(({ d, l, c }) => `${d.id} ${l.id} ${l.ids.email} | ${d.kind} | ${l.ids.gmailThread ? 'thread ' + l.ids.gmailThread : 'new thread'} | their time ${c.time} ${c.ok || d.kind === 'reply' ? 'SEND NOW' : 'wait'}`).join('\n') || 'nothing approved')
      + `\n${Math.min(now.length, Math.max(0, left))} to send now`); },
  // Gmail search queries that find replies and bounces from this agent's emailed leads (paste into search_threads).
  inboxquery: async () => { const db = await S.load(); const L = db.leads.filter((l) => (!pos[0] || l.owner === pos[0]) && l.ids.email && ['contacted', 'replied', 'interested', 'call', 'proposal'].includes(l.stage) && (l.channelsTried || []).includes('email'));
    const q = []; for (let i = 0; i < L.length; i += 20) q.push(`from:(${L.slice(i, i + 20).map((l) => l.ids.email).join(' OR ')}) newer_than:${f.days || 3}d`);
    q.push(`from:(mailer-daemon OR postmaster) newer_than:${f.days || 3}d`); out(q.join('\n')); },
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
  caps: async () => { const db = await S.load(); const u = C.usage(db); out(C.CHANNELS.map((c) => `${c} ${u[c]}/${C.CONFIG.dailyCaps[c]}`).join(' | ')); },
  report: async () => { const r = await S.tx((db) => C.addReport(db, pos[0], f.file ? fs.readFileSync(f.file, 'utf8') : pos[1])); out('SAVED ' + r.id); },
  find: async () => { const q = pos.join(' ').toLowerCase(); const r = (await S.load()).leads.filter((l) => JSON.stringify([l.name, l.company, l.ids, l.city]).toLowerCase().includes(q)); out(r.length ? lim(r).map(line).join('\n') : 'no match'); },
  list: async () => { const r = (await S.load()).leads.filter((l) => !l.mergedInto && (!f.stage || l.stage === f.stage) && (!f.owner || l.owner === f.owner) && (!f.flag || l.needsAbu)); out(lim(r).map(line).join('\n') || 'empty'); },
  export: async () => { const L = (await S.load()).leads; const cols = ['id', 'name', 'company', 'type', 'city', 'country', 'stage', 'channel', 'owner', 'value'];
    out(cols.concat('email', 'phone', 'instagram', 'linkedin', 'website').join(','));
    L.forEach((l) => out([...cols.map((c) => l[c]), l.ids.email, l.ids.phone, l.ids.instagram, l.ids.linkedin, l.ids.website].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))); },
  chat: async () => { const m = await S.tx((db) => C.unread(db, pos[0])); out(m.length ? m.map((x) => `${x.id} ${x.at.slice(0, 16)} Abu→${x.to}: ${x.text}`).join('\n') : 'no new messages from Abu'); },
  pinned: async () => { const db = await S.load(); const m = (db.chat || []).filter((x) => x.from === 'abu' && (x.to === 'all' || x.to === pos[0])).slice(-Number(f.limit || 12)); out(m.length ? m.map((x) => `${x.at.slice(0, 10)} ${x.text}`).join('\n') : 'none'); },
  say: async () => { const m = await S.tx((db) => C.say(db, pos[0], f.to || 'abu', pos[1], { kind: f.alert ? 'alert' : 'msg', leadId: f.lead || null })); out('POSTED ' + m.id); },
  seed: async () => { const { buildDemo } = await import('./seed.mjs'); await S.reset(); await S.tx((db) => buildDemo(db)); out('Seeded demo data (' + S.backend + ')'); },
  reset: async () => { if (!f.yes) return out('add --yes to wipe all CRM data'); await S.reset(); out('RESET'); },
};

await (H[cmd] || H.help)();
return OUT.join('\n');
}

