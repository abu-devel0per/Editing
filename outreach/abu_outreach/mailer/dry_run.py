from __future__ import annotations

import re
from pathlib import Path

from .base import Mailer, SendResult


class DryRunMailer(Mailer):
    name = "dry_run"

    def __init__(self, outbox: Path):
        self.outbox = Path(outbox)

    def _write(self, msg, prefix: str) -> str:
        self.outbox.mkdir(parents=True, exist_ok=True)
        mid = msg["Message-ID"]
        safe = re.sub(r"[^A-Za-z0-9.@-]", "_", mid)
        (self.outbox / f"{prefix}{safe}.eml").write_bytes(bytes(msg))
        return mid

    def send(self, msg, thread_id=None):
        mid = self._write(msg, "")
        return SendResult(True, message_id=f"dry-{mid}", thread_id=thread_id or f"dry-thread-{mid}", rfc_message_id=mid)

    def create_draft(self, msg, thread_id=None):
        return self._write(msg, "DRAFT-")
