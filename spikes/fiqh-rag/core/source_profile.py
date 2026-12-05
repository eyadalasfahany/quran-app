"""A source's conventions, measured from its own text. Source conventions are measured from the source's own text when
it is built, never set by hand, so a new source needs no setting."""

from collections import Counter
from dataclasses import dataclass

# set from source measurements (5 Dec 2026), never from evaluation scores: a structural mark sits at a line start
# 86.0% (المجموع, the spike's chapters) to 94.3% (المجموع, whole book) of the time; ordinary punctuation at most 75.9%
# («(» in بدائع الصنائع, the highest of the 20 library books); the threshold is the middle of that gap. A source under
# MIN_LINES is too small to measure (a single fatwa)
MARK_LINE_SHARE = 0.05  # the mark starts at least this share of the lines
MARK_AT_LINE_START = 0.8  # and at least this share of its occurrences are at a line start
MIN_LINES = 200

# the existing rule (core/library_books.py docstring, 4 Dec 2026): «:» is a source's full stop only where it has more
# than three times as many colons as full stops
COLON_RATIO = 3
MIN_STOPS = 50  # colons plus full stops together; less text than this is too little to measure


@dataclass(frozen=True)
class SourceProfile:
    statement_mark: str = ""  # a mark that starts statements at line starts (core/sentences.py); "" if none
    colon_ends: bool = False  # the source uses «:» as its full stop (core/sentences.py)

    @classmethod
    def measure(cls, texts: list[str]) -> "SourceProfile":
        """texts: the clean texts of all sections of ONE source. Lines are the non-empty lines after lstrip()."""
        return cls(statement_mark=_statement_mark(texts), colon_ends=_colon_ends(texts))


def _statement_mark(texts: list[str]) -> str:
    lines = [line for text in texts for line in (raw.lstrip() for raw in text.split("\n")) if line]
    if len(lines) < MIN_LINES:
        return ""
    starts, total = Counter(), Counter()
    for line in lines:
        for ch in line:
            if not ch.isalnum() and not ch.isspace():
                total[ch] += 1
        if not line[0].isalnum() and not line[0].isspace():
            starts[line[0]] += 1
    candidates = [
        ch for ch, n in starts.items() if n / len(lines) >= MARK_LINE_SHARE and n / total[ch] >= MARK_AT_LINE_START
    ]
    return max(candidates, key=lambda ch: (starts[ch], ch)) if candidates else ""


def _colon_ends(texts: list[str]) -> bool:
    colons = sum(text.count(":") for text in texts)
    stops = sum(text.count(".") for text in texts)
    return colons + stops >= MIN_STOPS and colons > COLON_RATIO * stops
