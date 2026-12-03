"""Ranking metrics for one question and madhhab: a ranked list of passages against the confirmed answers.

An expected entry is matched by its **answer words** when it has them (`"answer"`: exact phrases of the source that
give the answer): that holds however the text is cut into passages. The page rule is only the fallback for entries
without words, because a label pinned to a passage id or start page breaks whenever chunking changes (3 Dec 2026).

Definitions follow Evidently's guide to ranking metrics: Hit Rate@K (at least one relevant item in the top K),
Recall@K (share of all expected answers found in the top K), Precision@K (share of the top K that is relevant), MRR
(reciprocal rank of the first relevant item). Labels are binary, so NDCG adds nothing over these.
"""

from core.passage import Passage

MIN_PHRASE = 25  # shorter phrases are too common to identify an answer


def squash(text: str) -> str:
    """Whitespace-insensitive form for matching phrases; letters and tashkeel untouched."""
    return " ".join(text.split())


def phrases(quotations: list[str]) -> list[str]:
    """Answer words from quotations: split at «…», squashed, long enough to identify the place."""
    parts = (squash(x).strip(" .،") for q in quotations for x in q.replace("...", "…").split("…"))
    return [x for x in parts if len(x) >= MIN_PHRASE]


def covers(p: Passage, e: dict) -> bool:
    """Is this passage a place of the expected answer? By its answer words if it has them, else by page."""
    if e.get("answer"):
        text = squash(p.text)
        return any(x in text for x in e["answer"])
    return p.id == e["id"] or (p.volume == e["volume"] and p.page_start <= e["page"] <= p.page_end)


def found(results: list[Passage], e: dict) -> bool:
    """Is the expected answer among these passages? With answer words: every phrase is in one of them (after a
    re-cut the phrases of one answer may sit in neighbouring passages)."""
    if e.get("answer"):
        texts = [squash(p.text) for p in results]
        return all(any(x in t for t in texts) for x in e["answer"])
    return any(covers(p, e) for p in results)


def is_relevant(p: Passage, expected: list[dict]) -> bool:
    return any(covers(p, e) for e in expected)


def first_rank(results: list[Passage], expected: list[dict]) -> int | None:
    return next((rank for rank, p in enumerate(results, start=1) if is_relevant(p, expected)), None)


def scores(results: list[Passage], expected: list[dict], k: int) -> dict[str, float]:
    """hit, recall, precision and reciprocal rank at k for one ranked list."""
    top = results[:k]
    rank = first_rank(top, expected)
    return {
        "hit": float(rank is not None),
        "recall": sum(found(top, e) for e in expected) / len(expected),
        "precision": sum(is_relevant(p, expected) for p in top) / k,
        "rr": 1 / rank if rank else 0.0,
    }
