"""Gmail API transport (official API, free).

Setup: create an OAuth client (Desktop app) in Google Cloud Console with the Gmail
API enabled, save it as data/gmail_client_secret.json, then run
`python -m abu_outreach gmail-login` once to store data/gmail_token.json.
"""
from __future__ import annotations

import base64
import re
from datetime import datetime, timezone
from email.utils import parseaddr
from pathlib import Path

from .base import Inbound, Mailer, SendResult

SCOPES = [
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.compose",
]


def _deps():
    try:
        from google.auth.transport.requests import Request
        from google.oauth2.credentials import Credentials
        from google_auth_oauthlib.flow import InstalledAppFlow
        from googleapiclient.discovery import build
    except ImportError as e:
        raise RuntimeError("Gmail support needs: pip install -e '.[gmail]'") from e
    return Request, Credentials, InstalledAppFlow, build


def login(data_dir: Path) -> None:
    Request, Credentials, InstalledAppFlow, build = _deps()
    flow = InstalledAppFlow.from_client_secrets_file(str(data_dir / "gmail_client_secret.json"), SCOPES)
    creds = flow.run_local_server(port=0)
    (data_dir / "gmail_token.json").write_text(creds.to_json())


class GmailMailer(Mailer):
    name = "gmail"
    sends_real_email = True

    def __init__(self, cfg: dict, data_dir: Path):
        Request, Credentials, _, build = _deps()
        token = Path(data_dir) / "gmail_token.json"
        if not token.exists():
            raise RuntimeError("no Gmail token; run `python -m abu_outreach gmail-login`")
        creds = Credentials.from_authorized_user_file(str(token), SCOPES)
        if not creds.valid and creds.refresh_token:
            creds.refresh(Request())
            token.write_text(creds.to_json())
        self.svc = build("gmail", "v1", credentials=creds, cache_discovery=False)

    def send(self, msg, thread_id=None):
        raw = base64.urlsafe_b64encode(bytes(msg)).decode()
        body = {"raw": raw}
        if thread_id:
            body["threadId"] = thread_id
        try:
            r = self.svc.users().messages().send(userId="me", body=body).execute()
            return SendResult(True, r["id"], r.get("threadId"), msg["Message-ID"])
        except Exception as e:  # googleapiclient.errors.HttpError and transport errors
            return SendResult(False, error=str(e)[:300])

    def create_draft(self, msg, thread_id=None):
        body = {"message": {"raw": base64.urlsafe_b64encode(bytes(msg)).decode()}}
        if thread_id:
            body["message"]["threadId"] = thread_id
        return self.svc.users().drafts().create(userId="me", body=body).execute()["id"]

    def _inbound(self, m) -> Inbound:
        headers = {h["name"].lower(): h["value"] for h in m["payload"].get("headers", [])}
        return Inbound(
            gmail_message_id=m["id"], thread_id=m["threadId"],
            from_email=parseaddr(headers.get("from", ""))[1].lower(),
            subject=headers.get("subject", ""), body=_plain_text(m["payload"]) or m.get("snippet", ""),
            received_at=datetime.fromtimestamp(int(m["internalDate"]) / 1000, timezone.utc).isoformat(timespec="seconds"),
            headers=headers,
        )

    def fetch_thread_replies(self, thread_id, own_address):
        t = self.svc.users().threads().get(userId="me", id=thread_id, format="full").execute()
        out = []
        for m in t.get("messages", []):
            inbound = self._inbound(m)
            if inbound.from_email != own_address.lower():
                out.append(inbound)
        return out

    def fetch_bounces(self, newer_than_days=7):
        q = f"from:(mailer-daemon OR postmaster) newer_than:{newer_than_days}d"
        res = self.svc.users().messages().list(userId="me", q=q, maxResults=100).execute()
        return [self._inbound(self.svc.users().messages().get(userId="me", id=r["id"], format="full").execute())
                for r in res.get("messages", [])]


def _plain_text(payload) -> str:
    if payload.get("mimeType") == "text/plain" and payload.get("body", {}).get("data"):
        return base64.urlsafe_b64decode(payload["body"]["data"]).decode("utf-8", "replace")
    for part in payload.get("parts", []) or []:
        t = _plain_text(part)
        if t:
            return t
    if payload.get("mimeType") == "text/html" and payload.get("body", {}).get("data"):
        html = base64.urlsafe_b64decode(payload["body"]["data"]).decode("utf-8", "replace")
        return re.sub(r"<[^>]+>", " ", html)
    return ""
