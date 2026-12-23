"""Uniform random sample of a stream of unknown length in one pass (Algorithm R, Vitter 1985), seeded so the same
seed and stream always pick the same items. Memory is the sample size, not the stream length."""

import random


class Reservoir:
    def __init__(self, size: int, seed: int) -> None:
        if size < 1:
            raise ValueError("a sample holds at least one item")
        self.size = size
        self._rng = random.Random(seed)
        self.seen = 0

    def slot_for_next(self) -> int | None:
        """The slot the next stream item goes to (0..size-1), or None when it is not kept. Call once per item."""
        i = self.seen
        self.seen += 1
        if i < self.size:
            return i
        j = self._rng.randrange(i + 1)
        return j if j < self.size else None
