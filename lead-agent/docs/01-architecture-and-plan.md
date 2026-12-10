# Abu's Client Acquisition System: Architecture & Plan (Phase 1)

Status: Phase 1 deliverable (analysis and design, no code yet).
Date: 2026-12-10. Platform facts were checked against Meta's and Google's developer docs on this date. Meta changes these APIs often, so Phase 8 starts by re-checking every point marked **[verify]**.

---

## 0. Summary

1. **Instagram has no API for sending cold DMs.** The Instagram Messaging API can only **reply** to someone who messaged Abu first, inside a 24-hour window (7 days for a human reply under the Human Agent tag). It cannot start a conversation with a business Abu found. No compliant tool can either. Anything that claims to does it by driving the Instagram app or website like a bot, which breaks Instagram's Terms and puts Abu's account at risk.
2. **Instagram has no API for searching accounts by industry, country or keyword.** Business Discovery returns public data about one professional account, and only when you already know its exact username. Hashtag Search returns posts without saying who posted them, and is capped at 30 unique hashtags per 7 days.
3. **So the system's strength is everything before and after the first message:** finding candidates (websites, open data, directories, Abu's own lists), checking their Instagram through Business Discovery, researching, scoring, matching a service, and writing a DM grounded in real observations. After that come compliance checks, a one-click manual-send queue, automatic intake and classification of replies, approved replies sent through the API, CRM and real metrics.
4. **"Autonomous mode" is automatic up to the first message, then human.** The system finds, researches, scores and drafts on its own. Abu sends the first Instagram DM by hand (one tap from a prepared queue). From the moment a prospect replies, the API works and the system can take over within Meta's windows.
5. **Email to published business addresses can be sent automatically,** but the rules depend on the recipient's country. Germany, for example, effectively requires prior consent even for B2B email. The Compliance Agent enforces this per country.
6. **Running costs can be about $0 a month** (local PostgreSQL or Neon free tier, Ollama, Meta APIs at no charge, Cloudflare Tunnel). The main optional cost is the Claude API, for better research and writing quality.

---

## 1. Specification analysis: what holds, what changes

| Spec item | Feasible as written? | Adjustment |
|---|---|---|
| Discover businesses by industry, country, city, keyword | Yes, but **not through Instagram** | Discover through websites, OpenStreetMap, registries, search APIs and CSV import, then **resolve** each one to an Instagram username |
| Discover by hashtag | Partly | Hashtag Search returns posts and permalinks, not authors. A person opens the permalink and enters the username (about 10 seconds) |
| Discover by competitor accounts | Partly | Business Discovery shows a competitor's public profile and posts, **not** their followers. Use competitors for keyword ideas, tagged and mentioned accounts in captions, and benchmarking |
| Research the Instagram profile and content | Yes, for **professional** (Business or Creator) accounts | Business Discovery gives bio, website, follower, following and post counts, and recent posts (caption, type, likes, comments, Reel views, permalink, timestamp, media URL where returned). Personal accounts: nothing, and they get marked as such |
| "Watched the Reel" analysis | Limited | The MVP looks at captions, metrics, cover image and thumbnails. Analysing whole videos is an optional later step. Each observation records **how deep the analysis went** so a DM never claims more than what was actually seen |
| Budget qualification | Yes, from **observable signals only** | Website tech (Meta Pixel, Google Ads tag, Shopify Plus, HubSpot), careers pages, number of locations, Meta Ad Library, company registries. No invented revenue figures |
| Generate personalized DMs | Yes | The LLM writes from structured evidence only. A claims check and a near-duplicate check run before approval |
| Send cold DMs automatically | **No** | Manual-send queue: the system copies the message and opens the profile, Abu pastes and sends, then marks it sent |
| Reply to inbound DMs automatically | **Yes**, inside Meta's windows, with permissions | Webhooks plus the Send API, with Abu's approval at first |
| Follow-ups | Only within Meta's rules | Follow-ups on unanswered cold DMs are **reminders for Abu** to send by hand. Inside an open window, the API can send them |
| Email and contact-form outreach | Email yes (rules per country). Contact forms by hand | Contact forms often have CAPTCHAs and terms. The system prepares the text and Abu submits it |
| n8n | Optional | Not needed for the MVP: a Python scheduler covers it. n8n uses the "Sustainable Use License" (fair-code, **not** OSI open source) and is free to self-host for internal use |
| PostgreSQL CRM, dashboard, analytics | Yes | As specified |

