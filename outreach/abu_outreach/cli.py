"""Command line: python -m abu_outreach <command> ..."""
from __future__ import annotations

import argparse
import json
import sys

from . import audit, safety
from .compliance import suppress
from .config import load_campaign, load_compliance, load_settings
from .db import connect
from .discovery import import_csv
from .mailer import build_mailer
from .models import build_model

PAID_DEPENDENCIES = """\
Nothing in the default setup costs money. Paid or possibly-paid options, all OFF by default:

  * Hugging Face Inference Providers (model provider "huggingface"): small monthly free
    credit, then billed per use. Needs `paid = true` in settings.
  * Any hosted OpenAI-compatible API (OpenAI, Groq, Together, OpenRouter...) through
    "openai_compatible" with a non-local base_url. Needs `paid = true`.
  * Google Workspace (only if Abu wants a custom-domain sender instead of Gmail;
    recommended for deliverability). Paid per user.
  * A custom domain for sending (annual registration fee).
  * Firecrawl / B2B data providers (people/company enrichment, verified emails):
    not integrated; credits are paid. Can be added as a discovery source later.

Free components used: Python, SQLite, Ollama or LM Studio (local models), Gmail API,
Wikidata SPARQL, Greenhouse and Lever public job-board APIs, dnspython.
"""


def _ctx(args):
    settings = load_settings(args.settings)
    conn = connect(settings.db_path)
    return settings, conn


