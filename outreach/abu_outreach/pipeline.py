"""Campaign orchestrator: discover -> research -> score -> verify -> compose ->
compliance -> send -> monitor replies -> follow up -> CRM.

Modes
  dry run    (mailer = dry_run) everything runs, emails go to data/outbox as .eml,
             nothing is sent. No authorization needed.
  autonomous (mailer = gmail) real sending, only with a valid standing authorization
             for this exact campaign config and country rules, no emergency stop,
             campaign not paused. Without authorization the run prepares and scores
             but sends nothing.
"""
from __future__ import annotations

import csv
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import audit, safety
from .compliance import check_message, check_recipient
from .composer import compose
from .contacts import best_contact
from .db import now
from .discovery import discover_wikidata, fetch_greenhouse, fetch_lever, import_csv, record_hiring_signals
from .research import research_company
from .scoring import qualifies, score_company


class Run:
    def __init__(self, conn, settings, campaign, rules, model, mailer, log=print):
        self.conn, self.settings, self.c, self.rules = conn, settings, campaign, rules
        self.model, self.mailer, self.log = model, mailer, log
        self.summary = {"discovered": 0, "researched": 0, "scored": 0, "qualified": 0, "sent": 0,
                        "simulated": 0, "blocked": {}, "replies": 0, "follow_ups": 0, "paused": None}

    # ---- gates ----
    def can_send(self) -> tuple[bool, str]:
        stop = safety.emergency_stopped(self.conn, self.settings)
        if stop:
            return False, stop
        if not self.mailer.sends_real_email:
            return True, "dry run"
        ok, why = safety.authorized(self.conn, self.c, self.rules)
        if not ok:
            return False, why
        breach = safety.check_thresholds(self.conn, self.c)
        if breach:
            safety.pause_campaign(self.conn, self.c.id, breach)
            self.summary["paused"] = breach
            return False, f"auto-paused: {breach}"
        return True, "authorized"

    def block(self, who: str, reason: str):
        self.summary["blocked"][reason] = self.summary["blocked"].get(reason, 0) + 1
        audit.log(self.conn, "send.blocked", who, {"campaign": self.c.id, "reason": reason})

    # ---- stages ----
    def discover(self):
        d = self.c.discovery
        for path in d.get("csv", []):
            self.summary["discovered"] += import_csv(self.conn, Path(path), f"csv:{Path(path).name}")
        for q in d.get("wikidata", []):
            try:
                self.summary["discovered"] += discover_wikidata(
                    self.conn, q["country"], q.get("industry_qid"), q.get("min_employees", 50),
                    q.get("limit", 100), self.settings.user_agent)
            except Exception as e:
                self.log(f"wikidata {q}: {e}")
        for domain, board in d.get("greenhouse", {}).items():
            self._jobs(domain, lambda: fetch_greenhouse(board))
        for domain, board in d.get("lever", {}).items():
            self._jobs(domain, lambda: fetch_lever(board))

    def _jobs(self, domain, fetch):
        row = self.conn.execute("SELECT id FROM companies WHERE domain = ?", (domain,)).fetchone()
        if not row:
            return
        try:
            record_hiring_signals(self.conn, row["id"], fetch())
        except Exception as e:
            self.log(f"job board {domain}: {e}")

    def companies(self, statuses):
        marks = ",".join("?" * len(self.c.countries))
        smarks = ",".join("?" * len(statuses))
        return self.conn.execute(
            f"SELECT * FROM companies WHERE country IN ({marks}) AND status IN ({smarks})",
            (*self.c.countries, *statuses)).fetchall()

    def research(self, max_companies: int):
        for co in self.companies(["new"])[:max_companies]:
            research_company(self.conn, co["id"], self.settings.user_agent)
            self.summary["researched"] += 1

    def score_and_send(self, allow_send: bool, why_not: str):
        ranked = []
        for co in self.companies(["new", "researched", "scored"]):
            s = score_company(self.conn, co["id"], self.c)
            self.summary["scored"] += 1
            ok, reason = qualifies(s, self.c)
            if ok:
                ranked.append((s["overall"], co["id"]))
            else:
                self.block(co["domain"], "not qualified: " + re.sub(r"\d+", "N", reason))
        ranked.sort(reverse=True)
        self.summary["qualified"] = len(ranked)
        for _, cid in ranked:
            co = self.conn.execute("SELECT * FROM companies WHERE id = ?", (cid,)).fetchone()
            contact = best_contact(self.conn, cid, self.c.min_contact_confidence)
            if not contact:
                self.block(co["domain"], "no verified contact")
                continue
            if not allow_send:
                self.block(co["domain"], f"sending disabled: {why_not}")
                continue
            if not self.send_step(co, contact, step=0):
                if self.summary["paused"] or safety.emergency_stopped(self.conn, self.settings):
                    break

    def send_step(self, co, contact, step: int, prev=None) -> bool:
        who = contact["email"]
        ok, why = self.can_send()
        if not ok:
            self.block(who, why)
            return False
        verdict = check_recipient(self.conn, self.c, co, contact, self.rules)
        if not verdict.eligible:
            for r in verdict.reasons:
                self.block(who, r)
            return False
        dup = safety.duplicate_block(self.conn, self.c, contact, co["id"], step)
        if dup:
            self.block(who, dup)
            return False
        tz = co["timezone"] or verdict.rule.get("default_timezone")
        if not safety.in_send_window(self.c, tz):
            self.block(who, "outside recipient's business hours")
            return False
        if self.mailer.sends_real_email:
            lim = safety.limit_block(self.conn, self.c, contact["email"].split("@")[1], step)
            if lim:
                self.block(who, lim)
                return False
        expl = json.loads(co["score_explanation"] or "{}")
        service = (expl.get("matched_services") or self.c.services)[0]
        signals = self.conn.execute("SELECT * FROM signals WHERE company_id = ?", (co["id"],)).fetchall()
        draft = compose(self.model, co, contact, signals, service, self.c.sender, verdict.rule, self.c.language, step)
        if prev is not None:
            draft.subject = prev["subject"] if prev["subject"].startswith("Re:") else "Re: " + prev["subject"]
        problems = [p for p in draft.problems if p.startswith(("guardrail", "no template"))]
        problems += check_message(draft.subject, draft.body, verdict.rule, self.c.sender)
        if problems:
            for p in problems:
                self.block(who, p)
            return False
        key = safety.idempotency_key(self.c.id, contact["id"], step)
        try:
            cur = self.conn.execute(
                "INSERT INTO messages(campaign_id, contact_id, step, subject, body, model, status, idempotency_key, created_at) "
                "VALUES(?,?,?,?,?,?, 'sending', ?, ?)",
                (self.c.id, contact["id"], step, draft.subject, draft.body, draft.model, key, now()))
            self.conn.commit()
        except Exception:
            self.block(who, "duplicate (idempotency key exists)")
            return False
        msg = self.mailer.build(self.c.sender, contact["email"], draft.subject, draft.body,
                                in_reply_to=prev["rfc_message_id"] if prev else None)
        res = self.mailer.send(msg, prev["gmail_thread_id"] if prev else None)
        status = ("sent" if self.mailer.sends_real_email else "simulated") if res.ok else "failed"
        self.conn.execute(
            "UPDATE messages SET status=?, gmail_message_id=?, gmail_thread_id=?, rfc_message_id=?, sent_at=?, block_reason=?, "
            "idempotency_key = CASE WHEN ? = 'failed' THEN idempotency_key || ':failed:' || id ELSE idempotency_key END "
            "WHERE id=?",
            (status, res.message_id, res.thread_id, res.rfc_message_id, now() if res.ok else None, res.error,
             status, cur.lastrowid))
        if res.ok and step == 0:
            self.conn.execute("UPDATE companies SET status='contacted' WHERE id=? AND status IN ('scored','researched','new')", (co["id"],))
        self.conn.commit()
        audit.log(self.conn, f"send.{status}", who, {"campaign": self.c.id, "step": step, "model": draft.model,
                                                     "subject": draft.subject, "error": res.error})
        if res.ok:
            self.summary["sent" if status == "sent" else "simulated"] += 1
            if step:
                self.summary["follow_ups"] += 1
        return res.ok

    def monitor_replies(self):
        if not self.mailer.sends_real_email:
            return
        from .replies import process_bounce, process_inbound
        since = (datetime.now(timezone.utc) - timedelta(days=45)).isoformat()
        rows = self.conn.execute(
            "SELECT * FROM messages WHERE campaign_id = ? AND status = 'sent' AND sent_at >= ? AND gmail_thread_id IS NOT NULL "
            "GROUP BY gmail_thread_id", (self.c.id, since)).fetchall()
        for m in rows:
            for inbound in self.mailer.fetch_thread_replies(m["gmail_thread_id"], self.c.sender["email"]):
                if process_inbound(self.conn, self.mailer, self.model, self.c.sender, m, inbound):
                    self.summary["replies"] += 1
        for b in self.mailer.fetch_bounces():
            process_bounce(self.conn, b)

    def follow_ups(self):
        L = self.c.limits
        sent_status = "sent" if self.mailer.sends_real_email else "simulated"
        last_steps = self.conn.execute(
            "SELECT m.* FROM messages m WHERE m.campaign_id = ? AND m.status = ? AND m.step = "
            "(SELECT MAX(step) FROM messages WHERE campaign_id = m.campaign_id AND contact_id = m.contact_id AND status = ?)",
            (self.c.id, sent_status, sent_status)).fetchall()
        for m in last_steps:
            if m["step"] >= L["follow_ups"]:
                continue
            first = self.conn.execute("SELECT * FROM messages WHERE campaign_id=? AND contact_id=? AND step=0 AND status=?",
                                      (self.c.id, m["contact_id"], sent_status)).fetchone()
            if not first:
                continue
            # follow_up_days are counted from the first email
            due = datetime.fromisoformat(first["sent_at"]) + timedelta(days=L["follow_up_days"][m["step"]])
            if datetime.now(timezone.utc) < due:
                continue
            contact = self.conn.execute("SELECT * FROM contacts WHERE id = ?", (m["contact_id"],)).fetchone()
            co = self.conn.execute("SELECT * FROM companies WHERE id = ?", (contact["company_id"],)).fetchone()
            self.send_step(co, contact, m["step"] + 1, prev=first)

    def export_crm(self) -> Path:
        out = self.settings.data_dir / f"crm_{self.c.id}.csv"
        rows = self.conn.execute(
            "SELECT co.name, co.domain, co.country, co.industry, co.tier, co.tier_confidence, co.employee_count, "
            "co.location_count, co.service_need_score, co.budget_capacity_score, co.opportunity_score, "
            "co.contact_confidence_score, co.overall_score, co.status, "
            "(SELECT email FROM contacts WHERE company_id = co.id ORDER BY confidence DESC LIMIT 1) AS best_contact, "
            "(SELECT MAX(sent_at) FROM messages m JOIN contacts c ON c.id = m.contact_id WHERE c.company_id = co.id) AS last_sent, "
            "(SELECT classification FROM replies r JOIN messages m ON m.id = r.message_id JOIN contacts c ON c.id = m.contact_id "
            "  WHERE c.company_id = co.id ORDER BY r.id DESC LIMIT 1) AS last_reply "
            "FROM companies co ORDER BY co.overall_score DESC").fetchall()
        with open(out, "w", newline="") as f:
            w = csv.writer(f)
            if rows:
                w.writerow(rows[0].keys())
                w.writerows([tuple(r) for r in rows])
        return out

    def execute(self, research_limit: int = 25, discover: bool = True) -> dict:
        stop = safety.emergency_stopped(self.conn, self.settings)
        if stop:
            self.log(f"STOPPED: {stop}")
            return {**self.summary, "stopped": stop}
        safety.register_campaign(self.conn, self.c)
        audit.log(self.conn, "run.start", self.c.id, {"mailer": self.mailer.name, "model": self.model.name})
        if discover:
            self.discover()
        self.research(research_limit)
        self.monitor_replies()      # before sending: opt-outs, bounces, complaints count first
        allow, why = self.can_send()
        if allow:
            self.follow_ups()
        self.score_and_send(allow, why)
        self.summary["crm_export"] = str(self.export_crm())
        self.summary["send_mode"] = why
        audit.log(self.conn, "run.end", self.c.id, self.summary)
        return self.summary