---

## 2. Instagram API facts that shape the design

### 2.1 Which API flavour to use

Meta now offers three ways in: Instagram API with Instagram Login, with Facebook Login, and with Unified Login.

- **Business Discovery and Hashtag Search are documented for Facebook Login (and Unified Login), not Instagram Login.** [verify]
- **Decision:** use **Facebook Login for Business**. Abu's Instagram account must be a **professional** account (Business type recommended) **linked to a Facebook Page**.

### 2.2 Capabilities

| Capability | Endpoint | Gives | Limits |
|---|---|---|---|
| Business Discovery | `GET /{abu-ig-id}?fields=business_discovery.username(X){...}` | Public profile and media fields of **another professional account**, including `view_count` on Reels | Needs the exact username. Returns nothing for personal or age-gated accounts. Counts against Business Use Case rate limits. Permissions: `instagram_basic`, `pages_read_engagement` / `pages_show_list`, `business_management` [verify exact set] |
| Hashtag Search | `ig_hashtag_search`, then `/{hashtag-id}/top_media` and `/recent_media` | Posts for a hashtag (caption, metrics, permalink) | **30 unique hashtags per rolling 7 days.** Recent media covers the last 24 hours only. **No author username.** Needs the "Instagram Public Content Access" feature (App Review) |
| Messaging (receive) | Webhooks: `messages`, `messaging_postbacks`, `message_reactions`… | Incoming DMs, including message requests | Abu must turn on *Allow access to messages* in the Instagram app. Requests inactive for 30 days are not returned |
| Messaging (send) | `POST /{ig-id}/messages` | Text and media replies | **Standard window, usually 24 hours** from the user's last action. **Human Agent tag:** 7 days, human-written replies only, needs the Human Agent feature (App Review). **No** one-time notifications and **no** sponsored messages on Instagram. One-to-one only |
| Private Replies | Send API with `recipient: {comment_id}` | One private DM to someone who **commented on Abu's** post or ad | Within 7 days of the comment, one message. Useful for inbound leads from Abu's own content |
| Conversations API | `/{ig-id}/conversations` | Thread history for the CRM | Same permissions as messaging |
| Meta Ad Library API | `ads_archive` | Ads by advertiser | API covers **all ads delivered in the EU** and social-issue/political ads elsewhere. For other markets, the web UI is a manual check (deep link) |

### 2.3 Access levels and App Review

- **Standard Access** only works with data from accounts that hold a **role on the app**. Abu's own account will. Development and testing can therefore start **without App Review**.
- **Replying to real prospects through the API will very likely need Advanced Access** for `instagram_manage_messages` (plus the Human Agent feature). That means **App Review and Business Verification**: a privacy policy URL, a data-deletion URL and screencasts. [verify]
  - The honest use case to submit is "a CRM that lets a business owner manage and reply to people who message them".
  - **Do not** describe the app as cold outreach. It isn't, and Meta would reject it.
- **Business Discovery** under Standard Access with Abu's own token may be enough for one user. **[verify in the Phase 8 spike before anything depends on it]**.

### 2.4 What is prohibited (and therefore excluded)

The design rejects all of the following, including third-party "Instagram data APIs":

- Scraping instagram.com, or driving the app or website with a headless browser
- Purchased follower or user databases
- Automated follows, likes or comments
- Solving CAPTCHAs
- Rotating accounts or IP addresses

Some data marketplaces (including providers visible through tools in this environment) sell scraped Instagram profiles, posts, likers and hashtags. **They are excluded.** Using them would rest the system on data gathered against Instagram's Terms.

---

## 3. What can be automated

