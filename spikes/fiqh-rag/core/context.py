"""Sentence-window context (sentence-window retrieval): a kept quote is shown with its neighbouring sentences.

Code only, no model: for each kept quote, take the sentences it covers plus `n` sentences before and after, from the
same passage, clipped at the passage's ends. Two quotes of one passage whose neighbourhoods touch become one block,
so no text is shown twice. The text is an exact slice of the passage made of whole sentences."""

from core.branch_state import BranchState
from core.claim import Claim
from core.config import CONTEXT_SENTENCES
from core.sentences import sentence_units


def context_blocks(state: BranchState, n: int = CONTEXT_SENTENCES) -> list[dict]:
    """One block per kept quote, merged when two blocks of the same passage touch. Each block: passage, units,
    lo, hi (unit range shown) and claims {claim index: (first, last)}."""
    by_id = {p.id: p for p in state["passages"]}
    blocks: list[dict] = []
    for i, claim in enumerate(state["kept"]):
        p = by_id[claim.passage_id]
        units = sentence_units(p.text, p.colon_ends, p.statement_mark, p.breaks)
        at = p.text.find(claim.quote)
        inside = [k for k, (s, e, _) in enumerate(units) if s < at + len(claim.quote) and e > at] if at != -1 else []
        if not inside:
            continue  # the quote differs from the passage in whitespace only: it gets no block
        lo, hi = max(0, inside[0] - n), min(len(units) - 1, inside[-1] + n)
        near = next((b for b in blocks if b["passage"] is p and lo <= b["hi"] + 1 and hi >= b["lo"] - 1), None)
        if near:
            near["lo"], near["hi"] = min(near["lo"], lo), max(near["hi"], hi)
            near["claims"][i] = (inside[0], inside[-1])
        else:
            blocks.append({"passage": p, "units": units, "lo": lo, "hi": hi, "claims": {i: (inside[0], inside[-1])}})
    return blocks


def with_context(state: BranchState, n: int = CONTEXT_SENTENCES) -> list[Claim]:
    """The kept quotes, each widened to its block. A quote that got no block is kept as it is: nothing is lost."""
    blocks = context_blocks(state, n)
    placed = {i for b in blocks for i in b["claims"]}
    wide = [
        Claim(passage_id=b["passage"].id, quote=b["passage"].text[b["units"][b["lo"]][0] : b["units"][b["hi"]][1]])
        for b in blocks
    ]
    return wide + [c for i, c in enumerate(state["kept"]) if i not in placed]
