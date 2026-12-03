"""Reciprocal rank fusion: merge ranked lists by rank, not score (BM25 and cosine scores aren't comparable)."""

from collections import defaultdict

RRF_K = 60  # the usual constant; dampens the gap between rank 1 and rank 2


def rrf_merge(*ranked: list[int], k: int = RRF_K) -> list[tuple[int, float]]:
    scores: dict[int, float] = defaultdict(float)
    for rows in ranked:
        for rank, row in enumerate(rows, start=1):
            scores[row] += 1 / (k + rank)
    return sorted(scores.items(), key=lambda x: -x[1])
