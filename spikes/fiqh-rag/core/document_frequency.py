"""Passages that contain each n-gram of a key set, counted once per passage (not per occurrence)."""

from collections.abc import Sequence


class DocumentFrequency:
    def __init__(self, n: int, keys: frozenset[int]) -> None:
        self.n = n
        self.keys = keys
        self.counts: dict[int, int] = {}

    def add_passage(self, ids: Sequence[int]) -> None:
        seen = set()
        n = self.n
        for k in range(len(ids) - n + 1):
            key = hash(tuple(ids[k : k + n]))
            if key in self.keys:
                seen.add(key)
        for key in seen:
            self.counts[key] = self.counts.get(key, 0) + 1

    def count(self, key: int) -> int:
        return self.counts.get(key, 0)
