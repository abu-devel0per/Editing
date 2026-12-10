"""Import prospects from a CSV Abu supplies.

Columns (header row, all optional except domain):
  name, domain, country, timezone, industry, website,
  employee_count, employee_count_source, location_count, location_count_source,
  contact_name, contact_role, contact_email, contact_email_source, contact_source_url,
  individual_subscriber (yes/no), source

employee_count / location_count are only stored when a *_source URL is given, so a
number without provenance never enters scoring.
"""
from __future__ import annotations

import csv
from pathlib import Path
from urllib.parse import urlparse

from .. import audit
from ..contacts import add_contact
from ..db import upsert_company


def _domain(value: str) -> str:
    value = value.strip().lower()
    if "://" in value:
        value = urlparse(value).hostname or ""
    return value.removeprefix("www.")


def _int(v):
    try:
        return int(str(v).replace(",", "").strip())
    except (TypeError, ValueError):
        return None


def import_csv(conn, path: str | Path, default_source: str = "csv") -> int:
    n = 0
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            row = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
            domain = _domain(row.get("domain") or row.get("website", ""))
            if not domain:
                continue
            emp = _int(row.get("employee_count")) if row.get("employee_count_source") else None
            loc = _int(row.get("location_count")) if row.get("location_count_source") else None
            cid = upsert_company(
                conn,
                name=row.get("name") or domain,
                domain=domain,
                country=(row.get("country") or "").upper() or None,
                timezone=row.get("timezone") or None,
                industry=(row.get("industry") or "").lower() or None,
                website=row.get("website") or f"https://{domain}",
                source=row.get("source") or default_source,
                employee_count=emp,
                employee_count_source=row.get("employee_count_source") if emp else None,
                location_count=loc,
                location_count_source=row.get("location_count_source") if loc else None,
            )
            if row.get("contact_email"):
                indiv = row.get("individual_subscriber", "").lower()
                add_contact(
                    conn, cid,
                    email=row["contact_email"],
                    name=row.get("contact_name") or None,
                    role=row.get("contact_role") or None,
                    email_source=row.get("contact_email_source") or "provided_by_abu",
                    source_url=row.get("contact_source_url") or None,
                    is_individual_subscriber={"yes": 1, "no": 0}.get(indiv),
                )
            n += 1
    audit.log(conn, "discovery.csv_import", str(path), {"rows": n})
    return n
