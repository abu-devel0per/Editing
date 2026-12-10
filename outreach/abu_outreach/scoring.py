"""Lead scoring and tier classification, computed only from stored, sourced evidence.

Unknown is not zero and not a guess: a missing fact adds nothing to a score and
lowers the tier confidence. Every point awarded is listed in the explanation with
the signal that earned it, so Abu can audit any score.

Website age/quality carries little weight on purpose: an outdated site alone does
not make a good prospect.
"""
from __future__ import annotations

import json
from collections import defaultdict

from . import audit
from .contacts import best_contact

STRONG_BUDGET = 50  # smaller firms clearing this are not rejected for their tier
WEIGHTS = {"budget": 0.35, "need": 0.30, "opportunity": 0.20, "contact": 0.15}


def _kinds(signals) -> dict[str, list]:
    d = defaultdict(list)
    for s in signals:
        d[s["kind"]].append(s)
    return d


class Card:
    def __init__(self):
        self.points = 0
        self.why: list[str] = []

    def add(self, pts: int, reason: str):
        self.points += pts
        self.why.append(f"+{pts} {reason}")

    @property
    def score(self) -> int:
        return max(0, min(100, self.points))


def classify_tier(company, k) -> tuple[str, str]:
    emp = company["employee_count"]
    loc = company["location_count"]
    funding = bool(k.get("funding"))
    if emp is not None:
        conf = "high"
        if emp >= 1000:
            return "enterprise", conf
        if emp >= 100:
            return "mid-market", conf
        if emp >= 10:
            return "established-small", conf
        return "low-budget", conf
    # No verified headcount: infer cautiously from other evidence, low confidence.
    if loc is not None and loc >= 50:
        return "enterprise", "medium"
    if (loc is not None and loc >= 5) or funding:
        return "mid-market", "low"
    paid_ads = sum(1 for kk in k if kk.startswith("ad_pixel_"))
    martech = sum(1 for kk in k if kk.startswith("martech_"))
    if paid_ads or martech >= 2 or (loc or 0) >= 2:
        return "established-small", "low"
    return "low-budget", "low"


def budget_card(company, k) -> Card:
    c = Card()
    emp, loc = company["employee_count"], company["location_count"]
    if emp is not None:
        pts = 40 if emp >= 1000 else 30 if emp >= 250 else 22 if emp >= 100 else 12 if emp >= 20 else 4
        c.add(pts, f"{emp} employees (source: {company['employee_count_source']})")
    if loc is not None:
        pts = 20 if loc >= 50 else 14 if loc >= 10 else 8 if loc >= 3 else 3
        c.add(pts, f"{loc} locations (source: {company['location_count_source']})")
    if k.get("funding"):
        c.add(15, f"funding mention: \"{k['funding'][0]['evidence'][:90]}\"")
    ads = sorted({kk.removeprefix('ad_pixel_') for kk in k if kk.startswith("ad_pixel_")})
    if ads:
        c.add(min(15, 6 * len(ads)), f"running ad pixels: {', '.join(ads)}")
    mt = sorted({kk.removeprefix('martech_') for kk in k if kk.startswith("martech_")})
    enterprise_mt = {"marketo", "pardot", "salesforce", "segment", "optimizely"}
    if mt:
        pts = min(15, 4 * len(mt) + (5 if enterprise_mt & set(mt) else 0))
        c.add(pts, f"marketing/CRM stack: {', '.join(mt)}")
    if k.get("platform_sfcc"):
        c.add(8, "Salesforce Commerce Cloud storefront")
    roles = k.get("open_roles_total")
    if roles:
        n = max(int(r["value"]) for r in roles)
        c.add(10 if n >= 20 else 6 if n >= 5 else 2, f"{n} open roles")
    return c


SERVICE_RULES = {
    "video-editing": [
        ("hiring_video", 25, "hiring for video/content roles"),
        ("video_youtube", 8, "publishes video (YouTube embeds)"),
        ("video_vimeo", 8, "publishes video (Vimeo)"),
        ("video_native", 5, "uses video on site"),
        ("product_launch", 8, "launching products (needs launch content)"),
    ],
    "ai-ads": [
        ("ad_pixel_meta", 12, "runs Meta ads"),
        ("ad_pixel_tiktok", 12, "runs TikTok ads"),
        ("ad_pixel_google_ads", 8, "runs Google Ads"),
        ("ad_pixel_pinterest", 6, "runs Pinterest ads"),
        ("hiring_marketing", 18, "hiring marketing/creative roles"),
        ("product_launch", 8, "launching products"),
    ],
    "automation": [
        ("workflow_booking", 12, "booking/scheduling workflow"),
        ("workflow_quote", 12, "quote-request workflow"),
        ("workflow_support", 10, "support/order-tracking workflow"),
        ("hiring_operations", 20, "hiring operations/automation roles"),
        ("martech_hubspot", 6, "HubSpot in use (integration surface)"),
        ("martech_salesforce", 6, "Salesforce in use (integration surface)"),
        ("martech_intercom", 4, "live chat in use"),
    ],
    "websites-apps": [
        ("hiring_development", 18, "hiring web/dev roles"),
        ("expansion", 8, "expanding (new pages, markets, locations)"),
        ("product_launch", 6, "launching products"),
        ("site_no_mobile_viewport", 6, "site lacks mobile viewport (low weight by design)"),
    ],
}


