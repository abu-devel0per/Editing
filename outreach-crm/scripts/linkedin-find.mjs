#!/usr/bin/env node
// Lead finder for the LinkedIn agent. Searches public LinkedIn posts through Firecrawl (1 credit per page of ~10 posts)
// and prints one short line per author, so raw API output never reaches the agent.
//
//   node scripts/linkedin-find.mjs intent "looking for a video editor" [--service editing] [--days 7|30] [--pages 1] [--all]
//        people posting that they NEED something (job boards, internships, sellers and tiny budgets are filtered out)
//   node scripts/linkedin-find.mjs topic "just launched our d2c brand" [--service ai-ads]
//        fit-based: founders and marketers posting about a moment where Abu's service helps
//   add --out /tmp/li.json to save NEW authors as CRM lead objects (then: crm add --file /tmp/li.json --agent linkedin-outreach)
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

async function search(query, window, cursor) {
  const options = { query, date_posted: window, ...(cursor ? { cursor } : {}) };
  const r = await fetch('https://api.firecrawl.dev/v2/scrape', { method: 'POST', headers: { authorization: 'Bearer ' + KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ alexandria: [{ provider: 'scrapecreators', capability: 'linkedin/search-posts', options }], timeout: 90000 }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(`linkedin search: HTTP ${r.status} ${JSON.stringify(j.error || j).slice(0, 200)}`);
  credits += j.data?.creditsCost || 0;
  const res = j.data?.alexandria?.[0] || {};
  if (res.error) throw new Error('linkedin search: ' + JSON.stringify(res.error).slice(0, 200));
  const d = res.data ?? {};
  return { posts: d.posts || res.records || [], cursor: d.cursor };
}

const clip = (s, n = 130) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const ageDays = (iso) => iso ? Math.round((Date.now() - Date.parse(iso)) / 864e5) : null;
const profileUrl = (u) => { const m = String(u || '').match(/linkedin\.com\/(in|company)\/([^/?#]+)/i); return m ? `https://www.linkedin.com/${m[1].toLowerCase()}/${m[2]}` : null; };
// Filters. Job boards and recruiters repost the same openings; interns and salaried roles are not freelance clients.
// Service from the search words when --service is left out.
const guessService = (q = '') => [[/edit|reel|video|podcast|youtube|shorts/i, 'editing'], [/\bads?\b|ugc|creative/i, 'ai-ads'], [/web|site|shopify|wordpress|landing|developer/i, 'websites'], [/automat|chatbot|n8n|zapier|make\.com|ai agent|crm/i, 'automation']].filter(([r]) => r.test(q)).map(([, s]) => s).slice(0, 1);
const JOBBOARD = /(#job(s|news|alert|search|opening)|job ?alert|apply (now|here|via|at)|opportunity deserves|link in (the )?comments? to apply|referral|we are hiring for (our|a) client|careers?\b.*\bremote|hiring (now|alert)|#remotejobs|#jobsearch|^(a|our) client (is|needs)|for (a|our) client\b)/i;
const INTERN = /\b(intern(ship)?|fresher|trainee|0\s*[-–to]+\s*1\s*years?|stipend)\b/i;
const SALARIED = /\b(salary|lpa|ctc|per month|\/month|\/mo\b|full[- ]?time|in[- ]?office|on[- ]?site|wfo)\b/i;
const SELLER = /\b(i('| a)?m an? (video )?editor|i edit|i offer|my services|starting (at|from)|hire me|available for (work|projects|hire|freelance)|open (to|for) (work|freelance|projects)|we (offer|provide|build|design|help)|i (help|build|design|create)|our (services|clients)|for a living|my clients|book a (free )?call|dm me for|free (audit|consultation)|#(webdesign|webdevelopment|seo|digitalmarketing)\b)\b/i;
const LOWBUDGET = /(₹\s?\d{1,4}\b|\brs\.?\s?\d{1,4}\b|\binr\s?\d{1,4}\b|unpaid|no budget|for exposure|\b\d{1,2}k\s*[-–]\s*\d{1,2}k\b(?!\s*(usd|\$|aed|gbp|£)))/i;
const NONENGLISH = /[^\u0000-ɏ -⯿\u{1F000}-\u{1FFFF}₹€£]/u;
// A real ask near the top of the post ("looking for…", "hiring…", "can anyone recommend…"). Opinion posts by sellers don't have one.
const ASK = /\b(looking for|in search of|need(s|ed)? (a|an|some(one|body)|help)|hiring|we('re| are) hiring|recommend(ation)?s?( for)?|anyone know|can anyone|who (can|does|do you use)|seeking|i have a client who)\b/i;
const BOTNAME = /\b(jobs?|careers?|hiring|recruit\w*|talent|remote ai)\b/i;

function crmCheck(linkedin) {
  try { return execFileSync('node', ['crm.mjs', 'check', '--linkedin', linkedin], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return 'CHECK-FAILED ' + clip(e.stderr || e.message, 80); }
}

async function run(mode) {
  const q = pos.join(' '); if (!q) throw new Error(`usage: ${mode} "<query>"`);
  const d = Number(f.days || (mode === 'intent' ? 7 : 30)), window = d <= 1 ? 'last-day' : d <= 7 ? 'last-week' : d <= 31 ? 'last-month' : 'last-year';
  const pages = Math.min(Number(f.pages || 1), 3), found = [], shown = new Set(), skipped = {};
  const skip = (why) => { skipped[why] = (skipped[why] || 0) + 1; };
  let cursor;
  for (let p = 0; p < pages; p++) {
    const r = await search(q, window, cursor); cursor = r.cursor;
    for (const post of r.posts) {
      const a = post.author || {}, url = profileUrl(a.url), text = post.description || '', age = ageDays(post.datePublished);
      if (!url || shown.has(url)) continue; shown.add(url);
      if (!f.all) {
        if (age != null && age > d + 2) { skip('too old'); continue; }
        if (NONENGLISH.test(text.slice(0, 400))) { skip('not English'); continue; }
        if (BOTNAME.test(a.name || '') || JOBBOARD.test(text)) { skip('job board / recruiter'); continue; }
        if (INTERN.test(text)) { skip('internship / fresher'); continue; }
        if (SELLER.test(text)) { skip('seller'); continue; }
        if (LOWBUDGET.test(text)) { skip('tiny budget'); continue; }
      }
      const job = SALARIED.test(text), ask = ASK.test(text.slice(0, 220));
      if (mode === 'intent' && !ask && !f.all) { skip('no clear ask'); continue; }
      const st = crmCheck(url), status = st.split(' ')[0];
      console.log(`${status.padEnd(10)} ${a.name || '?'}${a.followers ? ` · ${a.followers.toLocaleString()} followers` : ''}${age != null ? ` · ${age}d` : ''}${job ? ' · salaried role' : ''} · "${clip(text)}" · ${post.url}${status === 'DUP' ? '  [' + st.slice(4, 60) + ']' : ''}`);
      if (status === 'NEW') found.push({ type: 'b2b', name: a.name, services: f.service ? [f.service] : guessService(q), ids: { linkedin: url }, followers: a.followers || undefined,
        fit: job ? 55 : mode === 'intent' ? 75 : 60,
        insight: `${mode === 'intent' ? 'Asked on LinkedIn' : 'Posted on LinkedIn'} ${age ?? '?'}d ago${job ? ' (salaried role, pitch freelance/overflow help)' : ''}: "${clip(text, 160)}"`, signal: post.url });
    }
    if (!cursor || !r.posts.length) break;
  }
  const sk = Object.entries(skipped).map(([k, v]) => `${v} ${k}`).join(', ');
  console.log(`\n${found.length} new · ${shown.size} authors seen${sk ? ' · skipped: ' + sk : ''} · credits used: ${credits}`);
  if (f.out) { fs.writeFileSync(f.out, JSON.stringify(found, null, 1)); console.log(`saved ${found.length} → ${f.out}`); }
}

const CMDS = { intent: () => run('intent'), topic: () => run('topic') };
if (!CMDS[cmd]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 11).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(cmd ? 1 : 0); }
CMDS[cmd]().catch((e) => { console.error('ERROR ' + e.message); process.exit(1); });
