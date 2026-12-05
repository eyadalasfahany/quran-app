"""The neighbours of a passage in its own section, joined exactly (core/passage.py: section_id, next_id, gap_after).

A passage edge is the chunker's, not the author's, so context can cross it. The previous and the next passage of the
same section are joined with the exact whitespace between them, so the joined text is an exact slice of the section
text. Passages never join across sections (a different section_id), and old passages without section_id join with
nothing."""

import dataclasses

from core.passage import Passage


class SectionNeighbours:
    def __init__(self, passages: list[Passage]):
        self.by_id = {p.id: p for p in passages}
        self.prev_of: dict[str, Passage] = {}  # passage id → the passage before it in the same section
        for p in passages:
            nxt = self._linked(p)
            if nxt is not None:
                self.prev_of[nxt.id] = p

    def _linked(self, p: Passage) -> Passage | None:
        """The passage after p, if p's own next_id points to one in the same section."""
        nxt = self.by_id.get(p.next_id) if p.next_id else None
        return nxt if nxt is not None and p.section_id and nxt.section_id == p.section_id else None

    def joined(self, p: Passage) -> tuple[Passage, list[tuple[Passage, int, int]]]:
        """p with its section neighbours before and after it, as one passage whose text is their exact join, and the
        parts as (passage, start, end) offsets in that text. Without neighbours: (p, [(p, 0, len(p.text))])."""
        chain = [q for q in (self.prev_of.get(p.id), p, self._linked(p)) if q is not None]
        if len(chain) == 1:
            return p, [(p, 0, len(p.text))]
        text, parts = "", []
        for i, part in enumerate(chain):
            start = len(text)
            text += part.text
            parts.append((part, start, len(text)))
            if i < len(chain) - 1:
                text += part.gap_after
        first, last = chain[0], chain[-1]
        breaks = (
            None
            if all(part.breaks is None for part in chain)
            else [b + start for part, start, _ in parts for b in part.breaks or []]
        )
        joined = dataclasses.replace(
            p,
            text=text,
            offset=first.offset,
            volume=first.volume,
            page_start=first.page_start,
            volume_end=last.volume_end,
            page_end=last.page_end,
            next_id=last.next_id,
            gap_after=last.gap_after,
            cut_mid_sentence=last.cut_mid_sentence,
            breaks=breaks,
        )
        return joined, parts

    def covering(self, joined: Passage, parts: list[tuple[Passage, int, int]], start: int, end: int) -> Passage:
        """`joined` with only its page fields narrowed to the parts that overlap [start, end): pages from the first
        overlapping part's start to the last overlapping part's end. The text stays the joined text, because that is
        what a quote from this extent is checked against."""
        hit = [part for part, s, e in parts if s < end and e > start]
        if not hit:
            return joined
        first, last = hit[0], hit[-1]
        return dataclasses.replace(
            joined,
            volume=first.volume,
            page_start=first.page_start,
            volume_end=last.volume_end,
            page_end=last.page_end,
        )
