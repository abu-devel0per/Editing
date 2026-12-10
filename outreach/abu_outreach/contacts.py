"""Business contact verification and contact confidence.

No SMTP probing (RCPT TO checks look like abuse to mail servers and many providers
block them). Confidence comes from where the address was published, whether the
domain matches the company and accepts mail (MX), and whether it reaches a person.
Guessed addresses (first.last@...) are stored for reference but never mailed.
"""
from __future__ import annotations

import re
from functools import lru_cache

from .db import now

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
ROLE_LOCALPARTS = {
    "info", "hello", "contact", "sales", "support", "admin", "office", "team", "marketing",
    "press", "media", "pr", "enquiries", "inquiries", "help", "careers", "jobs", "hr",
    "billing", "accounts", "partnerships", "partners", "business", "studio", "general",
}
NEVER_EMAIL = {"noreply", "no-reply", "donotreply", "do-not-reply", "abuse", "postmaster",
               "privacy", "legal", "dpo", "security", "webmaster", "mailer-daemon", "careers", "jobs", "hr"}
FREEMAIL = {"gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "aol.com",
            "icloud.com", "proton.me", "protonmail.com", "gmx.com", "yandex.com"}
SOURCE_WEIGHT = {"published_on_site": 45, "provided_by_abu": 40, "public_directory": 30, "guessed": 0}
DECISION_ROLES = re.compile(
    r"\b(founder|co-?founder|ceo|owner|managing director|md|president|cmo|cto|coo|head of|director|vp|"
    r"vice president|marketing manager|growth|brand manager|operations manager|e-?commerce manager|partner)\b",
    re.I,
)


@lru_cache(maxsize=2048)
def mx_valid(domain: str) -> int | None:
    """1 if the domain publishes MX records, 0 if it definitely doesn't, None if unknown."""
    try:
        import dns.resolver  # dnspython, free/open source; optional
    except ImportError:
        return None
    try:
        return 1 if dns.resolver.resolve(domain, "MX", lifetime=5) else 0
    except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
        return 0
    except Exception:
        return None


def score_contact(email: str, company_domain: str, email_source: str, role: str | None,
                  mx: int | None, is_role: bool) -> int:
    domain = email.split("@")[1].lower()
    if email_source == "guessed" or mx == 0:
        return 0
    score = SOURCE_WEIGHT.get(email_source, 10)
    if domain == company_domain or domain.endswith("." + company_domain):
        score += 25
    elif domain in FREEMAIL:
        score -= 15
    score += 15 if mx == 1 else 5  # unknown MX: small credit only
    if role and DECISION_ROLES.search(role):
        score += 15
    elif not is_role:
        score += 8
    else:
        score += 3  # role address reaches the business, but not a decision-maker directly
    return max(0, min(100, score))


def add_contact(conn, company_id: int, email: str, email_source: str, name: str | None = None,
                role: str | None = None, source_url: str | None = None,
                is_individual_subscriber: int | None = None, no_unsolicited_notice: int | None = None) -> int | None:
    email = email.strip().lower()
    if not EMAIL_RE.match(email):
        return None
    local = email.split("@")[0]
    if local in NEVER_EMAIL:
        return None
    company = conn.execute("SELECT domain FROM companies WHERE id = ?", (company_id,)).fetchone()
    is_role = int(local in ROLE_LOCALPARTS)
    mx = mx_valid(email.split("@")[1])
    conf = score_contact(email, company["domain"], email_source, role, mx, bool(is_role))
    existing = conn.execute("SELECT id FROM contacts WHERE email = ?", (email,)).fetchone()
    if existing:
        conn.execute(
            "UPDATE contacts SET name = COALESCE(?, name), role = COALESCE(?, role), mx_valid = ?, "
            "confidence = MAX(COALESCE(confidence, 0), ?), "
            "no_unsolicited_notice = COALESCE(?, no_unsolicited_notice) WHERE id = ?",
            (name, role, mx, conf, no_unsolicited_notice, existing["id"]),
        )
        conn.commit()
        return existing["id"]
    cur = conn.execute(
        "INSERT INTO contacts(company_id, name, role, email, email_source, source_url, mx_valid, "
        "is_role_address, is_individual_subscriber, no_unsolicited_notice, confidence, created_at) "
        "VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        (company_id, name, role, email, email_source, source_url, mx, is_role,
         is_individual_subscriber, no_unsolicited_notice, conf, now()),
    )
    conn.commit()
    return cur.lastrowid


def best_contact(conn, company_id: int, min_confidence: int):
    return conn.execute(
        "SELECT * FROM contacts WHERE company_id = ? AND status = 'active' AND confidence >= ? "
        "AND email_source != 'guessed' ORDER BY confidence DESC, is_role_address ASC LIMIT 1",
        (company_id, min_confidence),
    ).fetchone()
