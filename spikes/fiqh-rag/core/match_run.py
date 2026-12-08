"""A maximal run of consecutive passage words that match one alignment of a corpus.

`first` is the first stream position where the run occurs (None only if nothing does). `places` holds the distinct
places of its occurrences, but verification stops at the second one: the run is unique when `places` has exactly one
element, and ambiguous when it has two."""

from collections.abc import Hashable
from dataclasses import dataclass


@dataclass(frozen=True)
class MatchRun:
    start: int
    end: int
    first: int | None
    places: frozenset[Hashable]

    @property
    def unique(self) -> bool:
        return len(self.places) == 1
