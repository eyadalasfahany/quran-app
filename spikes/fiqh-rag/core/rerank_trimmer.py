"""Rerank trimmer, after the context step: a cross-encoder reranker (core/reranker.py) scores each sentence of a quote
against the question, and the quote is cut to the connected part from its first relevant sentence to its last.

Rule (fixed, no tuned numbers; RERANK_RULE in core/config.py):
- "relative" (default since 7 Dec 2026): a sentence is relevant when its log-odds is at least the mean log-odds of the
  quote's sentences (capped at the best, so the best sentence is always relevant). Reranker scores are not calibrated
  across questions (a fixed cutoff means different things on different queries), and a mean is unchanged by any shift of
  the scale; it is the same parameter-free rule as the embedding trimmer (core/sentence_trimmer.py).
- "absolute": its probability is at least RELEVANT_PROBABILITY, the reranker's own yes/no boundary. No relevant sentence
  keeps the quote as it is. The new quote is a slice
of whole sentences copied by code, and must be a substring of the quote it replaces. Any error keeps the quote as it is,
so a quote is never dropped. The quotes of one branch are scored in parallel threads (ThreadPoolExecutor).
"""

import math
import time
from concurrent.futures import ThreadPoolExecutor

from core.claim import Claim
from core.config import RELEVANT_PROBABILITY, RERANK_RULE
from core.quote_trimmer import Located, PassagesFor, QuoteTrimmer, locate, resolve, stat, unchanged
from core.reranker import Reranker

SECONDS_DIGITS = 3  # the wall time of a call is reported to this many decimals in the stats


EPSILON = 1e-9  # keeps log-odds finite for a probability of exactly 0 or 1


def log_odds(p: float) -> float:
    p = min(max(p, EPSILON), 1 - EPSILON)
    return math.log(p / (1 - p))


def relevant(probabilities: list[float], rule: str = RERANK_RULE) -> list[int]:
    """The indexes (from 0) of the relevant sentences under the rule (see the module docstring)."""
    if rule == "absolute":
        return [k for k, p in enumerate(probabilities) if p >= RELEVANT_PROBABILITY]
    if rule != "relative":
        raise ValueError(f"unknown rerank rule {rule!r}")
    if not probabilities:
        return []
    scores = [log_odds(p) for p in probabilities]
    threshold = min(sum(scores) / len(scores), max(scores))
    return [k for k, s in enumerate(scores) if s >= threshold]


class RerankTrimmer(QuoteTrimmer):
    def __init__(self, reranker: Reranker, rule: str = RERANK_RULE):
        self.reranker, self.rule = reranker, rule

    def _score(self, question: str, located: Located) -> tuple[list[float] | None, float]:
        """The probabilities of one quote's sentences and the wall time of the call. Any failure is no scores (None)."""
        passage, units = located
        texts = [passage.text[s:e] for s, e in units]
        started = time.perf_counter()
        try:
            probabilities = self.reranker.scores(question, texts)
            if len(probabilities) != len(texts):
                raise ValueError("the reranker returned a different number of scores")
        except Exception:  # noqa: BLE001 (any failure keeps the quote as it is)
            probabilities = None
        return probabilities, round(time.perf_counter() - started, SECONDS_DIGITS)

    def _trim_one(self, claim: Claim, located: Located, probabilities: list[float] | None) -> tuple[Claim, dict]:
        """The claim cut to its first..last relevant sentence, with its stats. Without scores, or without a relevant
        sentence, or with a text that is not a substring of the quote, the claim is kept as it is."""
        passage, units = located
        if probabilities is None:
            return claim, {**unchanged(claim, located), "range": None}
        kept_as_it_is = (
            claim,
            {
                **stat(claim, claim.quote, len(units), len(units), probabilities),
                "range": None,
            },
        )
        hits = relevant(probabilities, self.rule)
        if not hits:
            return kept_as_it_is
        first, last = hits[0], hits[-1]
        quote = passage.text[units[first][0] : units[last][1]]
        if not quote or quote not in claim.quote:
            return kept_as_it_is
        return Claim(passage_id=claim.passage_id, quote=quote), {
            **stat(claim, quote, len(units), last - first + 1, probabilities),
            "range": [first + 1, last + 1],
        }

    def trim(self, question: str, claims: list[Claim], passages_for: PassagesFor) -> tuple[list[Claim], list[dict]]:
        """The claims, each cut to its relevant range where there is one, and one stats dict per claim in the same order.
        Quotes with two or more sentences are scored in parallel, one reranker call per quote; the others are not asked."""
        lookup = resolve(passages_for)
        located = [locate(c, lookup(c)) for c in claims]
        asked = [i for i, loc in enumerate(located) if loc is not None and len(loc[1]) >= 2]
        judged: dict[int, tuple[list[float] | None, float]] = {}
        if asked:
            with ThreadPoolExecutor(max_workers=len(asked)) as pool:
                futures = {i: pool.submit(self._score, question, located[i]) for i in asked}
                judged = {i: f.result() for i, f in futures.items()}
        out_claims, out_stats = [], []
        for i, (claim, loc) in enumerate(zip(claims, located)):
            if i not in judged:
                out_claims.append(claim)
                out_stats.append({**unchanged(claim, loc), "range": None, "seconds": 0.0})
                continue
            probabilities, seconds = judged[i]
            new, st = self._trim_one(claim, loc, probabilities)
            out_claims.append(new)
            out_stats.append({**st, "seconds": seconds})
        return out_claims, out_stats
