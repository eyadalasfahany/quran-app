"""Quotes of one passage that overlap or touch become one quote, an exact substring of the passage (core/quote_merge.py)."""

from core.claim import Claim
from core.quote_merge import merge_overlaps

TEXT = "الجملة الأولى. الجملة الثانية فيها دليل. الجملة الثالثة. الجملة الرابعة."
OTHER = "نص آخر في كتاب آخر. وفيه جملة ثانية."


def texts(pid):
    return {"a": TEXT, "b": OTHER}.get(pid)


def c(pid, quote):
    return Claim(passage_id=pid, quote=quote)


def test_contained_quote_is_merged_into_the_wider_one():
    wide = c("a", "الجملة الأولى. الجملة الثانية فيها دليل. الجملة الثالثة.")
    inner = c("a", "الجملة الثانية فيها دليل.")
    assert merge_overlaps([wide, inner], texts) == [wide]


def test_overlapping_quotes_become_their_union_at_the_first_place():
    first = c("a", "الجملة الثانية فيها دليل. الجملة الثالثة.")
    second = c("a", "الجملة الثالثة. الجملة الرابعة.")
    out = merge_overlaps([c("b", "نص آخر في كتاب آخر."), second, first], texts)
    assert out == [c("b", "نص آخر في كتاب آخر."), c("a", "الجملة الثانية فيها دليل. الجملة الثالثة. الجملة الرابعة.")]
    assert out[1].quote in TEXT  # exact substring of its source


def test_touching_quotes_are_joined():
    out = merge_overlaps([c("a", "الجملة الأولى."), c("a", " الجملة الثانية فيها دليل.")], texts)
    assert out == [c("a", "الجملة الأولى. الجملة الثانية فيها دليل.")]


def test_separate_quotes_of_one_passage_stay_apart():
    quotes = [c("a", "الجملة الأولى."), c("a", "الجملة الرابعة.")]
    assert merge_overlaps(quotes, texts) == quotes


def test_quotes_of_different_passages_are_never_merged():
    quotes = [c("a", "الجملة الأولى."), c("b", "نص آخر في كتاب آخر.")]
    assert merge_overlaps(quotes, texts) == quotes


def test_a_quote_not_found_in_its_text_is_kept_as_it_is():
    quotes = [c("a", "الجملة   الأولى."), c("a", "الجملة الأولى."), c("x", "لا نص له")]
    assert merge_overlaps(quotes, texts) == quotes


def test_identical_quotes_become_one():
    q = c("a", "الجملة الثالثة.")
    assert merge_overlaps([q, q], texts) == [q]
