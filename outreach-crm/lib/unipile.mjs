// Unipile client: sends Instagram DMs from Abu's connected account and receives replies by webhook.
// Needs UNIPILE_DSN (e.g. api8.unipile.com:13851) and UNIPILE_API_KEY. Off when either is missing.
const E = process.env;
export const ready = () => !!(E.UNIPILE_DSN && E.UNIPILE_API_KEY);
const base = () => (/^https?:\/\//.test(E.UNIPILE_DSN) ? E.UNIPILE_DSN : 'https://' + E.UNIPILE_DSN).replace(/\/+$/, '') + '/api/v1';

async function api(path, { method = 'GET', form, json } = {}) {
  const headers = { 'X-API-KEY': E.UNIPILE_API_KEY, accept: 'application/json' };
  let body;
  if (form) { body = new FormData(); for (const [k, v] of Object.entries(form)) [].concat(v).forEach((x) => body.append(k, x)); }
  if (json) { body = JSON.stringify(json); headers['content-type'] = 'application/json'; }
  const r = await fetch(base() + path, { method, headers, body });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t.slice(0, 200) }; }
  if (!r.ok) { const e = new Error(`unipile ${method} ${path.split('?')[0]} → ${r.status} ${j.title || j.detail || j.type || j.raw || ''}`.trim()); e.status = r.status; throw e; }
  return j;
}

let cachedAccount = null;
export async function igAccount() {
  if (E.UNIPILE_IG_ACCOUNT_ID) return E.UNIPILE_IG_ACCOUNT_ID;
  if (cachedAccount) return cachedAccount;
  const a = (await api('/accounts')).items || [];
  const ig = a.find((x) => (x.type || '').toUpperCase() === 'INSTAGRAM');
  if (!ig) throw new Error('No Instagram account connected in Unipile yet');
  return (cachedAccount = ig.id);
}
export async function accounts() { return ((await api('/accounts')).items || []).map((a) => ({ id: a.id, type: a.type, name: a.name, status: a.sources?.[0]?.status || a.status })); }

const handleOf = (h) => String(h || '').replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/[/?#].*$/, '');
export async function igUser(handle) {
  const account_id = await igAccount();
  const u = await api(`/users/${encodeURIComponent(handleOf(handle))}?account_id=${encodeURIComponent(account_id)}`);
  return { pid: u.provider_messaging_id || u.provider_id, providerId: u.provider_id, name: u.name || [u.first_name, u.last_name].filter(Boolean).join(' '), followers: u.follower_count ?? u.followers_count, private: u.is_private };
}

// Sends `text` to a lead. Reuses the chat when we have one; otherwise starts a new one by username.
export async function sendInstagram(lead, text) {
  const account_id = await igAccount();
  if (lead.ids.igChat) {
    const r = await api(`/chats/${encodeURIComponent(lead.ids.igChat)}/messages`, { method: 'POST', form: { text } });
    return { chatId: lead.ids.igChat, messageId: r.message_id };
  }
  const u = lead.ids.igPid ? { pid: lead.ids.igPid } : await igUser(lead.ids.instagram);
  const r = await api('/chats', { method: 'POST', form: { account_id, text, attendees_ids: u.pid } });
  return { chatId: r.chat_id, messageId: r.message_id, pid: u.pid };
}

export async function registerWebhook(url) {
  const existing = (await api('/webhooks')).items || [];
  for (const w of existing) if ((w.request_url || w.url || '').split('?')[0] === url.split('?')[0]) await api(`/webhooks/${w.id}`, { method: 'DELETE' });
  return api('/webhooks', { method: 'POST', json: { request_url: url, source: 'messaging', name: 'outreach-crm', headers: [{ key: 'Content-Type', value: 'application/json' }] } });
}

// Normalises a Unipile "message_received" webhook payload.
export function parseHook(p) {
  const s = p.sender || {};
  return {
    event: p.event, accountType: (p.account_type || '').toUpperCase(), accountId: p.account_id, chatId: p.chat_id, messageId: p.message_id,
    text: typeof p.message === 'string' ? p.message : p.message?.text || p.text || '',
    fromPid: s.attendee_provider_id, fromName: s.attendee_name, fromUrl: s.attendee_profile_url || '',
    fromSelf: !!(p.account_info?.user_id && s.attendee_provider_id && p.account_info.user_id === s.attendee_provider_id) || p.is_sender === true,
  };
}