def need_card(company, k, services: list[str]) -> tuple[Card, list[str]]:
    best, best_services = Card(), []
    per = {}
    for svc in services:
        c = Card()
        for kind, pts, why in SERVICE_RULES[svc]:
            if k.get(kind):
                c.add(pts, f"[{svc}] {why}")
        per[svc] = c
    ranked = sorted(per.items(), key=lambda kv: kv[1].points, reverse=True)
    if ranked:
        best = ranked[0][1]
        # breadth bonus: a second service with real need adds half its points
        if len(ranked) > 1 and ranked[1][1].points >= 15:
            best.add(ranked[1][1].points // 2, f"also needs {ranked[1][0]}")
        if company["location_count"] and company["location_count"] >= 5:
            best.add(8, "multi-location operations repeat the same workflows")
        best_services = [s for s, c in ranked if c.points >= 15]
    return best, best_services


def opportunity_card(company, k, campaign) -> Card:
    c = Card()
    if k.get("expansion"):
        c.add(20, f"expansion: \"{k['expansion'][0]['evidence'][:90]}\"")
    if k.get("funding"):
        c.add(20, "recent funding mention")
    if k.get("product_launch"):
        c.add(15, "product launch activity")
    hiring = [kk for kk in ("hiring_marketing", "hiring_video", "hiring_development", "hiring_operations") if k.get(kk)]
    if hiring:
        c.add(min(25, 10 * len(hiring)), f"hiring in relevant functions: {', '.join(hiring)}")
    if campaign.industries and company["industry"] and company["industry"] in campaign.industries:
        c.add(15, f"target industry: {company['industry']}")
    if any(kk.startswith("ad_pixel_") for kk in k):
        c.add(10, "active customer-acquisition spend")
    return c


def score_company(conn, company_id: int, campaign) -> dict:
    company = conn.execute("SELECT * FROM companies WHERE id = ?", (company_id,)).fetchone()
    k = _kinds(conn.execute("SELECT * FROM signals WHERE company_id = ?", (company_id,)).fetchall())
    tier, tier_conf = classify_tier(company, k)
    budget = budget_card(company, k)
    need, matched = need_card(company, k, campaign.services)
    opp = opportunity_card(company, k, campaign)
    contact = best_contact(conn, company_id, 0)
    contact_score = contact["confidence"] if contact else 0
    overall = round(
        WEIGHTS["budget"] * budget.score + WEIGHTS["need"] * need.score
        + WEIGHTS["opportunity"] * opp.score + WEIGHTS["contact"] * contact_score
    )
    explanation = {
        "tier": tier, "tier_confidence": tier_conf, "matched_services": matched,
        "budget": budget.why, "need": need.why, "opportunity": opp.why,
        "contact": f"best contact confidence {contact_score}" + (f" ({contact['email_source']})" if contact else ""),
        "unknown": [f for f in ("employee_count", "location_count") if company[f] is None],
    }
    conn.execute(
        "UPDATE companies SET tier=?, tier_confidence=?, service_need_score=?, budget_capacity_score=?, "
        "opportunity_score=?, contact_confidence_score=?, overall_score=?, score_explanation=?, "
        "status = CASE WHEN status IN ('new','researched') THEN 'scored' ELSE status END WHERE id=?",
        (tier, tier_conf, need.score, budget.score, opp.score, contact_score, overall,
         json.dumps(explanation), company_id),
    )
    conn.commit()
    audit.log(conn, "score.company", company["domain"], {"overall": overall, "tier": tier})
    return {"tier": tier, "need": need.score, "budget": budget.score, "opportunity": opp.score,
            "contact": contact_score, "overall": overall, "explanation": explanation}


def qualifies(scored: dict, campaign) -> tuple[bool, str]:
    """Enterprise/mid-market first; smaller firms pass only with strong buying signals."""
    if scored["contact"] < campaign.min_contact_confidence:
        return False, f"contact confidence {scored['contact']} < {campaign.min_contact_confidence}"
    if scored["need"] < 15:
        return False, "no evidenced need for the campaign's services"
    tier = scored["tier"]
    if tier not in campaign.tiers and not (tier in ("established-small", "low-budget") and scored["budget"] >= STRONG_BUDGET):
        return False, f"tier {tier} not targeted"
    threshold = campaign.min_overall_score
    if tier in ("established-small", "low-budget"):
        threshold += 10  # smaller firms need a clearly stronger case
    if scored["overall"] < threshold:
        return False, f"overall {scored['overall']} < {threshold}"
    return True, "qualified"
