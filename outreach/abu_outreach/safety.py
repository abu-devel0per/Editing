"""Safety layer: emergency stop, standing authorization, sending limits, send windows,
duplicate prevention and automatic pauses on deliverability thresholds."""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from . import audit
from .db import get_setting, now, set_setting

AUTH_PHRASE = "I AUTHORIZE AUTONOMOUS OUTREACH FOR {id}"


# ---------- emergency stop ----------

def emergency_stopped(conn, settings) -> str | None:
    if settings.stop_file.exists():
        return f"emergency stop file present: {settings.stop_file}"
    if get_setting(conn, "emergency_stop") == "1":
        return "emergency stop engaged: " + (get_setting(conn, "emergency_stop_reason") or "")
    return None


def engage_stop(conn, settings, reason: str, actor: str = "abu") -> None:
    set_setting(conn, "emergency_stop", "1")
    set_setting(conn, "emergency_stop_reason", reason)
    settings.stop_file.parent.mkdir(parents=True, exist_ok=True)
    settings.stop_file.write_text(f"{now()} {reason}\n")
    audit.log(conn, "safety.emergency_stop", "", {"reason": reason}, actor)


def release_stop(conn, settings, actor: str = "abu") -> None:
    set_setting(conn, "emergency_stop", "0")
    if settings.stop_file.exists():
        settings.stop_file.unlink()
    audit.log(conn, "safety.emergency_release", "", {}, actor)


# ---------- campaigns & authorization ----------

def register_campaign(conn, campaign) -> None:
    row = conn.execute("SELECT config_hash FROM campaigns WHERE id = ?", (campaign.id,)).fetchone()
    ts = now()
    if row is None:
        conn.execute("INSERT INTO campaigns(id, config_json, config_hash, created_at, updated_at) VALUES(?,?,?,?,?)",
                     (campaign.id, json.dumps(campaign.raw), campaign.config_hash, ts, ts))
        audit.log(conn, "campaign.register", campaign.id, {"hash": campaign.config_hash})
    elif row["config_hash"] != campaign.config_hash:
        conn.execute("UPDATE campaigns SET config_json=?, config_hash=?, updated_at=? WHERE id=?",
                     (json.dumps(campaign.raw), campaign.config_hash, ts, campaign.id))
        audit.log(conn, "campaign.config_changed", campaign.id,
                  {"old": row["config_hash"], "new": campaign.config_hash,
                   "note": "standing authorization no longer matches; re-authorize"})
    conn.commit()


def compliance_fingerprint(rules: dict, countries: list[str]) -> str:
    sub = {c: rules.get(c) for c in sorted(countries)}
    return hashlib.sha256(json.dumps(sub, sort_keys=True).encode()).hexdigest()[:16]


def authorization_hash(campaign, rules) -> str:
    return campaign.config_hash + ":" + compliance_fingerprint(rules, campaign.countries)


def grant_authorization(conn, campaign, rules, statement: str, days: int = 30, granted_by: str = "abu") -> None:
    expected = AUTH_PHRASE.format(id=campaign.id)
    if statement.strip() != expected:
        raise PermissionError(f"authorization statement must be exactly: {expected}")
    register_campaign(conn, campaign)
    expires = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat(timespec="seconds")
    conn.execute(
        "INSERT INTO authorizations(campaign_id, config_hash, statement, granted_by, granted_at, expires_at) "
        "VALUES(?,?,?,?,?,?)",
        (campaign.id, authorization_hash(campaign, rules), statement, granted_by, now(), expires),
    )
    conn.commit()
    audit.log(conn, "authorization.grant", campaign.id, {"expires": expires, "days": days}, granted_by)


def revoke_authorization(conn, campaign_id: str, actor: str = "abu") -> None:
    conn.execute("UPDATE authorizations SET revoked_at = ? WHERE campaign_id = ? AND revoked_at IS NULL",
                 (now(), campaign_id))
    conn.commit()
    audit.log(conn, "authorization.revoke", campaign_id, {}, actor)


def authorized(conn, campaign, rules) -> tuple[bool, str]:
    row = conn.execute(
        "SELECT * FROM authorizations WHERE campaign_id = ? AND revoked_at IS NULL ORDER BY id DESC LIMIT 1",
        (campaign.id,),
    ).fetchone()
    if not row:
        return False, "no standing authorization for this campaign"
    if row["expires_at"] < now():
        return False, "authorization expired"
    if row["config_hash"] != authorization_hash(campaign, rules):
        return False, "campaign criteria or country rules changed since authorization; re-authorize"
    camp = conn.execute("SELECT paused, pause_reason FROM campaigns WHERE id = ?", (campaign.id,)).fetchone()
    if camp and camp["paused"]:
        return False, f"campaign paused: {camp['pause_reason']}"
    return True, "authorized"


def pause_campaign(conn, campaign_id: str, reason: str, actor: str = "system") -> None:
    conn.execute("UPDATE campaigns SET paused = 1, pause_reason = ?, updated_at = ? WHERE id = ?",
                 (reason, now(), campaign_id))
    conn.commit()
    audit.log(conn, "campaign.auto_pause" if actor == "system" else "campaign.pause", campaign_id,
              {"reason": reason}, actor)


