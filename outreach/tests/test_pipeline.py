from datetime import datetime, timedelta, timezone

import pytest

from abu_outreach import safety
from abu_outreach.db import now
from abu_outreach.mailer.base import Inbound
from abu_outreach.models import build_model
from abu_outreach.pipeline import Run

from conftest import FakeMailer, strong_company


@pytest.fixture(autouse=True)
def offline_and_business_hours(monkeypatch):
    import abu_outreach.pipeline as pl
    monkeypatch.setattr(safety, "in_send_window", lambda c, tz, when=None: True)
    monkeypatch.setattr(pl, "research_company", lambda conn, cid, ua: 0)


def run(conn, settings, campaign, rules, mailer):
    return Run(conn, settings, campaign, rules, build_model({"provider": "template"}), mailer, log=lambda *_: None)


def authorize(conn, campaign, rules):
    safety.grant_authorization(conn, campaign, rules, safety.AUTH_PHRASE.format(id=campaign.id))


def test_no_authorization_no_send(conn, settings, campaign, rules):
    strong_company(conn)
    m = FakeMailer()
    s = run(conn, settings, campaign, rules, m).execute(discover=False)
    assert m.sent == [] and s["qualified"] == 1
    assert any("no standing authorization" in k for k in s["blocked"])


def test_authorized_sends_once_and_dedupes(conn, settings, campaign, rules):
    strong_company(conn)
    strong_company(conn, domain="gmbh.de", country="DE")
    authorize(conn, campaign, rules)
    m = FakeMailer()
    s = run(conn, settings, campaign, rules, m).execute(discover=False)
    assert len(m.sent) == 1 and m.sent[0]["To"] == "jane@bigretail.com"
    assert "List-Unsubscribe" in m.sent[0]
    assert any("consent" in k for k in s["blocked"])
    run(conn, settings, campaign, rules, m).execute(discover=False)
    assert len(m.sent) == 1  # second run: no duplicate


def test_emergency_stop_blocks_everything(conn, settings, campaign, rules):
    strong_company(conn)
    authorize(conn, campaign, rules)
    safety.engage_stop(conn, settings, "test")
    m = FakeMailer()
    s = run(conn, settings, campaign, rules, m).execute(discover=False)
    assert m.sent == [] and "stopped" in s


def test_opt_out_reply_suppresses_and_stops_follow_up(conn, settings, campaign, rules):
    strong_company(conn)
    authorize(conn, campaign, rules)
    m = FakeMailer()
    run(conn, settings, campaign, rules, m).execute(discover=False)
    m.inbound["t1"] = [Inbound("r1", "t1", "jane@bigretail.com", "Re", "Please remove me from your list", now(), {})]
    # pretend the follow-up is due
    conn.execute("UPDATE messages SET sent_at = ?", ((datetime.now(timezone.utc) - timedelta(days=10)).isoformat(),))
    conn.commit()
    run(conn, settings, campaign, rules, m).execute(discover=False)
    assert len(m.sent) == 1
    assert conn.execute("SELECT status FROM contacts WHERE email='jane@bigretail.com'").fetchone()[0] == "opted_out"


def test_follow_up_sent_in_thread_when_due(conn, settings, campaign, rules):
    strong_company(conn)
    authorize(conn, campaign, rules)
    m = FakeMailer()
    run(conn, settings, campaign, rules, m).execute(discover=False)
    conn.execute("UPDATE messages SET sent_at = ?", ((datetime.now(timezone.utc) - timedelta(days=5)).isoformat(),))
    conn.commit()
    s = run(conn, settings, campaign, rules, m).execute(discover=False)
    assert len(m.sent) == 2 and s["follow_ups"] == 1
    assert m.sent[1]["In-Reply-To"] == m.sent[0]["Message-ID"]
    assert m.sent[1]["Subject"].startswith("Re:")


def test_interested_reply_creates_draft_not_send(conn, settings, campaign, rules):
    strong_company(conn)
    authorize(conn, campaign, rules)
    m = FakeMailer()
    run(conn, settings, campaign, rules, m).execute(discover=False)
    m.inbound["t1"] = [Inbound("r1", "t1", "jane@bigretail.com", "Re", "Sounds good. What's your pricing?", now(), {})]
    run(conn, settings, campaign, rules, m).execute(discover=False)
    assert len(m.sent) == 1 and len(m.drafts) == 1
    body = m.drafts[0].get_content()
    assert "$" not in body
    r = conn.execute("SELECT * FROM replies").fetchone()
    assert r["needs_abu"] == 1 and "Abu must answer" in r["action"]


def test_complaint_auto_pauses_campaign(conn, settings, campaign, rules):
    strong_company(conn)
    strong_company(conn, domain="second.com")
    authorize(conn, campaign, rules)
    m = FakeMailer()
    run(conn, settings, campaign, rules, m).execute(discover=False)
    before = len(m.sent)
    strong_company(conn, domain="third.com")  # a fresh, eligible lead
    m.inbound["t1"] = [Inbound("r1", "t1", "jane@bigretail.com", "Re", "This is spam. Reported.", now(), {})]
    conn.execute("UPDATE messages SET sent_at = ?", ((datetime.now(timezone.utc) - timedelta(hours=30)).isoformat(),))
    conn.commit()
    s = run(conn, settings, campaign, rules, m).execute(discover=False)
    assert s["paused"] and "complaint" in s["paused"]
    assert len(m.sent) == before


def test_failures_in_a_row_pause(conn, settings, campaign, rules):
    for i in range(4):
        strong_company(conn, domain=f"co{i}.com")
    authorize(conn, campaign, rules)
    m = FakeMailer(fail=True)
    s = run(conn, settings, campaign, rules, m).execute(discover=False)
    assert s["paused"] and "failures" in s["paused"]


def test_daily_limit(conn, settings, rules):
    from conftest import make_campaign
    camp = make_campaign(limits={"daily_new": 2})
    for i in range(4):
        strong_company(conn, domain=f"co{i}.com")
    authorize(conn, camp, rules)
    m = FakeMailer()
    run(conn, settings, camp, rules, m).execute(discover=False)
    assert len(m.sent) == 2
