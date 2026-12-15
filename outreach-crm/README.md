# Outreach CRM: five agents and one shared CRM

Five Claude Code agents find leads and contact them for Abu's four services (video editing, AI ads, websites & web apps, AI agents & automation). They all write to **one CRM**. The CRM makes sure the same business is never contacted twice or on two platforms at the same time.

```
 Google Maps Leads ── email, WhatsApp, Instagram ─┐
 LinkedIn (finds + drafts) ───────────────────────┼─→ CRM MANAGER ──┬─ Gmail agent: 20 new emails a day + follow-ups
 Instagram & Threads (finds + drafts) ────────────┘   one lead,      ├─ LinkedIn: 20 drafts a day, Abu sends
                                                      one platform   └─ Instagram/Threads/WhatsApp: 30 drafts a day, Abu sends
                                                         │ replies → Needs you (Abu) → back to the agent
```

## Live CRM
**https://abu-outreach-crm.vercel.app** (password-protected). It's hosted on Vercel with data in the Supabase project `outreach-crm`.
- **Team chat:** a WhatsApp-style group with you and the 5 agents. "Everyone" gets a reply from all of them; a private thread gets a reply from that agent. The CRM Manager can update leads straight from chat ("mark Saffron Table won, $900"). Agents read your messages at the start of every shift and post alerts when they need you.
- **Always-on:** all five agents run as Claude scheduled tasks in the cloud: CRM Manager every 3h, Gmail Outreach every 2h, LinkedIn and Instagram/Threads/WhatsApp 5 times a day, Google Maps Leads once a day. See **ACCOUNT-ACCESS.md**.
- **Daily target: 70 outreach.** 20 new emails (sent automatically; follow-ups go on top, within a daily email limit of 40 to start, at most 60, that the CRM Manager manages), 20 LinkedIn and 30 Instagram/Threads/WhatsApp in any mix (drafted for Abu to send). `node crm.mjs plan` shows the day's progress, the leads carried over and how many new leads Google Maps Leads should collect.
- **Two links in every message:** https://abu-portfolio-ten.vercel.app/ and the work page that fits the lead. The CRM adds whichever is missing when a draft is saved.
- Agents use the live CRM by setting `CRM_URL` and `CRM_AGENT_TOKEN`.

## Run it locally

```bash
cd outreach-crm
node crm.mjs seed        # optional: fictional demo data so you can look around
node server.mjs          # CRM UI → http://localhost:4400
node crm.mjs reset --yes # wipe the demo data before real use
```

Requires Node 20 or newer. There are no packages to install. The data is stored in `data/crm.json`, which git ignores because it holds private lead data.

**Run the agents** with Claude Code from this folder:

| Command | What it does |
|---|---|
| `/outreach-run` | Runs one full cycle: manager → 3 finders → manager dedup → 3 outreach agents → manager brief |
| `/crm Saffron Table said yes, $900, call Friday` | The CRM manager applies your update |
| `/brief` | Analysis of the last 7 days |
| "use the maps-leads agent for dentists in Dubai" | Runs one agent on its own |

## The agents (`.claude/agents/`)

| Agent | Model | Job |
|---|---|---|
| `crm-manager` | Sonnet | Keeps the day at 70 outreach (20 new emails, 20 LinkedIn, 30 Instagram/Threads/WhatsApp), manages the daily email limit for follow-ups, gives each lead one platform, blocks second first-contacts, merges duplicates, rotates leads with no reply after 21 days, carries unused leads over and tells Google Maps Leads how many to collect, applies your updates, writes briefs. Never messages anyone. |
| `maps-leads` | Haiku | Google Maps Leads: mines Google Maps by region and category for each lead's email, WhatsApp and Instagram. Collects only what today's plan still needs. Finds leads only. |
| `maps-outreach` | Sonnet | Gmail Outreach: emails the Maps leads that have an email (20 new a day; follow-ups go on top, within the email limit the CRM Manager manages) through Zapier Gmail and answers email replies |
| `linkedin-outreach` | Sonnet | Finds people on LinkedIn to message and recent posts asking for Abu's services, and drafts connection notes, comments and messages for Abu to send |
| `social-outreach` | Sonnet | Instagram, Threads & WhatsApp: drafts messages for Maps leads with no email (WhatsApp/Instagram) and for clients it finds on Instagram and Threads; Abu sends them |

All agents share `playbook/services.md` (what you sell, who buys it, buying signals, proof), `playbook/rules.md` (the protocol) and `playbook/messages.md` (message variants).

## How repeats and spam are prevented

1. **Identity matching.** Every lead is fingerprinted by email, business domain, phone (last 10 digits), Instagram/Threads handle (the same handle on both), LinkedIn slug, Maps place ID, and company name + city. A business that turns up on Maps, Instagram and LinkedIn becomes **one lead**. Later finds only add the new contact details to it.
2. **Claim gate.** An agent must get `OK` from `crm claim` before a first message. The claim is refused if another agent owns the lead, if the CRM assigned a different channel, if the daily cap is reached, or if the lead is on the do-not-contact list.
3. **One channel at a time, at most two ever.** The manager picks the channel from the lead type (creator, local business or B2B) and the contact details it has. Once a channel has 20 or more sends, it also uses that channel's real reply rate. The second channel is tried only after the full sequence plus a 21-day cooldown.
4. **Suppression.** If a lead says "stop" on any platform, every one of its identities is blocked everywhere, including future finds.

## Improvements on top of your original plan

- **Approval queue (Needs you → Drafts).** Agents draft messages. You approve, edit or "Send myself" (opens the app with the text ready). You can set each channel to `auto`, `approve` or `manual` in `config.json`.
- **Handoff rules.** Agents stop and flag you when a lead asks about price, wants a call, sends a brief, is upset, or after 3 exchanges.
- **Daily caps and send windows per platform** (9:00–18:00 in the lead's local time) to protect your LinkedIn, Instagram and WhatsApp accounts.
- **Follow-up cadence** of day 0, 3, 7 and 14, then the lead is closed as "no response" and later rotated to another channel or moved to nurture.
- **A/B learning.** Each first message is tagged with a variant, and the brief reports which variants and channels get replies.
- **Fit score (0–100)** so the best leads are contacted first.
- **WhatsApp is manual by default.** Cold-messaging scraped numbers breaks WhatsApp's terms and gets numbers banned. You send with one tap from the CRM.

## Token-saving design

- The CLI returns one line per lead. Agents ask only for their own queue (`queue`, `due`, `lead <id>`) and never read the whole CRM.
- Lead research is saved once as a one-sentence `insight`, so nobody researches the same lead again.
- Leads are added in batches with `add --file`. The cheaper Haiku model handles lead mining, and Sonnet handles writing.
- Agents read only the playbook section they need.

## CRM CLI

`node crm.mjs help`: `check`, `add`, `queue`, `due`, `claim`, `lead`, `draft`, `approved`, `sent`, `touch`, `handoff`, `stage`, `note`, `assign`, `dnc`, `sweep`, `dedupe`, `stats`, `caps`, `report`, `find`, `list`, `export`.

## What the agents need on your side

- **Claude in Chrome**, logged in to LinkedIn, Instagram and Threads, for browsing and sending at human speed.
- **Gmail connector** for email (already connected in this workspace).
- **Firecrawl**, or the browser, for Google Maps and website enrichment.
- Fill in your prices and real case studies in `playbook/services.md` and your regions in `config.json`.
