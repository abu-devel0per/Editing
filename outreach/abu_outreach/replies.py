"""Reply monitoring and classification, opt-out/bounce suppression, contextual drafts.

Replies are never sent automatically: the agent saves a Gmail draft and flags the
conversation for Abu. Pricing, scope, timelines and contracts are always Abu's call.
"""
from __future__ import annotations

import re

from . import audit
from .compliance import suppress
from .guardrails import commitment_violations, needs_abu
from .models import LanguageModel, ModelError

LABELS = ["interested", "question", "not_interested", "referral", "out_of_office", "opt_out", "complaint", "bounce", "other"]

OPT_OUT = re.compile(
    r"\b(unsubscribe|remove me|take me off|stop (emailing|contacting|sending)|opt[- ]?out|do not (contact|email)|"
    r"don't (contact|email)|no more emails|abmelden|désinscri|darse de baja|cancella(re)? l'iscrizione|afmelden)\b", re.I)
COMPLAINT = re.compile(r"\b(spam|report(ed|ing)? (you|this)|harass|gdpr complaint|illegal|how did you get my (email|address))\b", re.I)
OOO = re.compile(r"\b(out of (the )?office|on (annual )?leave|on vacation|away until|auto(matic)? ?reply|limited access to email)\b", re.I)
NOT_INTERESTED = re.compile(r"\b(not interested|no thanks|no, thank|not (a|the) (fit|right time)|we('re| are) (all )?set|already have (an? )?(agency|team|someone))\b", re.I)
INTERESTED = re.compile(r"\b(interested|let's (talk|chat)|happy to (talk|chat)|send (me )?(more|examples|details)|book a|schedule|call (next|this)|sounds good)\b", re.I)
REFERRAL = re.compile(r"\b(reach out to|contact|speak (to|with)|cc'?(ing|d)?)\b.{0,40}@", re.I)
BOUNCE_RECIPIENT = re.compile(r"(?:final-recipient:\s*rfc822;\s*|delivered to\s+|address(?:es)?\s+(?:failed|not found)[^@]{0,80}?)([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})", re.I)


def classify(text: str, headers: dict | None = None, model: LanguageModel | None = None) -> str:
    headers = headers or {}
    if headers.get("auto-submitted", "no").lower() != "no" or "x-autoreply" in headers or OOO.search(text):
        return "out_of_office"
    if OPT_OUT.search(text):
        return "opt_out"
    if COMPLAINT.search(text):
        return "complaint"
    if NOT_INTERESTED.search(text):
        return "not_interested"
    if REFERRAL.search(text):
        return "referral"
    if INTERESTED.search(text):
        return "interested"
    if model and model.available:
        try:
            label = model.classify(text, LABELS, "Classify this reply to a B2B cold email.")
            if label:
                return label
        except ModelError:
            pass
    return "question" if "?" in text else "other"


HOLDING_REPLY = {
    "interested": "Thanks {name}, glad it's of interest. I'll come back to you shortly with a couple of times for a call and some examples that fit {company}.",
    "question": "Thanks for the reply, {name}. Good question; I'll come back to you on that properly shortly.",
    "referral": "Thanks {name}, I appreciate the pointer. I'll reach out to them directly.",
}


def draft_reply(model: LanguageModel | None, label: str, inbound_text: str, contact, company, sender) -> str | None:
    if label not in HOLDING_REPLY:
        return None
    name = (contact["name"] or "").split(" ")[0] or "there"
    text = None
    if model and model.available and not needs_abu(inbound_text):
        try:
            text = model.generate(
                "You draft brief, warm replies for a freelancer. Never mention prices, timelines, "
                "deliverables, guarantees or contract terms; never agree to anything. Suggest a short call. "
                "60 words max. Plain text, no signature.",
                f"Their message:\n{inbound_text[:2000]}\n\nCompany: {company['name']}", max_tokens=200)
            if commitment_violations(text):
                text = None
        except ModelError:
            text = None
    if not text:
        text = HOLDING_REPLY[label].format(name=name, company=company["name"])
    return f"{text.strip()}\n\n{sender['name']}"


def process_inbound(conn, mailer, model, sender, message_row, inbound) -> str | None:
    if conn.execute("SELECT 1 FROM replies WHERE gmail_message_id = ?", (inbound.gmail_message_id,)).fetchone():
        return None
    contact = conn.execute("SELECT * FROM contacts WHERE id = ?", (message_row["contact_id"],)).fetchone()
    company = conn.execute("SELECT * FROM companies WHERE id = ?", (contact["company_id"],)).fetchone()
    label = classify(inbound.subject + "\n" + inbound.body, inbound.headers, model)
    action, draft_id, flag = "logged", None, 0
    if label in ("opt_out", "complaint"):
        suppress(conn, contact["email"], f"{label}: replied", "email", "global")
        if label == "complaint":
            suppress(conn, company["domain"], "complaint: whole company", "domain", "global")
        action = "suppressed"
        flag = int(label == "complaint")
    elif label == "not_interested":
        suppress(conn, contact["email"], "not_interested", "email", "campaign", message_row["campaign_id"])
        action = "closed for campaign"
    elif label == "out_of_office":
        action = "follow-ups continue after auto-reply"
    else:
        flag = 1
        text = draft_reply(model, label, inbound.body, contact, company, sender)
        if text:
            msg = mailer.build(sender, contact["email"], "Re: " + message_row["subject"].removeprefix("Re: "),
                               text, in_reply_to=message_row["rfc_message_id"])
            draft_id = mailer.create_draft(msg, message_row["gmail_thread_id"])
            action = "draft saved for Abu"
        if needs_abu(inbound.body):
            action += "; asks about pricing/scope/terms: Abu must answer"
    conn.execute(
        "INSERT INTO replies(message_id, gmail_message_id, thread_id, from_email, received_at, classification, "
        "snippet, action, draft_id, needs_abu) VALUES(?,?,?,?,?,?,?,?,?,?)",
        (message_row["id"], inbound.gmail_message_id, inbound.thread_id, inbound.from_email, inbound.received_at,
         label, inbound.body[:300], action, draft_id, flag),
    )
    if label not in ("out_of_office",):
        conn.execute("UPDATE companies SET status = 'replied' WHERE id = ?", (company["id"],))
    conn.commit()
    audit.log(conn, "reply.classified", contact["email"], {"label": label, "action": action})
    return label


def process_bounce(conn, inbound) -> str | None:
    m = BOUNCE_RECIPIENT.search(inbound.body)
    if not m:
        return None
    email = m.group(1).lower()
    msg = conn.execute(
        "SELECT m.* FROM messages m JOIN contacts c ON c.id = m.contact_id WHERE c.email = ? AND m.status = 'sent' "
        "ORDER BY m.sent_at DESC LIMIT 1", (email,)).fetchone()
    if not msg or conn.execute("SELECT 1 FROM replies WHERE gmail_message_id = ?", (inbound.gmail_message_id,)).fetchone():
        return None
    suppress(conn, email, "bounce: delivery failed", "email", "global")
    conn.execute(
        "INSERT INTO replies(message_id, gmail_message_id, thread_id, from_email, received_at, classification, snippet, action) "
        "VALUES(?,?,?,?,?,?,?,?)",
        (msg["id"], inbound.gmail_message_id, inbound.thread_id, inbound.from_email, inbound.received_at,
         "bounce", inbound.body[:300], "suppressed"),
    )
    conn.commit()
    return email
