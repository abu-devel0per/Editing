"""Company research from the company's own public website.

Fetches a handful of pages, honours robots.txt, and records only what it actually
observed, each signal carrying the page URL and the matched text.
"""
from __future__ import annotations

import re
import time
from html import unescape
from urllib import robotparser
from urllib.parse import urljoin, urlparse

import requests

from . import audit
from .contacts import add_contact
from .db import add_signal, upsert_company

PAGES = ["", "about", "about-us", "contact", "contact-us", "locations", "stores", "careers",
         "jobs", "news", "press", "newsroom", "blog", "team"]

TECH = {
    # paid acquisition: a site running these is spending on ads
    "ad_pixel_meta": r"connect\.facebook\.net|fbq\(",
    "ad_pixel_google_ads": r"googleadservices\.com|gtag\(['\"]config['\"],\s*['\"]AW-",
    "ad_pixel_tiktok": r"analytics\.tiktok\.com",
    "ad_pixel_linkedin": r"snap\.licdn\.com",
    "ad_pixel_pinterest": r"pintrk\(|s\.pinimg\.com/ct",
    # marketing automation / CRM: existing martech spend
    "martech_hubspot": r"js\.hs-scripts\.com|js\.hsforms\.net",
    "martech_marketo": r"munchkin\.marketo\.net",
    "martech_pardot": r"pi\.pardot\.com",
    "martech_salesforce": r"force\.com|salesforce-sites",
    "martech_klaviyo": r"static\.klaviyo\.com",
    "martech_segment": r"cdn\.segment\.com",
    "martech_intercom": r"widget\.intercom\.io",
    "martech_drift": r"js\.driftt\.com",
    "martech_optimizely": r"cdn\.optimizely\.com",
    "martech_hotjar": r"static\.hotjar\.com",
    "platform_shopify": r"cdn\.shopify\.com",
    "platform_sfcc": r"demandware\.static",
    "platform_magento": r"mage/cookies|Magento_",
    "video_youtube": r"youtube\.com/embed|youtube-nocookie\.com",
    "video_vimeo": r"player\.vimeo\.com",
    "video_native": r"<video[\s>]",
}

TEXT_SIGNALS = {
    "funding": r"(raised|secures?|closed?)\s+(an?\s+)?\$?€?£?\s?\d[\d.,]*\s?(m|million|bn|billion)\b[^.]{0,80}|series\s+[a-e]\b[^.]{0,80}",
    "expansion": r"(opens?|opening|launch(es|ed)?|expand(s|ed|ing)?)\s+(our\s+)?(new|first|\d+(st|nd|rd|th)?)\s+(store|location|office|market|branch|clinic|showroom)[^.]{0,80}",
    "product_launch": r"(introducing|launch(es|ed|ing)?|unveil(s|ed)?)\s+(the\s+|our\s+)?(new|all-new)\s+[^.]{3,80}",
    "locations": r"\b(\d{1,4})\+?\s+(locations|stores|branches|clinics|offices|showrooms|restaurants|outlets)\b",
    "workflow_booking": r"book (an? )?(appointment|demo|call|consultation|table|session)|schedule (a|your) (call|demo|visit)",
    "workflow_quote": r"request (a )?(quote|proposal|estimate)|get (a )?quote",
    "workflow_support": r"support ticket|help ?desk|submit a (request|ticket)|track (your )?order",
    "no_unsolicited": r"(no|do not send)\s+(unsolicited|marketing|commercial)\s+(e-?mails?|messages|solicitations)",
}

EMAIL_IN_PAGE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
TAG_RE = re.compile(r"<(script|style)[^>]*>.*?</\1>|<[^>]+>", re.S | re.I)


def _text(html: str) -> str:
    return re.sub(r"\s+", " ", unescape(TAG_RE.sub(" ", html)))


class Fetcher:
    def __init__(self, user_agent: str, delay: float = 1.5, timeout: int = 15):
        self.ua, self.delay, self.timeout = user_agent, delay, timeout
        self.robots: dict[str, robotparser.RobotFileParser | None] = {}

    def allowed(self, url: str) -> bool:
        host = urlparse(url).scheme + "://" + urlparse(url).netloc
        if host not in self.robots:
            rp = robotparser.RobotFileParser()
            try:
                r = requests.get(host + "/robots.txt", headers={"User-Agent": self.ua}, timeout=self.timeout)
                if r.status_code in (401, 403):
                    self.robots[host] = None  # robots unreadable by policy: treat as disallow
                    return False
                rp.parse(r.text.splitlines() if r.ok else [])
            except requests.RequestException:
                rp.parse([])
            self.robots[host] = rp
        rp = self.robots[host]
        return bool(rp and rp.can_fetch(self.ua, url))

    def get(self, url: str) -> str | None:
        if not self.allowed(url):
            return None
        try:
            r = requests.get(url, headers={"User-Agent": self.ua}, timeout=self.timeout, allow_redirects=True)
        except requests.RequestException:
            return None
        finally:
            time.sleep(self.delay)
        if r.ok and "html" in r.headers.get("content-type", ""):
            return r.text
        return None


def analyse_page(conn, company_id: int, domain: str, url: str, html: str) -> None:
    for kind, pat in TECH.items():
        m = re.search(pat, html, re.I)
        if m:
            add_signal(conn, company_id, kind, None, f"page source contains '{m.group(0)[:60]}'", url)
    text = _text(html)
    for kind, pat in TEXT_SIGNALS.items():
        for m in list(re.finditer(pat, text, re.I))[:3]:
            snippet = text[max(0, m.start() - 40): m.end() + 40].strip()
            value = m.group(1) if kind == "locations" else m.group(0)[:120]
            add_signal(conn, company_id, kind, value, snippet, url)
    if not re.search(r'<meta[^>]+name=["\']viewport', html, re.I):
        add_signal(conn, company_id, "site_no_mobile_viewport", None, "no viewport meta tag", url)
    no_unsolicited = 1 if re.search(TEXT_SIGNALS["no_unsolicited"], text, re.I) else None
    for email in set(EMAIL_IN_PAGE.findall(html)):
        e = email.lower()
        if e.split("@")[1].removeprefix("www.").endswith(domain) and not e.endswith((".png", ".jpg", ".webp")):
            add_contact(conn, company_id, e, "published_on_site", source_url=url,
                        no_unsolicited_notice=no_unsolicited)


def research_company(conn, company_id: int, user_agent: str, max_pages: int = 8) -> int:
    c = conn.execute("SELECT * FROM companies WHERE id = ?", (company_id,)).fetchone()
    base = c["website"] or f"https://{c['domain']}"
    if not base.endswith("/"):
        base += "/"
    f = Fetcher(user_agent)
    fetched = 0
    for path in PAGES:
        if fetched >= max_pages:
            break
        url = urljoin(base, path)
        html = f.get(url)
        if html:
            analyse_page(conn, company_id, c["domain"], url, html)
            fetched += 1
    loc = conn.execute(
        "SELECT value, source_url FROM signals WHERE company_id = ? AND kind = 'locations'", (company_id,)
    ).fetchall()
    if loc:
        best = max(loc, key=lambda r: int(r["value"]))
        upsert_company(conn, domain=c["domain"], location_count=int(best["value"]),
                       location_count_source=best["source_url"])
    if c["status"] == "new":
        upsert_company(conn, domain=c["domain"], status="researched")
    audit.log(conn, "research.company", c["domain"], {"pages": fetched})
    return fetched
