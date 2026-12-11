# Giving the agents access to your accounts and keeping them always on

There are two kinds of agents, and they run in different places:

| Runs in the cloud on a schedule (no computer needed) | Runs on your computer (needs your logged-in browser) |
|---|---|
| **CRM Manager**: every 3 hours | **LinkedIn Outreach**: hourly, 9:00–21:00 |
| **Google Maps Leads**: daily | **Instagram & Threads, sending and inbox** (optional, see 3b) |
| **Instagram & Threads, finding leads and drafting** | |
| **Maps Outreach (email part)**: hourly: sends, follows up and **answers email replies** | **Maps Outreach (Instagram/WhatsApp part)**: with the social agent |

The team chat in the CRM is always online. Agents reply there instantly, and the CRM Manager can change leads from the chat. The outreach work itself happens in the scheduled shifts, so a lead's reply is answered within about an hour.

---

## 1. Gmail: email sending and replies (cloud)
Already connected: the **Gmail connector** on your Claude account (abudigitalworks@gmail.com).
- The scheduled cloud shifts use it to send, search for replies and answer them in the same thread.
- **Recommended:** send cold email from a separate address on your own domain (for example `abu@yourstudio.com` on Google Workspace) and warm it up for 2 weeks. Cold email from your main Gmail can hurt its deliverability. Connect that account in Claude → Settings → Connectors → Gmail instead.

## 2. Google Maps: lead search (cloud)
Already connected: **Firecrawl** (search, places data and website scraping). Nothing to do.
Optional and better: a Google Maps Places API key (Google Cloud Console → enable "Places API (New)"). Give it to Claude when asked; it is stored as a network secret, never in the code.

## 3a. Instagram & Threads from your phone (free, works today)
Meta has no free way for software to send cold DMs, and Instagram and Threads don't let any link pre-fill a message. So the agent **does everything except pressing send**:
1. The agent searches Threads and Instagram with Firecrawl (`scripts/social-find.mjs`, key saved as a network secret for `api.firecrawl.dev`). It looks first for people publicly asking for editing, ads, websites or automation, studies their work, and writes a personal message.
2. The message appears in the CRM under **Needs you → Ready to send**. Tap **Send on Instagram** or **Send on Threads**: the message is copied and that person's chat opens in the app. Long-press the message box, **Paste**, **Send**. The CRM logs it and schedules the follow-ups.
3. When someone replies, open their lead in the CRM, paste their message, and tap **Log reply**. The agent writes your answer within seconds and it appears in Ready to send, the same way. If they ask about price, a call or a free sample, it flags you instead.

About 5 seconds per message, costs nothing, and your account only ever sends what you chose to send, so it carries no ban risk.

## 3b. LinkedIn, Instagram and Threads with your own browser (Mac/Windows only)
LinkedIn and Meta offer **no API for sending cold messages**. Agents act through your own logged-in browser at human speed, which is the safest legitimate option.

1. Install the **Claude desktop app** (Mac/Windows) and sign in with this Claude account.
2. Install the **Claude in Chrome** extension. In Chrome, log in to LinkedIn, Instagram and Threads, and leave those tabs logged in.
3. Install Node 22+ and get the code: `git clone https://github.com/abu-devel0per/Editing && cd Editing/outreach-crm`
4. Create `outreach-crm/.env.local` (never commit it) with:
   ```
   CRM_URL=https://abu-outreach-crm-themessmate.vercel.app
   CRM_AGENT_TOKEN=<the agent token from Vercel → abu-outreach-crm → Settings → Environment Variables>
   ```
   and load it before runs (`set -a; . ./.env.local; set +a`), or add both to your shell profile.
5. In the Claude desktop app, open **Claude Code** with the `outreach-crm` folder and create **scheduled tasks**:
   - "Every hour 9:00–21:00: `/agent-shift linkedin-outreach`"
   - "Every hour 9:00–21:00: `/agent-shift social-outreach`"
   - "Every 2 hours 9:00–21:00: `/agent-shift maps-outreach`" (for its Instagram and WhatsApp leads)
   Keep the computer awake and Chrome open while they run.

Safety limits are already set in `config.json` (`dailyCaps`): LinkedIn 25/day, Instagram 25, Threads 20, email 40, WhatsApp 15. Raise them slowly, about +5 a week, only if the accounts look healthy.

## 4. WhatsApp
- **Default (safe):** agents write the WhatsApp message and you tap **Send myself** in *Needs you*, which opens WhatsApp with the message ready. Cold messages to numbers taken from Maps break WhatsApp's rules if automated and get numbers banned.
- **For replies at scale:** move to the **WhatsApp Business Platform (Cloud API)** with a separate business number. Agents can then answer people who message you, within 24 hours of their last message.

## 5. Who can see the CRM
- The CRM is at **https://abu-outreach-crm-themessmate.vercel.app**, behind your password (`CRM_PASSWORD` in Vercel).
- Change the password at any time: Vercel → abu-outreach-crm → Settings → Environment Variables → `CRM_PASSWORD` → redeploy.
- Agents use `CRM_AGENT_TOKEN`, which can only run CRM commands. It cannot read files on the server or reset data.
- Data lives in Supabase project **outreach-crm**. The table is locked; only the server, holding `CRM_DB_SECRET`, can read or write it.

## 6. Smarter chat replies (optional)
The chat uses Vercel AI Gateway's free tier (Gemini Flash, falling back to GPT-5 mini). To use Claude in the chat, add AI Gateway credit in Vercel and set `CHAT_MODEL=anthropic/claude-haiku-5.5` in the project's environment variables.
