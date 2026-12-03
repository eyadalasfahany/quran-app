"""Ranking metrics for one question and madhhab: a ranked list of passages against the developer's confirmed pages.

Definitions follow Evidently's guide to ranking metrics: Hit Rate@K (at least one relevant item in the top K),
Recall@K (share of all relevant items found in the top K), Precision@K (share of the top K that is relevant), MRR
(reciprocal rank of the first relevant item; the only one here that cares about order). Labels are binary, so NDCG
adds nothing over these.
"""

from core.passage import Passage


def covers(p: Passage, e: dict) -> bool:
    """A passage matches a confirmed page if it is that passage or spans that page."""
    return p.id == e["id"] or (p.volume == e["volume"] and p.page_start <= e["page"] <= p.page_end)


def is_relevant(p: Passage, expected: list[dict]) -> bool:
    return any(covers(p, e) for e in expected)


def first_rank(results: list[Passage], expected: list[dict]) -> int | None:
    return next((rank for rank, p in enumerate(results, start=1) if is_relevant(p, expected)), None)


def scores(results: list[Passage], expected: list[dict], k: int) -> dict[str, float]:
    """hit, recall, precision and reciprocal rank at k for one ranked list."""
    top = results[:k]
    rank = first_rank(top, expected)
    found = sum(any(covers(p, e) for p in top) for e in expected)
    return {
        "hit": float(rank is not None),
        "recall": found / len(expected),
        "precision": sum(is_relevant(p, expected) for p in top) / k,
        "rr": 1 / rank if rank else 0.0,
    }
