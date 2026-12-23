"""Documents holding each n-gram of an index, before any cap: keys and positions per spread band, and the part above
the measurement ceiling. Read from the index's buckets, so it counts what the matcher could index."""

from collections import Counter

from core.measure_bands import SPREAD_BAND
from core.ngram_index import NgramIndex


class SpreadProfile:
    def __init__(self, index: NgramIndex, ceiling: int) -> None:
        docs = index.stream.doc_of
        self.ngrams: Counter = Counter()
        self.positions: Counter = Counter()
        self.above_ceiling_ngrams = 0
        self.above_ceiling_positions = 0
        labels: dict[int, str] = {}  # each spread value is banded once (the bands compare exact fractions)
        for bucket in index.buckets():
            spread = len({docs[p] for p in bucket})
            if spread not in labels:
                labels[spread] = SPREAD_BAND.label_of(spread)
            self.ngrams[labels[spread]] += 1
            self.positions[labels[spread]] += len(bucket)
            if spread > ceiling:
                self.above_ceiling_ngrams += 1
                self.above_ceiling_positions += len(bucket)

    def summary(self) -> dict:
        return {
            "by_band": {
                label: {"ngrams": self.ngrams[label], "positions": self.positions[label]}
                for label in SPREAD_BAND.labels
            },
            "above_ceiling": {"ngrams": self.above_ceiling_ngrams, "positions": self.above_ceiling_positions},
        }
