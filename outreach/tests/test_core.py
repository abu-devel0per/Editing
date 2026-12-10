import sqlite3
from datetime import datetime, timezone

import pytest

from abu_outreach import audit, safety
from abu_outreach.compliance import check_message, check_recipient, suppress
from abu_outreach.composer import compose
from abu_outreach.db import add_signal, upsert_company
from abu_outreach.guardrails import commitment_violations
from abu_outreach.models import ModelError, build_model
from abu_outreach.replies import classify
from abu_outreach.scoring import qualifies, score_company

from conftest import SENDER, make_campaign, strong_company


def contact_of(conn, cid):
    return conn.execute("SELECT * FROM contacts WHERE company_id = ?", (cid,)).fetchone()


def company(conn, cid):
    return conn.execute("SELECT * FROM companies WHERE id = ?", (cid,)).fetchone()


# ---------- audit ----------

def test_audit_log_is_append_only_and_chained(conn):
    audit.log(conn, "a"); audit.log(conn, "b")
    assert audit.verify(conn) == (True, None)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("UPDATE audit_log SET action = 'x' WHERE id = 1")
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("DELETE FROM audit_log")


# ---------- scoring ----------

def test_strong_enterprise_qualifies(conn, campaign):
    cid = strong_company(conn)
    s = score_company(conn, cid, campaign)
    assert s["tier"] == "enterprise" and s["explanation"]["tier_confidence"] == "high"
    assert qualifies(s, campaign)[0]


def test_unknown_headcount_is_not_invented(conn, campaign):
    cid = upsert_company(conn, name="Mystery", domain="mystery.com", country="US")
    s = score_company(conn, cid, campaign)
    assert company(conn, cid)["employee_count"] is None
    assert s["tier"] == "low-budget" and s["explanation"]["tier_confidence"] == "low"
    assert "employee_count" in s["explanation"]["unknown"]


def test_outdated_site_alone_does_not_qualify(conn, campaign):
    cid = upsert_company(conn, name="Old Site", domain="oldsite.com", country="US")
    add_signal(conn, cid, "site_no_mobile_viewport", None, "no viewport meta tag", "https://oldsite.com/")
    from abu_outreach.contacts import add_contact
    add_contact(conn, cid, "owner@oldsite.com", "published_on_site", role="Owner", source_url="https://oldsite.com/")
    s = score_company(conn, cid, make_campaign(campaign={"services": ["websites-apps"]}))
    assert not qualifies(s, make_campaign(campaign={"services": ["websites-apps"]}))[0]


def test_small_business_with_strong_signals_not_auto_rejected(conn):
    camp = make_campaign(campaign={"tiers": ["enterprise", "mid-market"]})
    cid = strong_company(conn, domain="smallbutrich.com", employees=None, location_count=3,
                         location_count_source="https://smallbutrich.com/locations")
    conn.execute("DELETE FROM signals WHERE kind = 'expansion'")
    u = "https://smallbutrich.com/"
    for kind in ("ad_pixel_tiktok", "ad_pixel_google_ads", "martech_marketo", "martech_segment",
                 "martech_klaviyo", "platform_sfcc"):
        add_signal(conn, cid, kind, None, "page source", u)
    add_signal(conn, cid, "open_roles_total", "25", "25 open roles", u + "careers")
    s = score_company(conn, cid, camp)
    assert s["tier"] == "established-small"
    assert qualifies(s, camp)[0], s


# ---------- compliance ----------

def test_unreviewed_country_blocks(conn, campaign):
    from abu_outreach.config import load_compliance
    raw_rules = load_compliance()  # reviewed = false as shipped
    cid = strong_company(conn)
    v = check_recipient(conn, campaign, company(conn, cid), contact_of(conn, cid), raw_rules)
    assert not v.eligible and "not yet reviewed" in v.reasons[0]


def test_consent_country_blocks(conn, campaign, rules):
    cid = strong_company(conn, domain="gmbh.de", country="DE")
    score_company(conn, cid, campaign)
    v = check_recipient(conn, campaign, company(conn, cid), contact_of(conn, cid), rules)
    assert not v.eligible and any("consent" in r for r in v.reasons)


def test_unlisted_country_blocks(conn, rules):
    camp = make_campaign(campaign={"countries": ["BR"]})
    cid = strong_company(conn, domain="loja.com.br", country="BR")
    v = check_recipient(conn, camp, company(conn, cid), contact_of(conn, cid), rules)
    assert not v.eligible


def test_uk_sole_trader_blocked_but_company_allowed(conn, campaign, rules):
    sole = strong_company(conn, domain="soletrader.co.uk", country="GB", employees=None, individual=1)
    ltd = strong_company(conn, domain="bigltd.co.uk", country="GB")
    score_company(conn, ltd, campaign); score_company(conn, sole, campaign)
    assert not check_recipient(conn, campaign, company(conn, sole), contact_of(conn, sole), rules).eligible
    assert check_recipient(conn, campaign, company(conn, ltd), contact_of(conn, ltd), rules).eligible


