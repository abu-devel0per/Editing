// Vercel function: every /api/* request lands here (see vercel.json).
import { handle } from '../lib/api.mjs';

export default async function (req, res) {
  let body = req.body;
  if (body === undefined) { let b = ''; for await (const c of req) b += c; body = b ? JSON.parse(b) : {}; }
  if (typeof body === 'string') body = body ? JSON.parse(body) : {};
  const r = await handle(req.method, new URL(req.url, 'http://x').pathname, req.headers, body || {});
  res.statusCode = r.status; for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v); res.end(r.body);
}
