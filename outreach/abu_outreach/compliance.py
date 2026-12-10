"""Per-recipient compliance gate. Default answer is NO: a message is eligible only when
every check positively passes."""
from __future__ import annotations

from dataclasses import dataclass, field

from . import audit
from .db import now


@dataclass
class Verdict:
    eligible: bool
    reasons: list[str] = field(default_factory=list)
    rule: dict = field(default_factory=dict)


def is_suppressed(conn, email: str, country: str | None, campaign_id: str) -> str | None:
    domain = email.split("@")[1].lower()
    rows = conn.execute(
        "SELECT reason, scope, scope_value FROM suppressions WHERE "
        "((kind = 'email' AND value = ?) OR (kind = 'domain' AND value = ?)) AND "
        "(scope = 'global' OR (scope = 'country' AND scope_value = ?) OR (scope = 'campaign' AND scope_value = ?))",
        (email.lower(), domain, (country or "").upper(), campaign_id),
    ).fetchall()
    return f"suppressed ({rows[0]['scope']}: {rows[0]['reason']})" if rows else None


def suppress(conn, value: str, reason: str, kind: str = "email", scope: str = "global",
             scope_value: str = "", actor: str = "agent") -> None:
    conn.execute(
        "INSERT OR IGNORE INTO suppressions(value, kind, scope, scope_value, reason, created_at) VALUES(?,?,?,?,?,?)",
        (value.lower(), kind, scope, scope_value.upper() if scope == "country" else scope_value, reason, now()),
    )
    if kind == "email":
        status = {"opt_out": "opted_out", "bounce": "bounced"}.get(reason.split(":")[0], None)
        if status:
            conn.execute("UPDATE contacts SET status = ? WHERE email = ?", (status, value.lower()))
    conn.commit()
    audit.log(conn, "suppression.add", value, {"reason": reason, "scope": scope, "scope_value": scope_value}, actor)


def check_recipient(conn, campaign, company, contact, rules: dict[str, dict]) -> Verdict:
    reasons: list[str] = []
    country = (company["country"] or "").upper()
    rule = rules.get(country)
    if not country:
        return Verdict(False, ["recipient country unknown"])
    if country not in campaign.countries:
        return Verdict(False, [f"{country} not in campaign countries"])
    if not rule:
        return Verdict(False, [f"no compliance rule for {country}"])
    if not rule.get("reviewed"):
        return Verdict(False, [f"{country} rules not yet reviewed and confirmed by Abu"], rule)

    sup = is_suppressed(conn, contact["email"], country, campaign.id)
    if sup:
        reasons.append(sup)
    if contact["status"] != "active":
        reasons.append(f"contact status {contact['status']}")
    if company["status"] == "do_not_contact":
        reasons.append("company marked do-not-contact")
    if contact["email_source"] == "guessed":
        reasons.append("guessed address")

    basis = rule.get("basis")
    if basis == "consent_required":
        reasons.append(f"{country}: prior consent required ({rule.get('law', '')}); no consent on record")
    elif basis == "corporate_only":
        if contact["is_individual_subscriber"] == 1:
            reasons.append(f"{country}: recipient is an individual subscriber (sole trader/partnership)")
        elif contact["is_individual_subscriber"] is None and company["tier"] not in ("enterprise", "mid-market"):
            reasons.append(f"{country}: cannot establish corporate-subscriber status for a smaller business")
    elif basis == "conspicuous_publication":
        if contact["email_source"] != "published_on_site" or not contact["source_url"]:
            reasons.append(f"{country}: address not evidenced as conspicuously published")
        if contact["no_unsolicited_notice"]:
            reasons.append(f"{country}: site states it does not want unsolicited messages")
        if not contact["role"] and not contact["is_role_address"]:
            reasons.append(f"{country}: recipient's business role unknown, relevance not established")
    elif basis != "opt_out":
        reasons.append(f"{country}: unknown basis {basis!r}")

    if rule.get("gdpr"):
        comp = campaign.raw.get("compliance", {})
        if not comp.get("lia_completed"):
            reasons.append("GDPR: legitimate interests assessment not recorded for this campaign")
        if not campaign.sender.get("privacy_notice_url"):
            reasons.append("GDPR: sender.privacy_notice_url missing")
    return Verdict(not reasons, reasons, rule)


def check_message(subject: str, body: str, rule: dict, sender: dict) -> list[str]:
    """Required elements actually present in the outgoing text."""
    problems = []
    req = set(rule.get("requires", []))
    if "sender_identity" in req and sender["business_name"] not in body:
        problems.append("sender identity missing from body")
    if "postal_address" in req and sender["postal_address"] not in body:
        problems.append("postal address missing from body")
    if "unsubscribe" in req and "unsubscribe" not in body.lower():
        problems.append("unsubscribe instruction missing")
    if "ad_label_subject" in req and not subject.startswith("<ADV>"):
        problems.append("subject must start with <ADV>")
    if "privacy_notice" in req and sender.get("privacy_notice_url", "~~") not in body:
        problems.append("privacy notice link missing")
    return problems
