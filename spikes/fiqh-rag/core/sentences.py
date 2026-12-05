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
- Inside a stretch longer than LONG_STRETCH with no sentence end, the sentence breaks are the model's (core/segmenter.py,
  computed at build time, CAMeL-BERT NoPnx-NP, the one the blind test chose: 5 Dec 2026, 4 Opus readers, 251 cut points
  from 70 library stretches: 36.5% of line-break cuts fell mid-phrase, against 6.3% for the model's cuts). Those units
  end at a model break are marked weak, like the fallback's line-break units, so a quote resting on one is known.
  Text that was never segmented (breaks=None) keeps the old fallback: line breaks end units again, marked weak.
"""

import itertools
import re
from collections.abc import Iterator

ENDS = ".؟!"  # punctuation that finishes a sentence
CLOSERS = " \t\u00a0»\"')]}"  # may sit between the punctuation and the line break (\u00a0: no-break space)
LONG_STRETCH = 1000  # chars; set from the source measurements (600 gave similar numbers), not from evaluation scores
_SPACE = re.compile(r"\s+")
_LINE = re.compile(r"[ \t\u00a0]*\n\s*")


def ends(colon_ends: bool = False) -> str:
    """The characters that finish a sentence for this source."""
    return ENDS + (":" if colon_ends else "")


def _pieces(text: str, colon_ends: bool, statement_mark: str) -> Iterator[tuple[int, int]]:
    """(start, end) of every piece between two sentence ends, blank pieces included."""
    finish, start = ends(colon_ends), 0
    for m in _SPACE.finditer(text):
        before = m.start() - 1
        if "\n" in m[0]:  # at a line break, closing quotes/brackets may follow the punctuation
            while before >= start and text[before] in CLOSERS:
                before -= 1
        marked = bool(statement_mark) and "\n" in m[0] and text.startswith(statement_mark, m.end())
        if (before >= start and text[before] in finish) or marked:
            yield start, m.start()
            start = m.end()
    yield start, len(text.rstrip())


def long_stretches(text: str, colon_ends: bool = False, statement_mark: str = "") -> list[tuple[int, int]]:
    """(start, end) of every piece that the line-break fallback would cut: longer than LONG_STRETCH, not blank."""
    return [(s, e) for s, e in _pieces(text, colon_ends, statement_mark) if e - s > LONG_STRETCH and text[s:e].strip()]


def _cut_at_breaks(text: str, s: int, e: int, breaks: list[int]) -> list[tuple[int, int, bool]]:
    """Split one piece at the model's breaks inside it. A unit that ends at a model break is weak (it does not end at
    punctuation); the last part of the piece is not."""
    units, pos = [], s
    for b in breaks:
        if s < b < e:
            if text[pos:b].strip():
                units.append((pos, b, True))
            pos = b
            while pos < e and text[pos].isspace():
                pos += 1
    if text[pos:e].strip():
        units.append((pos, e, False))
    return units


def _cut_at_line_breaks(text: str, s: int, e: int) -> list[tuple[int, int, bool]]:
    """The fallback for a long piece with no model breaks: line breaks end units, marked weak."""
    if e - s <= LONG_STRETCH:
        return [(s, e, False)]
    units, pos = [], s
    for m in _LINE.finditer(text, s, e):
        if text[pos : m.start()].strip():
            units.append((pos, m.start(), True))
        pos = m.end()
    if text[pos:e].strip():
        units.append((pos, e, False))
    return units


def sentence_units(
    text: str, colon_ends: bool = False, statement_mark: str = "", breaks: list[int] | None = None
) -> list[tuple[int, int, bool]]:
    """(start, end, weak) per unit; weak = it ends at a line break or a model break, not at punctuation.

    breaks: the model's sentence breaks in `text` (core/segmenter.py), or None if the text was never segmented. With
    breaks, every piece is split at the breaks inside it and line breaks are not used at all."""
    units = []
    for s, e in _pieces(text, colon_ends, statement_mark):
        if not text[s:e].strip():
            continue
        if breaks is None:
            units += _cut_at_line_breaks(text, s, e)
        else:
            units += _cut_at_breaks(text, s, e, breaks)
    return units


def sentence_spans(
    text: str, colon_ends: bool = False, statement_mark: str = "", breaks: list[int] | None = None
) -> list[tuple[int, int]]:
    return [(s, e) for s, e, _ in sentence_units(text, colon_ends, statement_mark, breaks)]


def on_weak_boundary(
    text: str, quote: str, colon_ends: bool = False, statement_mark: str = "", breaks: list[int] | None = None
) -> bool:
    """True if `quote` (an exact slice of `text`) starts or ends at a fallback line-break boundary."""
    weak = set()
    for (_, end, is_weak), (nxt, _, _) in itertools.pairwise(sentence_units(text, colon_ends, statement_mark, breaks)):
        if is_weak:
            weak |= {end, nxt}
    at = text.find(quote)
    return at != -1 and (at in weak or at + len(quote) in weak)
