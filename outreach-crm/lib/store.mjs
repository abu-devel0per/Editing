// Storage: Supabase (online, when SUPABASE_URL + CRM_DB_SECRET are set) or a local JSON file.
// Both keep the whole CRM as one versioned document; writes retry on a version conflict.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { empty } from './core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = process.env.CRM_DATA || path.join(ROOT, 'data', 'crm.json');
const SB = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_ANON_KEY, SECRET = process.env.CRM_DB_SECRET;
export const backend = SB && KEY && SECRET ? 'supabase' : 'file';
const fix = (d) => ({ ...empty(), ...d, seq: { ...empty().seq, ...(d?.seq || {}) } });

async function rpc(fn, body) {
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ secret: SECRET, ...body }) });
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.message || 'database error'); e.conflict = /conflict/.test(j.message); throw e; }
  return j;
}
async function read() {
  if (backend === 'supabase') { const r = await rpc('crm_get', {}); return { v: r.version, db: fix(r.doc) }; }
  try { return { v: 0, db: fix(JSON.parse(fs.readFileSync(DATA, 'utf8'))) }; } catch { return { v: 0, db: empty() }; }
}
export const load = async () => (await read()).db;

export async function tx(fn) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const unlock = backend === 'file' ? lockFile() : () => {};
    try {
      const { v, db } = await read();
      const r = await fn(db);
      if (backend === 'supabase') await rpc('crm_put', { expected: v, doc: db });
      else { fs.mkdirSync(path.dirname(DATA), { recursive: true }); const t = DATA + '.' + process.pid + '.tmp'; fs.writeFileSync(t, JSON.stringify(db)); fs.renameSync(t, DATA); }
      return r;
    } catch (e) { if (!e.conflict) throw e; await new Promise((s) => setTimeout(s, 80 * (attempt + 1))); } finally { unlock(); }
  }
  throw new Error('busy, try again');
}
export async function reset() { if (backend === 'supabase') { const { v } = await read(); await rpc('crm_put', { expected: v, doc: empty() }); } else fs.rmSync(DATA, { force: true }); }

function lockFile() {
  const lock = DATA + '.lock', t0 = Date.now();
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch {
      if (Date.now() - t0 > 5000) { try { fs.rmdirSync(lock); } catch {} }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
  return () => { try { fs.rmdirSync(lock); } catch {} };
}
