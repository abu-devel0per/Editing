#!/usr/bin/env node
// Sends approved Instagram drafts through the live CRM (which holds the Unipile key), one at a time
// with human-like gaps. Replies always go; first messages and follow-ups respect the send window and daily cap.
//   CRM_URL=https://abu-outreach-crm.vercel.app CRM_AGENT_TOKEN=… node scripts/dispatch.mjs [--max 5]
const URL_ = process.env.CRM_URL || 'https://abu-outreach-crm.vercel.app';
const TOKEN = process.env.CRM_AGENT_TOKEN || 'proxy-injected';
const max = Number(process.argv[process.argv.indexOf('--max') + 1]) || 5;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let sent = 0;
for (let i = 0; i < max; i++) {
  const r = await fetch(URL_ + '/api/dispatch', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: '{"max":1}' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.log('dispatch failed:', r.status, JSON.stringify(j)); process.exit(1); }
  if (j.skipped) { console.log(j.skipped); break; }
  sent += j.sent || 0; if (j.errors?.length) console.log('error:', j.errors.join('; '));
  if (!j.sent || !j.waiting) { console.log(`sent ${sent} · waiting ${j.waiting} · ${j.inWindow ? 'in' : 'outside'} send window · ${j.capLeft} left today`); break; }
  await wait(45e3 + Math.random() * 75e3); // 45–120 s between DMs
}