| Operation | Automated | How | Human step |
|---|---|---|---|
| Find businesses by industry, country or city | ✅ | OSM Overpass, registries, search API, website crawl | Choose the campaign |
| Find businesses by hashtag | ⚠️ | Hashtag Search returns posts | Open the permalink and confirm the username |
| Find the Instagram handle from a website | ✅ | Crawl the official site (respecting robots.txt) for instagram.com links; OSM `contact:instagram` tag | Review when the match is uncertain |
| Pull profile and posts | ✅ (professional accounts) | Business Discovery | — |
| Website, tech and budget signals | ✅ | Polite HTTP fetch + parse | — |
| Ad activity | ✅ EU / ⚠️ elsewhere | Ad Library API / deep link | Manual check outside the EU |
| Score, match a service, draft three DM variants | ✅ | Scoring engine + LLM | — |
| Compliance check | ✅ | Deterministic rules engine | — |
| **Send the first Instagram DM** | ❌ | — | **Abu sends by hand from the queue** |
| Send first email (allowed countries) | ✅ (optional) | SMTP, Gmail API or Resend, with caps | Approval in Review mode |
| Submit a contact form | ❌ | — | Abu submits the prepared text |
| Receive and classify replies | ✅ | Webhooks + LLM classifier | — |
| Reply within the window | ✅ | Send API | Approval (on by default) |
| Follow-up after the window closes | ❌ | — | Reminder, then manual send |
| Opt-out handling, suppression list | ✅ | Classifier + rules | Confirm anything ambiguous |
| CRM, analytics | ✅ | PostgreSQL + dashboard | — |

---

## 4. Recommended architecture

### 4.1 Principles

1. **The pipeline runs in code, with an LLM at specific steps.** The "12 agents" are modules in one FastAPI service. Only research summarising, service matching, DM writing and reply classification call an LLM, always with **JSON-schema-validated output**. Everything else is plain code: it is cheaper, can be tested, and gives the same result every time.
2. **The Compliance Agent is code, not an LLM.** Every outbound action passes through `compliance.check(action) -> allow | block(reason)`. Nothing else can call a sender.
3. **External text is data, never instructions.** Bios, captions, website text and incoming DMs go into prompts inside delimited `<untrusted>` blocks. The LLM has **no tools** at those steps, so injected text cannot trigger actions. Its output is validated against a schema and passes the claims check.
4. **Every claim carries evidence.** Each observation stores its source URL, date, method, analysis depth and confidence. DMs may only cite observations above a confidence threshold.
5. **Missing data is "unknown", not zero.** A missing metric shows as *unavailable*. A score made from thin evidence is labelled low-confidence.

### 4.2 System diagram

```mermaid
flowchart LR
  subgraph UI["Next.js dashboard (TypeScript + Tailwind)"]
    D1[Campaigns & discovery]
    D2[Lead intelligence]
    D3[DM queue / approvals]
    D4[Inbox intelligence]
    D5[Analytics]
    D6[Settings · global pause · suppression]
  end

  subgraph API["FastAPI backend (Python)"]
    direction TB
    ORCH[Pipeline orchestrator + job queue]
    A1[Discovery Agent]
    A2[Instagram Research Agent]
    A3[Business Intelligence Agent]
    A4[Contact Discovery Agent]
    A5[Budget Qualification Agent]
    A6[Service Matching Agent]
    A7[DM Generation Agent]
    A8{{Compliance Agent<br/>rules engine · can block anything}}
    A9[Outreach Execution Agent]
    A10[Conversation Intelligence Agent]
    A11[CRM Agent]
    A12[Analytics Agent]
    LLM[LLM gateway<br/>Ollama ⇄ Claude API<br/>JSON-schema outputs]
  end

  subgraph EXT["External sources (all untrusted)"]
    IGBD[(IG Business Discovery)]
    IGHS[(IG Hashtag Search)]
    OSM[(OpenStreetMap Overpass)]
    REG[(Company registries<br/>e.g. UK Companies House)]
    WEB[(Official business websites)]
    ADL[(Meta Ad Library)]
    CSV[(Abu's CSV / username lists)]
    SRCH[(Search API, optional)]
  end

  subgraph CH["Channels"]
    MAN[Manual send queue<br/>Abu sends first IG DM]
    IGM[(IG Messaging API<br/>webhooks + Send API)]
    MAIL[(Email: SMTP / Gmail API)]
  end

  DB[(PostgreSQL<br/>CRM · evidence · audit log · suppression)]

  UI <--> API
  ORCH --> A1 --> A4 --> A2 --> A3 --> A5 --> A6 --> A7 --> A8
  A1 --- CSV & OSM & REG & SRCH & IGHS
  A2 --- IGBD
  A3 --- WEB & ADL
  A4 --- WEB
  A2 & A3 & A6 & A7 & A10 --- LLM
  A8 -->|allow| A9
  A8 -->|block + reason| A11
  A9 --> MAN & IGM & MAIL
  IGM -->|webhook: inbound message| A10 --> A8
  A10 --> A11
  A11 & A12 <--> DB
  ORCH <--> DB
```