def test_gdpr_needs_lia(conn, rules):
    camp = make_campaign(compliance={"lia_completed": False})
    cid = strong_company(conn, domain="bigltd.co.uk", country="GB")
    score_company(conn, cid, camp)
    v = check_recipient(conn, camp, company(conn, cid), contact_of(conn, cid), rules)
    assert any("legitimate interests" in r for r in v.reasons)


def test_canada_requires_published_address(conn, campaign, rules):
    cid = strong_company(conn, domain="maple.ca", country="CA")
    conn.execute("UPDATE contacts SET email_source = 'provided_by_abu' WHERE company_id = ?", (cid,))
    v = check_recipient(conn, campaign, company(conn, cid), contact_of(conn, cid), rules)
    assert any("conspicuously published" in r for r in v.reasons)


def test_suppression_blocks_country_and_global(conn, campaign, rules):
    cid = strong_company(conn)
    assert check_recipient(conn, campaign, company(conn, cid), contact_of(conn, cid), rules).eligible
    suppress(conn, "bigretail.com", "manual", "domain", "country", "US")
    v = check_recipient(conn, campaign, company(conn, cid), contact_of(conn, cid), rules)
    assert not v.eligible and "suppressed" in v.reasons[0]


def test_message_must_carry_required_elements(conn, campaign, rules):
    cid = strong_company(conn)
    sigs = conn.execute("SELECT * FROM signals WHERE company_id = ?", (cid,)).fetchall()
    d = compose(build_model({"provider": "template"}), company(conn, cid), contact_of(conn, cid), sigs,
                "automation", SENDER, rules["US"])
    assert check_message(d.subject, d.body, rules["US"], SENDER) == []
    assert check_message(d.subject, "hi", rules["US"], SENDER)
    sg = compose(build_model({"provider": "template"}), company(conn, cid), contact_of(conn, cid), sigs,
                 "automation", SENDER, rules["SG"])
    assert sg.subject.startswith("<ADV>")


# ---------- guardrails & models ----------

@pytest.mark.parametrize("text", ["Our price is $500", "I guarantee 30% more conversions",
                                  "We will deliver within 5 days", "I agree to those terms", "a 10% discount"])
def test_commitments_caught(text):
    assert commitment_violations(text)


def test_template_email_has_no_commitments(conn, campaign, rules):
    cid = strong_company(conn)
    sigs = conn.execute("SELECT * FROM signals WHERE company_id = ?", (cid,)).fetchall()
    d = compose(build_model({"provider": "template"}), company(conn, cid), contact_of(conn, cid), sigs,
                "automation", SENDER, rules["US"])
    assert not d.problems and "marketing operations manager" in d.body


def test_paid_model_requires_acknowledgement():
    with pytest.raises(ModelError):
        build_model({"provider": "huggingface"})
    with pytest.raises(ModelError):
        build_model({"provider": "openai_compatible", "base_url": "https://api.openai.com/v1"})
    build_model({"provider": "openai_compatible", "base_url": "http://localhost:1234/v1"})
    build_model({"provider": "huggingface", "paid": True})


@pytest.mark.parametrize("text,label", [
    ("Please unsubscribe me", "opt_out"), ("This is spam, how did you get my email?", "complaint"),
    ("I'm out of the office until Monday", "out_of_office"), ("Not interested, thanks", "not_interested"),
    ("Sounds good, send me more examples", "interested"), ("What would it cost?", "question"),
])
def test_reply_classification(text, label):
    assert classify(text) == label


# ---------- safety ----------

def test_send_window_respects_recipient_time(campaign):
    tue_10_ny = datetime(2026, 12, 8, 15, 0, tzinfo=timezone.utc)
    assert safety.in_send_window(campaign, "America/New_York", tue_10_ny)
    assert not safety.in_send_window(campaign, "Asia/Tokyo", tue_10_ny)  # midnight in Tokyo
    assert not safety.in_send_window(campaign, None, tue_10_ny)


def test_authorization_invalidated_by_config_change(conn, campaign, rules):
    with pytest.raises(PermissionError):
        safety.grant_authorization(conn, campaign, rules, "yes")
    safety.grant_authorization(conn, campaign, rules, safety.AUTH_PHRASE.format(id="t1"))
    assert safety.authorized(conn, campaign, rules)[0]
    changed = make_campaign(campaign={"min_overall_score": 10})
    assert not safety.authorized(conn, changed, rules)[0]
    rules["US"]["basis"] = "consent_required"
    assert not safety.authorized(conn, campaign, rules)[0]


def test_emergency_stop(conn, settings):
    assert not safety.emergency_stopped(conn, settings)
    safety.engage_stop(conn, settings, "test")
    assert safety.emergency_stopped(conn, settings)
    safety.release_stop(conn, settings)
    assert not safety.emergency_stopped(conn, settings)
    settings.stop_file.write_text("x")  # file alone also stops
    assert safety.emergency_stopped(conn, settings)
