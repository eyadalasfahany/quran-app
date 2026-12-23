"""A sign of evidence counts only as words of its own, with Arabic clitics (core/dalil_signs.py).

The words checked are ordinary vocabulary and the signs themselves; no source passage is quoted."""

import pytest

from core.dalil_signs import has_sign


@pytest.mark.parametrize(
    "text",
    [
        "قال النبي ﷺ",
        "ﷺ",
        "لقول النبي",
        "عن رسول الله",
        "أطاعوا الله ورسوله",
        "للنبي",
        "بالنبي",
        "نبينا",
        "قال تعالى",
        "قال الله تَعَالَى",  # diacritics are ignored
        "رضي الله عنهم",
        "رضي الله عنها",
        "صلى الله عليه وسلم",
        "عز وجل",
        "سبحانه",
        "عليه السلام",
        "«النبي»",  # punctuation is a word edge
    ],
)
def test_a_sign_as_its_own_word_counts(text):
    assert has_sign(text)


@pytest.mark.parametrize(
    "text",
    [
        "تنبيه",
        "(تنبيه)",
        "التنبيه",
        "أجنبي",
        "كالأجنبي",
        "جانبيه",
        "النبيذ",
        "رسولية",
        "نص تجريبي — ليس حكمًا",
        "",
    ],
)
def test_a_sign_inside_another_word_does_not_count(text):
    assert not has_sign(text)
