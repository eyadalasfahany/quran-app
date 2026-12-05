"""The unit-length measure behind the context cap: nearest-rank percentiles, units counted per book, and a passage cut
mid-sentence left out (its last unit is not a whole sentence)."""

import dataclasses

from core.chunker import Chunker
from core.section import Section
from measure_units import percentile, unit_lengths

PLACEHOLDER = "نص تجريبي — ليس حكمًا."


def passages(key: str):
    s = Section(
        key=key, source_type="book", madhhab="hanafi", source="test", book="كتاب", author="مؤلف", chapter="باب",
        text=" ".join([PLACEHOLDER] * 5) + "\n", raw_file="f.txt", url="u", page_chars=100, raw_start=0,
    )  # fmt: skip
    return Chunker().passages(s)


def test_percentile_is_nearest_rank():
    values = list(range(1, 101))
    assert [percentile(values, q) for q in (50, 90, 99)] == [50, 90, 99]
    assert percentile([], 50) == 0
    assert percentile([7], 99) == 7


def test_units_are_counted_per_book_and_cut_passages_are_skipped():
    a, b = passages("a"), passages("b")
    cut = [dataclasses.replace(p, cut_mid_sentence=True) for p in b]
    lengths = unit_lengths(a + cut)
    assert set(lengths) == {a[0].id.split("-", 1)[0]}
    assert lengths[a[0].id.split("-", 1)[0]]["all"] == [len(PLACEHOLDER)] * 5


def test_units_without_a_letter_are_counted_apart():
    s = Section(
        key="d", source_type="book", madhhab="hanafi", source="test", book="كتاب", author="مؤلف", chapter="باب",
        text=PLACEHOLDER + "\n. . .\n" + PLACEHOLDER + "\n", raw_file="f.txt", url="u", page_chars=100, raw_start=0,
    )  # fmt: skip
    ps = Chunker().passages(s)
    book = ps[0].id.split("-", 1)[0]
    lengths = unit_lengths(ps)[book]
    assert lengths["all"] == [len(PLACEHOLDER)] * 2
    assert lengths["letterless"] and all(n <= 1 for n in lengths["letterless"])
