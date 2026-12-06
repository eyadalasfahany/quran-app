"""Baseline retrieval (Experiments row 0): vector search + BM25, merged with RRF.

The madhhab (and fatwas) is metadata on each passage, not a separate index (developer, 5 Dec 2026). A grouped search
(`search_groups`) scores every passage once, with the vectors and with BM25, and then ranks each group inside itself:
each group's top CANDIDATES on each side, merged with RRF, then its own top k. On the library (17 questions × 5
branches × k 5 and 10) it returns exactly what five filtered searches returned, in 47 ms instead of 580 ms (median,
build log 5 Dec 2026). `search` is `search_groups` with one group, so the grouped and the filtered path are one
implementation.
"""

import threading

import numpy as np

from core.config import index_paths
from core.keyword_index import KeywordIndex
from core.passage import Passage
from core.rrf import rrf_merge
from core.section_neighbours import SectionNeighbours
from core.top_rows import top_rows
from core.vector_index import VectorIndex
from nv import EMBEDDER

CANDIDATES = 30  # taken from each side before merging


class HybridSearch:
    def __init__(self, passages: list[Passage], keyword: KeywordIndex, vector: VectorIndex):
        self.passages = passages
        self.keyword = keyword
        self.vector = vector
        self.neighbours = SectionNeighbours(passages)
        self._masks: dict[tuple, np.ndarray] = {}  # label set → boolean mask, built once
        self._masks_lock = threading.Lock()

    @property
    def passage_count(self) -> int:
        return len(self.passages)

    def close(self) -> None:
        self.vector.close()

    @classmethod
    def open(cls, library: bool = False) -> "HybridSearch":
        """The built indexes from step 2: the spike's, or with `library` the library batch's (build_index.py --library)."""
        passages_file, keyword_path, vector_path = index_paths(library)
        return cls(Passage.read_jsonl(passages_file), KeywordIndex(keyword_path).load(), VectorIndex(vector_path))

    def search(self, query: str, k: int = 10, **labels: str) -> list[Passage]:
        """Top k passages for `query`, filtered by labels such as madhhab="hanafi"."""
        return self.search_groups(query, k, {"_": labels})["_"]

    def search_groups(self, query: str, k: int, groups: dict[str, dict[str, str]]) -> dict[str, list[Passage]]:
        """Top k passages per group (each group a set of labels), from one embedding and one scoring of every passage."""
        dense_scores = self.vector.scores(EMBEDDER.embed_query(query))
        sparse_scores = self.keyword.scores(query)
        rows = self.vector.row_numbers()  # file position → passage row
        found: dict[str, list[Passage]] = {}
        for name, labels in groups.items():
            dense = [int(rows[pos]) for pos in top_rows(dense_scores, self._vector_mask(labels), CANDIDATES)]
            sparse = top_rows(sparse_scores, self._mask(**labels), CANDIDATES, positive=True)
            found[name] = [self.passages[row] for row, _ in rrf_merge(dense, sparse)[:k]]
        return found

    def _mask(self, **labels: str) -> np.ndarray:
        """Boolean per passage row: the passages whose fields match every label (BM25's allowed rows)."""

        def build() -> np.ndarray:
            return np.array([all(getattr(p, k) == v for k, v in labels.items()) for p in self.passages], dtype=bool)

        return self._cached(("rows", _key(labels)), build)

    def _vector_mask(self, labels: dict[str, str]) -> np.ndarray:
        """Boolean per vector file position, from the vector index's own label arrays."""
        return self._cached(("positions", _key(labels)), lambda: self.vector.mask(**labels))

    def _cached(self, key: tuple, build) -> np.ndarray:
        with self._masks_lock:
            if key not in self._masks:
                self._masks[key] = build()
            return self._masks[key]


def _key(labels: dict[str, str]) -> tuple:
    return tuple(sorted(labels.items()))
