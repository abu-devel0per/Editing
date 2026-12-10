"""SQLite storage: CRM, evidence, sends, suppression lists, audit log.

Everything lives in one local file so the MVP needs no hosted database.
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  domain TEXT NOT NULL UNIQUE,
  country TEXT,                 -- ISO 3166-1 alpha-2
  timezone TEXT,                -- IANA zone, if known
  industry TEXT,
  website TEXT,
  source TEXT,                  -- where the lead came from
  -- facts: NULL means "not verified", never a guess
  employee_count INTEGER,
  employee_count_source TEXT,
  location_count INTEGER,
  location_count_source TEXT,
  tier TEXT,
  tier_confidence TEXT,
  service_need_score INTEGER,
  budget_capacity_score INTEGER,
  opportunity_score INTEGER,
  contact_confidence_score INTEGER,
  overall_score INTEGER,
  score_explanation TEXT,
  status TEXT NOT NULL DEFAULT 'new',  -- new|researched|scored|contacted|replied|won|lost|do_not_contact
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS signals (
  id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  kind TEXT NOT NULL,           -- e.g. hiring_marketing, funding, ad_pixel, locations
  value TEXT,
  evidence TEXT NOT NULL,       -- quoted text or observation backing the signal
  source_url TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  UNIQUE(company_id, kind, value, source_url)
);

CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  name TEXT,
  role TEXT,
  email TEXT NOT NULL UNIQUE,
  email_source TEXT NOT NULL,   -- published_on_site|provided_by_abu|public_directory|guessed
  source_url TEXT,
  mx_valid INTEGER,             -- 1/0/NULL(unknown)
  is_role_address INTEGER NOT NULL DEFAULT 0,
  is_individual_subscriber INTEGER,  -- sole trader / partnership (UK PECR etc.), NULL unknown
  no_unsolicited_notice INTEGER,     -- site says "no unsolicited email" (CASL/Spam Act)
  confidence INTEGER,
  status TEXT NOT NULL DEFAULT 'active',  -- active|bounced|opted_out|invalid
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  config_json TEXT NOT NULL,
  config_hash TEXT NOT NULL,
  paused INTEGER NOT NULL DEFAULT 0,
  pause_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS authorizations (
  id INTEGER PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id),
  config_hash TEXT NOT NULL,
  statement TEXT NOT NULL,
  granted_by TEXT NOT NULL,
  granted_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  contact_id INTEGER NOT NULL REFERENCES contacts(id),
  step INTEGER NOT NULL,        -- 0 = first email, 1.. = follow-ups
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  model TEXT,
  status TEXT NOT NULL,         -- drafted|blocked|sent|failed
  block_reason TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  gmail_message_id TEXT,
  gmail_thread_id TEXT,
  rfc_message_id TEXT,
  created_at TEXT NOT NULL,
  sent_at TEXT
);

CREATE TABLE IF NOT EXISTS replies (
  id INTEGER PRIMARY KEY,
  message_id INTEGER REFERENCES messages(id),
  gmail_message_id TEXT NOT NULL UNIQUE,
  thread_id TEXT,
  from_email TEXT,
  received_at TEXT,
  classification TEXT,
  snippet TEXT,
  action TEXT,
  draft_id TEXT,
  needs_abu INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS suppressions (
  id INTEGER PRIMARY KEY,
  value TEXT NOT NULL,          -- email address or domain
  kind TEXT NOT NULL,           -- email|domain
  scope TEXT NOT NULL,          -- global|country|campaign
  scope_value TEXT NOT NULL DEFAULT '',  -- country code or campaign id
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(value, kind, scope, scope_value)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  ts TEXT NOT NULL,
  actor TEXT NOT NULL,          -- agent|abu|system
  action TEXT NOT NULL,
  entity TEXT,
  details TEXT,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
"""


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def connect(path: str | Path) -> sqlite3.Connection:
    path = Path(path)
    if str(path) != ":memory:":
        path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    return conn


def get_setting(conn: sqlite3.Connection, key: str, default: str | None = None) -> str | None:
    row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    return row["value"] if row else default


def set_setting(conn: sqlite3.Connection, key: str, value: str) -> None:
    conn.execute(
        "INSERT INTO settings(key, value) VALUES(?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (key, value),
    )
    conn.commit()


def upsert_company(conn: sqlite3.Connection, **fields) -> int:
    domain = fields["domain"].lower().strip()
    fields["domain"] = domain
    row = conn.execute("SELECT id FROM companies WHERE domain = ?", (domain,)).fetchone()
    ts = now()
    if row:
        updates = {k: v for k, v in fields.items() if v is not None and k != "domain"}
        if updates:
            sets = ", ".join(f"{k} = ?" for k in updates)
            conn.execute(
                f"UPDATE companies SET {sets}, updated_at = ? WHERE id = ?",
                (*updates.values(), ts, row["id"]),
            )
        conn.commit()
        return row["id"]
    fields.setdefault("name", domain)
    cols = ", ".join(fields) + ", created_at, updated_at"
    qs = ", ".join("?" for _ in fields) + ", ?, ?"
    cur = conn.execute(
        f"INSERT INTO companies({cols}) VALUES({qs})", (*fields.values(), ts, ts)
    )
    conn.commit()
    return cur.lastrowid


def add_signal(conn, company_id: int, kind: str, value: str | None, evidence: str, source_url: str) -> None:
    """Store an observed fact. evidence and source_url are mandatory: no source, no signal."""
    if not evidence or not source_url:
        raise ValueError("signals need evidence and a source URL")
    conn.execute(
        "INSERT OR IGNORE INTO signals(company_id, kind, value, evidence, source_url, observed_at) "
        "VALUES(?, ?, ?, ?, ?, ?)",
        (company_id, kind, value, evidence[:500], source_url, now()),
    )
    conn.commit()


def signals_for(conn, company_id: int) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM signals WHERE company_id = ?", (company_id,)).fetchall()


def row_to_dict(row) -> dict:
    return dict(row) if row is not None else {}


def dumps(obj) -> str:
    return json.dumps(obj, sort_keys=True, default=str)