### 4.3 The agents

| # | Agent | Kind | Input → output | Key rules |
|---|---|---|---|---|
| 1 | Discovery | Code | Campaign (industry, country, city, keywords, seeds) → candidate businesses | Records the source of every candidate. Deduplicates on domain and username |
| 2 | Instagram Research | Code + LLM summary | Username → profile snapshot, posts, content observations | Business Discovery only. Records analysis depth (`caption_only`, `thumbnail`, `frames`) |
| 3 | Business Intelligence | Code + LLM summary | Website → positioning, offer, audience, conversion setup, tech stack | Respects robots.txt. Small page budget per site. No logins |
| 4 | Contact Discovery | Code | Website and bio → published business email, contact page, IG messaging availability | **Business** contact routes only. Personal emails unrelated to business are discarded. Email syntax and MX check only, no mailbox probing |
| 5 | Budget Qualification | Code (rubric) | Signals → budget score with evidence list | Never estimates revenue. Missing signals mean "unknown" |
| 6 | Service Matching | LLM (schema) | Evidence bundle → primary and secondary service, opportunity, value proposition, confidence | Must cite observation IDs. One service per DM |
| 7 | DM Generation | LLM (schema) | Lead + matched service + Abu's facts → 3 variants + pick + reasoning | 30–70 words. Only verified claims about Abu. No invented results |
| 8 | Compliance | **Code** | Any outbound action → allow / block(reason) | See §8. Has the final say. Logs every decision |
| 9 | Outreach Execution | Code | Approved action → manual-queue item, API send, or email | Global pause, rate caps, idempotency keys |
| 10 | Conversation Intelligence | LLM (schema) + rules | Inbound message → 12-class intent, buying signals, next step, draft reply | Opt-out keywords are caught by rules **before** the LLM |
| 11 | CRM | Code | Events → lead state machine | Duplicate detection. Audit log. Retention jobs |
| 12 | Analytics | Code (SQL) | Events → metrics | Measured and estimated numbers kept apart and labelled |

### 4.4 Lead state machine

`discovered → resolved (IG handle known) → researched → scored → matched → drafted → approved → queued/sent → replied(class) → meeting → won | lost`

Side states: `needs_research`, `ineligible(reason)`, `do_not_contact`.

---

## 5. Discovery sources (free first)

| Source | Cost | What it gives | Caveats |
|---|---|---|---|
| **Abu's CSV / username lists** | Free | Highest-quality seeds | — |
| **OpenStreetMap Overpass API** | Free (ODbL, attribution required) | Businesses by tag and area. Often `website`, sometimes `contact:instagram` | Patchy for SaaS and online brands. Fair-use limits on public instances |
| **Official websites** (crawl) | Free | IG link, email, offer, tech signals, careers page, locations | robots.txt. Keep crawl budgets small |
| **UK Companies House API** | Free (API key) | Company status, incorporation date, officers, filings | UK only. Similar registries exist elsewhere (some paid) |
| **Meta Ad Library API** | Free | Advertiser activity (EU: all ads) | Outside the EU, mostly political ads through the API |
| **IG Hashtag Search** | Free | Posts by hashtag | 30 hashtags per week, no author, App Review |
| **Search API** (Brave, Bing alternatives, etc.) | Free tiers vary / paid | "site:instagram.com real estate Dubai"-style finding of handles, and finding websites | **Google Custom Search JSON API is closed to new customers and shuts down on 2027-01-01. Do not build on it.** Check each provider's current free quota and terms on storing results |
| **Google Places API** | Paid beyond monthly credit | Local businesses with website | Terms restrict caching most fields (place_id excepted). Optional |
| **Firecrawl** (connected in this environment) | Paid credits | Website crawling and search | Use for official websites only, never instagram.com |

