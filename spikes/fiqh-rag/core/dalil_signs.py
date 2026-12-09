"""Whether a text carries a sign of evidence (DALIL_SIGNS: a verse, the Prophet or a Companion), as whole words.

A sign used to be found anywhere in the text, so «نبي» also matched inside «تنبيه», «أجنبي» and «جانبيه», and «النبيذ»
(9 Dec 2026, a random sample of 400 Railway passages: 25 of 223 flagged were flagged by «نبي» alone, none of them the
Prophet). A sign now counts only as words of their own, with the clitics Arabic attaches to a word and nothing else
(Habash, «Introduction to Arabic Natural Language Processing», 2010, ch. 4: the proclitics و ف (conjunctions), ب ل ك
(prepositions) and the article ال, and the pronoun enclitics; the same classes the Farasa segmenter splits, Abdelali et
al., NAACL 2016): «النبي», «للنبي», «ورسوله», «رضي الله عنهم» count; «تنبيه», «النبيذ» do not. The same rule for every source.
"""

import re

from core.config import DALIL_SIGNS
from core.normalize import normalize_ar

LETTER = "ء-ي"  # the Arabic letters normalize_ar leaves (hamza … ya); diacritics and tatweel are gone by then
PROCLITICS = (
    "(?:[وف]?(?:[بك]?ال|لل|[بلك])?)"  # conjunction, then a preposition and/or the article (ل + ال is written لل)
)
ENCLITICS = "(?:ه|ها|هما|هم|هن|ك|كما|كم|كن|نا|ي)?"  # an attached pronoun: «رسوله», «عنهم», «نبينا»


def _pattern(sign: str) -> str:
    return rf"(?<![{LETTER}]){PROCLITICS}{re.escape(sign)}{ENCLITICS}(?![{LETTER}])"


def compile_signs(signs) -> re.Pattern:
    """One pattern for all the signs, each as words of its own."""
    return re.compile("|".join(_pattern(normalize_ar(sign)) for sign in signs))


SIGN_PATTERN = compile_signs(DALIL_SIGNS)


def has_sign(text: str) -> bool:
    """The text carries a sign of a verse, the Prophet or a Companion, as words of their own (see the module note)."""
    return SIGN_PATTERN.search(normalize_ar(text)) is not None
