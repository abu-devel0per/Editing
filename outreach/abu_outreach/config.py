"""Loading settings, campaign files and the country compliance table (TOML, stdlib only)."""
from __future__ import annotations

import hashlib
import json
import tomllib
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_COMPLIANCE = ROOT / "config" / "compliance" / "countries.toml"

SERVICES = {
    "video-editing": "Video editing",
    "ai-ads": "AI ads",
    "automation": "AI agents & automation",
    "websites-apps": "Websites & apps",
}
TIERS = ["enterprise", "mid-market", "established-small", "low-budget"]


@dataclass
class Settings:
    data_dir: Path
    model: dict
    mailer: dict
    discovery: dict
    user_agent: str = "abu-outreach-research/0.1 (+business research bot; respects robots.txt)"

    @property
    def db_path(self) -> Path:
        return self.data_dir / "outreach.sqlite3"

    @property
    def stop_file(self) -> Path:
        return self.data_dir / "EMERGENCY_STOP"


def load_settings(path: str | Path | None) -> Settings:
    raw: dict = {}
    if path and Path(path).exists():
        raw = tomllib.loads(Path(path).read_text())
    base = Path(path).parent if path else ROOT
    data_dir = Path(raw.get("data_dir", "data"))
    if not data_dir.is_absolute():
        data_dir = (base / data_dir).resolve()
    return Settings(
        data_dir=data_dir,
        model=raw.get("model", {"provider": "template"}),
        mailer=raw.get("mailer", {"provider": "dry_run"}),
        discovery=raw.get("discovery", {}),
        user_agent=raw.get("user_agent", Settings.user_agent),
    )


@dataclass
class Campaign:
    id: str
    raw: dict
    services: list[str]
    countries: list[str]
    industries: list[str]
    tiers: list[str]
    language: str
    min_overall_score: int
    min_contact_confidence: int
    sender: dict
    limits: dict
    safety: dict
    discovery: dict = field(default_factory=dict)

    @property
    def config_hash(self) -> str:
        return hashlib.sha256(json.dumps(self.raw, sort_keys=True).encode()).hexdigest()


REQUIRED_SENDER = ["name", "business_name", "email", "postal_address", "website", "timezone"]

DEFAULT_LIMITS = {
    "daily_new": 15,            # first-touch emails per day for this campaign
    "global_daily": 30,         # all campaigns together, including follow-ups
    "hourly": 5,
    "min_seconds_between": 240,
    "per_domain_per_day": 1,
    "follow_ups": 2,
    "follow_up_days": [4, 9],
    "send_window": "09:30-16:30",  # recipient's local time
    "send_days": [0, 1, 2, 3, 4],   # Monday..Friday
    "contact_cooldown_days": 120,   # don't re-approach a contact from another campaign
}
DEFAULT_SAFETY = {
    "min_sample": 20,
    "window_sends": 100,
    "max_bounce_rate": 0.03,
    "max_complaints": 1,          # any spam complaint in the window pauses
    "max_optout_rate": 0.08,
    "max_failures_in_row": 3,
}


def load_campaign(path: str | Path) -> Campaign:
    raw = tomllib.loads(Path(path).read_text())
    c = raw.get("campaign", {})
    problems = []
    for key in ["id", "services", "countries"]:
        if not c.get(key):
            problems.append(f"campaign.{key} is required")
    bad_services = [s for s in c.get("services", []) if s not in SERVICES]
    if bad_services:
        problems.append(f"unknown services {bad_services}; use {list(SERVICES)}")
    tiers = c.get("tiers", TIERS[:3])
    if any(t not in TIERS for t in tiers):
        problems.append(f"tiers must be among {TIERS}")
    sender = raw.get("sender", {})
    missing = [k for k in REQUIRED_SENDER if not str(sender.get(k, "")).strip()
               or str(sender.get(k, "")).startswith("[")]
    if missing:
        problems.append(f"sender fields missing or still placeholders: {missing}")
    if problems:
        raise ValueError("campaign config invalid:\n  - " + "\n  - ".join(problems))
    return Campaign(
        id=c["id"],
        raw=raw,
        services=c["services"],
        countries=[x.upper() for x in c["countries"]],
        industries=[x.lower() for x in c.get("industries", [])],
        tiers=tiers,
        language=c.get("language", "en"),
        min_overall_score=int(c.get("min_overall_score", 60)),
        min_contact_confidence=int(c.get("min_contact_confidence", 70)),
        sender=sender,
        limits={**DEFAULT_LIMITS, **raw.get("limits", {})},
        safety={**DEFAULT_SAFETY, **raw.get("safety", {})},
        discovery=raw.get("discovery", {}),
    )


def load_compliance(path: str | Path | None = None) -> dict[str, dict]:
    p = Path(path) if path else DEFAULT_COMPLIANCE
    return {k.upper(): v for k, v in tomllib.loads(p.read_text()).get("country", {}).items()}
