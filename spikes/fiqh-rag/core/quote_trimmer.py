"""The shared part of the quote trimmers: how a quote is found in its passage (locate), the stats every trimmer reports,
and the check that reverts a trim which fails the quote check. The two trimmers subclass it and differ only in how they
choose the kept sentences: core/sentence_trimmer.py (embedding scores) and core/model_trimmer.py (one model call per
quote, which may only trim, never reject)."""

import re
from collections.abc import Callable, Mapping

from core.claim import Claim
from core.passage import Passage
from core.quote_check import quote_problem
from core.sentences import sentence_units

SCORE_DIGITS = 3  # scores are reported to this many decimals in the stats (the rule itself uses them unrounded)

PassagesFor = Callable[[Claim], Passage | None] | Mapping[str, Passage]
Located = tuple[Passage, list[tuple[int, int]]]  # the passage a quote is in, and the units inside the quote's span


def resolve(passages_for: PassagesFor) -> Callable[[Claim], Passage | None]:
    """passages_for is a function of the claim, or a dict from passage id (then the claim's passage id is looked up)."""
    if isinstance(passages_for, Mapping):
        return lambda claim: passages_for.get(claim.passage_id)
    return passages_for


def locate(claim: Claim, passage: Passage | None) -> Located | None:
    """The passage and the sentence units inside the quote's span in it; None if the quote is not in the passage. The
    quote may differ from the passage in whitespace only (as in the quote check)."""
    if passage is None or not claim.quote.split():
        return None
    pattern = re.compile(r"\s+".join(map(re.escape, claim.quote.split())))
    m = pattern.search(passage.text)
    if m is None:
        return None
    units = sentence_units(passage.text, passage.colon_ends, passage.statement_mark, passage.breaks)
    return passage, [(s, e) for s, e, _ in units if s >= m.start() and e <= m.end()]


def stat(claim: Claim, quote: str, units: int, kept: int, scores: list[float]) -> dict:
    return {
        "passage_id": claim.passage_id,
        "chars_before": len(claim.quote),
        "chars_after": len(quote),
        "units_before": units,
        "units_kept": kept,
        "scores": [round(s, SCORE_DIGITS) for s in scores],
    }


def unchanged(claim: Claim, located: Located | None) -> dict:
    """The stats of a quote that is shown as it is: all of its units are kept."""
    units = len(located[1]) if located else 0
    return stat(claim, claim.quote, units, units, [])


class QuoteTrimmer:
    """Base class. Subclasses implement trim(question, claims, passages_for) -> (claims, stats), one stats dict per claim
    in the same order, and inherit check()."""

    def trim(self, question: str, claims: list[Claim], passages_for: PassagesFor) -> tuple[list[Claim], list[dict]]:
        raise NotImplementedError

    def check(
        self,
        trimmed: list[Claim],
        original: list[Claim],
        stats: list[dict],
        passages_for: PassagesFor,
        labels: dict[str, str],
    ) -> tuple[list[Claim], list[dict]]:
        """Each trimmed quote must pass the same quote check the context step uses, against its passage. One that fails
        is replaced by its untrimmed quote, and its stats say so. Unchanged quotes are not checked again."""
        lookup = resolve(passages_for)
        out_claims, out_stats = [], []
        for new, old, st in zip(trimmed, original, stats):
            if new.quote == old.quote:
                out_claims.append(old)
                out_stats.append(st)
                continue
            passage = lookup(old)
            if passage is None or quote_problem(new, [passage], labels):
                out_claims.append(old)
                out_stats.append({**st, "chars_after": st["chars_before"], "units_kept": st["units_before"]})
            else:
                out_claims.append(new)
                out_stats.append(st)
        return out_claims, out_stats
