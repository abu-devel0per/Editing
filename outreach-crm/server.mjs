#!/usr/bin/env node
// Local server: serves public/ and the same API the online (Vercel) version uses.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from './lib/api.mjs';

const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const PORT = Number(process.env.PORT || 4400);
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

const readBody = (b) => { if (!b) return {}; try { return JSON.parse(b); } catch { return Object.fromEntries(new URLSearchParams(b)); } };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    let b = ''; for await (const c of req) b += c;
    const r = await handle(req.method, url.pathname, req.headers, readBody(b), url.search.slice(1));
    res.writeHead(r.status, r.headers); return res.end(r.body);
  }
  const file = path.join(PUB, path.normalize(url.pathname === '/' ? 'index.html' : url.pathname));
  if (!file.startsWith(PUB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file));
}).listen(PORT, () => console.log(`Outreach CRM → http://localhost:${PORT}`));
