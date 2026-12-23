"""Merges kept quotes of one passage that overlap or touch into one quote, so a reader never sees the same text twice.

Two picks from one passage can overlap once the evidence finder widens a quote forward to the sentence that holds its
evidence (core/dalil_finder.py): the widened quote then contains the next pick. The detailed answer's context step
already joins touching blocks of one passage (core/context.py, `context_blocks`); this does the same for quotes shown
without context. Each quote is located in the text it is cited from (the shown passage, else the retrieved one), and
overlapping or touching spans become one span of that text: the merged quote is an exact substring of its source, so
it passes the quote check as its parts did. A quote not found in that text is kept as it is. Nothing is reworded.

Method: interval merging of overlapping spans (the standard "merge intervals" sort-and-sweep), as retrieval systems
merge overlapping chunks before showing them (LlamaIndex `AutoMergingRetriever`, LangChain `ParentDocumentRetriever`).
"""

from core.claim import Claim


def merge_overlaps(kept: list[Claim], text_of) -> list[Claim]:
    """The kept quotes, with each group of overlapping or touching quotes of one passage replaced by one quote, placed
    where the first of them stood. `text_of(passage_id)` is the text the passage's quotes are cited from, or None."""
    spans: dict[str, list[tuple[int, int, int]]] = {}  # passage id → (start, end, kept index)
    for i, claim in enumerate(kept):
        text = text_of(claim.passage_id)
        at = text.find(claim.quote) if text else -1
        if at != -1:
            spans.setdefault(claim.passage_id, []).append((at, at + len(claim.quote), i))
    replace: dict[int, Claim | None] = {}  # kept index → its merged quote, or None when merged into an earlier one
    for pid, found in spans.items():
        text = text_of(pid)
        groups: list[list[tuple[int, int, int]]] = []
        for span in sorted(found):
            if groups and span[0] <= max(e for _, e, _ in groups[-1]):
                groups[-1].append(span)
            else:
                groups.append([span])
        for group in groups:
            if len(group) < 2:
                continue
            first = min(i for _, _, i in group)
            start, end = min(s for s, _, _ in group), max(e for _, e, _ in group)
            for _, _, i in group:
                replace[i] = None
            replace[first] = Claim(passage_id=pid, quote=text[start:end])
    return [replace.get(i, claim) for i, claim in enumerate(kept) if replace.get(i, claim) is not None]
