"""One word of a text: its search form and the code-point span it covers in the original text."""

from dataclasses import dataclass


@dataclass(frozen=True)
class WordSpan:
    start: int  # code point index of the word's first letter in the original text
    end: int  # exclusive; includes the marks that follow the last letter
    word: str  # search form (normalize_ar rules), letters only
