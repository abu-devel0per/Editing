#!/usr/bin/env node
// Agent-facing CLI. Output is deliberately terse (one line per item) to save tokens.
// Run `node crm.mjs help` for the command list.
import fs from 'node:fs';
import * as C from './lib/core.mjs';

const [cmd = 'help', ...rest] = process.argv.slice(2);
const pos = [], f = {};
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a.startsWith('--')) { const k = a.slice(2); f[k] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; } else pos.push(a);
}
const line = (l) => [l.id, l.company || l.name, l.city, l.type, (l.services || []).join('+'), l.channel || '-', l.owner || '-', l.stage, l.fit ?? '', l.needsAbu ? '⚑' + l.needsAbu : ''].join(' | ');
const idsFromFlags = () => ({ email: f.email, phone: f.phone, instagram: f.ig, threads: f.threads, linkedin: f.linkedin, website: f.web, mapsPlaceId: f.place });
const out = (x) => console.log(typeof x === 'string' ? x : JSON.stringify(x));
const lim = (a) => a.slice(0, Number(f.limit || 15));

const H = {
  help: () => out(`crm <cmd>
  check  --email --phone --ig --threads --linkedin --web --place --company --city   → NEW | DUP <id> ...
  add    '<json>' | --file leads.json   (json: {name,company,role,type:local|b2b|creator,category,city,country,region,services[],fit:0-100,insight,ids:{email,phone,whatsapp,instagram,threads,linkedin,website,mapsPlaceId}})
  queue  <agent> [--limit 15]        first-contact work queue
  due    <agent>                     follow-ups due now
  claim  <id> <agent> [channel]      must pass before any first message
  lead   <id>                        lead card + last touches
  draft  <id> <agent> <channel> "<text>" [--kind first|followup|reply] [--variant v1]
  approved <agent>                   drafts approved by Abu, ready to send
  sent   <draftId>                   mark a draft as sent (logs the touch)
  touch  <id> <agent> <channel> out|in "<text>" [--sentiment pos|neu|neg|stop]
  handoff <id> <agent> "<reason>"    flag for Abu
  stage  <id> <stage> [--value 500] [--note "..."]     stages: ${C.STAGES.join(',')}
  note   <id> "<text>"   assign <id> <channel>   dnc <id> ["reason"]
  sweep                              close finished sequences, rotate cooled-down leads
  dedupe [--merge]                   full duplicate scan
  stats  [--days 30]   caps   report "<title>" --file report.md
  find   "<text>"                    search leads   list [--stage x] [--owner a] [--limit n]
  export > leads.csv   seed   reset --yes`),

  check: () => { const db = C.load(); const m = C.findMatch(db, { ids: idsFromFlags(), company: f.company, city: f.city });
    out(!m ? 'NEW' : m.suppressed ? 'SUPPRESSED ' + m.suppressed : `DUP ${line(m.lead)} (matched ${m.on})`); },
  add: () => { const raw = f.file ? fs.readFileSync(f.file, 'utf8') : pos[0]; const items = [].concat(JSON.parse(raw)); const agent = f.agent || 'manual';
    C.tx((db) => items.forEach((it) => { const r = C.addLead(db, it, it.agent || agent);
      out(r.status === 'added' ? `ADDED ${r.lead.id} ${r.lead.company || r.lead.name} → ${r.lead.channel || 'no channel'} (${r.lead.owner || '-'})`
        : r.status === 'merged' ? `DUP→MERGED ${r.lead.id} on ${r.on}${r.added.length ? ' +' + r.added.join(',') : ''} (owner ${r.lead.owner || '-'})` : `SUPPRESSED ${it.company || it.name}`); })); },
  queue: () => { const q = lim(C.queue(C.load(), pos[0])); out(q.length ? q.map(line).join('\n') : 'empty'); },
  due: () => { const q = lim(C.due(C.load(), pos[0])); out(q.length ? q.map((l) => line(l) + ` | touch#${l.touchCount + 1}`).join('\n') : 'none due'); },
  claim: () => { const r = C.tx((db) => C.claim(db, pos[0], pos[1], pos[2])); out(r.ok ? `OK ${r.lead.id} ${r.lead.channel}${r.note ? ' (' + r.note + ')' : ''}` : 'DENY ' + r.reason); },
  lead: () => { const db = C.load(); const l = C.getLead(db, pos[0]);
    out(line(l)); out('ids ' + JSON.stringify(l.ids)); if (l.insight) out('insight ' + l.insight); if (l.notes) out('notes ' + l.notes.replace(/\n/g, ' / '));
    db.touches.filter((t) => t.leadId === l.id).slice(-Number(f.limit || 5)).forEach((t) => out(`${t.at.slice(0, 10)} ${t.dir === 'out' ? '→' : '←'} ${t.channel} ${t.kind}: ${t.text}`)); },
  draft: () => { const d = C.tx((db) => C.addDraft(db, pos[0], pos[1], pos[2], pos[3], f.kind, f.variant)); out(`${d.id} ${d.status}`); },
  approved: () => { const db = C.load(); const a = db.drafts.filter((d) => d.status === 'approved' && (!pos[0] || d.agent === pos[0]));
    out(a.length ? a.map((d) => { const l = C.getLead(db, d.leadId); return `${d.id} | ${l.id} ${l.company || l.name} | ${d.channel} → ${l.ids[d.channel === 'whatsapp' ? 'phone' : d.channel] || ''} | ${d.text}`; }).join('\n') : 'none'); },
  sent: () => { const d = C.tx((db) => C.setDraft(db, pos[0], 'sent')); out(`SENT ${d.id} ${d.leadId}`); },
  touch: () => { const t = C.tx((db) => C.touch(db, pos[0], pos[1], pos[2], pos[3], pos[4], { sentiment: f.sentiment, kind: f.kind, variant: f.variant })); out(`${t.id} logged`); },
  handoff: () => { C.tx((db) => C.handoff(db, pos[0], pos[2], pos[1])); out('FLAGGED'); },
  stage: () => { const l = C.tx((db) => C.setStage(db, pos[0], pos[1], { value: f.value, note: f.note, agent: f.agent || 'abu' })); out(line(l)); },
  note: () => { C.tx((db) => C.note(db, pos[0], pos[1], f.agent || 'abu')); out('OK'); },
  assign: () => { const l = C.tx((db) => C.assignChannel(db, pos[0], pos[1], f.why)); out(line(l)); },
  dnc: () => { C.tx((db) => C.dnc(db, pos[0], pos[1])); out('SUPPRESSED'); },
  sweep: () => { const r = C.tx((db) => C.sweep(db)); out(r.length ? r.join('\n') : 'nothing to do'); },
  dedupe: () => { const r = C.tx((db) => C.dedupeScan(db, !!f.merge)); out(r.length ? r.join('\n') + (f.merge ? '\nmerged' : '\nrun with --merge to merge') : 'no duplicates'); },
  stats: () => { const s = C.stats(C.load(), Number(f.days || 30)); const p = (o) => Object.entries(o).map(([k, v]) => k + ':' + v).join(' ');
    out(`leads ${s.total} | needsAbu ${s.needsAbu} | drafts pending ${s.pendingDrafts} | dup blocked ${s.dupBlocked} | pipeline ${s.pipelineValue} | won ${s.wonValue}`);
    out('stage ' + p(s.byStage)); out('service ' + p(s.byService)); out('source ' + p(s.bySource)); out('region ' + p(s.byRegion));
    Object.entries(s.channels).forEach(([c, v]) => out(`${c} leads ${v.leads} sent ${v.sent} replied ${v.replied} (${Math.round(v.rate * 100)}%) won ${v.won}`));
    const vs = Object.entries(s.variants); if (vs.length) out('variants ' + vs.map(([k, v]) => `${k}:${v.replied}/${v.sent}`).join(' ')); },
  caps: () => { const db = C.load(); const u = C.usage(db); out(C.CHANNELS.map((c) => `${c} ${u[c]}/${C.CONFIG.dailyCaps[c]}`).join(' | ')); },
  report: () => { const r = C.tx((db) => C.addReport(db, pos[0], f.file ? fs.readFileSync(f.file, 'utf8') : pos[1])); out('SAVED ' + r.id); },
  find: () => { const q = pos.join(' ').toLowerCase(); const r = C.load().leads.filter((l) => JSON.stringify([l.name, l.company, l.ids, l.city]).toLowerCase().includes(q)); out(r.length ? lim(r).map(line).join('\n') : 'no match'); },
  list: () => { const r = C.load().leads.filter((l) => !l.mergedInto && (!f.stage || l.stage === f.stage) && (!f.owner || l.owner === f.owner) && (!f.flag || l.needsAbu)); out(lim(r).map(line).join('\n') || 'empty'); },
  export: () => { const L = C.load().leads; const cols = ['id', 'name', 'company', 'type', 'city', 'country', 'stage', 'channel', 'owner', 'value'];
    out(cols.concat('email', 'phone', 'instagram', 'linkedin', 'website').join(','));
    L.forEach((l) => out([...cols.map((c) => l[c]), l.ids.email, l.ids.phone, l.ids.instagram, l.ids.linkedin, l.ids.website].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))); },
  seed: async () => { await import('./lib/seed.mjs'); },
  reset: () => { if (!f.yes) return out('add --yes to wipe all CRM data'); fs.rmSync(C.DATA, { force: true }); out('RESET'); },
};
try { await (H[cmd] || H.help)(); } catch (e) { console.error('ERR ' + e.message); process.exit(1); }
