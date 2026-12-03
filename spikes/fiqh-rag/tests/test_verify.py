"""The quote check must refuse anything that is not the source text, letter for letter."""

import pytest

from core.claim import Claim
from core.passage import Passage
from core.quote_check import quote_problem

TEXT = "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل،\nوهو قول جابر بن سمرة."
HANBALI = Passage(
    id="mughni-1", source_type="book", madhhab="hanbali", source="OpenITI", book="المغني",
    author="ابن قدامة", chapter="كتاب الطهارة", title="مسألة", text=TEXT, raw_file="mughni.txt",
)  # fmt: skip
SHAFII = Passage(**{**HANBALI.__dict__, "id": "majmu-1", "madhhab": "shafii"})
HANBALI_ONLY = {"madhhab": "hanbali"}


def problem(quote: str, passage_id: str = "mughni-1", shown=(HANBALI, SHAFII), labels=HANBALI_ONLY):
    return quote_problem(Claim(passage_id=passage_id, quote=quote), list(shown), labels)


WHOLE = "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل،\nوهو قول جابر بن سمرة."  # TEXT is one sentence: neither the
# colon nor the line break after a comma ends it


def test_exact_whole_sentence_passes():
    assert problem(WHOLE) is None


def test_line_break_may_be_a_space():
    assert problem(WHOLE.replace("\n", " ")) is None


@pytest.mark.parametrize(
    "fragment",
    [
        "الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل، وهو قول جابر بن سمرة.",  # starts after «قال أحمد:»
        "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل،",  # stops at the line break, mid-sentence
        "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل، وهو قول جابر",
    ],
)
def test_a_fragment_that_starts_or_ends_mid_sentence_fails(fragment):
    assert problem(fragment) == "quote does not start and end at sentence boundaries"


@pytest.mark.parametrize(
    "quote, why",
    [
        (WHOLE.replace("الإبل", "البقر"), "one word changed"),
        (WHOLE.replace("الإبل", "الأبل"), "one letter changed (إ → أ)"),
        (WHOLE.replace("الوُضُوءُ يَنْتَقِضُ", "الوضوء ينتقض"), "tashkeel removed"),
        ("الوُضُوءُ بأكل لحم الإبل، وهو قول", "one word dropped"),
        ("الإبل", "too short"),
    ],
)
def test_changed_or_short_quote_fails(quote, why):
    assert problem(quote) is not None, why


def test_unknown_passage_fails():
    assert problem(WHOLE, passage_id="mughni-999") is not None


def test_passage_not_shown_to_the_model_fails():
    assert problem(WHOLE, shown=(SHAFII,)) is not None


def test_wrong_madhhab_fails():
    assert problem(WHOLE, passage_id="majmu-1") == "passage belongs to another branch"


def test_brackets_around_the_id_are_ignored():
    assert Claim(passage_id=" [mughni-1] ", quote="x").passage_id == "mughni-1"


def test_a_source_that_uses_the_colon_as_a_full_stop():
    majmu = Passage(**{**HANBALI.__dict__, "colon_ends": True})
    claim = Claim(passage_id="mughni-1", quote="الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل،\nوهو قول جابر بن سمرة.")
    assert quote_problem(claim, [majmu], HANBALI_ONLY) is None
