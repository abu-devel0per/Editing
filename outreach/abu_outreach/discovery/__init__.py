"""Prospect discovery from free, official or self-supplied sources only.

csv_import   Abu's own lists (trade-show exhibitors, directories he has rights to use,
             companies he researched by hand). No scraping of sites that forbid it.
wikidata     Wikidata SPARQL (free, CC0). Good for enterprise and mid-market: many
             entries carry employee counts and official websites, with references.
jobboards    Greenhouse and Lever public job-board APIs (free, official). Used for
             hiring signals on companies already in the CRM.
"""
from .csv_import import import_csv
from .jobboards import fetch_greenhouse, fetch_lever, record_hiring_signals
from .wikidata import discover_wikidata

__all__ = ["import_csv", "discover_wikidata", "fetch_greenhouse", "fetch_lever", "record_hiring_signals"]
