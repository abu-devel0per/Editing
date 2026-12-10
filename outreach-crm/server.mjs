#!/usr/bin/env node
// Serves the CRM UI and a tiny JSON API over the same data file the agents' CLI writes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './lib/core.mjs';

const UI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ui');
const PORT = Number(process.env.PORT || 4400);
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' };

// Actions the UI may run. Every write goes through the same core rules the agents use.
const OPS = {
  stage: (db, a) => C.setStage(db, a.id, a.stage, { value: a.value, note: a.note }),
  note: (db, a) => C.note(db, a.id, a.text),
  assign: (db, a) => C.assignChannel(db, a.id, a.channel, 'set by Abu'),
  dnc: (db, a) => C.dnc(db, a.id, 'set by Abu'),
  resolve: (db, a) => C.resolve(db, a.id),
  handoff: (db, a) => C.handoff(db, a.id, a.reason, 'abu'),
  draft: (db, a) => C.setDraft(db, a.id, a.status, a.text),
  touch: (db, a) => C.touch(db, a.id, 'abu', a.channel, a.dir, a.text, { sentiment: a.sentiment }),
  add: (db, a) => C.addLead(db, a.lead, 'manual'),
  sweep: (db) => C.sweep(db),
  dedupe: (db, a) => C.dedupeScan(db, !!a.merge),
};

http.createServer((req, res) => {
  const send = (code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/db') { const db = C.load(); return send(200, { ...db, config: C.CONFIG, stats: C.stats(db), agents: C.AGENTS }); }
  if (url.pathname === '/api/op' && req.method === 'POST') {
    let b = ''; req.on('data', (c) => (b += c));
    return req.on('end', () => { try { const a = JSON.parse(b); if (!OPS[a.op]) throw new Error('unknown op'); send(200, { ok: true, result: C.tx((db) => OPS[a.op](db, a)) }); } catch (e) { send(400, { ok: false, error: e.message }); } });
  }
  const file = path.join(UI, path.normalize(url.pathname === '/' ? 'index.html' : url.pathname).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(UI) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(404, 'not found', 'text/plain');
  send(200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
}).listen(PORT, () => console.log(`Outreach CRM → http://localhost:${PORT}`));
