// Replies that arrive without Abu typing them in: LinkedIn notification emails read by the LinkedIn agent from Gmail
// (CLI `inbound`). Also understands Android notification formats, should phone forwarding ever be added.
// parse() turns a notification into {channel, who, text, kind}; match() finds the lead; log() records it.
import * as C from './core.mjs';

const APPS = {
  'com.whatsapp': 'whatsapp', 'com.whatsapp.w4b': 'whatsapp', whatsapp: 'whatsapp',
  'com.instagram.android': 'instagram', 'com.instagram.lite': 'instagram', instagram: 'instagram',
  'com.instagram.barcelona': 'threads', threads: 'threads',
  'com.linkedin.android': 'linkedin', linkedin: 'linkedin', 'linkedin-email': 'linkedin',
  'whatsapp business': 'whatsapp', 'instagram lite': 'instagram', 'threads, an instagram app': 'threads',
};
// Summaries and system lines that are not a person's message.
const NOISE = /^(\d+ new messages?|\d+ messages? from \d+ chats?|checking for new messages|whatsapp web is currently active|backup|you have \d+|missed (voice|video) call|incoming (voice|video) call|ongoing call|calling…?|ringing…?|new login|.*\b(liked|reacted to) your (message|reply|post|comment|story)\b.*|.*\bstarted following you\b.*|.*\bviewed your profile\b.*|.*\bendorsed you\b.*)$/i;
const MEDIA = /^(📷|🎥|🎤|📎|🖼️)?\s*(photo|video|voice message|audio|sticker|gif|document|image|attachment)\s*$/i;

export function parse(n) {
  const channel = APPS[String(n.app || '').toLowerCase()] || (n.channel && APPS[n.channel]) || null;
  const clean = (v) => (/^\{.*\}$/.test(String(v || '').trim()) ? '' : String(v || '')).replace(/\s+/g, ' ').trim(); // an unfilled {placeholder} is empty
  const short = clean(n.text), big = clean(n.big);
  let who = clean(n.title), text = big.length > short.length && big.startsWith(short.slice(0, 20)) ? big : short || big, kind = 'message';
  if (!channel || !text) return { skip: 'not a supported app or empty' };
  if (channel === 'whatsapp') {
    if (/ \(\d+ messages?\)$/.test(who)) who = who.replace(/ \(\d+ messages?\)$/, '');
    if (/@| [:@] /.test(who) && / @ | : /.test(who)) return { skip: 'group chat' }; // "Group @ Name" / "Name @ Group"
  }
  if (channel === 'instagram') { // "Instagram" / "handle: message" or title = handle
    const m = text.match(/^([\w.]{2,30}):\s+(.+)$/); if (m && (/^instagram$/i.test(who) || !who)) { who = m[1]; text = m[2]; }
    const r = text.match(/^([\w.]{2,30}) (sent you a message|wants to send you a message)\.?$/i); if (r) return { channel, who: r[1], text: '(sent a message, open Instagram to read it)', kind };
  }
  if (channel === 'threads') { // "handle replied to your thread: text" / "handle mentioned you: text"
    const m = text.match(/^([\w.]{2,30}) (replied|mentioned you|quoted your|messaged you)[^:]*:\s*(.+)$/i) || (who + ' ' + text).match(/^([\w.]{2,30}) (replied|mentioned you|quoted your|messaged you)[^:]*:\s*(.+)$/i);
    if (m) { who = m[1]; text = m[3]; }
  }
  if (channel === 'linkedin') {
    const acc = (who + ' ' + text).match(/^(.+?) (has )?accepted your invitation/i) || text.match(/^(.+?) (has )?accepted your invitation/i);
    if (acc) return { channel, who: acc[1].replace(/^linkedin\s*/i, '').trim(), text: 'accepted your invitation', kind: 'accepted' };
    const m = text.match(/^(.+?) (sent you a message|messaged you)[:.]?\s*(.*)$/i); if (m) { who = m[1]; text = m[3] || '(sent a message, open LinkedIn to read it)'; }
    who = who.replace(/^linkedin\s*[:·-]?\s*/i, '');
  }
  if (NOISE.test(text) || NOISE.test(who + ' ' + text)) return { skip: 'notification is not a message' };
  if (MEDIA.test(text)) text = `(sent a ${text.replace(/^\W+/, '').toLowerCase()})`;
  return { channel, who, text, kind };
}

const loose = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// Leads we actually wrote to: the only people whose messages count as replies.
export function match(db, p) {
  const contacted = db.leads.filter((l) => !l.mergedInto && !l.demo && (l.touchCount || l.channelsTried?.length || l.liRequestedAt));
  const meta = ['instagram', 'threads'];
  const onCh = (l) => (l.channelsTried || []).concat(l.channel || []).some((c) => c === p.channel || (meta.includes(c) && meta.includes(p.channel)));
  const digits = C.norm.phone(p.who);
  if (p.channel === 'whatsapp' && digits.length >= 8) {
    const hit = contacted.find((l) => [l.ids?.phone, l.ids?.whatsapp].some((v) => typeof v === 'string' && C.norm.phone(v).slice(-9) === digits.slice(-9)));
    if (hit) return hit;
  }
  if (meta.includes(p.channel)) {
    const h = C.norm.handle(p.who), hit = contacted.find((l) => [l.ids?.instagram, l.ids?.threads].some((v) => v && C.norm.handle(v) === h));
    if (hit) return hit;
  }
  // By name: exact person or business name, then all words of the lead's name inside the sender's name. Only one candidate counts.
  const w = loose(p.who); if (w.length < 3) return null;
  const pool = contacted.filter(onCh);
  const exact = pool.filter((l) => [l.name, l.company].some((x) => x && loose(x) === w));
  if (exact.length === 1) return exact[0];
  const part = pool.filter((l) => [l.name, l.company].some((x) => { const t = loose(x).split(' ').filter((s) => s.length > 1); return t.length && t.every((s) => w.split(' ').includes(s)); }));
  return part.length === 1 ? part[0] : null;
}

// Records the reply. Returns {status, leadId?, accepted?}. Same text from the same lead within a day is ignored.
export function log(db, n) {
  const p = parse(n);
  if (p.skip) return { status: 'skipped', why: p.skip };
  const l = match(db, p);
  db.inbound ||= { last: null, unmatched: [] };
  db.inbound.last = { at: new Date().toISOString(), channel: p.channel };
  if (!l) { db.inbound.unmatched = [{ at: db.inbound.last.at, channel: p.channel, who: p.who, text: p.text.slice(0, 200) }, ...db.inbound.unmatched].slice(0, 20); return { status: 'unmatched', who: p.who, channel: p.channel }; }
  if (p.kind === 'accepted') { if (l.liConnectedAt) return { status: 'duplicate', leadId: l.id }; C.accepted(db, l.id); return { status: 'accepted', leadId: l.id }; }
  const day = Date.now() - 864e5;
  if (db.touches.some((t) => t.leadId === l.id && t.dir === 'in' && Date.parse(t.at) > day && loose(t.text) === loose(p.text))) return { status: 'duplicate', leadId: l.id };
  C.touch(db, l.id, l.owner || 'crm-manager', p.channel, 'in', p.text, { kind: 'reply' });
  if (p.channel === 'linkedin') C.accepted(db, l.id); // a LinkedIn message means they're connected
  return { status: 'logged', leadId: l.id };
}
