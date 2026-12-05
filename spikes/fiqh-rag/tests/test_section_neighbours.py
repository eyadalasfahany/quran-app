"""Neighbouring passages are joined exactly: the joined text is the section's own slice, breaks move with it, a passage
with no neighbours is itself, and nothing is joined across sections."""

import dataclasses
import re

from core.chunker import Chunker
from core.section import Section
from core.section_neighbours import SectionNeighbours

SENTENCE = "جملة رقم {} تنتهي هنا."


def section(key: str, text: str, raw_start: int | None = 0) -> Section:
    return Section(
        key=key, source_type="book", madhhab="hanafi", source="test", book="كتاب", author="مؤلف", chapter="باب",
        text=text, raw_file="f.txt", url="u", page_chars=100, raw_start=raw_start,
    )  # fmt: skip


def long_text() -> str:
    parts = [SENTENCE.format(i) + ("\n" if i % 4 == 3 else " ") for i in range(60)]
    return "".join(parts).rstrip() + "\n"


def test_joined_text_is_the_section_slice_and_breaks_move_with_it():
    s = section("a", long_text())
    passages = Chunker().passages(s)
    assert len(passages) >= 3
    for p in passages:  # breaks by hand: every third space inside the passage (a word end, as the segmenter gives)
        p.breaks = [m.start() for m in re.finditer(" ", p.text)][2::3]
    prev, cur, nxt = passages[:3]
    joined, parts = SectionNeighbours(passages).joined(cur)
    assert joined.text == prev.text + prev.gap_after + cur.text + cur.gap_after + nxt.text
    assert joined.text == s.text[prev.offset : nxt.offset + len(nxt.text)]
    assert joined.offset == prev.offset and (joined.page_start, joined.page_end) == (prev.page_start, nxt.page_end)
    assert joined.breaks == [b + start for part, start, _ in parts for b in part.breaks]
    assert len(joined.breaks) == len(prev.breaks) + len(cur.breaks) + len(nxt.breaks)
    assert all(joined.text[b] == " " for b in joined.breaks)


def test_a_passage_with_no_neighbours_is_joined_with_nothing():
    passages = Chunker().passages(section("a", long_text()))
    alone = SectionNeighbours([passages[1]])  # its neighbours are not in the list
    joined, parts = alone.joined(passages[1])
    assert joined is passages[1] and parts == [(passages[1], 0, len(passages[1].text))]
    first, parts = SectionNeighbours(passages).joined(passages[0])  # the section's first passage: no previous one
    assert [part for part, _, _ in parts] == [passages[0], passages[1]]
    assert first.text.startswith(passages[0].text) and first.offset == passages[0].offset


def test_an_old_passage_without_a_section_id_is_joined_with_nothing():
    passages = Chunker().passages(section("a", long_text()))
    old = dataclasses.replace(passages[1], section_id="")
    joined, _ = SectionNeighbours([passages[0], old, passages[2]]).joined(old)
    assert joined is old


def test_nothing_is_joined_across_sections():
    first = Chunker().passages(section("a", long_text(), raw_start=10))
    second = Chunker().passages(section("b", long_text(), raw_start=20))
    forced = dataclasses.replace(first[-1], next_id=second[0].id, gap_after=" ")  # even when next_id points there
    nb = SectionNeighbours([*first[:-1], forced, *second])
    _, parts = nb.joined(forced)
    assert [q.id for q, _, _ in parts] == [first[-2].id, forced.id]  # its own section's previous passage only
    parts_b = nb.joined(second[0])[1]  # section b's first passage: joined with its own section only
    assert [q.id for q, _, _ in parts_b] == [second[0].id, second[1].id]
