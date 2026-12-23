"""Sentence-window context (sentence-window retrieval): a kept quote is shown with its neighbouring sentences.

Code only, no model: for each kept quote, take the sentences it covers plus `n` sentences before and after, clipped at
the passage's ends. Two quotes of one passage whose neighbourhoods touch become one block, so no text is shown twice.
The text is an exact slice of the passage made of whole sentences.

With `neighbours` (core/section_neighbours.py) the passage is joined with its neighbours in the same section first, so
a quote at a passage's end gets its sentences from the next passage (the chunker's edge is not the author's). Blocks of
different passages never merge, so a quote in a passage and one in its neighbour can share a context sentence. With
`max_chars`, a neighbouring sentence longer than that is not added, and expansion stops there."""

from core.branch_state import BranchState
from core.claim import Claim
from core.config import CONTEXT_SENTENCES
from core.passage import Passage
from core.section_neighbours import SectionNeighbours
from core.sentences import sentence_units


def fits_unit(units: list[tuple[int, int, bool]], k: int, max_chars: int | None) -> bool:
    """A unit may be shown as context only if it is not longer than max_chars (None = no cap)."""
    return max_chars is None or units[k][1] - units[k][0] <= max_chars


def expand_forward(units: list[tuple[int, int, bool]], last: int, n: int, max_chars: int | None) -> int:
    """The last unit of up to n units after unit `last`, clipped at the text's end. Expansion stops before a unit
    longer than max_chars."""
    hi = last
    while hi - last < n and hi < len(units) - 1 and fits_unit(units, hi + 1, max_chars):
        hi += 1
    return hi


def _expand(
    units: list[tuple[int, int, bool]], first: int, last: int, n: int, max_chars: int | None
) -> tuple[int, int]:
    """Up to n units on each side of the quote's units [first, last], clipped at the text's ends. A neighbouring unit
    longer than max_chars is not added, and expansion on that side stops there."""
    lo = first
    while first - lo < n and lo > 0 and fits_unit(units, lo - 1, max_chars):
        lo -= 1
    return lo, expand_forward(units, last, n, max_chars)


def covered_units(units: list[tuple[int, int, bool]], at: int, length: int) -> list[int]:
    """The indexes of the units that overlap the text [at, at + length)."""
    return [k for k, (s, e, _) in enumerate(units) if s < at + length and e > at]


def passage_view(p: Passage, neighbours: SectionNeighbours | None) -> tuple[Passage, list, list, int]:
    """The passage joined with its section neighbours (or itself), its parts, its sentence units, and the offset of
    the passage's own text in the joined text."""
    joined, parts = neighbours.joined(p) if neighbours else (p, [(p, 0, len(p.text))])
    units = sentence_units(joined.text, joined.colon_ends, joined.statement_mark, joined.breaks)
    start = next(s for q, s, _ in parts if q is p)
    return joined, parts, units, start


def cover(neighbours: SectionNeighbours | None, joined: Passage, parts: list, start: int, end: int) -> Passage:
    """The passage a quote from [start, end) of the joined text is checked against and cited from."""
    return neighbours.covering(joined, parts, start, end) if neighbours else joined


def context_blocks(
    state: BranchState,
    n: int = CONTEXT_SENTENCES,
    neighbours: SectionNeighbours | None = None,
    max_chars: int | None = None,
) -> list[dict]:
    """One block per kept quote, merged when two blocks of the same passage touch. Each block: passage (the text
    shown, with the pages it covers), units (of the text shown), lo, hi (unit range shown), claims {claim index:
    (first, last)}, and the internal origin (the quote's passage id), joined and parts."""
    by_id = {p.id: p for p in state["passages"]}
    blocks: list[dict] = []
    for i, claim in enumerate(state["kept"]):
        p = by_id[claim.passage_id]
        joined, parts, units, start = passage_view(p, neighbours)
        at = joined.text.find(claim.quote, start)
        inside = covered_units(units, at, len(claim.quote)) if at != -1 else []
        if not inside:
            continue  # the quote differs from the passage in whitespace only: it gets no block
        lo, hi = _expand(units, inside[0], inside[-1], n, max_chars)
        near = next((b for b in blocks if b["origin"] == p.id and lo <= b["hi"] + 1 and hi >= b["lo"] - 1), None)
        if near:
            near["lo"], near["hi"] = min(near["lo"], lo), max(near["hi"], hi)
            near["claims"][i] = (inside[0], inside[-1])
        else:
            block = {"origin": p.id, "joined": joined, "parts": parts, "units": units, "lo": lo, "hi": hi}
            blocks.append({**block, "claims": {i: (inside[0], inside[-1])}})
    for b in blocks:
        b["passage"] = cover(neighbours, b["joined"], b["parts"], b["units"][b["lo"]][0], b["units"][b["hi"]][1])
    return blocks


def with_context(
    state: BranchState,
    n: int = CONTEXT_SENTENCES,
    neighbours: SectionNeighbours | None = None,
    max_chars: int | None = None,
) -> tuple[list[Claim], dict[str, Passage]]:
    """The kept quotes, each widened to its block, and `shown`: passage id → the passage each widened quote must be
    checked against and cited from (the joined passage, with the pages its blocks cover; the widest pages when one
    passage has several blocks). A quote that got no block is kept as it is, is not in `shown`, and nothing is lost."""
    wide, shown, _ = with_context_parts(state, n, neighbours, max_chars)
    return wide, shown


def with_context_parts(
    state: BranchState,
    n: int = CONTEXT_SENTENCES,
    neighbours: SectionNeighbours | None = None,
    max_chars: int | None = None,
) -> tuple[list[Claim], dict[str, Passage], dict[str, list]]:
    """with_context, plus `shown_parts`: passage id → the parts of its joined text (passage, start, end), so a link of a
    neighbouring passage can be placed in the shown text (core/quote_links.py). Same keys as `shown`."""
    blocks = context_blocks(state, n, neighbours, max_chars)
    placed = {i for b in blocks for i in b["claims"]}
    wide = [
        Claim(passage_id=b["origin"], quote=b["passage"].text[b["units"][b["lo"]][0] : b["units"][b["hi"]][1]])
        for b in blocks
    ]
    extent: dict[str, dict] = {}  # passage id → one of its blocks, and the joined span its blocks cover
    for b in blocks:
        s, e = b["units"][b["lo"]][0], b["units"][b["hi"]][1]
        cur = extent.setdefault(b["origin"], {"block": b, "start": s, "end": e})
        cur["start"], cur["end"] = min(cur["start"], s), max(cur["end"], e)
    shown = {
        o: cover(neighbours, cur["block"]["joined"], cur["block"]["parts"], cur["start"], cur["end"])
        for o, cur in extent.items()
    }
    shown_parts = {o: cur["block"]["parts"] for o, cur in extent.items()}
    return wide + [c for i, c in enumerate(state["kept"]) if i not in placed], shown, shown_parts
