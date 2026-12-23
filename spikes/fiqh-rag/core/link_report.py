"""Counts for one link build: links by kind, madhhab, book and collection; ambiguous runs dropped; approximate split
runs. Totals come from the rows actually written, so the report cannot disagree with the store."""

import itertools
from collections import Counter

from core.link_span import LinkSpan
from core.passage import Passage
from core.word_spans import word_spans


class LinkReport:
    def __init__(self) -> None:
        self.passages = 0
        self.passages_with_links = 0
        self.by_kind: Counter = Counter()
        self.by_madhhab: Counter = Counter()
        self.by_book: Counter = Counter()
        self.by_collection: Counter = Counter()
        self.ambiguous_runs_dropped = 0
        self.split_run_pairs = 0  # approximate: two ayah links with no word between them (the resolver keeps no pieces)

    def add(self, passage: Passage, links: list[LinkSpan], ambiguous_runs: int) -> None:
        self.passages += 1
        self.ambiguous_runs_dropped += ambiguous_runs
        if not links:
            return
        self.passages_with_links += 1
        for link in links:
            self.by_kind[link.kind] += 1
            if link.kind == "hadith":
                self.by_collection[link.collection] += 1
        self.by_madhhab[passage.madhhab] += len(links)
        self.by_book[passage.book] += len(links)
        self.split_run_pairs += _adjacent_ayah_pairs(links, passage.text)

    def as_dict(self) -> dict:
        return {
            "passages": self.passages,
            "passages_with_links": self.passages_with_links,
            "links": {kind: self.by_kind.get(kind, 0) for kind in ("ayah", "hadith")},
            "by_madhhab": dict(sorted(self.by_madhhab.items())),
            "by_book": dict(sorted(self.by_book.items())),
            "by_collection": dict(sorted(self.by_collection.items())),
            "ambiguous_runs_dropped": self.ambiguous_runs_dropped,
            "split_run_pairs_approx": self.split_run_pairs,
            "alternates": "not counted: the resolver keeps no alternates",
        }


def _adjacent_ayah_pairs(links: list[LinkSpan], text: str) -> int:
    words = word_spans(text)
    pairs = 0
    for a, b in itertools.pairwise(links):
        if a.kind == "ayah" and b.kind == "ayah" and not any(a.end <= w.start and w.end <= b.start for w in words):
            pairs += 1
    return pairs