def main(argv=None):
    p = argparse.ArgumentParser(prog="abu_outreach", description="International B2B outreach with compliance gates")
    p.add_argument("--settings", default="settings.toml")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("run", help="run a campaign cycle (dry run unless mailer = gmail and authorized)")
    s.add_argument("campaign")
    s.add_argument("--research-limit", type=int, default=25)
    s.add_argument("--no-discover", action="store_true")

    s = sub.add_parser("import-csv"); s.add_argument("file")
    s = sub.add_parser("leads", help="show scored leads with reasons"); s.add_argument("--limit", type=int, default=20)
    s = sub.add_parser("authorize", help="grant standing authorization for autonomous sending")
    s.add_argument("campaign"); s.add_argument("--days", type=int, default=30)
    s = sub.add_parser("revoke"); s.add_argument("campaign")
    s = sub.add_parser("stop", help="GLOBAL EMERGENCY STOP"); s.add_argument("reason", nargs="?", default="manual stop")
    sub.add_parser("release-stop", help="lift the emergency stop")
    s = sub.add_parser("pause"); s.add_argument("campaign_id"); s.add_argument("reason", nargs="?", default="manual")
    s = sub.add_parser("resume"); s.add_argument("campaign_id")
    s = sub.add_parser("suppress"); s.add_argument("value"); s.add_argument("--reason", default="manual")
    s.add_argument("--country"); s.add_argument("--campaign")
    sub.add_parser("status")
    sub.add_parser("compliance", help="list country rules and review status")
    sub.add_parser("verify-audit")
    sub.add_parser("gmail-login")
    sub.add_parser("paid-deps")
    args = p.parse_args(argv)

    if args.cmd == "paid-deps":
        print(PAID_DEPENDENCIES)
        return 0
    settings, conn = _ctx(args)
    rules = load_compliance(settings.discovery.get("compliance_file"))

    if args.cmd == "run":
        from .pipeline import Run
        campaign = load_campaign(args.campaign)
        model = build_model(settings.model)
        mailer = build_mailer(settings.mailer, settings)
        summary = Run(conn, settings, campaign, rules, model, mailer).execute(args.research_limit, not args.no_discover)
        print(json.dumps(summary, indent=2))
    elif args.cmd == "import-csv":
        print(f"imported {import_csv(conn, args.file)} rows")
    elif args.cmd == "leads":
        for r in conn.execute("SELECT * FROM companies WHERE overall_score IS NOT NULL ORDER BY overall_score DESC LIMIT ?", (args.limit,)):
            print(f"{r['overall_score']:>3}  {r['name']} ({r['domain']}, {r['country']})  tier={r['tier']}[{r['tier_confidence']}]  "
                  f"need={r['service_need_score']} budget={r['budget_capacity_score']} opp={r['opportunity_score']} "
                  f"contact={r['contact_confidence_score']}")
            e = json.loads(r["score_explanation"] or "{}")
            for part in ("budget", "need", "opportunity"):
                for why in e.get(part, []):
                    print(f"       {part:<11} {why}")
            if e.get("unknown"):
                print(f"       unverified: {', '.join(e['unknown'])}")
    elif args.cmd == "authorize":
        campaign = load_campaign(args.campaign)
        unreviewed = [c for c in campaign.countries if not rules.get(c, {}).get("reviewed")]
        print(f"Campaign {campaign.id}\n  services: {campaign.services}\n  countries: {campaign.countries}"
              f"\n  tiers: {campaign.tiers}\n  min score: {campaign.min_overall_score}, min contact confidence: "
              f"{campaign.min_contact_confidence}\n  limits: {campaign.limits}\n  safety: {campaign.safety}")
        if unreviewed:
            print(f"  WARNING: these countries are not reviewed and will stay blocked: {unreviewed}")
        phrase = safety.AUTH_PHRASE.format(id=campaign.id)
        print(f"\nThe agent will send, monitor and follow up without asking you per email, within these "
              f"criteria, for {args.days} days. It will never quote prices or make commitments.\n"
              f"Type exactly:\n  {phrase}")
        statement = input("> ")
        safety.grant_authorization(conn, campaign, rules, statement, args.days)
        print("authorization recorded")
    elif args.cmd == "revoke":
        safety.revoke_authorization(conn, args.campaign)
        print("revoked")
    elif args.cmd == "stop":
        safety.engage_stop(conn, settings, args.reason)
        print("EMERGENCY STOP ENGAGED. Nothing will be sent until `release-stop`.")
    elif args.cmd == "release-stop":
        safety.release_stop(conn, settings)
        print("emergency stop released")
    elif args.cmd == "pause":
        safety.pause_campaign(conn, args.campaign_id, args.reason, actor="abu")
    elif args.cmd == "resume":
        safety.resume_campaign(conn, args.campaign_id)
    elif args.cmd == "suppress":
        kind = "email" if "@" in args.value else "domain"
        scope, sv = ("country", args.country) if args.country else ("campaign", args.campaign) if args.campaign else ("global", "")
        suppress(conn, args.value, args.reason, kind, scope, sv, actor="abu")
        print(f"suppressed {kind} {args.value} ({scope} {sv})")
    elif args.cmd == "status":
        print("emergency stop:", safety.emergency_stopped(conn, settings) or "off")
        for c in conn.execute("SELECT * FROM campaigns"):
            a = conn.execute("SELECT expires_at, revoked_at FROM authorizations WHERE campaign_id=? ORDER BY id DESC LIMIT 1", (c["id"],)).fetchone()
            sent = conn.execute("SELECT COUNT(*) FROM messages WHERE campaign_id=? AND status='sent'", (c["id"],)).fetchone()[0]
            print(f"campaign {c['id']}: paused={bool(c['paused'])} {c['pause_reason'] or ''} sent={sent} "
                  f"authorization={'none' if not a else ('revoked' if a['revoked_at'] else 'until ' + a['expires_at'])}")
        stuck = conn.execute("SELECT COUNT(*) FROM messages WHERE status='sending'").fetchone()[0]
        if stuck:
            print(f"WARNING: {stuck} message(s) stuck in 'sending' (interrupted); check Gmail Sent before anything else")
        for r in conn.execute("SELECT r.*, c.email FROM replies r JOIN messages m ON m.id=r.message_id JOIN contacts c ON c.id=m.contact_id WHERE needs_abu=1 ORDER BY r.id DESC LIMIT 20"):
            print(f"NEEDS ABU: {r['email']} [{r['classification']}] {r['action']} :: {r['snippet'][:80]!r}")
    elif args.cmd == "compliance":
        for code, r in sorted(rules.items()):
            print(f"{code}  {r['basis']:<24} reviewed={'yes' if r.get('reviewed') else 'NO (blocked)'}  {r.get('law', '')}")
    elif args.cmd == "verify-audit":
        ok, bad = audit.verify(conn)
        print("audit log intact" if ok else f"AUDIT LOG TAMPERED at row {bad}")
        return 0 if ok else 1
    elif args.cmd == "gmail-login":
        from .mailer.gmail import login
        login(settings.data_dir)
        print("Gmail token saved")
    return 0


def entry():
    try:
        return main()
    except (ValueError, PermissionError, FileNotFoundError, RuntimeError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(entry())
