# Giving the agents access to your accounts and keeping them always on

All agents run in the cloud on a schedule; no computer needed. Email goes out by itself. For Instagram, Threads, LinkedIn and WhatsApp the agents do everything except press send: you tap **Send** in the CRM on your phone, paste, done.

| Agent | Runs | Who presses send |
|---|---|---|
| **CRM Manager** | every 3 hours | nothing to send |
| **Google Maps Leads** | daily, 06:43 India time | nothing to send |
| **Gmail Outreach** | every 2 hours | automatic, 20 new emails a day + follow-ups |
| **Instagram, Threads & WhatsApp** | 5 times a day | you (one tap + paste), 30 a day together, any mix |
| **LinkedIn** | 5 times a day | you (one tap + paste), 20 a day |

Every message carries two links: https://abu-portfolio-ten.vercel.app/ and the work page that fits the lead.

The team chat in the CRM is always online. Agents reply there instantly, and the CRM Manager can change leads from the chat. The outreach work itself happens in the scheduled shifts, so a lead's reply is answered within a few hours.

---

## 1. Gmail: email sending and replies (cloud)
Emails are sent with **Zapier's Gmail action**, connected to abudigitalworks@gmail.com (the Claude Gmail connector turned the portfolio links into google.com redirects, so it is not used for sending).
- The Gmail Outreach shifts use it to send, search for replies and answer them in the same thread. Emails go out only on the recipient's weekdays, 9:00–18:00 their time, 20 new emails a day; follow-ups go on top, and all emails together stay under the daily email limit the CRM Manager manages (40 to start, at most 60, raised only while bounces stay low); bounced addresses are dropped and the lead moves to WhatsApp or Instagram (the Instagram, Threads & WhatsApp agent).
- **Recommended:** send cold email from a separate address on your own domain (for example `abu@yourstudio.com` on Google Workspace) and warm it up for 2 weeks. Cold email from your main Gmail can hurt its deliverability. Connect that account in Claude → Settings → Connectors → Gmail instead.

## 2. Google Maps: lead search (cloud)
Already connected: **Firecrawl** (Google Maps search and website checks), nothing to do. The agent (`scripts/maps-find.mjs`) searches your regions × categories in turn (`config.json` → `regions`, `mapsCategories`), skips chains, weak and duplicate businesses, and checks the busiest ones' websites for email, WhatsApp, Instagram and gaps (no website, old or non-mobile site, no online booking). About 25 credits per 20 businesses. To focus on a city or category, just tell it in the CRM chat ("@maps only Dubai clinics this week").

## 3a. Instagram & Threads from your phone (free, works today)
Meta has no free way for software to send cold DMs, and Instagram and Threads don't let any link pre-fill a message. So the agent **does everything except pressing send**:
1. The agent searches Threads and Instagram with Firecrawl (`scripts/social-find.mjs`, key saved as a network secret for `api.firecrawl.dev`). It looks first for people publicly asking for editing, ads, websites or automation, studies their work, and writes a personal message.
2. The message appears in the CRM under **Needs you → To send**. Tap **Send on Instagram** or **Send on Threads**: the message is copied and that person's chat opens in the app. Long-press the message box, **Paste**, **Send**. The CRM logs it and schedules the follow-ups.
3. When someone replies, open their lead in the CRM, paste their message, and tap **Log reply**. The agent writes your answer within seconds and it appears in To send, the same way. If they ask about price, a call or a free sample, it flags you instead.

About 5 seconds per message, costs nothing, and your account only ever sends what you chose to send, so it carries no ban risk.

## 3b. LinkedIn from your phone (free, works today)
LinkedIn has no free API for messages, and you can only message people you're connected to. So the agent works in steps and you tap each one:
1. The agent finds people posting on LinkedIn that they need an editor, ads, a website or automation (`scripts/linkedin-find.mjs`, Firecrawl, about 1 credit per search) and studies their post and company.
2. **Connect:** in **Needs you → To send**, tap **Connect on LinkedIn**. The note is copied and their profile opens. Tap **Connect → Add a note → paste → Send**. (Free accounts get only a few notes a month; when LinkedIn doesn't offer a note, just tap Send.)
3. For very fresh posts there is also **Comment on their post**: tap, paste, post. A helpful public answer gets noticed.
4. **They accepted:** when LinkedIn tells you, open **Needs you → Requests** and tap **They accepted**. The agent writes the first message straight away; tap **Message on LinkedIn**, paste, send. Follow-ups come 3, 7 and 14 days later the same way.
5. **Replies:** LinkedIn emails you about new messages and accepted requests, and the agent reads those from Gmail and logs them itself. If one is missed, open the lead, paste the reply and tap **Log reply**. The answer is drafted within seconds, or you're flagged for price, calls and samples.

LinkedIn outreach is capped at 20 a day (`dailyCaps.linkedin`: connection requests, comments and messages together), with at most about 12 connection requests, well under LinkedIn's weekly limit. Your account only does what you tap, so there's no automation risk.

## 4. WhatsApp
- **Default (free, safe):** agents write the WhatsApp message and you tap **Send on WhatsApp** in *Needs you → To send*: WhatsApp opens on that business with the message already typed; tap send. Unlike Instagram and LinkedIn, no pasting needed. Automating cold WhatsApp messages to numbers from Maps breaks WhatsApp's rules and gets numbers banned, so this stays one tap.
- **For replies at scale:** move to the **WhatsApp Business Platform (Cloud API)** with a separate business number. Agents can then answer people who message you, within 24 hours of their last message.

## 5. Who can see the CRM
- The CRM is at **https://abu-outreach-crm-themessmate.vercel.app**, behind your password (`CRM_PASSWORD` in Vercel).
- Change the password at any time: Vercel → abu-outreach-crm → Settings → Environment Variables → `CRM_PASSWORD` → redeploy.
- Agents use `CRM_AGENT_TOKEN`, which can only run CRM commands. It cannot read files on the server or reset data.
- Data lives in Supabase project **outreach-crm**. The table is locked; only the server, holding `CRM_DB_SECRET`, can read or write it.

## 6. Smarter chat replies (optional)
The chat uses Vercel AI Gateway's free tier (Gemini Flash, falling back to GPT-5 mini). To use Claude in the chat, add AI Gateway credit in Vercel and set `CHAT_MODEL=anthropic/claude-haiku-5.5` in the project's environment variables.
