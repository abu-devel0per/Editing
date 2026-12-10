import copy
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from abu_outreach import contacts as contacts_mod  # noqa: E402
from abu_outreach.config import Campaign, DEFAULT_LIMITS, DEFAULT_SAFETY, Settings, load_compliance  # noqa: E402
from abu_outreach.db import add_signal, connect, upsert_company  # noqa: E402
from abu_outreach.mailer.base import Mailer, SendResult  # noqa: E402

SENDER = {
    "name": "Abu", "business_name": "Abu Studio", "email": "abu@studio.example",
    "postal_address": "1 Test Street, Chennai 600001, India", "website": "https://portfolio.example",
    "timezone": "Asia/Kolkata", "privacy_notice_url": "https://portfolio.example/privacy",
}


@pytest.fixture(autouse=True)
def no_dns(monkeypatch):
    monkeypatch.setattr(contacts_mod, "mx_valid", lambda d: 1)


@pytest.fixture
def conn():
    return connect(":memory:")


@pytest.fixture
def settings(tmp_path):
    return Settings(data_dir=tmp_path, model={"provider": "template"}, mailer={"provider": "dry_run"}, discovery={})


def make_campaign(**over):
    raw = {"campaign": {"id": "t1", "services": ["automation", "ai-ads"], "countries": ["US", "GB", "CA", "DE"]},
           "sender": SENDER, "compliance": {"lia_completed": True}}
    raw = copy.deepcopy(raw)
    raw["campaign"].update(over.pop("campaign", {}))
    raw.update(over)
    c = raw["campaign"]
    return Campaign(id=c["id"], raw=raw, services=c["services"], countries=c["countries"],
                    industries=c.get("industries", ["retail"]), tiers=c.get("tiers", ["enterprise", "mid-market", "established-small"]),
                    language="en", min_overall_score=c.get("min_overall_score", 40),
                    min_contact_confidence=c.get("min_contact_confidence", 60), sender=raw["sender"],
                    limits={**DEFAULT_LIMITS, "min_seconds_between": 0, **raw.get("limits", {})},
                    safety={**DEFAULT_SAFETY, **raw.get("safety", {})})


@pytest.fixture
def campaign():
    return make_campaign()


@pytest.fixture
def rules():
    r = load_compliance()
    for v in r.values():
        v["reviewed"] = True  # tests act as if Abu reviewed every country
    return r


def strong_company(conn, domain="bigretail.com", country="US", employees=1500, individual=0, **kw):
    cid = upsert_company(conn, name="Big Retail", domain=domain, country=country, industry="retail",
                         employee_count=employees, employee_count_source="https://www.wikidata.org/wiki/Q1" if employees else None,
                         **kw)
    src = f"https://{domain}/careers"
    add_signal(conn, cid, "hiring_operations", "Marketing Operations Manager", "Open role: Marketing Operations Manager", src)
    add_signal(conn, cid, "hiring_marketing", "Performance Marketing Lead", "Open role: Performance Marketing Lead", src)
    add_signal(conn, cid, "workflow_booking", "book a demo", "...book a demo today...", f"https://{domain}/")
    add_signal(conn, cid, "ad_pixel_meta", None, "page source contains 'fbq('", f"https://{domain}/")
    add_signal(conn, cid, "martech_hubspot", None, "page source contains 'js.hs-scripts.com'", f"https://{domain}/")
    add_signal(conn, cid, "expansion", "opens new store", "Big Retail opens new store in Austin", f"https://{domain}/news")
    contacts_mod.add_contact(conn, cid, f"jane@{domain}", "published_on_site", name="Jane Doe",
                             role="Head of Marketing", source_url=f"https://{domain}/team", is_individual_subscriber=individual)
    return cid


class FakeMailer(Mailer):
    name = "fake"
    sends_real_email = True

    def __init__(self, fail=False):
        self.sent, self.drafts, self.fail = [], [], fail
        self.inbound = {}

    def send(self, msg, thread_id=None):
        if self.fail:
            return SendResult(False, error="boom")
        self.sent.append(msg)
        n = len(self.sent)
        return SendResult(True, f"g{n}", thread_id or f"t{n}", msg["Message-ID"])

    def create_draft(self, msg, thread_id=None):
        self.drafts.append(msg)
        return f"d{len(self.drafts)}"

    def fetch_thread_replies(self, thread_id, own_address):
        return self.inbound.get(thread_id, [])
