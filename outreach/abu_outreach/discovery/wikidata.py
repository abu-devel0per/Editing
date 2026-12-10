"""Find established companies on Wikidata (free SPARQL endpoint, CC0 data).

Wikidata's usage policy asks for a descriptive User-Agent and modest request rates;
one query per campaign run is well within that.
"""
from __future__ import annotations

import time
from urllib.parse import urlparse

import requests

from .. import audit
from ..db import add_signal, upsert_company

ENDPOINT = "https://query.wikidata.org/sparql"

QUERY = """
SELECT ?org ?orgLabel ?website ?employees ?empRef WHERE {
  ?org wdt:P31/wdt:P279* wd:Q4830453 ;      # instance of business
       wdt:P17 wd:%(country_qid)s ;          # country
       wdt:P856 ?website .
  %(industry_clause)s
  OPTIONAL {
    ?org p:P1128 ?empStmt . ?empStmt ps:P1128 ?employees .
    OPTIONAL { ?empStmt prov:wasDerivedFrom/pr:P854 ?empRef . }
  }
  FILTER(!BOUND(?employees) || ?employees >= %(min_employees)d)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT %(limit)d
"""

# ISO country -> Wikidata item
COUNTRY_QID = {
    "US": "Q30", "GB": "Q145", "CA": "Q16", "AU": "Q408", "NZ": "Q664", "IE": "Q27",
    "SG": "Q334", "AE": "Q878", "IN": "Q668", "DE": "Q183", "FR": "Q142", "NL": "Q55",
    "SE": "Q34", "ES": "Q29", "IT": "Q38", "ZA": "Q258",
}


def discover_wikidata(conn, country: str, industry_qid: str | None = None,
                      min_employees: int = 50, limit: int = 100, user_agent: str = "abu-outreach/0.1") -> int:
    qid = COUNTRY_QID.get(country.upper())
    if not qid:
        raise ValueError(f"no Wikidata mapping for {country}; add it to COUNTRY_QID")
    query = QUERY % {
        "country_qid": qid,
        "industry_clause": f"?org wdt:P452 wd:{industry_qid} ." if industry_qid else "",
        "min_employees": min_employees,
        "limit": limit,
    }
    r = requests.get(ENDPOINT, params={"query": query, "format": "json"},
                     headers={"User-Agent": user_agent, "Accept": "application/sparql-results+json"},
                     timeout=60)
    r.raise_for_status()
    n = 0
    for b in r.json()["results"]["bindings"]:
        site = b["website"]["value"]
        domain = (urlparse(site).hostname or "").removeprefix("www.")
        if not domain:
            continue
        item_url = b["org"]["value"]
        emp = b.get("employees", {}).get("value")
        emp_int = int(float(emp)) if emp else None
        cid = upsert_company(
            conn, name=b.get("orgLabel", {}).get("value", domain), domain=domain,
            country=country.upper(), website=site, source="wikidata",
            employee_count=emp_int,
            employee_count_source=(b.get("empRef", {}).get("value") or item_url) if emp_int else None,
        )
        if emp_int:
            add_signal(conn, cid, "employee_count", str(emp_int),
                       f"Wikidata P1128 (employees) = {emp_int}", item_url)
        n += 1
    time.sleep(1)
    audit.log(conn, "discovery.wikidata", country, {"found": n, "industry": industry_qid})
    return n
