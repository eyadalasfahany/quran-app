"""The quote check, in plain code (no LLM): a claim is shown only if its quote is really in a passage of its branch,
letter for letter, and is made of whole sentences."""

import re

from core.claim import Claim
from core.passage import Passage
from core.sentences import sentence_spans

MIN_CHARS = 20  # a quote of one or two words proves nothing


def _spaces(text: str) -> str:
    """Line breaks and runs of spaces count as one space; every letter and tashkeel mark must still match."""
    return " ".join(text.split())


def quote_problem(claim: Claim, shown: list[Passage], labels: dict[str, str]) -> str | None:
    """Why the claim must be dropped, or None if it passes."""
    passage = next((p for p in shown if p.id == claim.passage_id), None)
    if passage is None:
        return "passage id was not given to the model"
    if any(getattr(passage, k) != v for k, v in labels.items()):
        return "passage belongs to another branch"
    quote = _spaces(claim.quote)
    if len(quote) < MIN_CHARS:
        return "quote too short"
    if quote not in _spaces(passage.text):
        return "quote not found word for word in the passage"
    if not _whole_sentences(quote, passage.text, passage.colon_ends, passage.statement_mark, passage.breaks):
        return "quote does not start and end at sentence boundaries"
    return None


def _whole_sentences(
    quote: str, text: str, colon_ends: bool, statement_mark: str = "", breaks: list[int] | None = None
) -> bool:
    """Exact is not enough: a fragment that starts or stops mid-sentence can change the meaning. Boundaries come
    from the original text (core/sentences.py); the quote may differ from it only in whitespace."""
    spans = sentence_spans(text, colon_ends, statement_mark, breaks)
    starts, ends = {s for s, _ in spans}, {e for _, e in spans}
    pattern = re.compile(r"\s+".join(map(re.escape, quote.split())))
    return any(m.start() in starts and m.end() in ends for m in pattern.finditer(text))
