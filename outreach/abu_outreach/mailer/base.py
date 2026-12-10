from __future__ import annotations

from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formataddr, make_msgid


@dataclass
class SendResult:
    ok: bool
    message_id: str | None = None
    thread_id: str | None = None
    rfc_message_id: str | None = None
    error: str | None = None


@dataclass
class Inbound:
    gmail_message_id: str
    thread_id: str
    from_email: str
    subject: str
    body: str
    received_at: str
    headers: dict


class Mailer:
    name = "base"
    sends_real_email = False

    def build(self, sender: dict, to: str, subject: str, body: str,
              in_reply_to: str | None = None) -> EmailMessage:
        msg = EmailMessage()
        msg["From"] = formataddr((sender["name"], sender["email"]))
        msg["To"] = to
        msg["Subject"] = subject
        domain = sender["email"].split("@")[1]
        msg["Message-ID"] = make_msgid(domain=domain)
        msg["List-Unsubscribe"] = f"<mailto:{sender['email']}?subject=unsubscribe>"
        if in_reply_to:
            msg["In-Reply-To"] = in_reply_to
            msg["References"] = in_reply_to
        msg.set_content(body)
        return msg

    def send(self, msg: EmailMessage, thread_id: str | None = None) -> SendResult:
        raise NotImplementedError

    def fetch_thread_replies(self, thread_id: str, own_address: str) -> list[Inbound]:
        return []

    def fetch_bounces(self, newer_than_days: int = 7) -> list[Inbound]:
        return []

    def create_draft(self, msg: EmailMessage, thread_id: str | None = None) -> str | None:
        return None
