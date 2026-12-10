"""Personalised email generation grounded in recorded evidence.

Uses the configured language model when available, validates its output against the
guardrails, and falls back to deterministic templates. Every email gets the
compliance footer (identity, postal address, unsubscribe, privacy notice).
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass

from .config import SERVICES
from .guardrails import commitment_violations, ungrounded_numbers
from .models import LanguageModel, ModelError

# Only public-facing signals are mentioned to prospects (never tracking pixels).
OBSERVATIONS = {
    "hiring_video": "saw you're hiring for {value}",
    "hiring_marketing": "saw you're hiring for {value}",
    "hiring_operations": "saw you're hiring for {value}",
    "hiring_development": "saw you're hiring for {value}",
    "expansion": "saw the news that you're expanding",
    "product_launch": "saw your recent launch",
    "locations": "with {value} locations to keep consistent",
    "workflow_booking": "noticed bookings run through your site",
    "workflow_quote": "noticed quote requests come in through your site",
    "video_youtube": "noticed video is already part of how you sell",
}
PITCH = {
    "video-editing": "I edit short-form and long-form video for brands, so in-house teams can publish more without adding headcount.",
    "ai-ads": "I produce AI-assisted ad creative, so you can test far more concepts per month than a traditional shoot allows.",
    "automation": "I build AI agents and automations that take repetitive work (intake, follow-ups, scheduling, reporting) off a team's plate.",
    "websites-apps": "I design and build fast websites and web apps that are easy for marketing teams to update.",
}


@dataclass
class Draft:
    subject: str
    body: str
    model: str
    problems: list[str]


def first_name(contact) -> str | None:
    if contact["name"]:
        return contact["name"].split()[0].strip().title()
    return None


SERVICE_FIRST = {
    "video-editing": ["hiring_video", "product_launch", "video_youtube"],
    "ai-ads": ["hiring_marketing", "product_launch", "expansion"],
    "automation": ["hiring_operations", "locations", "workflow_booking", "workflow_quote"],
    "websites-apps": ["hiring_development", "expansion", "product_launch"],
}


def pick_observation(signals, service: str | None = None) -> tuple[str | None, str]:
    by_kind = {}
    for s in signals:
        by_kind.setdefault(s["kind"], s)
    for kind in SERVICE_FIRST.get(service, []) + list(OBSERVATIONS):
        if kind in by_kind:
            s = by_kind[kind]
            value = (s["value"] or "").strip()
            if "{value}" in OBSERVATIONS[kind] and not value:
                continue
            return OBSERVATIONS[kind].format(value=value.lower() if kind.startswith("hiring") else value), s["evidence"]
    return None, ""


def footer(sender: dict, rule: dict) -> str:
    lines = [
        "",
        "--",
        f"{sender['name']} · {sender['business_name']}",
        sender["website"],
        sender["postal_address"],
        "Not relevant? Reply \"unsubscribe\" and you won't hear from me again.",
    ]
    if rule.get("gdpr") or sender.get("privacy_notice_url"):
        if sender.get("privacy_notice_url"):
            lines.append(f"How I handle your data: {sender['privacy_notice_url']}")
    return "\n".join(lines)


def template_email(company, contact, service: str, observation: str | None, sender: dict, step: int) -> tuple[str, str]:
    hi = f"Hi {first_name(contact)}," if first_name(contact) else "Hi there,"
    name = company["name"]
    if step == 0:
        subject = f"{SERVICES[service]} for {name}"
        opener = f"I {observation} at {name}, so a quick note." if observation else f"A quick note for the team at {name}."
        body = (f"{hi}\n\n{opener} {PITCH[service]}\n\n"
                f"Some recent work is here: {sender['website']}\n\n"
                f"Would it be worth a 15-minute call to see if it fits what you're planning?\n\n"
                f"Thanks,\n{sender['name']}")
    elif step == 1:
        subject = f"Re: {SERVICES[service]} for {name}"
        body = (f"{hi}\n\nFollowing up on my note last week. If {SERVICES[service].lower()} isn't a priority "
                f"right now, no problem; if it is, I'm happy to share a couple of examples relevant to {name}.\n\n"
                f"{sender['name']}")
    else:
        subject = f"Re: {SERVICES[service]} for {name}"
        body = (f"{hi}\n\nLast note from me on this. If someone else at {name} looks after this, "
                f"I'd be grateful for a pointer; otherwise I'll leave it here.\n\n{sender['name']}")
    return subject, body


SYSTEM = """You write short, plain cold emails for {sender_name}, an independent freelancer.
Rules:
- 60 to 110 words, no hype, no flattery, no emojis, no markdown.
- Mention ONLY facts given in EVIDENCE. Never invent numbers, names, results or clients.
- Never mention prices, rates, discounts, timelines, guarantees, free work or contracts.
- One clear ask: a short call or a reply.
- Write in language: {language}.
Return JSON: {{"subject": "...", "body": "..."}} with no footer and no signature beyond the first name."""


def llm_email(model: LanguageModel, company, contact, service, evidence: list[str], sender, language, step) -> tuple[str, str]:
    prompt = json.dumps({
        "company": company["name"], "industry": company["industry"],
        "recipient_first_name": first_name(contact), "recipient_role": contact["role"],
        "service": SERVICES[service], "what_abu_does": PITCH[service],
        "portfolio": sender["website"], "EVIDENCE": evidence[:4],
        "email_type": ["first email", "first follow-up", "final follow-up"][min(step, 2)],
    }, ensure_ascii=False)
    out = model.generate(SYSTEM.format(sender_name=sender["name"], language=language), prompt, max_tokens=400)
    m = re.search(r"\{.*\}", out, re.S)
    if not m:
        raise ModelError("model did not return JSON")
    data = json.loads(m.group(0))
    return data["subject"].strip(), data["body"].strip()


def compose(model: LanguageModel, company, contact, signals, service: str, sender: dict, rule: dict,
            language: str = "en", step: int = 0) -> Draft:
    observation, obs_evidence = pick_observation(signals, service)
    evidence_lines = [s["evidence"] for s in signals if s["kind"] in OBSERVATIONS][:6]
    evidence_text = " ".join(evidence_lines + [company["name"], str(company["location_count"] or ""),
                                                sender["website"], sender["postal_address"], "15"])
    used, problems = "template", []
    subject = body = None
    if model.available:
        try:
            subject, body = llm_email(model, company, contact, service, evidence_lines, sender, language, step)
            bad = commitment_violations(subject + "\n" + body) + [
                f"ungrounded number {n}" for n in ungrounded_numbers(subject + " " + body, evidence_text)]
            if bad:
                problems.append(f"model output rejected: {bad}")
                subject = body = None
            else:
                used = model.name
        except (ModelError, ValueError, KeyError) as e:
            problems.append(f"model error: {e}")
    if subject is None:
        if language != "en":
            return Draft("", "", "none", problems + [f"no template for language {language!r} and model unavailable"])
        subject, body = template_email(company, contact, service, observation, sender, step)
    if "ad_label_subject" in rule.get("requires", []) and not subject.startswith("<ADV>"):
        subject = "<ADV> " + subject
    body = body.rstrip() + "\n" + footer(sender, rule)
    problems += [f"guardrail: {v}" for v in commitment_violations(subject + "\n" + body)]
    return Draft(subject, body, used, problems)
