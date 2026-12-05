"""Sentence units in a text, as offsets. The text itself is never changed: slicing it back is exact.

One rule for every source:
- A sentence ends after . ؟ ! and nowhere else. The semicolon joins a ruling to its reason («؛ لأن») and the colon
  introduces what follows («قال:»), so neither ends one. Two per-source settings, both measured from the source's own
  text when it is built (core/source_profile.py), never set by hand: a source whose text uses «:» as its full stop
  has `colon_ends`; a source that starts statements with a mark at the start of a line has `statement_mark`, and a
  line break followed by that mark ends a unit.
- A line break alone does not end a sentence: sources often break lines in the middle of one (print line-wraps, page
  breaks; measured 3 Dec 2026: 94% of line breaks in this copy of المجموع, 7–39% in the other sources). A line break
  counts only when the text before it, closing quotes and brackets aside, ends with sentence punctuation.
- Fallback for text with too little punctuation (recursive splitting: a weaker separator only inside a piece that is
  still too long): inside a stretch longer than LONG_STRETCH with no sentence end, line breaks end units again. Those
  units are marked weak, so a quote resting on one is known.
"""

import itertools
import re

ENDS = ".؟!"  # punctuation that finishes a sentence
CLOSERS = " \t »\"')]}"  # may sit between the punctuation and the line break
LONG_STRETCH = 1000  # chars; set from the source measurements (600 gave similar numbers), not from evaluation scores
_SPACE = re.compile(r"\s+")
_LINE = re.compile(r"[ \t ]*\n\s*")


def ends(colon_ends: bool = False) -> str:
    """The characters that finish a sentence for this source."""
    return ENDS + (":" if colon_ends else "")


def sentence_units(text: str, colon_ends: bool = False, statement_mark: str = "") -> list[tuple[int, int, bool]]:
    """(start, end, weak) per unit; weak = it ends at a bare line break (the fallback), not at punctuation."""
    finish, units, start = ends(colon_ends), [], 0

    def close(s: int, e: int) -> None:
        if not text[s:e].strip():
            return
        if e - s <= LONG_STRETCH:
            units.append((s, e, False))
            return
        pos = s
        for m in _LINE.finditer(text, s, e):
            if text[pos : m.start()].strip():
                units.append((pos, m.start(), True))
            pos = m.end()
        if text[pos:e].strip():
            units.append((pos, e, False))

    for m in _SPACE.finditer(text):
        before = m.start() - 1
        if "\n" in m[0]:  # at a line break, closing quotes/brackets may follow the punctuation
            while before >= start and text[before] in CLOSERS:
                before -= 1
        marked = bool(statement_mark) and "\n" in m[0] and text.startswith(statement_mark, m.end())
        if (before >= start and text[before] in finish) or marked:
            close(start, m.start())
            start = m.end()
    close(start, len(text.rstrip()))
    return units


def sentence_spans(text: str, colon_ends: bool = False, statement_mark: str = "") -> list[tuple[int, int]]:
    return [(s, e) for s, e, _ in sentence_units(text, colon_ends, statement_mark)]


def on_weak_boundary(text: str, quote: str, colon_ends: bool = False, statement_mark: str = "") -> bool:
    """True if `quote` (an exact slice of `text`) starts or ends at a fallback line-break boundary."""
    weak = set()
    for (_, end, is_weak), (nxt, _, _) in itertools.pairwise(sentence_units(text, colon_ends, statement_mark)):
        if is_weak:
            weak |= {end, nxt}
    at = text.find(quote)
    return at != -1 and (at in weak or at + len(quote) in weak)
