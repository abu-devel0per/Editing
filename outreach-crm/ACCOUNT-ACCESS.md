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

## 3a. Instagram & Threads from your phone (cloud, works today)
Meta has no API for cold DMs, so the cloud agent **finds leads and writes the messages, and you send them in one tap**:
1. The agent searches Threads and Instagram with Firecrawl (`scripts/social-find.mjs`, key saved as a network secret for `api.firecrawl.dev`). It looks first for people publicly asking for editing, ads, websites or automation.
2. Its drafts appear in the CRM under **Needs you**. Tap **Send myself**: the message is copied, Instagram or Threads opens on that person, and you paste and send. The CRM logs it.
3. When someone replies, open their lead, paste their message, and tap **Log reply**. The agent drafts your answer within seconds. If they ask about price, a call or a free sample, it flags you instead.

About 5 seconds per message, and your account only ever sends what you chose to send.

## 3b. Instagram on full autopilot from your phone (Unipile)
No computer needed. The agent sends first messages and follow-ups, and the CRM answers replies within seconds.
1. Sign up at **unipile.com** (7-day free trial, then about $55/month for up to 10 accounts, so LinkedIn and WhatsApp can be added on the same plan later).
2. In the Unipile dashboard: **Accounts → Connect account → Instagram**, and log in with your Instagram (approve the login on your phone if Instagram asks).
3. In the dashboard, copy your **DSN** (looks like `api8.unipile.com:13851`) and create an **API key** (Access tokens).
4. In **Vercel → abu-outreach-crm → Settings → Environment Variables**, add `UNIPILE_DSN` and `UNIPILE_API_KEY` (Production). Tell Claude, which redeploys.
5. Open the CRM → **Agents** → **Instagram auto-send** → **Check**. It should say "Connected", which also switches on instant replies.

Safety: Instagram doesn't officially allow automated DMs, so the CRM sends like a careful human: max 15 new messages a day (raise by 5 a week if all is well), 45–120 seconds apart, only 9:00–18:00 your time, personalised text, and never to anyone already contacted on another platform. If Instagram ever shows a warning, set `dailyCaps.instagram` lower and tell Claude.

## 3c. LinkedIn, Instagram and Threads with your own browser (Mac/Windows only)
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

**Alternative, if you'd rather not keep your computer on:** a unified messaging API such as **Unipile** (paid, around €50/month) connects your LinkedIn, Instagram and WhatsApp through a hosted login and lets cloud agents send and read messages. It's faster, but it still automates your personal accounts, which those platforms' terms don't allow. Ask Claude to add it if you choose it.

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
