"""The one selection rule for both searches: the best n rows among the allowed ones, best first, ties by lower row.

Vectors and BM25 scores both go through this function, so a grouped search and a filtered search rank the same way.
BM25 passes `positive=True`: a row with score 0 shares no term with the query and is not a hit (as KeywordIndex.search
has always returned)."""

import numpy as np


def top_rows(scores: np.ndarray, allowed: np.ndarray | None, n: int, *, positive: bool = False) -> list[int]:
    """Indexes of the n best scores among `allowed` (a boolean or 0/1 array; None = all), best first.

    Equal scores keep the lower index first (stable). `positive` drops every score that is not above 0."""
    idx = np.arange(scores.shape[0]) if allowed is None else np.flatnonzero(allowed)
    if positive:
        idx = idx[scores[idx] > 0]
    if n <= 0 or idx.size == 0:
        return []
    vals = -scores[idx]  # ascending = best first
    if n < vals.size:  # every row tied with the n-th best is kept, so the tie order below is exact
        cut = np.partition(vals, n - 1)[n - 1]
        cand = np.flatnonzero(vals <= cut)
    else:
        cand = np.arange(vals.size)
    order = cand[np.argsort(vals[cand], kind="stable")][:n]
    return [int(i) for i in idx[order]]
