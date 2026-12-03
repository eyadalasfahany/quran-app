"""BM25 keyword index over the normalised search copy (exact terms matter: a rare term in the question should count)."""

from pathlib import Path

import bm25s
import numpy as np

from core.normalize import normalize_ar
from core.serial import NUMERIC


def _tokens(texts: list[str]):
    return bm25s.tokenize([normalize_ar(t) for t in texts], stopwords=None, show_progress=False)


class KeywordIndex:
    def __init__(self, path: Path | None = None):  # no path: in memory only (e.g. a few dozen windows)
        self.path = path
        self.bm25: bm25s.BM25 | None = None

    def build(self, texts: list[str]) -> None:
        with NUMERIC:  # see core/serial.py
            self.bm25 = bm25s.BM25()
            self.bm25.index(_tokens(texts), show_progress=False)
        if self.path:
            self.bm25.save(self.path)

    def load(self) -> "KeywordIndex":
        self.bm25 = bm25s.BM25.load(self.path)
        return self

    def search(self, query: str, k: int, allowed: np.ndarray | None = None) -> list[tuple[int, float]]:
        """(row, score) for the top k rows; `allowed` is a 0/1 mask over rows (e.g. one madhhab)."""
        with NUMERIC:  # see core/serial.py
            rows, scores = self.bm25.retrieve(_tokens([query]), k=k, weight_mask=allowed, show_progress=False)
        return [(int(r), float(s)) for r, s in zip(rows[0], scores[0]) if s > 0]
