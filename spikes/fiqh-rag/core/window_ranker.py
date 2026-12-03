"""Scores windows against the question: embedding similarity and BM25 keywords, merged with RRF (the same hybrid
method as passage search). Generates nothing, so it cannot invent.

A stand-in for a reranker: NVIDIA's free tier retired all its rerank models (checked 2 Dec 2026)."""

import numpy as np

from core.keyword_index import KeywordIndex
from core.rrf import rrf_merge
from core.serial import NUMERIC
from core.window import Window


class WindowRanker:
    def __init__(self, embedder):  # a CachedEmbeddings (needs embed_documents_or_none)
        self.embedder = embedder

    def _dense(self, question: str, windows: list[Window]) -> tuple[list[int], int]:
        """Window indexes by embedding similarity, best first, and how many the API refused to embed."""
        vectors = self.embedder.embed_documents_or_none([w.text for w in windows])
        kept = [i for i, v in enumerate(vectors) if v is not None]
        if not kept:
            return [], len(windows)
        q = np.array(self.embedder.embed_query(question))
        m = np.array([vectors[i] for i in kept])
        with NUMERIC:  # see core/serial.py
            scores = m @ q / (np.linalg.norm(m, axis=1) * np.linalg.norm(q))
        return [kept[i] for i in np.argsort(-scores)], len(windows) - len(kept)

    def _sparse(self, question: str, windows: list[Window]) -> list[int]:
        """Window indexes by BM25 on the normalised copy, best first (only windows sharing a word)."""
        index = KeywordIndex()
        index.build([w.text for w in windows])
        return [row for row, _ in index.search(question, len(windows))]

    def top(self, question: str, windows: list[Window], n: int) -> tuple[list[Window], int]:
        """The n best windows, best first, and how many windows the API refused to embed (left out)."""
        if not windows:
            return [], 0
        dense, refused = self._dense(question, windows)
        refused_rows = set(range(len(windows))) - set(dense)
        sparse = [i for i in self._sparse(question, windows) if i not in refused_rows]  # refused stays out
        return [windows[i] for i, _ in rrf_merge(dense, sparse)[:n]], refused
