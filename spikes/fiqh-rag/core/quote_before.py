"""The sentence before a fast quote, for the summary writer and its judge only (9 Dec 2026, build log «Fast mode on the
held-out questions»).

A fast quote often starts after the sentence that names who is speaking: «وقال في القيء: …» in a Shafi'i book is Abu
Hanifa's view, named just before. Read alone, the quote looks like the book's own madhhab, and both the writer and the
judge took it so. The detailed answer shows CONTEXT_SENTENCES before each quote; fast mode does not show them (its
highlight marks the evidence), so they are given to the summary's two calls as context, labelled as not part of the
quote. Nothing shown to the reader changes, and the text is copied from the source by code.

Method: sentence-window retrieval (LlamaIndex `SentenceWindowNodeParser`), the same window the detailed answer uses."""

from core.claim import Claim
from core.config import CONTEXT_MAX_CHARS, CONTEXT_SENTENCES
from core.context import covered_units, fits_unit, passage_view
from core.section_neighbours import SectionNeighbours


def key_of(claim: Claim) -> str:
    """The lookup key of one quote: its passage and its text (positions change when quotes are split by madhhab)."""
    return f"{claim.passage_id}\n{claim.quote}"


def before_of(
    kept: list[Claim], passages: list, neighbours: SectionNeighbours | None, n: int = CONTEXT_SENTENCES
) -> dict[str, str]:
    """{key_of(quote): up to n whole sentences just before it in its section}, for each quote that has any."""
    by_id = {p.id: p for p in passages}
    out: dict[str, str] = {}
    for claim in kept:
        p = by_id.get(claim.passage_id)
        if p is None:
            continue
        joined, _, units, start = passage_view(p, neighbours)
        at = joined.text.find(claim.quote, start)
        if at == -1:
            at = joined.text.find(claim.quote)  # the quote may begin in the section's previous passage
        inside = covered_units(units, at, len(claim.quote)) if at != -1 else []
        if not inside or units[inside[0]][0] < at:  # not found, or starts inside a sentence: no clean «before»
            continue
        lo = inside[0]
        while inside[0] - lo < n and lo > 0 and fits_unit(units, lo - 1, CONTEXT_MAX_CHARS):
            lo -= 1
        if lo < inside[0]:
            out[key_of(claim)] = joined.text[units[lo][0] : units[inside[0]][0]].strip()
    return out
