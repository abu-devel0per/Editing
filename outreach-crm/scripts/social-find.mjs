#!/usr/bin/env node
// Lead finder for the Instagram & Threads agent. Calls Firecrawl data providers directly
// and prints one short line per candidate, so raw API output never reaches the agent.
//
//   node scripts/social-find.mjs intent "looking for a video editor" [--service editing] [--days 14] [--all]
//   node scripts/social-find.mjs tag ugcads [--service ai-ads]          Instagram hashtag (reels + posts)
//   node scripts/social-find.mjs reels "skincare brand founder"          Instagram reels search
//   node scripts/social-find.mjs profile handle1 handle2 …              followers, bio, link, category
//   node scripts/social-find.mjs ads brand.com [--country US]            is the brand running Meta ads?
//   add --out /tmp/ig.json to save NEW candidates as CRM lead objects (then: crm add --file /tmp/ig.json --agent social-outreach)
//
// Needs FIRECRAWL_API_KEY (or a network secret for api.firecrawl.dev; then any value works).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [cmd, ...rest] = process.argv.slice(2);
const pos = [], f = {};
for (let i = 0; i < rest.length; i++) rest[i].startsWith('--') ? (f[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true) : pos.push(rest[i]);
const KEY = process.env.FIRECRAWL_API_KEY || 'proxy-injected';
let credits = 0;
// Service from the post's own words when --service is left out.
const guessService = (q = '') => [[/edit|reel|video|podcast|youtube|shorts/i, 'editing'], [/\bads?\b|ugc|creative/i, 'ai-ads'], [/web|site|shopify|wordpress|landing|developer/i, 'websites'], [/automat|chatbot|n8n|zapier|make\.com|ai agent|crm/i, 'automation']].filter(([r]) => r.test(q || '')).map(([, s]) => s).slice(0, 1);

async function call(provider, capability, options) {
  const r = await fetch('https://api.firecrawl.dev/v2/scrape', { method: 'POST', headers: { authorization: 'Bearer ' + KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ alexandria: [{ provider, capability, options }], timeout: 90000 }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(`${provider}/${capability}: HTTP ${r.status} ${JSON.stringify(j.error || j).slice(0, 200)}`);
  credits += j.data?.creditsCost || 0;
  const res = j.data?.alexandria?.[0] || {};
  if (res.error) throw new Error(`${provider}/${capability}: ${JSON.stringify(res.error).slice(0, 200)}`);
  return res.data ?? res.records ?? {};
}

// ---- helpers ----
const days = (ts) => ts ? Math.round((Date.now() / 1000 - (typeof ts === 'string' ? Date.parse(ts) / 1000 : ts)) / 86400) : null;
const clip = (s, n = 130) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const SELLER = /\b(i('| a)?m an? (video )?editor|i edit|i offer|my services|starting (at|from)|hire me|available for (work|projects|hire)|open for (work|commissions?|projects)|i need (a )?clients?|dm me (for|to discuss your)|book a call with me|we (offer|provide|help brands)|our services|portfolio below)\b/i;
const LOWBUDGET = /(₹\s?\d{1,4}\b|\brs\.?\s?\d{1,4}\b|\binr\s?\d{1,4}\b|₱|\$\s?(\d|[1-3]\d)\b(?!k)|unpaid|no budget|free (edit|work)|for exposure)/i;
const NONENGLISH = /[^\u0000-ɏ -⯿\u{1F000}-\u{1FFFF}₹₱€£]/u;
function crmCheck(ids) {
  const a = ['crm.mjs', 'check']; for (const [k, v] of Object.entries(ids)) if (v) a.push('--' + k, v);
  try { return execFileSync('node', a, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return 'CHECK-FAILED ' + clip(e.stderr || e.message, 80); }
}
const found = [], shown = new Set();
function emit(c) {
  if (!c.handle || shown.has(c.handle)) return; shown.add(c.handle); // c: {handle, platform, ageDays, likes, text, url, service, extra}
  const ids = { ig: c.handle, threads: c.platform === 'threads' ? c.handle : undefined };
  const st = crmCheck(ids); const status = st.split(' ')[0];
  console.log(`${status.padEnd(10)} @${c.handle} · ${c.platform}${c.ageDays != null ? ` · ${c.ageDays}d` : ''}${c.likes != null ? ` · ♥${c.likes}` : ''}${c.extra ? ' · ' + c.extra : ''} · "${clip(c.text)}" · ${c.url}${status === 'DUP' ? '  [' + st.slice(4, 60) + ']' : ''}`);
  if (status === 'NEW') found.push({ type: 'creator', name: c.name || c.handle, services: c.service ? [c.service] : guessService(c.text), ids: { instagram: c.handle, ...(c.platform === 'threads' ? { threads: c.handle } : {}) },
    insight: c.insight || `${c.platform === 'threads' ? 'Posted on Threads' : 'Instagram post'} ${c.ageDays ?? '?'}d ago: "${clip(c.text, 160)}"`, signal: c.url });
}
function owner(o) { const u = o?.owner || o?.user || o?.node?.owner || {}; return { handle: u.username, name: u.full_name || u.fullName }; }

// ---- commands ----
const C = {
  async intent() {
    const q = pos.join(' '); if (!q) throw new Error('usage: intent "<query>"');
    const d = await call('scrapecreators', 'threads/search-posts', { query: q, trim: true });
    const maxAge = Number(f.days || 14); let skipped = { old: 0, seller: 0, budget: 0, lang: 0 };
    for (const p of d.posts || []) {
      const text = p.caption?.text || '', age = days(p.taken_at), u = p.user || {};
      if (!f.all) {
        if (age != null && age > maxAge) { skipped.old++; continue; }
        if (SELLER.test(text) || SELLER.test(u.full_name || '')) { skipped.seller++; continue; }
        if (LOWBUDGET.test(text)) { skipped.budget++; continue; }
        if (NONENGLISH.test(text)) { skipped.lang++; continue; }
      }
      emit({ handle: u.username, name: u.full_name, platform: 'threads', ageDays: age, likes: p.like_count, text, url: p.url, service: f.service,
        insight: `Asked on Threads ${age}d ago: "${clip(text, 160)}" — warm intent, reply referencing their exact need.` });
    }
    console.error(`skipped: ${Object.entries(skipped).map(([k, v]) => `${v} ${k}`).join(', ')} (use --all to see them)`);
  },
  async tag() {
    const d = await call('scrapecreators', 'instagram/hashtag-posts', { hashtag: pos[0], date_posted: f.window || 'last-month', media_type: f.media || 'all' });
    const seen = new Set();
    for (const p of d.posts || []) { const o = owner(p); if (!o.handle || seen.has(o.handle)) continue; seen.add(o.handle);
      emit({ ...o, platform: 'instagram', ageDays: days(p.taken_at), likes: p.like_count, text: p.caption, url: p.url || `https://www.instagram.com/p/${p.shortcode}/`, service: f.service }); }
  },
  async reels() {
    const d = await call('scrapecreators', 'instagram/search-reels', { query: pos.join(' '), date_posted: f.window || 'last-month' });
    const list = d.reels || d.posts || d.items || []; const seen = new Set();
    for (const p of list) { const r = p.media || p; const o = owner(r); if (!o.handle || seen.has(o.handle)) continue; seen.add(o.handle);
      emit({ ...o, platform: 'instagram', ageDays: days(r.taken_at), likes: r.like_count, text: r.caption?.text || r.caption, url: r.url || `https://www.instagram.com/reel/${r.shortcode || r.code}/`, service: f.service }); }
  },
  async profile() {
    for (const h of pos.map((x) => x.replace(/^@/, ''))) {
      let p = null;
      try { const o = await call('oriane', 'instagram/profile-lookup', { url: `https://www.instagram.com/${h}/`, projection: 'basic' }); p = (o.data?.results || o.results || [])[0]; } catch {}
      if (p) { console.log(`@${h} · ${p.followersCount ?? '?'} followers · ${clip(p.displayName || '', 40)} · "${clip(p.bio || p.biography, 150)}"${p.externalUrl ? ' · ' + p.externalUrl : ''}`); continue; }
      try { const o = await call('fiber-ai', 'instagram/profile', { handle: h }); const x = o.output || o;
        const mail = (x.bio || '').match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0];
        console.log(`@${h} · ${x.followerCount ?? '?'} followers · ${x.isBusinessAccount ? 'business' : 'personal'}${x.businessCategory ? ' (' + x.businessCategory + ')' : ''}${x.isPrivate ? ' · PRIVATE' : ''} · "${clip(x.bio, 150)}"${x.externalUrl ? ' · ' + x.externalUrl : ''}${mail ? ' · email ' + mail : ''}`);
      } catch (e) { console.log(`@${h} · lookup failed: ${clip(e.message, 100)}`); }
    }
  },
  async ads() {
    const d = await call('adyntel', 'meta-ads/library/advertiser', { company_domain: pos[0].replace(/^https?:\/\/(www\.)?|\/.*$/g, ''), country_code: f.country || 'ALL' });
    const ads = d.results || d.ads || [];
    console.log(`${pos[0]} · ${ads.length ? ads.length + '+ active Meta ads' : 'no active Meta ads'}${ads[0] ? ' · e.g. "' + clip(ads[0].snapshot?.body?.text || ads[0].body || ads[0].ad_creative_body || '', 100) + '"' : ''}`);
  },
};

if (!C[cmd]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(cmd ? 1 : 0); }
C[cmd]().then(() => {
  if (f.out && found.length) { fs.writeFileSync(f.out, JSON.stringify(found, null, 1)); console.error(`saved ${found.length} NEW candidates → ${f.out}`); }
  console.error(`firecrawl credits used: ${credits}`);
}).catch((e) => { console.error('error:', e.message); process.exit(1); });
