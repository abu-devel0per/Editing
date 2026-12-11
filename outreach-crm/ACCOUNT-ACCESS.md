# Giving the agents access to your accounts and keeping them always on

All agents run in the cloud on a schedule; no computer needed. Email goes out by itself. For Instagram, Threads, LinkedIn and WhatsApp the agents do everything except press send: you tap **Send** in the CRM on your phone, paste, done.

| Agent | Runs | Who presses send |
|---|---|---|
| **CRM Manager** | every 3 hours | nothing to send |
| **Google Maps Leads** | daily | nothing to send |
| **Maps Outreach** | hourly | email: automatic · Instagram/WhatsApp: you |
| **Instagram & Threads** | hourly | you (one tap + paste) |
| **LinkedIn** | hourly | you (one tap + paste) |

The team chat in the CRM is always online. Agents reply there instantly, and the CRM Manager can change leads from the chat. The outreach work itself happens in the scheduled shifts, so a lead's reply is answered within about an hour.

---

## 1. Gmail: email sending and replies (cloud)
Already connected: the **Gmail connector** on your Claude account (abudigitalworks@gmail.com).
- The scheduled cloud shifts use it to send, search for replies and answer them in the same thread. Emails go out only on the recipient's weekdays, 9:00–18:00 their time, max 40 a day; bounced addresses are dropped and the lead moves to WhatsApp or Instagram.
- **Recommended:** send cold email from a separate address on your own domain (for example `abu@yourstudio.com` on Google Workspace) and warm it up for 2 weeks. Cold email from your main Gmail can hurt its deliverability. Connect that account in Claude → Settings → Connectors → Gmail instead.

## 2. Google Maps: lead search (cloud)
Already connected: **Firecrawl** (Google Maps search and website checks), nothing to do. The agent (`scripts/maps-find.mjs`) searches your regions × categories in turn (`config.json` → `regions`, `mapsCategories`), skips chains, weak and duplicate businesses, and checks the busiest ones' websites for email, WhatsApp, Instagram and gaps (no website, old or non-mobile site, no online booking). About 25 credits per 20 businesses. To focus on a city or category, just tell it in the CRM chat ("@maps only Dubai clinics this week").

## 3a. Instagram & Threads from your phone (free, works today)
Meta has no free way for software to send cold DMs, and Instagram and Threads don't let any link pre-fill a message. So the agent **does everything except pressing send**:
1. The agent searches Threads and Instagram with Firecrawl (`scripts/social-find.mjs`, key saved as a network secret for `api.firecrawl.dev`). It looks first for people publicly asking for editing, ads, websites or automation, studies their work, and writes a personal message.
2. The message appears in the CRM under **Needs you → To send**. Tap **Send on Instagram** or **Send on Threads**: the message is copied and that person's chat opens in the app. Long-press the message box, **Paste**, **Send**. The CRM logs it and schedules the follow-ups.
3. When someone replies, the reply is logged by itself (see **5. Replies logged automatically**) and the agent's answer appears in To send within seconds, the same way. If they ask about price, a call or a free sample, it flags you instead.

About 5 seconds per message, costs nothing, and your account only ever sends what you chose to send, so it carries no ban risk.

## 3b. LinkedIn from your phone (free, works today)
LinkedIn has no free API for messages, and you can only message people you're connected to. So the agent works in steps and you tap each one:
1. The agent finds people posting on LinkedIn that they need an editor, ads, a website or automation (`scripts/linkedin-find.mjs`, Firecrawl, about 1 credit per search) and studies their post and company.
2. **Connect:** in **Needs you → To send**, tap **Connect on LinkedIn**. The note is copied and their profile opens. Tap **Connect → Add a note → paste → Send**. (Free accounts get only a few notes a month; when LinkedIn doesn't offer a note, just tap Send.)
3. For very fresh posts there is also **Comment on their post**: tap, paste, post. A helpful public answer gets noticed.
4. **They accepted:** when LinkedIn tells you, open **Needs you → Requests** and tap **They accepted**. The agent writes the first message straight away; tap **Message on LinkedIn**, paste, send. Follow-ups come 3, 7 and 14 days later the same way.
5. **Replies and accepted requests** are logged by themselves (section 5; LinkedIn emails in Gmail are the backup). The answer is drafted within seconds, or you're flagged for price, calls and samples.

Keep it to about 20 connection requests a day (`dailyCaps.linkedin`), well under LinkedIn's weekly limit. Your account only does what you tap, so there's no automation risk.

## 4. WhatsApp
- **Default (free, safe):** agents write the WhatsApp message and you tap **Send on WhatsApp** in *Needs you → To send*: WhatsApp opens on that business with the message already typed; tap send. Unlike Instagram and LinkedIn, no pasting needed. Automating cold WhatsApp messages to numbers from Maps breaks WhatsApp's rules and gets numbers banned, so this stays one tap.
- **For replies at scale:** move to the **WhatsApp Business Platform (Cloud API)** with a separate business number. Agents can then answer people who message you, within 24 hours of their last message.

## 5. Replies logged automatically (Android, free)
Email replies are read from Gmail by the agents. For WhatsApp, Instagram, Threads and LinkedIn there is no free official way for software to read your messages, so your phone forwards the new-message notifications:
1. Install **MacroDroid** (free, Play Store) and give it **Notification access**; turn off battery optimisation for it.
2. **Add macro → Trigger: Notification → Notification received** → *Select applications*: WhatsApp, WhatsApp Business, Instagram, Threads, LinkedIn. Tick **Ignore ongoing/persistent notifications**.
3. **Action: HTTP request** → method **POST** → URL: your link from the CRM (**Agents → Replies logged automatically → Copy my phone link**) → body **Form** with four fields: `app` = `{not_app_package}`, `title` = `{not_title}`, `text` = `{notification}`, `big` = `{not_text_big}`.
4. Save. Ask a friend to message you on WhatsApp: it should show under *Ignored lately* on that card (they're not a lead), which proves the link works.

The CRM keeps only messages from people the agents contacted (matched by phone number, Instagram handle or name) and ignores everything else, so personal chats never enter it. When your phone is off, Android delivers the notifications when it's back on, and they're logged then. Keep notification previews on for these apps (Settings → Notifications), otherwise the text is hidden. If a reply was missed, you can still paste it on the lead and tap **Log reply**.

## 6. Who can see the CRM
- The CRM is at **https://abu-outreach-crm-themessmate.vercel.app**, behind your password (`CRM_PASSWORD` in Vercel).
- Change the password at any time: Vercel → abu-outreach-crm → Settings → Environment Variables → `CRM_PASSWORD` → redeploy.
- Agents use `CRM_AGENT_TOKEN`, which can only run CRM commands. It cannot read files on the server or reset data.
- Data lives in Supabase project **outreach-crm**. The table is locked; only the server, holding `CRM_DB_SECRET`, can read or write it.

## 7. Smarter chat replies (optional)
The chat uses Vercel AI Gateway's free tier (Gemini Flash, falling back to GPT-5 mini). To use Claude in the chat, add AI Gateway credit in Vercel and set `CHAT_MODEL=anthropic/claude-haiku-5.5` in the project's environment variables.
