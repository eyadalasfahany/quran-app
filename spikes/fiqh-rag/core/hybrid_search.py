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
from core.dalil_flag import has_dalil_sign
from core.keyword_index import KeywordIndex
from core.passage import Passage
from core.rrf import rrf_merge
from core.section_neighbours import SectionNeighbours
from core.source_selection import SourceSelection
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

    def names(self, field: str, labels: dict[str, str]) -> list[str]:
        """The distinct values of `field` among the passages carrying `labels` (core/source_list.py)."""
        return sorted({getattr(p, field) for p in self.passages if all(getattr(p, k) == v for k, v in labels.items())})

    def search(self, query: str, k: int = 10, exclude: SourceSelection | None = None, **labels: str) -> list[Passage]:
        """Top k passages for `query`, filtered by labels such as madhhab="hanafi", without the books and authors
        `exclude` leaves out (ADR 0114)."""
        return self.search_groups(query, k, {"_": labels}, exclude)["_"]

    def search_groups(
        self,
        query: str | list[str],
        k: int,
        groups: dict[str, dict[str, str]],
        exclude: SourceSelection | None = None,
        dalil_only: bool = False,
    ) -> dict[str, list[Passage]]:
        """Top k passages per group (each group a set of labels), from one embedding and one scoring of every passage
        per query. Several queries (multi-query, core/query_expander.py) give a dense and a BM25 list each, all fused
        with one RRF. Left-out passages are masked before the top k, so a group still gets k passages when enough
        remain. `dalil_only` keeps only passages with a sign of evidence (core/dalil_flag.py; fast mode, ADR 0114)."""
        queries = [query] if isinstance(query, str) else query
        scored = [(self.vector.scores(EMBEDDER.embed_query(q)), self.keyword.scores(q)) for q in queries]
        rows = self.vector.row_numbers()  # file position → passage row
        allowed = None if exclude is None or not exclude.excludes else self._allowed(exclude)
        if dalil_only:
            signed = self._cached(("dalil",), self._signed)
            allowed = signed if allowed is None else allowed & signed
        found: dict[str, list[Passage]] = {}
        for name, labels in groups.items():
            vector_mask, row_mask = self._vector_mask(labels), self._mask(**labels)
            if allowed is not None:
                vector_mask, row_mask = vector_mask & allowed[rows], row_mask & allowed
            lists = []
            for dense_scores, sparse_scores in scored:
                lists.append([int(rows[pos]) for pos in top_rows(dense_scores, vector_mask, CANDIDATES)])
                lists.append(top_rows(sparse_scores, row_mask, CANDIDATES, positive=True))
            found[name] = [self.passages[row] for row, _ in rrf_merge(*lists)[:k]]
        return found

    def _signed(self) -> np.ndarray:
        """Boolean per passage row: the passages whose text carries a sign of evidence (the dalil flag)."""
        return np.array([has_dalil_sign(p.text) for p in self.passages], dtype=bool)

    def _allowed(self, exclude: SourceSelection) -> np.ndarray:
        """Boolean per passage row: the passages whose book and author were not left out."""
        return np.array([exclude.allows(p.book, p.author) for p in self.passages], dtype=bool)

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
