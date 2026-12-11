#!/usr/bin/env node
// Lead finder for the Google Maps Leads agent. Searches Google Maps through Firecrawl, skips closed, weak and chain
// businesses and anything already in the CRM, then checks the best websites for email, WhatsApp, Instagram and weak spots.
// Prints one short line per business, so raw API output never reaches the agent.
//
//   node scripts/maps-find.mjs search "dental clinic" --region "Dubai, UAE" [--pages 1] [--check 8] [--out /tmp/maps.json]
//        10 credits per page of 20 businesses + 1 credit per website checked (--check N, default 8; 0 = none)
//   node scripts/maps-find.mjs site https://example.com          check one website (1 credit, +1 with --contact)
//   node scripts/maps-find.mjs next                               which region × category to do next (free)
//
// Needs FIRECRAWL_API_KEY (or a network secret for api.firecrawl.dev; then any value works).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const [cmd, ...rest] = process.argv.slice(2);
const pos = [], f = {};
for (let i = 0; i < rest.length; i++) rest[i].startsWith('--') ? (f[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true) : pos.push(rest[i]);
const KEY = process.env.FIRECRAWL_API_KEY || 'proxy-injected';
let credits = 0;

async function fc(body) {
  const r = await fetch('https://api.firecrawl.dev/v2/scrape', { method: 'POST', headers: { authorization: 'Bearer ' + KEY, 'content-type': 'application/json' }, body: JSON.stringify({ ...body, _try: undefined }) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 429 && (body._try || 0) < 3) { await new Promise((ok) => setTimeout(ok, 20000 * ((body._try || 0) + 1))); return fc({ ...body, _try: (body._try || 0) + 1 }); } // rate limit: wait, retry
  if (r.status === 401) throw new Error('HTTP 401: Firecrawl key missing');
  if (!r.ok || j.success === false) throw new Error(`HTTP ${r.status} ${JSON.stringify(j.error || j).slice(0, 160)}`);
  credits += j.data?.creditsCost ?? j.data?.metadata?.creditsUsed ?? 0;
  return j.data;
}
async function mapsSearch(query, country, cursor) {
  const d = await fc({ alexandria: [{ provider: 'firecrawl-maps', capability: 'businesses/search', options: { query, ...(country ? { country } : {}), include_opening_hours: false, ...(cursor ? { cursor } : {}) } }], timeout: 90000 });
  const res = d?.alexandria?.[0] || {}; if (res.error) throw new Error('maps search: ' + JSON.stringify(res.error).slice(0, 200));
  return { places: res.data?.results || res.records || [], cursor: res.data?.has_more ? res.data.next_cursor : null };
}

// ---------- website check ----------
const BOOKING = /(calendly|acuityscheduling|setmore|simplybook|booksy|fresha|vagaro|mindbody|zocdoc|opentable|resy\.com|sevenrooms|tablecheck|square\.site\/book|squareup\.com\/appointments|janeapp|cliniko|practo|bookings?\.|\/book(ing)?(-|\/|$|\?)|appointment|schedule-?online|book-?now|book an appointment)/i;
const BUILDER = [['Wix', /wix\.com|wixstatic|_wixCssImports/i], ['GoDaddy', /godaddy|img1\.wsimg\.com/i], ['Squarespace', /squarespace/i], ['Weebly', /weebly/i], ['Jimdo', /jimdo/i], ['Blogger', /blogger\.com|blogspot/i], ['Webflow', /webflow/i], ['Shopify', /cdn\.shopify|shopify\.com/i], ['Duda', /dudaone|multiscreensite/i]];
const BADMAIL = /(example|sentry|wixpress|domain\.com|email\.com|@mysite\.|@yoursite|@yourdomain|@company\.com|@website\.com|yourname|test@|@\dx|\.(png|jpe?g|gif|svg|webp)$|godaddy|squarespace|cloudflare|mhtml|blink|frame-|noreply|no-reply|wordpress|@sentry)/i;
// Big hotel and retail brands: marketing is done at head office, not reachable here.
const CHAIN = /\b(sofitel|hilton|marriott|hyatt|sheraton|westin|ritz|four seasons|jumeirah|atlantis|accor|novotel|ibis|radisson|intercontinental|holiday inn|crowne plaza|taj|oberoi|itc|w hotel|fairmont|kempinski|shangri|mandarin oriental|st\.? regis|anantara|starbucks|mcdonald|kfc|subway|domino|pizza hut|costa coffee|nando|equinox|anytime fitness|gold'?s gym|planet fitness|f45|orangetheory|cult\.?fit|aspen dental|bupa|apollo|fortis|max healthcare|kaya|vlcc|re\/max|keller williams|coldwell|century 21|sotheby|savills|knight frank|foxtons|mccann|ogilvy|publicis|saatchi|leo burnett|bbdo|ddb|tbwa|grey group|havas|dentsu|wpp|wunderman|vml|r\/ga|accenture song|deloitte digital)\b/i;
const YEAR = new Date().getFullYear();
const social = (u) => /instagram\.com|facebook\.com|fb\.com|linktr\.ee|tiktok\.com/i.test(u || '');

async function checkSite(url, contact) {
  const out = { emails: [], whatsapp: false, instagram: null, facebook: null, tiktok: null, booking: false, builder: null, mobile: true, https: true, year: null, error: null };
  const scrape = async (u) => fc({ url: u, formats: ['rawHtml', 'links'], onlyMainContent: false, maxAge: 7 * 864e5, timeout: 30000 });
  let d; try { d = await scrape(url); } catch (e) { out.error = e.message.slice(0, 60); return out; }
  const read = (d) => {
    const h = d?.rawHtml || '', links = d?.links || [];
    for (const l of links) {
      if (/^mailto:/i.test(l)) out.emails.push(decodeURIComponent(l.slice(7).split('?')[0]).toLowerCase());
      if (/wa\.me\/|api\.whatsapp\.com|whatsapp\.com\/send/i.test(l)) out.whatsapp = true;
      if (!out.instagram && /instagram\.com\/(?!p\/|reel\/|explore|accounts)([A-Za-z0-9_.]{2,30})/i.test(l)) out.instagram = l.match(/instagram\.com\/([A-Za-z0-9_.]{2,30})/i)[1];
      if (!out.facebook && /facebook\.com\/(?!sharer|share|plugins|dialog|tr\b)[^/?#]+/i.test(l)) out.facebook = l.split('?')[0];
      if (!out.tiktok && /tiktok\.com\/@[\w.]+/i.test(l)) out.tiktok = l.match(/tiktok\.com\/(@[\w.]+)/i)[1];
      if (BOOKING.test(l)) out.booking = true;
    }
    for (const m of h.replace(/<script[\s\S]*?<\/script>/gi, ' ').match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,10}/g) || []) out.emails.push(m.toLowerCase());
    if (BOOKING.test(h.slice(0, 400000))) out.booking = true;
    if (/wa\.me\/|api\.whatsapp\.com/i.test(h)) out.whatsapp = true;
    out.builder ||= (BUILDER.find(([, re]) => re.test(h.slice(0, 300000))) || [])[0] || null;
    if (/<meta[^>]+generator[^>]+wordpress/i.test(h) && !out.builder) out.builder = 'WordPress';
    out.mobile = /name=["']viewport/i.test(h);
    const ys = [...h.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => +m[1]).filter((y) => y > 1995 && y <= YEAR);
    if (ys.length) out.year = Math.max(...ys);
    out.https = /^https:/i.test(d?.metadata?.url || url);
    return links;
  };
  const links = read(d);
  if (contact && !out.emails.length) { const c = links.find((l) => /\/(contact|contact-us|get-in-touch|about)\b/i.test(l)); if (c) { try { read(await scrape(c)); } catch {} } }
  out.emails = [...new Set(out.emails)].filter((e) => !BADMAIL.test(e)).slice(0, 3);
  return out;
}

// ---------- scoring ----------
const VISUAL = /(agency|studio|production|fitness|gym|yoga|pilates|spa|aesthetic|salon|restaurant|cafe|bar|hotel|real estate|realtor|interior|boutique|clinic|dental|coach|brand)/i;
const bookable = (c) => BOOKABLE.test(c) && !/agency|marketing|advertis/i.test(c);
const BOOKABLE = /(clinic|dental|dentist|spa|aesthetic|salon|fitness|gym|yoga|pilates|studio|restaurant|physio|chiropract|vet|coach|consult)/i;
function judge(p, s) {
  const sig = [], svc = new Set(); let fit = 50; const cat = (p.categories || []).join(' ') + ' ' + p.name;
  if (!p.website || social(p.website)) { sig.push(p.website ? 'website is only a social page' : 'no website'); svc.add('websites'); fit += 20; }
  else if (s && s.error) sig.push('site not checked (did not load)');
  else if (s) {
    if (!s.mobile) { sig.push('not mobile-friendly'); svc.add('websites'); fit += 12; }
    if (s.year && s.year < YEAR - 2) { sig.push(`site last updated ${s.year}`); svc.add('websites'); fit += 10; }
    if (!s.https) { sig.push('no https'); svc.add('websites'); fit += 5; }
    if (s.builder && /Wix|GoDaddy|Weebly|Jimdo|Blogger/.test(s.builder)) { sig.push(`${s.builder} template`); svc.add('websites'); fit += 6; }
    if (!s.booking && bookable(cat)) { sig.push('no online booking'); svc.add('automation'); fit += 10; }
  }
  if ((p.review_count || 0) >= 300) { sig.push('busy (lots of reviews)'); fit += 8; if (bookable(cat)) svc.add('automation'); }
  if (s?.instagram || VISUAL.test(cat)) { if (s?.instagram) sig.push('on Instagram'); if (VISUAL.test(cat)) { svc.add('editing'); svc.add('ai-ads'); } }
  if (s && !s.error && !s.emails.length && !s.whatsapp && !s.instagram && !p.phone_e164) fit -= 20;
  if ((p.rating || 0) >= 4.6) fit += 4;
  return { sig, services: [...svc].slice(0, 2), fit: Math.max(10, Math.min(98, fit)) };
}
// Mobile vs landline where it's clear (WhatsApp works on mobiles). Unknown → leave undefined.
function waGuess(e164) {
  if (!e164) return undefined;
  if (/^\+9180/.test(e164)) return undefined;
  if (/^\+1\d{10}$/.test(e164)) return false; // US/Canada: mobile and landline look the same and businesses rarely use WhatsApp // Bangalore landlines and some mobiles share +91 80
  if (/^\+9715\d{8}$|^\+91[6-9]\d{9}$|^\+447\d{9}$|^\+614\d{8}$|^\+3538[3-9]\d{7}$|^\+65[89]\d{7}$|^\+642\d{7,9}$/.test(e164)) return true;
  if (/^\+971[2-49]\d{7}$|^\+91[1-5]\d{9}$|^\+44[12]\d{8,9}$|^\+9718\d+$|^\+44(800|808|3)\d+$/.test(e164)) return false;
  return undefined;
}
const COUNTRY = { usa: 'us', us: 'us', uk: 'gb', uae: 'ae', canada: 'ca', australia: 'au', singapore: 'sg', ireland: 'ie', 'new zealand': 'nz', india: 'in' };
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const clip = (s, n = 60) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);
function crmCheck(p, city) {
  const a = ['crm.mjs', 'check', '--company', p.name, '--city', city];
  if (p.place_id) a.push('--place', p.place_id); if (p.phone_e164) a.push('--phone', p.phone_e164); if (p.website && !social(p.website)) a.push('--web', host(p.website));
  try { return execFileSync('node', a, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return 'CHECK-FAILED ' + clip(e.stderr || e.message, 80); }
}

const CMDS = {
  async search() {
    const cat = pos.join(' '), region = f.region; if (!cat || !region) throw new Error('usage: search "<category>" --region "<City, Country>"');
    const [city, ctry = city] = region.split(',').map((x) => x.trim()), country = COUNTRY[ctry.toLowerCase()] || null;
    const minRev = Number(f['min-reviews'] ?? 10), pages = Math.min(Number(f.pages || 1), 3), nCheck = Number(f.check ?? 8);
    const keep = [], skipped = {}, domains = {}; const skip = (w) => (skipped[w] = (skipped[w] || 0) + 1);
    let cursor, seen = new Set();
    const all = [];
    for (let i = 0; i < pages; i++) { const r = await mapsSearch(`${cat} in ${city}`, country, cursor); all.push(...r.places); cursor = r.cursor; if (!cursor) break; }
    for (const p of all) { const h = host(p.website); if (h) domains[h] = (domains[h] || 0) + 1; }
    for (const p of all) {
      if (seen.has(p.feature_id || p.place_id)) continue; seen.add(p.feature_id || p.place_id);
      if (p.business_status && p.business_status !== 'operational') { skip('closed'); continue; }
      if ((p.rating ?? 5) < 3.8) { skip('rating < 3.8'); continue; }
      if (CHAIN.test(p.name) || CHAIN.test(p.website || '')) { skip('big brand / hotel'); continue; }
      if ((p.review_count ?? 0) < minRev) { skip(`< ${minRev} reviews`); continue; }
      const h = host(p.website);
      if (h && domains[h] >= 3) { skip('chain (3+ branches)'); continue; }
      if (h && keep.some((k) => host(k.p.website) === h)) { skip('another branch'); continue; }
      const st = crmCheck(p, city), status = st.split(' ')[0];
      if (status !== 'NEW') { console.log(`${status.padEnd(10)} ${p.name}${status === 'DUP' ? '  [' + st.slice(4, 50) + ']' : ''}`); skip(status.toLowerCase()); continue; }
      keep.push({ p, s: null });
    }
    // Check websites for the most promising first: busy businesses with a real site.
    // Then any other site whose business has no direct contact yet (only a phone that isn't a known WhatsApp mobile): 1 credit each, up to --max-extra (default 12).
    const withSite = keep.filter((k) => k.p.website && !social(k.p.website)).sort((a, b) => (b.p.review_count || 0) - (a.p.review_count || 0));
    const order = withSite.slice(0, nCheck);
    order.push(...withSite.filter((k) => !order.includes(k) && waGuess(k.p.phone_e164) !== true).slice(0, Number(f['max-extra'] ?? 12)));
    for (const k of order) k.s = await checkSite(k.p.website, false);
    const leads = [];
    for (const { p, s } of keep) {
      const j = judge(p, s), wa = s?.whatsapp ? true : waGuess(p.phone_e164);
      const ids = { phone: p.phone_e164 || undefined, whatsapp: wa, website: p.website && !social(p.website) ? p.website.split('?')[0] : undefined, mapsPlaceId: p.place_id || p.feature_id,
        email: (s?.emails || []).find((e) => !/^(jobs?|careers?|hr|recruit\w*|privacy|legal|billing|accounts?|abuse|webmaster|postmaster|dmca|press)@/i.test(e)), instagram: s?.instagram || (/instagram\.com\/([\w.]+)/i.exec(p.website || '') || [])[1] };
      const contact = [ids.email && '✉ ' + ids.email, ids.instagram && '@' + ids.instagram, ids.phone && (wa === true ? 'WA ' : wa === false ? '☎ ' : '📱? ') + ids.phone].filter(Boolean).join(' · ');
      console.log(`NEW  fit ${String(j.fit).padStart(2)}  ${p.name} · ★${p.rating ?? '?'} (${p.review_count ?? 0}) · ${contact || 'no contact found'}${s ? '' : p.website && !social(p.website) ? ' · site not checked' : ''} · ${j.sig.join(', ') || 'no obvious gap'} → ${j.services.join('+') || '?'}`);
      leads.push({ company: p.name, category: (p.categories || [cat])[0], type: 'local', city, country: ctry, region, services: j.services, fit: j.fit,
        insight: `★${p.rating} from ${p.review_count} reviews${j.sig.length ? '; ' + j.sig.join(', ') : ''}`, rating: p.rating, reviews: p.review_count,
        ids: Object.fromEntries(Object.entries(ids).filter(([, v]) => v !== undefined && v !== null && v !== '')), signal: p.place_id ? `https://www.google.com/maps/place/?q=place_id:${p.place_id}` : '' });
    }
    const sk = Object.entries(skipped).map(([k, v]) => `${v} ${k}`).join(', ');
    console.log(`\n${leads.length} new · ${all.length} found · ${order.length} sites checked${sk ? ' · skipped: ' + sk : ''} · credits used: ${credits}${cursor ? ' · more pages available (--pages 2)' : ''}`);
    if (f.out) { fs.writeFileSync(f.out, JSON.stringify(leads, null, 1)); console.log(`saved ${leads.length} → ${f.out}`);
      try { execFileSync('node', ['crm.mjs', 'mapsdone', 'add', `${cat} | ${region}`], { cwd: ROOT }); } catch {} }
  },
  async site() {
    const u = pos[0]; if (!u) throw new Error('usage: site <url>');
    const s = await checkSite(/^https?:/.test(u) ? u : 'https://' + u, !!f.contact);
    console.log(JSON.stringify(s)); console.log(`credits used: ${credits}`);
  },
  // Round-robin over active regions × categories; progress is kept in the CRM (crm mapsdone).
  async next() {
    const regions = CONFIG.regions.filter((r) => r.active).map((r) => r.name), cats = CONFIG.mapsCategories;
    const done = new Set(execFileSync('node', ['crm.mjs', 'mapsdone'], { cwd: ROOT, encoding: 'utf8' }).split('\n').map((l) => l.trim()).filter((l) => l.includes(' | ')));
    const pairs = []; for (const c of cats) for (const r of regions) pairs.push(`${c} | ${r}`);
    const todo = pairs.filter((p) => !done.has(p)), list = (todo.length ? todo : pairs).slice(0, Number(f.n || 4));
    console.log(list.map((p) => { const [c, r] = p.split(' | '); return `node scripts/maps-find.mjs search "${c}" --region "${r}" --out /tmp/maps.json`; }).join('\n'));
    console.log(`\n${pairs.length - todo.length}/${pairs.length} region × category pairs done${todo.length ? '' : ' (all done once; starting a new round)'}`);
  },
};
if (!CMDS[cmd]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(cmd ? 1 : 0); }
CMDS[cmd]().catch((e) => { console.error('ERROR ' + e.message); process.exit(1); });