def resume_campaign(conn, campaign_id: str, actor: str = "abu") -> None:
    conn.execute("UPDATE campaigns SET paused = 0, pause_reason = NULL, updated_at = ? WHERE id = ?",
                 (now(), campaign_id))
    conn.commit()
    audit.log(conn, "campaign.resume", campaign_id, {}, actor)


# ---------- limits, windows, duplicates ----------

def _since(hours: float) -> str:
    return (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat(timespec="seconds")


def limit_block(conn, campaign, domain: str, step: int) -> str | None:
    L = campaign.limits
    q = "SELECT COUNT(*) FROM messages WHERE status = 'sent' AND sent_at >= ?"
    if conn.execute(q, (_since(24),)).fetchone()[0] >= L["global_daily"]:
        return "global daily limit reached"
    if step == 0 and conn.execute(q + " AND campaign_id = ? AND step = 0", (_since(24), campaign.id)).fetchone()[0] >= L["daily_new"]:
        return "campaign daily new-email limit reached"
    if conn.execute(q, (_since(1),)).fetchone()[0] >= L["hourly"]:
        return "hourly limit reached"
    last = conn.execute("SELECT MAX(sent_at) FROM messages WHERE status = 'sent'").fetchone()[0]
    if last and (datetime.now(timezone.utc) - datetime.fromisoformat(last)).total_seconds() < L["min_seconds_between"]:
        return "minimum spacing between sends"
    n_dom = conn.execute(
        "SELECT COUNT(*) FROM messages m JOIN contacts c ON c.id = m.contact_id "
        "WHERE m.status = 'sent' AND m.sent_at >= ? AND c.email LIKE ?", (_since(24), f"%@{domain}"),
    ).fetchone()[0]
    if n_dom >= L["per_domain_per_day"]:
        return f"per-domain daily limit for {domain}"
    return None


def in_send_window(campaign, tz_name: str | None, when: datetime | None = None) -> bool:
    try:
        tz = ZoneInfo(tz_name) if tz_name else None
    except Exception:
        tz = None
    if tz is None:
        return False  # unknown local time: don't guess, don't send
    local = (when or datetime.now(timezone.utc)).astimezone(tz)
    if local.weekday() not in campaign.limits["send_days"]:
        return False
    start, end = campaign.limits["send_window"].split("-")
    hm = local.strftime("%H:%M")
    return start <= hm <= end


def duplicate_block(conn, campaign, contact, company_id: int, step: int) -> str | None:
    if step == 0:
        if conn.execute("SELECT 1 FROM messages WHERE campaign_id = ? AND contact_id = ? AND status IN ('sent','drafted')",
                        (campaign.id, contact["id"])).fetchone():
            return "contact already in this campaign"
        if conn.execute(
            "SELECT 1 FROM messages m JOIN contacts c ON c.id = m.contact_id "
            "WHERE m.campaign_id = ? AND c.company_id = ? AND m.status = 'sent'", (campaign.id, company_id)
        ).fetchone():
            return "company already contacted in this campaign"
        cutoff = (datetime.now(timezone.utc) - timedelta(days=campaign.limits["contact_cooldown_days"])).isoformat()
        if conn.execute("SELECT 1 FROM messages WHERE contact_id = ? AND status = 'sent' AND sent_at >= ? AND campaign_id != ?",
                        (contact["id"], cutoff, campaign.id)).fetchone():
            return "contact approached by another campaign within cooldown"
    if conn.execute("SELECT 1 FROM replies r JOIN messages m ON m.id = r.message_id WHERE m.contact_id = ?",
                    (contact["id"],)).fetchone():
        return "contact has replied; a human conversation takes over"
    return None


def idempotency_key(campaign_id: str, contact_id: int, step: int) -> str:
    return hashlib.sha256(f"{campaign_id}:{contact_id}:{step}".encode()).hexdigest()


# ---------- deliverability thresholds ----------

def check_thresholds(conn, campaign) -> str | None:
    S = campaign.safety
    sent = conn.execute(
        "SELECT id FROM messages WHERE campaign_id = ? AND status = 'sent' ORDER BY sent_at DESC LIMIT ?",
        (campaign.id, S["window_sends"]),
    ).fetchall()
    ids = [r["id"] for r in sent]
    fails = conn.execute("SELECT status FROM messages WHERE campaign_id = ? AND status IN ('sent','failed') "
                         "ORDER BY id DESC LIMIT ?", (campaign.id, S["max_failures_in_row"])).fetchall()
    if len(fails) == S["max_failures_in_row"] and all(r["status"] == "failed" for r in fails):
        return f"{S['max_failures_in_row']} send failures in a row"
    if not ids:
        return None
    marks = ",".join("?" * len(ids))
    counts = dict(conn.execute(
        f"SELECT classification, COUNT(*) FROM replies WHERE message_id IN ({marks}) GROUP BY classification", ids
    ).fetchall())
    if counts.get("complaint", 0) >= S["max_complaints"]:
        return f"spam complaint(s): {counts['complaint']}"
    if len(ids) < S["min_sample"]:
        return None
    bounce_rate = counts.get("bounce", 0) / len(ids)
    if bounce_rate > S["max_bounce_rate"]:
        return f"bounce rate {bounce_rate:.1%} > {S['max_bounce_rate']:.1%}"
    optout_rate = counts.get("opt_out", 0) / len(ids)
    if optout_rate > S["max_optout_rate"]:
        return f"opt-out rate {optout_rate:.1%} > {S['max_optout_rate']:.1%}"
    return None
