"""Append-only, hash-chained audit log. Any edit to a past row breaks the chain."""
from __future__ import annotations

import hashlib
import json

from .db import now


def _hash(prev: str, ts: str, actor: str, action: str, entity: str, details: str) -> str:
    raw = "\x1f".join([prev, ts, actor, action, entity, details])
    return hashlib.sha256(raw.encode()).hexdigest()


def log(conn, action: str, entity: str = "", details: dict | None = None, actor: str = "agent") -> None:
    last = conn.execute("SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1").fetchone()
    prev = last["hash"] if last else "genesis"
    ts = now()
    det = json.dumps(details or {}, sort_keys=True, default=str)
    h = _hash(prev, ts, actor, action, entity, det)
    conn.execute(
        "INSERT INTO audit_log(ts, actor, action, entity, details, prev_hash, hash) VALUES(?,?,?,?,?,?,?)",
        (ts, actor, action, entity, det, prev, h),
    )
    conn.commit()


def verify(conn) -> tuple[bool, int | None]:
    """Return (ok, first_bad_row_id)."""
    prev = "genesis"
    for r in conn.execute("SELECT * FROM audit_log ORDER BY id"):
        if r["prev_hash"] != prev or r["hash"] != _hash(
            prev, r["ts"], r["actor"], r["action"], r["entity"] or "", r["details"] or ""
        ):
            return False, r["id"]
        prev = r["hash"]
    return True, None
