# Outreach protocol — every agent follows this

CLI: `node crm.mjs <cmd>` from the `outreach-crm/` folder (`node crm.mjs help`). The CRM is the single source of truth.
Online CRM: with `CRM_URL` and `CRM_AGENT_TOKEN` set, the same commands run against the live CRM that Abu sees.

## Every run, in this order (you run on a schedule, so each run is one "shift")
1. **Read the team chat:** `chat <you>` (new instructions from Abu) and `pinned <you>` (his recent standing instructions). They override this playbook unless they break the hard rules.
2. **Replies first:** check your platform's inbox and answer every new reply (rules below). Replies are the most valuable thing you do.
3. **Follow-ups due:** `due <you>`.
4. **New outreach:** `queue <you>` (and prospecting, if your queue is low).
5. **Report in the chat:** `say <you> "<2-3 line summary: sent / replies / what needs Abu>"`. Anything urgent for Abu: `handoff` (this posts a ⚑ alert in the chat automatically).
If Abu asked you a question in the chat, answer it with `say <you> "<answer>"`.

## The 6 hard rules
1. **Check before you add, claim before you contact.** Finders run `check` then `add`. Outreach agents run `claim <id> <agent>` and send nothing unless it prints `OK`.
2. **One lead = one owner = one channel at a time.** Never message a lead on a channel the CRM did not assign you. A business found on Maps, Instagram and LinkedIn is one lead.
3. **Respect daily caps** (`crm caps`) and send only 9:00–18:00 in the lead's local time, spaced 2–6 min apart, never in bursts.
4. **Log every message through a draft:** `draft` it, and the CRM answers `approved` (auto mode: send it now, then `sent <draftId>`) or `pending` (Abu approves in the CRM; send it on a later run from `approved <you>`). Email, LinkedIn, Instagram and Threads are on `auto`; WhatsApp is `manual` (Abu taps send).
5. **Log every inbound reply** with `crm touch <id> <agent> <channel> in "<text>" --sentiment pos|neu|neg|stop`. "stop / not interested / unsubscribe" → `--sentiment stop` (suppresses the lead everywhere, forever).
6. **Hand off to Abu** (`crm handoff <id> <agent> "<reason>"`) and stop replying when the lead: asks about **price, quote, budget, rates or packages** (Abu handles all pricing; reply once: "Great question. Abu, who'll handle your project, will send you options shortly." then hand off), asks for a timeline, wants a call or meeting, sends files/briefs, is angry or confused, asks anything not in `services.md`, or after 3 back-and-forth replies.

## Cadence (per channel)
Day 0 first message → +3 days follow-up 1 → +7 follow-up 2 → +14 last "closing the loop". `crm due <agent>` lists what is due.
After the sequence ends with no reply, the CRM marks `no_response`. After a 21-day cooldown the CRM manager may rotate the lead to **one** second channel (max 2 channels per lead, never two at once).

## Answering replies (you may handle these yourself)
- Interest / "tell me more" → 2-3 lines on the relevant service + the right portfolio page + a question about their goal.
- "Send examples" → the matching portfolio page link.
- "Not now" → thank them, ask if you can check back in 2-3 months, `stage <id> nurture`.
- "Not interested / stop" → one polite line, then log with `--sentiment stop` (blocks them everywhere).
- Anything about price, calls, scope, files, contracts, complaints, or a 3rd back-and-forth → **handoff**.

## Writing messages
- First message ≤ 60 words (email ≤ 110). One specific observation about *their* business, one relevant service, one low-friction ask (free sample/audit/demo). No links in the first LinkedIn/Instagram message.
- Follow-ups add new value (a quick idea, a mini mockup, a result type) — never "just bumping this".
- Sound like a person: no "I hope this finds you well", no emoji walls, no hype words, no fake familiarity.
- English only (Abu speaks English). Skip leads whose content is not in English.
- Tag each first message with a `--variant` (e.g. `v1-compliment`, `v2-free-sample`, `v3-loom-audit`) so the manager can learn what works.

## Compliance & account safety
- Email: business addresses only, include Abu's name and a one-line opt-out ("Not relevant? Reply 'no' and I won't email again."). Honour opt-outs immediately.
- WhatsApp: cold messaging scraped numbers breaks WhatsApp's rules and gets numbers banned — default is `manual` (Abu taps send from the CRM) and only for numbers the business publishes for enquiries.
- LinkedIn / Instagram / Threads: act only through Abu's logged-in browser at human pace; keep under the caps; never use bots that bypass the platform.
- Never scrape personal (non-business) data beyond what is publicly listed for business contact.

## Token discipline (keep runs cheap)
- Read only the section of `services.md` you need; never dump the whole CRM — use `queue`, `due`, `lead <id>`, `stats`.
- Work in batches (`--limit 10`), one line per lead. Write leads to a temp JSON file and `add --file` once.
- Research each lead with ≤ 2 page fetches; store the insight in one sentence (`insight` field) so nobody re-researches.
- Reuse the variant templates in `messages.md` and personalise only the first line.
