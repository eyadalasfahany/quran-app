"""Words of a text with their spans in the original string (search copy only; the text itself is never changed).

Letters and folding come from core/normalize.py (TASHKEEL, FOLD), so the words equal measure_dalil.norm_words.
A word is a run of letters; marks (tashkeel, tatweel) inside or after a word belong to its span; anything else
(digits, punctuation, spaces, footnote markers) ends the word."""

from core.normalize import FOLD, TASHKEEL
from core.word_span import WordSpan

LETTER_LOW, LETTER_HIGH = "ء", "ي"  # U+0621 .. U+064A, the range measure_dalil.NON_LETTER keeps


def _is_letter(folded: str) -> bool:
    return LETTER_LOW <= folded <= LETTER_HIGH


def word_spans(text: str) -> list[WordSpan]:
    out: list[WordSpan] = []
    letters: list[str] = []
    start = end = 0
    open_word = False
    for i, ch in enumerate(text):
        if TASHKEEL.fullmatch(ch):
            if open_word:
                end = i + 1  # a mark inside or after the word stays in its span
            continue
        folded = ch.translate(FOLD)
        if _is_letter(folded):
            if not open_word:
                open_word, start, letters = True, i, []
            letters.append(folded)
            end = i + 1
        elif open_word:
            out.append(WordSpan(start, end, "".join(letters)))
            open_word = False
    if open_word:
        out.append(WordSpan(start, end, "".join(letters)))
    return out
