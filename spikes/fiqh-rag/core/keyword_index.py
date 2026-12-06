"""BM25 keyword index over the normalised search copy (exact terms matter: a rare term in the question should count)."""

from pathlib import Path

import bm25s
import numpy as np
from bm25s.tokenization import convert_tokenized_to_string_list

from core.normalize import normalize_ar
from core.serial import NUMERIC
from core.top_rows import top_rows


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

    def scores(self, query: str) -> np.ndarray:
        """The BM25 score of every row for `query` (file order of the index). The same terms and scoring that
        `bm25s` `retrieve` ranks by: retrieve turns the tokens into strings and scores them with `get_scores`."""
        with NUMERIC:  # see core/serial.py
            tokens = convert_tokenized_to_string_list(_tokens([query]))[0]
            if not tokens:  # bm25s scores an empty query as zero for every row
                return np.zeros(self.bm25.scores["num_docs"], dtype=np.float32)
            return np.asarray(self.bm25.get_scores(tokens))

    def search(self, query: str, k: int, allowed: np.ndarray | None = None) -> list[tuple[int, float]]:
        """(row, score) for the top k rows; `allowed` is a 0/1 or boolean mask over rows (e.g. one madhhab)."""
        scores = self.scores(query)
        return [(row, float(scores[row])) for row in top_rows(scores, allowed, k, positive=True)]
