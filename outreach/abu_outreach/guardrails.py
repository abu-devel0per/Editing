"""Content guardrails for anything the agent writes on Abu's behalf.

The agent may introduce Abu, reference public facts and suggest a conversation. It
may NOT quote prices, negotiate, promise deliverables, timelines or results, or make
contractual commitments. Those always go to Abu.
"""
from __future__ import annotations

import re

COMMITMENT_PATTERNS = [
    r"[$€£₹]\s?\d", r"\b\d+\s?(usd|eur|gbp|inr|dollars|euros|pounds|rupees)\b",
    r"\b(price|pricing|quote|rate|fee|cost)s?\s+(is|are|of|would be|will be|starts?|from)\b",
    r"\bdiscount|\bper hour\b|\bper month\b|\bretainer\b|\binvoice\b",
    r"\bguarantee[ds]?\b|\bwe will deliver\b|\bi will deliver\b|\bdeliver(ed)? (it )?(by|within|in) \d",
    r"\bwithin \d+\s?(hours|days|weeks)\b|\bturnaround of\b",
    r"\b(contract|agreement|sow|statement of work|terms) (is|are|attached|signed)\b",
    r"\b(i|we) (agree|accept|commit|promise)\b",
    r"\b\d+\s?%\s+(more|increase|growth|roi|conversion|lift|saving)",
    r"\b(roi|revenue) of\b", r"\bfree (trial|sample|work|pilot)\b",
]
NEEDS_ABU_TOPICS = re.compile(
    r"\b(price|pricing|cost|budget|quote|rate|fee|invoice|contract|agreement|nda|terms|deadline|"
    r"timeline|scope|proposal|payment|deposit|discount|how much|when can you start)\b", re.I)


def commitment_violations(text: str) -> list[str]:
    return [p for p in COMMITMENT_PATTERNS if re.search(p, text, re.I)]


def ungrounded_numbers(text: str, evidence_text: str) -> list[str]:
    """Numbers in the email must appear in the evidence (no invented facts)."""
    nums = set(re.findall(r"\b\d[\d,.]*\b", text))
    return sorted(n for n in nums if n not in evidence_text)


def needs_abu(text: str) -> bool:
    return bool(NEEDS_ABU_TOPICS.search(text))
