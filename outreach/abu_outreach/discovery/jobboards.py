"""Hiring signals from public job-board APIs (Greenhouse, Lever). Both are free and
documented for public read access to a company's own posted jobs."""
from __future__ import annotations

import re

import requests

from ..db import add_signal

ROLE_PATTERNS = {
    "hiring_marketing": r"\b(marketing|growth|performance|paid (media|social)|demand gen|brand|content|social media|seo|creative)\b",
    "hiring_video": r"\b(video|motion (designer|graphics)|videographer|editor|content creator|ugc)\b",
    "hiring_development": r"\b(developer|engineer|front[- ]?end|full[- ]?stack|web|shopify|wordpress)\b",
    "hiring_operations": r"\b(operations|ops|revops|sales ops|marketing ops|process|automation|crm|hubspot|salesforce admin)\b",
}


def fetch_greenhouse(board_token: str, timeout: int = 20) -> list[dict]:
    url = f"https://boards-api.greenhouse.io/v1/boards/{board_token}/jobs"
    r = requests.get(url, timeout=timeout)
    if r.status_code == 404:
        return []
    r.raise_for_status()
    return [{"title": j["title"], "url": j.get("absolute_url", url),
             "location": (j.get("location") or {}).get("name", "")} for j in r.json().get("jobs", [])]


def fetch_lever(company: str, timeout: int = 20) -> list[dict]:
    url = f"https://api.lever.co/v0/postings/{company}?mode=json"
    r = requests.get(url, timeout=timeout)
    if r.status_code == 404:
        return []
    r.raise_for_status()
    return [{"title": j["text"], "url": j.get("hostedUrl", url),
             "location": (j.get("categories") or {}).get("location", "")} for j in r.json()]


def record_hiring_signals(conn, company_id: int, jobs: list[dict]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for job in jobs:
        for kind, pat in ROLE_PATTERNS.items():
            if re.search(pat, job["title"], re.I):
                add_signal(conn, company_id, kind, job["title"], f"Open role: {job['title']} ({job['location']})", job["url"])
                counts[kind] = counts.get(kind, 0) + 1
    if jobs:
        add_signal(conn, company_id, "open_roles_total", str(len(jobs)),
                   f"{len(jobs)} open roles on public job board", jobs[0]["url"])
    return counts
