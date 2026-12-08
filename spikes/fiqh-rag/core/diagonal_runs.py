"""Finds the maximal runs of a passage that match a corpus on one alignment (diagonal).

Runs start only from n-grams of the index's length (n = the minimum run length), so a common single word never starts
one. Consecutive n-grams are glued only when they sit on the same diagonal and in the same document: the next n-gram's
owner is the next word of the same corpus position. So a run never joins pieces of two places (two hadith included),
and a run that crosses an ayah boundary stays one run (the matcher splits it).

Uniqueness is checked lazily: occurrences are verified until a second place is found, then the run is ambiguous."""

from collections.abc import Callable, Hashable

from core.match_run import MatchRun
from core.ngram_index import NgramIndex


class DiagonalRunFinder:
    def __init__(self, index: NgramIndex, place_of: Callable[[int, int], Hashable]) -> None:
        """`place_of(p, length)` gives the place (an ayah span, or one hadith) of the run at stream position p."""
        self.index = index
        self.place_of = place_of

    def runs(self, ids: list[int]) -> list[MatchRun]:
        n = self.index.n
        docs = self.index.stream.doc_of
        out: list[MatchRun] = []
        active: dict[tuple[int, int], int] = {}  # (diagonal, document) -> passage word where its run starts
        last_k = -1
        for k in range(len(ids) - n + 1):
            diagonals = {(p - k, docs[p]) for p in self.index.owners(ids[k : k + n])}
            for d, start in active.items():
                if d not in diagonals:
                    self._emit(ids, out, start, k - 1)
            active = {d: active.get(d, k) for d in diagonals}
            last_k = k
        for start in active.values():
            self._emit(ids, out, start, last_k)
        return out

    def _emit(self, ids: list[int], out: list[MatchRun], start: int, last_k: int) -> None:
        """A run from passage word `start` through the n-gram that starts at `last_k`."""
        end = last_k + self.index.n
        length = end - start
        if length < self.index.n:
            return
        first: int | None = None
        places: set[Hashable] = set()
        for p in self.index.owners(ids[start:end]):
            if first is None:
                first = p
            places.add(self.place_of(p, length))
            if len(places) > 1:
                break  # ambiguous: one more place is enough
        out.append(MatchRun(start, end, first, frozenset(places)))
