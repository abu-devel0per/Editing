# Abu outreach agent

Finds international companies that can afford Abu's services (video editing, AI ads,
AI agents & automation, websites & apps) and show evidence they need them. It then
researches, scores and verifies them, writes personalised emails, checks each
recipient against country email-marketing law, and sends. Once Abu grants standing
authorization it does this without asking per email, and it watches replies, follows
up and keeps the CRM updated.

Free by default: Python, SQLite, local or template text generation, Gmail API.

```
discover ─► research ─► score & tier ─► verify contact ─► compose ─► compliance gate ─► safety gate ─► send
   ▲                                                                                                    │
   └──────────── CRM (SQLite + CSV export) ◄── follow-ups ◄── classify replies / bounces ◄─────────────┘
```

## Quick start (dry run, nothing is sent)

```bash
cd outreach
pip install -e '.[dev]'          # requests, dnspython, pytest
cp settings.example.toml settings.toml
cp campaigns/example.toml campaigns/my-campaign.toml   # fill in [sender], countries, services
cp leads.example.csv data/leads.csv                    # or your own list
python -m abu_outreach run campaigns/my-campaign.toml  # dry run: emails land in data/outbox/*.eml
python -m abu_outreach leads                           # scores, with the evidence behind every point
python -m pytest
```

## Going live (autonomous mode)

1. **Review each target country.** `python -m abu_outreach compliance` lists the rules.
   Every country ships blocked (`reviewed = false`). Read the cited sources in
   `config/compliance/countries.toml`, correct the entry if needed, then set
   `reviewed = true` and `reviewed_on`. For UK/EU, write a legitimate interests
   assessment and set `[compliance] lia_completed = true`. This file is a starting
   point drafted from the official sources, not legal advice.
2. **Connect Gmail** (free): create a Desktop OAuth client in Google Cloud Console with
   the Gmail API enabled, save it as `data/gmail_client_secret.json`, then
   `pip install -e '.[gmail]'` and `python -m abu_outreach gmail-login`. Set
   `[mailer] provider = "gmail"`.
3. **Authorize the campaign:** `python -m abu_outreach authorize campaigns/my-campaign.toml --days 30`
   prints the exact criteria and asks you to type a fixed statement.
4. **Schedule runs**, e.g. cron every 30 minutes on weekdays:
   `*/30 * * * 1-5 cd ~/Editing/outreach && python -m abu_outreach run campaigns/my-campaign.toml`

The authorization is tied to a hash of the campaign file and of the rules for its
countries. Change either one and sending stops until you authorize again. It also
expires after `--days`.

## Controls

| Control | How |
|---|---|
| Global emergency stop | `python -m abu_outreach stop "reason"`, or create the file `data/EMERGENCY_STOP`. Checked before every send. `release-stop` lifts it. |
| Campaign permission | `authorize`, `revoke`, `pause <id>`, `resume <id>` |
| Country gates | `config/compliance/countries.toml`. Unlisted or unreviewed countries are always blocked. |
| Sending limits | `[limits]`: daily new emails, global daily, hourly, spacing, one email per company domain per day, recipient-local business hours and weekdays |
| Duplicate prevention | One contact per company per campaign; idempotency key per (campaign, contact, step); 120-day cooldown across campaigns; anyone who replied leaves automation |
| Bounces & complaints | Bounces and opt-outs are suppressed globally at once. A spam complaint suppresses the whole domain. |
| Auto-pause | `[safety]`: complaints ≥ 1, bounce rate > 3%, opt-out rate > 8% (after 20 sends), or 3 send failures in a row pause the campaign |
| Suppression lists | `suppress <email or domain> [--country XX | --campaign id]` |
| Audit log | Every decision, block, send and suppression goes in a hash-chained, append-only table. `verify-audit` checks it. |
| Status | `status` shows the stop state, authorizations, pauses, interrupted sends, and replies that need Abu |

## What the agent will not do

- Quote prices, negotiate, promise deliverables, timelines or results, or agree to
  terms. Guardrails reject any generated text that does (`guardrails.py`).
- Send replies. Interested replies and questions get a Gmail **draft**, flagged for
  Abu. Questions about pricing, scope or contracts are marked "Abu must answer".
- Invent facts. Employee and location counts are stored only with a source URL.
  Unknown stays unknown: it adds no points and lowers tier confidence. Generated
  emails may only cite recorded evidence, and numbers that aren't in the evidence are
  rejected.
- Mail guessed addresses, or probe mail servers (no SMTP RCPT checks).
- Fetch pages that robots.txt disallows.

## Scoring

Each company gets five scores, 0–100, and every point is explained in `leads`:

- **Budget capacity**: verified headcount, locations, funding, paid-ad pixels,
  marketing/CRM stack (enterprise tools weigh more), number of open roles.
- **Service need**: evidence per service, e.g. hiring video or marketing roles,
  running Meta/TikTok ads, booking/quote/support workflows, hiring ops roles,
  multi-location operations. An outdated website carries little weight on purpose.
- **Business opportunity**: expansion, funding, launches, relevant hiring, target
  industry, active customer-acquisition spend.
- **Contact confidence**: where the address was published, domain match, MX record,
  decision-maker role.
- **Overall** = 35% budget + 30% need + 20% opportunity + 15% contact.

Tiers: enterprise (≥1,000 verified employees or ≥50 locations), mid-market (100–999,
or ≥5 locations/funding with low confidence), established small, low-budget.
Enterprise and mid-market come first. A smaller company is still eligible when its
budget evidence scores ≥ 50, but it must clear the overall threshold by 10 more points.

## Discovery sources (all free)

- `csv`: your own lists (see `leads.example.csv`). Headcount is kept only when a source URL is given.
- `wikidata`: established companies by country, with official websites and often headcounts.
- `greenhouse` / `lever`: public job-board APIs, for hiring signals.
- The company's own website, for martech/ad-pixel stack, locations, launches, workflows and published contacts.

## Models

Set in `settings.toml` under `[model]`. No code changes are needed to switch:

| provider | cost |
|---|---|
| `template` | free, no AI; deterministic templates (default) |
| `ollama` | free, local (`ollama pull llama3.1:8b`) |
| `openai_compatible` | free when local (LM Studio, llama.cpp server, vLLM) |
| `huggingface` | **paid** beyond the free monthly credit; needs `paid = true` |

Any hosted API configured through `openai_compatible` also needs `paid = true`.

## Paid dependencies (none required)

`python -m abu_outreach paid-deps` prints the list:
- Hosted model APIs (Hugging Face Inference Providers, OpenAI-compatible hosts): optional, gated by `paid = true`.
- Google Workspace and a custom sending domain: optional, but recommended for deliverability.
- B2B data and enrichment providers (verified emails, firmographics): not integrated; paid credits.

Gmail's own sending caps apply (about 500 recipients a day on a personal account).
This system's defaults are far lower (15 new emails a day) to protect deliverability.
Never try to get around Gmail, API or provider quotas.

## Layout

```
abu_outreach/
  pipeline.py     orchestrator (one run = one cycle)
  discovery/      csv, wikidata, job boards
  research.py     website signals (robots.txt-aware)
  contacts.py     contact verification + confidence
  scoring.py      five scores + tiers, evidence-only
  compliance.py   per-recipient legal gate, suppression
  safety.py       stop, authorization, limits, windows, duplicates, auto-pause
  composer.py     emails (model or template) + compliance footer
  guardrails.py   no prices / commitments / invented numbers
  replies.py      classify replies, suppress, draft responses
  mailer/         dry_run, gmail
  models/         template, ollama, openai_compatible, huggingface
config/compliance/countries.toml
```
