"""Baseline retrieval (Experiments row 0): vector search + BM25 per madhhab, merged with RRF."""

import numpy as np

from core.config import KEYWORD_PATH, PASSAGES_FILE, VECTOR_PATH
from core.keyword_index import KeywordIndex
from core.passage import Passage
from core.rrf import rrf_merge
from core.vector_index import VectorIndex
from nv import EMBEDDER

CANDIDATES = 30  # taken from each side before merging


class HybridSearch:
    def __init__(self, passages: list[Passage], keyword: KeywordIndex, vector: VectorIndex):
        self.passages = passages
        self.keyword = keyword
        self.vector = vector

    @classmethod
    def open(cls) -> "HybridSearch":
        """The built indexes from step 2."""
        return cls(Passage.read_jsonl(PASSAGES_FILE), KeywordIndex(KEYWORD_PATH).load(), VectorIndex(VECTOR_PATH))

    def _mask(self, **labels: str) -> np.ndarray:
        """0/1 per row: which passages BM25 may return (same labels as the vector filter)."""
        return np.array([all(getattr(p, k) == v for k, v in labels.items()) for p in self.passages], dtype=float)

    def search(self, query: str, k: int = 10, **labels: str) -> list[Passage]:
        """Top k passages for `query`, filtered by labels such as madhhab="hanbali"."""
        dense = [row for row, _ in self.vector.search(EMBEDDER.embed_query(query), CANDIDATES, **labels)]
        sparse = [row for row, _ in self.keyword.search(query, CANDIDATES, self._mask(**labels))]
        return [self.passages[row] for row, _ in rrf_merge(dense, sparse)[:k]]
