"""Step 5f (ADR 0110): the part of each shown quote that answers the question, as offsets into the quote.

The model trimmer (core/model_trimmer.py) names the first and last sentence of the answer in each kept quote. Code copies
that range, so the trimmed text is a substring of the quote; its position is the focus: {"start", "end"} in code points,
end exclusive. The quote is never cut: the app draws the focus in normal ink and the rest in muted ink (ADR 0110).

Branches run in parallel (ThreadPoolExecutor). A quote with no focus is None: the trimmer kept it whole, it gave no
valid range, or it failed. A failure in one branch leaves that branch with None and never raises (the answer goes on).
"""

from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor

from core.claim import Claim
from core.fiqh_state import FiqhState, asked
from core.passage import Passage
from core.quote_trimmer import QuoteTrimmer


def offsets(original: str, trimmed: str) -> dict | None:
    """The focus of one quote: where the trimmed text sits in the original, or None when it is the whole quote or is
    not in it."""
    if not trimmed or trimmed == original:
        return None
    start = original.find(trimmed)
    return {"start": start, "end": start + len(trimmed)} if start >= 0 else None


def passages_of(result: dict) -> Callable[[Claim], Passage | None]:
    """The passage a claim is checked against: the joined passage a widened quote is shown from, else its own passage
    (the same lookup as BranchGraph.trim_sentences)."""
    by_id = {p.id: p for p in result.get("passages", [])}
    shown = result.get("shown", {})

    def passage_for(claim: Claim) -> Passage | None:
        return shown[claim.passage_id] if claim.passage_id in shown else by_id.get(claim.passage_id)

    return passage_for


class AnswerFocus:
    def __init__(self, trimmer: QuoteTrimmer):
        self.trimmer = trimmer

    def focus(self, state: FiqhState) -> dict:
        """Root-graph node, after "branch": {"focus": {branch: [focus or None per kept quote]}}, in the kept order."""
        question = asked(state)  # the question the branches worked on (condensed when a follow-up was rewritten)
        working = {b: r for b, r in state.get("branches", {}).items() if r.get("kept")}
        if not working:
            return {"focus": {}}
        with ThreadPoolExecutor(max_workers=len(working)) as pool:
            futures = {b: pool.submit(self._branch, question, r) for b, r in working.items()}
            return {"focus": {b: f.result() for b, f in futures.items()}}

    def _branch(self, question: str, result: dict) -> list[dict | None]:
        kept = list(result["kept"])
        try:
            trimmed, _ = self.trimmer.trim(question, kept, passages_of(result))
            if len(trimmed) != len(kept):
                return [None] * len(kept)
            return [offsets(old.quote, new.quote) for old, new in zip(kept, trimmed)]
        except Exception:  # noqa: BLE001 (a failed focus is no highlight; the quotes are unchanged)
            return [None] * len(kept)
