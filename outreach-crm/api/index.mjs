// Vercel function: every /api/* request lands here (see vercel.json).
import { handle } from '../lib/api.mjs';

export default async function (req, res) {
  let body = req.body;
  if (body === undefined) { let b = ''; for await (const c of req) b += c; body = b ? JSON.parse(b) : {}; }
  if (typeof body === 'string') body = body ? JSON.parse(body) : {};
  const u = new URL(req.url, 'http://x'); const r = await handle(req.method, u.pathname, req.headers, body || {}, u.search.slice(1));
  res.statusCode = r.status; for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v); res.end(r.body);
}