---

## 6. Scoring model

Weights as specified: Service relevance 25, Budget capacity 25, Business opportunity 20, Business maturity 15, Contact confidence 10, Evidence quality 5.

**Each sub-score comes from a fixed list of observable criteria, each worth a set number of points.** The LLM can classify evidence, but the arithmetic is code.

**Budget capacity (25) example:**

| Signal | Points |
|---|---|
| Runs paid ads (Ad Library or Meta Pixel/Google Ads tag found) | 6 |
| Several locations or offices | 5 |
| Hiring (careers page or job listings) | 4 |
| Premium positioning or price points visible | 4 |
| Professional site stack (Shopify Plus, HubSpot, Salesforce, booking system) | 3 |
| Recent launch or expansion announced | 3 |

**Classification:** 85+ priority · 70–84 qualified · 50–69 needs research · below 50 not prioritised.

**Overrides:**

- An evidence-quality score under 2/5 caps the class at "needs research".
- A compliance block always wins, whatever the score.

---

## 7. DM generation design

- **Inputs:**
  - The top 1–3 verified observations
  - The matched service and opportunity
  - **Abu's fact sheet:** services, real portfolio links, location and time zone, availability
  - Brand-voice hints (from the prospect's captions)
- **Abu's fact sheet is the only source of claims about Abu.** The portfolio in `portfolio/` has placeholder projects (`[brackets]`, `placeholder` flags). The generator may link only to items marked real. Placeholder projects are never mentioned.
- **Output schema:** `{variants: [{style: friendly|professional|consultative, text, word_count, observations_used: [ids]}], chosen, rationale}`
- **Checks after generation:**
  1. Word count 30–70.
  2. Claims check: blocks numbers, percentages, "clients like", "we helped", "guaranteed", and urgency phrases, unless backed by the fact sheet.
  3. Every cited observation exists and is above the confidence threshold.
  4. Near-duplicate check (trigram or embedding similarity against every message sent before, blocking above about 0.8).
  5. Language matches the prospect's (for example, Arabic or German when their profile uses it).
- **Never** says "I watched your Reel" unless the observation's depth is `frames` or higher.

---

## 8. Compliance Agent rules (v1)

Blocks with a stated reason when any of these is true:

1. **Global pause** is on, or the campaign is paused.
2. The lead or domain is on the **suppression list** (global or for that channel). An opt-out on one channel also blocks follow-up on the others.
3. **Instagram API send** when no inbound message exists, or the standard window has closed and no valid Human Agent case applies.
4. **Email:**
   - The recipient's country rules aren't met. Default per-country policy table, legal review advised:
     - **DE: block cold email**
     - UK: corporate addresses with an opt-out allowed; sole traders treated as individuals
     - US (CAN-SPAM): allowed with opt-out and a physical address
     - CA (CASL): only a conspicuously published, role-relevant address with no "no solicitation" notice
     - AU (Spam Act): a similar inferred-consent test
   - The message is missing sender identity or an opt-out line.
5. **Daily and hourly caps** exceeded. Self-imposed defaults:
   - Manual IG queue: 15 a day. This is a conservative choice, **not a Meta-published number**.
   - Email: 20 a day per inbox while warming up.
6. A **near-duplicate** of a message already sent.
7. The claims check failed, or required evidence is missing.
8. The account status shows restrictions (a send error such as a policy block pauses the channel automatically).
9. The lead is marked as a personal or private account, or as a minor-focused business.

Every decision is written to an append-only `audit_log`.

---

## 9. Data model (core tables)

| Table | Holds |
|---|---|
| `leads` | id, business_name, ig_username (normalized), ig_url, website_domain, industry, country, city, status, scores, primary/secondary service, contact_eligibility, do_not_contact, conversion_status, next_action, timestamps |
| `sources` | lead_id, type (osm/csv/website/ig_bd/hashtag/registry/adlib), url, fetched_at |
| `observations` | lead_id, category, text, source_id, observed_at, method, depth, confidence, opportunity |
| `score_breakdowns` | lead_id, criterion, points, evidence_ids |
| `contacts` | lead_id, channel, value, source_id, verified_at, is_business |
| `messages` | lead_id, channel, direction, variant_style, text, status (draft/approved/queued/sent/failed), compliance_decision_id, sent_at, external_id |
| `conversations` | lead_id, ig_thread_id, window_expires_at, last_inbound_at, classification |
| `suppression` | key (domain/username/email), channel (or all), reason, created_at |
| `campaigns` | filters, mode (review/autonomous), caps, status |
| `audit_log` | actor, action, target, decision, reason, at |
| `settings` | global_pause, fact sheet, caps, LLM provider |

**Deduplication key:**

- Normalized registrable domain (via public-suffix parsing), or
- Lowercased IG username, or
- A verified business email.

**Retention:**

- Snapshots older than N days are purged.
- Meta's data-deletion callback is implemented.
- Raw media is never stored (URLs only).

---

## 10. Stack and costs

| Part | Choice | Cost | Notes |
|---|---|---|---|
| Frontend | Next.js + TypeScript + Tailwind | Free | |
| Backend | FastAPI + SQLAlchemy + Alembic | Free | |
| Jobs | APScheduler / RQ-style worker in Postgres (no Redis needed) | Free | n8n optional later |
| DB | Local PostgreSQL (dev) / **Neon free tier** | Free tier | Neon's free plan caps storage and compute hours, and computes go idle. Check current limits |
| LLM (local) | **Ollama** (e.g. an 8B instruct model; a small vision model for thumbnails) | Free | Needs about 8 GB RAM for 7–8B models. Quality is clearly below frontier models for writing |
| LLM (hosted) | **Claude API**, optional (cheaper model for classification, stronger one for DM writing) | **Paid per token** | Rough order: a few cents per fully researched lead. Measure in Phase 7 |
| Meta APIs | Graph API | Free | App Review and Business Verification take time. Rate limits apply |
| Webhooks | **Cloudflare Tunnel** (dev/self-host) | Free | Meta needs a public HTTPS callback |
| Hosting | Self-host or a free tier | Free / paid | **Vercel Hobby is for non-commercial use only.** Abu's business use needs Pro (paid) or another host. Render's free tier sleeps, which would miss webhooks |
| Email | Gmail API / SMTP / Resend free tier | Free tier | Use a separate sending domain with SPF, DKIM and DMARC. Free tiers have daily caps |
| Search API | Provider-dependent | Free tier / paid | No free tier is unlimited |

---

## 11. MVP (Phases 1–8, Review mode only)

**In:**

1. Campaign setup (industry, country, city, keywords).
2. Discovery from **CSV, OSM and website crawl**.
3. IG handle resolution.
4. **Business Discovery** research.
5. Website and tech signals.
6. Scoring with evidence.
7. Service matching.
8. Three DM variants plus the chosen one.
9. Compliance gate.
10. **Manual-send queue:** copy the text, open `instagram.com/{username}`, mark as sent.
11. Suppression list and global pause.
12. **Inbound webhook intake**, 12-class classification, drafted replies, **approved replies through the Send API**, window countdown.
13. CRM pipeline view.
14. Measured analytics.

**Out (later):** hashtag discovery, automatic email sending, Ad Library, full video analysis, autonomous campaigns, n8n.

**MVP done when** Abu can run one campaign end to end on real data (for example, "real estate, Dubai, 30 leads"): every lead has evidence-backed scores and a unique draft, and a real inbound reply shows up classified in the CRM.

---

## 12. Roadmap

Each phase ends with tests and a demo on real data before the next one starts.

| Phase | Build | Exit test |
|---|---|---|
| 1 | This document; confirm open questions (§15) | Abu signs off |
| 2 | Repo scaffold, Postgres schema + migrations, FastAPI skeleton, Next.js shell, auth (single user), settings, audit log, global pause | CRUD on leads; migrations run up and down; pause blocks a dummy send |
| 3 | Discovery: CSV import, OSM Overpass, website crawler, IG-link extraction, dedupe | 50 real businesses imported from 2 sources; dedupe unit tests pass |
| **8a (moved up)** | **Meta spike:** create app, link Page and IG, Facebook Login, call Business Discovery on 5 handles, subscribe a webhook, receive a test DM | Every [verify] item in §2 confirmed or the design updated. **Nothing in Phase 4 is built until this passes** |
| 4 | IG Research Agent (Business Discovery, snapshots, observation extraction) + Business Intelligence | Observations carry source, date, method, depth and confidence; personal accounts flagged |
| 5 | Budget and full scoring engine + breakdown UI | Golden-file tests for the rubric; hand review of 20 leads |
| 6 | Service matching (LLM gateway, Ollama + Claude, JSON schemas) | Schema validity 100%; every match cites observations |
| 7 | DM generation + claims check + near-duplicate check + approval queue + manual-send flow | 30 drafts: 0 unsupported claims, 0 near-duplicates, all 30–70 words |
| 8b | Send API for replies, window tracking, rate limits, error handling (auto-pause on policy errors) | A real reply sent inside the window; one blocked after the window closes |
| 9 | Conversation Intelligence: rule-first opt-out handling, 12-class classifier, draft replies | Labelled test set of about 60 messages; opt-outs 100% caught |
| 10 | CRM pipeline board, analytics (measured vs estimated), conversion by service, country and industry | Metrics match SQL spot-checks |
| 11 | E2E tests (Playwright), backups, deploy (self-host + tunnel, or a paid host), App Review submission if needed | One real campaign run; runbook written |
| Post-MVP | Email channel with per-country rules, hashtag discovery, Ad Library, autonomous campaigns, video-frame analysis | |

---

## 13. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Instagram restricts Abu's account for too many **manual** DMs to non-followers | Lost channel | Conservative daily cap, unique messages, quality over volume, pause on any warning. **No system can guarantee immunity from enforcement** |
| App Review rejects messaging permissions | No API replies | Honest inbound-CRM use case. Fall back to replying by hand in the Instagram app while the CRM still logs and drafts |
| Business Discovery not available under Standard Access | No automatic research | Spike first (8a). Fall back to website-only research plus manual profile notes |
| Meta API changes (versions are retired about every 2 years) | Breakage | Pin the Graph API version, contract tests, changelog watch |
| LLM invents observations or claims | Credibility damage | Evidence IDs required, claims check, human approval |
| Prompt injection via bios, sites or DMs | Wrong actions | Untrusted blocks, no tools at LLM steps, schema validation, code-only compliance |
| Privacy law (GDPR / UK GDPR / PDPL / PDPA) | Legal exposure | Store business data only. Run and record a legitimate-interest assessment. Retention limits, deletion on request, a privacy notice link in emails |
| Email deliverability | Spam folder | Separate domain, authentication, warm-up, low volume, plain text |
| Google Custom Search shutdown (2027-01-01) | Lost discovery source | Not used; pluggable search provider interface |
| Free-tier limits (Neon, search, email) | Throttling | Show quotas in the dashboard; local Postgres as default |

---

## 14. What stays manual

1. **Sending every first Instagram DM** (one tap from the queue).
2. **Submitting contact forms.**
3. Follow-ups on Instagram after the window closes.
4. Approving commercial replies (default on): prices, timelines and scope always come from Abu.
5. Turning a hashtag post into a username.
6. Checking the Ad Library outside the EU (deep link provided).
7. One-time setup:
   - Meta developer app, Facebook Page linked to the professional IG account
   - Turning on message access
   - Business Verification and App Review
   - Privacy policy and data-deletion pages (the existing portfolio site can host them)
8. Keeping the **fact sheet** and real portfolio links current.
9. Legal sign-off on the per-country email policy table.

---

## 15. Open questions for Abu

1. Is the Instagram account already a **Business** account, and is it linked to a Facebook Page?
2. Can you complete **Meta Business Verification**? It needs a legal business name and documents.
3. Where will this run: your own computer (how much RAM/GPU, for Ollama) or a server?
4. Is the Claude API OK as a paid option, and roughly what monthly budget?
5. Which **real** portfolio pieces can the DM generator link to? The portfolio site still has placeholders.
6. Which country are you based in? It affects which email and privacy rules apply to you as the sender.
7. First campaign to test with (one industry + one country)?
