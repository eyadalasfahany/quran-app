"""The evidence check, in plain code (no LLM): the evidence the grader copied for an accepted quote must be a part of
that quote, letter for letter, as core/quote_check.py checks quotes. Only whitespace may differ; the sentences shown
around the quote do not count."""

from core.quote_check import MIN_CHARS, _spaces


def evidence_problem(evidence: str, quote: str) -> str | None:
    """Why the evidence does not stand, or None if it passes."""
    text = _spaces(evidence)
    if len(text) < MIN_CHARS:
        return f"shorter than {MIN_CHARS} characters"
    if text not in _spaces(quote):
        return "not in this quote's own text"
    return None
