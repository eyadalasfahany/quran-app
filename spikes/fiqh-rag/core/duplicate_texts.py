"""Hadith entries whose search form is the same as another entry's (the same hadith in several collections)."""

from collections import Counter


class DuplicateTexts:
    def __init__(self) -> None:
        self._counts: Counter = Counter()

    def add(self, ids: tuple[int, ...]) -> None:
        self._counts[hash(ids)] += 1

    def summary(self) -> dict:
        groups = [c for c in self._counts.values() if c > 1]
        return {
            "entries": sum(self._counts.values()),
            "texts": len(self._counts),
            "duplicate_groups": len(groups),
            "entries_in_duplicate_groups": sum(groups),
        }
