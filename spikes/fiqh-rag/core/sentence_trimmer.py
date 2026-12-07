"""Embedding sentence trimmer, after the context step: cuts off-topic sentences at the start and end of each shown quote.

Method: extractive contextual compression. LangChain's EmbeddingsFilter (contextual compression: keep the parts of a
document whose embedding is close to the query's); RECOMP's extractive compressor (Xu, Shi, Choi, ICLR 2024,
arXiv 2310.04408: keep the sentences that help the answer); FILCO's sentence filtering (Wang et al. 2023,
arXiv 2311.08377: filter the context sentences by their usefulness for the question).

Ours: each unit (sentence) is scored by the cosine of its embedding with the question's. The kept part is one contiguous
range, from the first unit at or above the quote's own mean score to the last one, so everything between is kept. The
threshold is that mean, with no tuned number. A quote is never dropped, and its text is never written by a model: the
new quote is a slice of the passage, copied by code, and must be a substring of the quote it replaces.
"""

from collections.abc import Iterator

import numpy as np

from core.claim import Claim
from core.quote_trimmer import Located, PassagesFor, QuoteTrimmer, locate, resolve, stat, unchanged


def keep_range(scores: list[float]) -> tuple[int, int]:
    """The contiguous range [first, last] of unit indexes to keep: from the first score at or above the mean of the
    scores to the last one. The mean is capped at the best score, so rounding can never leave the best unit out."""
    if not scores:
        raise ValueError("keep_range needs at least one score")
    threshold = min(float(np.mean(scores)), max(scores))
    above = [i for i, s in enumerate(scores) if s >= threshold]
    return above[0], above[-1]


def cosine(a: list[float], b: list[float]) -> float:
    """Cosine similarity, computed here (the vectors are not assumed to be normalised). A zero vector scores 0."""
    x, y = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
    norm = np.linalg.norm(x) * np.linalg.norm(y)
    return float(np.dot(x, y) / norm) if norm else 0.0


def _trim_one(claim: Claim, located: Located, scores: list[float]) -> tuple[Claim, dict]:
    """The claim cut to its kept range, with its stats. Any failure, or a text that is not a substring of the original
    quote, keeps the claim as it is."""
    passage, units = located
    kept_as_it_is = claim, stat(claim, claim.quote, len(units), len(units), [])
    try:
        first, last = keep_range(scores)
        quote = passage.text[units[first][0] : units[last][1]]
    except Exception:  # noqa: BLE001 (any failure keeps the quote as it is)
        return kept_as_it_is
    if not quote or quote not in claim.quote:
        return kept_as_it_is
    return Claim(passage_id=claim.passage_id, quote=quote), stat(claim, quote, len(units), last - first + 1, scores)


class SentenceTrimmer(QuoteTrimmer):
    def __init__(self, embedder):
        self.embedder = embedder  # any object with embed_query(text) and embed_documents(texts), e.g. nv.EMBEDDER

    def trim(self, question: str, claims: list[Claim], passages_for: PassagesFor) -> tuple[list[Claim], list[dict]]:
        """The claims, each cut to its kept range of sentences, and one stats dict per claim, in the same order. The
        units of all quotes go to the embedder in one call, with the question. A quote with fewer than two units, or one
        that is not found, is kept as it is; so is every quote when the embedder fails."""
        lookup = resolve(passages_for)
        located = [locate(c, lookup(c)) for c in claims]
        multi = [loc for loc in located if loc is not None and len(loc[1]) >= 2]
        texts = [loc[0].text[s:e] for loc in multi for s, e in loc[1]]
        try:
            query = self.embedder.embed_query(question) if texts else None
            vectors = self.embedder.embed_documents(texts) if texts else []
            if len(vectors) != len(texts):
                raise ValueError("the embedder returned a different number of vectors")
            scores = [cosine(query, v) for v in vectors]
        except Exception:  # noqa: BLE001 (an embedder failure keeps every quote as it is)
            return list(claims), [unchanged(c, loc) for c, loc in zip(claims, located)]
        per_quote: Iterator[list[float]] = iter(_split(scores, [len(loc[1]) for loc in multi]))
        out_claims, out_stats = [], []
        for claim, loc in zip(claims, located):
            if loc is None or len(loc[1]) < 2:
                out_claims.append(claim)
                out_stats.append(unchanged(claim, loc))
            else:
                new, st = _trim_one(claim, loc, next(per_quote))
                out_claims.append(new)
                out_stats.append(st)
        return out_claims, out_stats


def _split(flat: list[float], sizes: list[int]) -> list[list[float]]:
    """The flat list of scores cut into one list per quote, in order."""
    out, at = [], 0
    for n in sizes:
        out.append(flat[at : at + n])
        at += n
    return out
