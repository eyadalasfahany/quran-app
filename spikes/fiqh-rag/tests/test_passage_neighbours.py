"""Each passage records its same-section neighbour and the exact whitespace between them, so context across a passage
edge is an exact slice of the section text. Old passage files (no neighbour fields) still load with the defaults."""

import dataclasses
import itertools

from core.chunker import Chunker
from core.passage import Passage
from core.section import Section

SENTENCE = "جملة رقم {} تنتهي هنا."


def section(key: str, text: str, raw_start: int | None = 0) -> Section:
    return Section(
        key=key, source_type="book", madhhab="hanafi", source="test", book="كتاب", author="مؤلف", chapter="باب",
        text=text, raw_file="f.txt", url="u", page_chars=100, raw_start=raw_start,
    )  # fmt: skip


def long_text() -> str:
    """About 1,500 characters of sentences with a paragraph break now and then: several passages of two pages."""
    parts = [SENTENCE.format(i) + ("\n" if i % 4 == 3 else " ") for i in range(60)]
    return "".join(parts).rstrip() + "\n"


def test_neighbours_join_back_to_the_section_text_exactly():
    s = section("a", long_text())
    passages = Chunker().passages(s)
    assert len(passages) >= 3
    p1, p2, p3 = passages[:3]
    assert p1.text + p1.gap_after + p2.text + p2.gap_after + p3.text == s.text[p1.offset : p3.offset + len(p3.text)]


def test_every_gap_is_whitespace_and_the_last_passage_ends_the_chain():
    s = section("a", long_text())
    passages = Chunker().passages(s)
    for p in passages[:-1]:
        assert p.gap_after and not p.gap_after.strip(), p.id
    last = passages[-1]
    assert last.next_id is None and last.gap_after == ""


def test_all_passages_share_a_section_id_and_next_ids_chain_in_order():
    s = section("a", long_text(), raw_start=1234)
    passages = Chunker().passages(s)
    assert {p.section_id for p in passages} == {"a@1234"}
    for p, nxt in itertools.pairwise(passages):
        assert p.next_id == nxt.id
        assert nxt.offset == p.offset + len(p.text) + len(p.gap_after)


def test_a_fatwa_section_id_is_the_key_alone():
    s = section("ih-7", long_text(), raw_start=None)
    passages = Chunker().passages(s)
    assert {p.section_id for p in passages} == {"ih-7"}


def test_two_sections_have_two_section_ids_and_no_neighbour_across_them():
    chunker = Chunker()
    first = chunker.passages(section("a", long_text(), raw_start=10))
    second = chunker.passages(section("b", long_text(), raw_start=20))
    assert {p.section_id for p in first} == {"a@10"} and {p.section_id for p in second} == {"b@20"}
    assert first[-1].next_id is None and second[-1].next_id is None
    assert {p.id for p in first}.isdisjoint({p.id for p in second})


def test_passage_ids_are_unique_and_texts_are_exact_slices():
    s = section("a", long_text())
    passages = Chunker().passages(s)
    assert len({p.id for p in passages}) == len(passages)
    assert all(p.id.startswith("a-") for p in passages)
    assert all(p.text == s.text[p.offset : p.offset + len(p.text)] for p in passages)


def test_an_old_passage_without_the_new_fields_loads_with_the_defaults():
    p = Passage(id="x", source_type="fatwa", madhhab="none", source="IslamHouse", book="", author="م",
                chapter="فتاوى", title="t", text="نص", raw_file="f")  # fmt: skip
    old = {k: v for k, v in dataclasses.asdict(p).items() if k not in ("section_id", "next_id", "gap_after")}
    loaded = Passage(**old)
    assert loaded.section_id == "" and loaded.next_id is None and loaded.gap_after == ""


def test_citation_shows_one_page_a_range_on_one_volume_or_a_range_across_volumes():
    def book(volume, page, volume_end=None, page_end=None) -> Passage:
        return Passage(id="x", source_type="book", madhhab="hanafi", source="t", book="كتاب", author="م", chapter="c",
                       title="", text="نص", raw_file="f", volume=volume, page_start=page, volume_end=volume_end,
                       page_end=page_end)  # fmt: skip

    assert book(2, 30).citation == "كتاب 2/30"
    assert book(2, 30, 2, 30).citation == "كتاب 2/30"
    assert book(2, 30, 2, 31).citation == "كتاب 2/30–31"
    assert book(2, 30, 3, 1).citation == "كتاب 2/30–3/1"


def test_a_fatwa_is_cited_by_its_source_and_title():
    fatwa = Passage(id="f", source_type="fatwa", madhhab="none", source="IslamHouse", book="", author="م", chapter="ف",
                    title="عنوان", text="نص", raw_file="f")  # fmt: skip
    assert fatwa.citation == "IslamHouse: عنوان"
