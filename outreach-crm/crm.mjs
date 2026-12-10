#!/usr/bin/env node
// Agent-facing CLI. Terse one-line-per-item output to save tokens. `node crm.mjs help`.
// Online mode: set CRM_URL (e.g. https://your-crm.vercel.app) and CRM_AGENT_TOKEN; commands then run on the server.
import fs from 'node:fs';
const argv = process.argv.slice(2);
try {
  const fi = argv.indexOf('--file');
  if (process.env.CRM_URL) {
    if (fi > -1) { argv.splice(fi, 2, fs.readFileSync(argv[fi + 1], 'utf8')); } // send file contents, not a path
    if (argv[0] === 'report' && fi > -1) { /* report body already inlined as 2nd positional */ }
    const r = await fetch(process.env.CRM_URL.replace(/\/$/, '') + '/api/cli', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.CRM_AGENT_TOKEN || '') }, body: JSON.stringify({ argv }) });
    const j = await r.json().catch(() => ({ error: 'HTTP ' + r.status }));
    if (!r.ok) throw new Error(j.error); console.log(j.out);
  } else { const { run } = await import('./lib/commands.mjs'); console.log(await run(argv, 'abu')); }
} catch (e) { console.error('ERR ' + e.message); process.exit(1); }
