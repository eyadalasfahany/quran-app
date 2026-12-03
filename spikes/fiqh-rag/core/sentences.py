"""Sentence boundaries in a passage, as (start, end) offsets. The text itself is never changed: slicing it back is exact.

A sentence ends after . ؟ ! or at a line break. The semicolon never ends one: in these books it joins a ruling to its
reason (بدائع and المغني: thousands of «؛ لأن / لأنه / ولأن»; no source uses it as a full stop). The colon introduces
what follows («قال:», «وجملة ذلك:»), so by default it does not end a sentence either; a source whose text uses «:» as
its full stop (measured per source, e.g. this OpenITI copy of المجموع: 272 full stops against 3,317 colons) sets
`colon_ends` on its adapter.
"""

import re

ENDS = ".؟!"  # punctuation that finishes a sentence
_END = re.compile(rf"(?<=[{ENDS}])\s+|\n+")
_END_WITH_COLON = re.compile(rf"(?<=[{ENDS}:])\s+|\n+")


def ends(colon_ends: bool = False) -> str:
    """The characters that finish a sentence for this source."""
    return ENDS + (":" if colon_ends else "")


def sentence_spans(text: str, colon_ends: bool = False) -> list[tuple[int, int]]:
    spans, start = [], 0
    for m in (_END_WITH_COLON if colon_ends else _END).finditer(text):
        if text[start : m.start()].strip():
            spans.append((start, m.start()))
        start = m.end()
    if text[start:].strip():
        spans.append((start, len(text)))
    return spans
