"""Where a fast answer's evidence sits inside its quote (ADR 0114, frame FiqhFastAnswer «موضع الدليل»).

The picker copied the evidence and code already checked the copy against the text (core/dalil_finder.py), and a quote
whose evidence lies after it was widened to include it. This only finds that copy again inside the shown quote, so the
app can mark it; spaces may differ between the copy and the quote, letters may not. Nothing is changed.
"""

import re

from core.claim import Claim


def evidence_span(claim: Claim, evidence: list[dict]) -> dict | None:
    """{start, end} of the first evidence the picker copied for this quote's passage, found in the quote; else None."""
    for entry in evidence:
        if entry.get("passage_id") != claim.passage_id:
            continue
        for dalil in entry.get("dalils", []):
            words = dalil.split()
            if not words:
                continue
            found = re.search(r"\s+".join(map(re.escape, words)), claim.quote)
            if found:
                return {"start": found.start(), "end": found.end()}
    return None
