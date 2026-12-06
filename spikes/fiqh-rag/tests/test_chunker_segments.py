"""source_passages with a fake segmenter: breaks are set per section and per passage, and passages still slice back."""

import re

from core.chunker import Chunker
from core.passage import Passage
from core.section import Section
from core.sentences import LONG_STRETCH, sentence_units

LONG = ("كلام طويل بلا علامات ترقيم " * 20).strip()


class FakeSegmenter:
    """Breaks after every third word of each stretch (offsets of the spaces, so each break is a word end)."""

    def __init__(self):
        self.calls: list[list[str]] = []

    def breaks(self, stretches: list[str]) -> list[list[int]]:
        self.calls.append(list(stretches))
        return [[m.start() for m in re.finditer(" ", t)][2::3] for t in stretches]


def section(key: str, text: str, page_chars: int = 100) -> Section:
    return Section(
        key=key, source_type="book", madhhab="hanafi", source="test", book="كتاب", author="مؤلف", chapter="باب",
        text=text, raw_file="f.txt", url="u", page_chars=page_chars,
    )  # fmt: skip


def nonspace(text: str) -> str:
    return "".join(text.split())


def test_source_passages_sets_breaks_relative_to_each_passage_and_units_slice_back():
    text = "قال فلان. " + "\n".join([LONG] * 3) + ". ثم قال آخر. " + "\n".join([LONG] * 2) + "."
    assert len("\n".join([LONG] * 3)) > LONG_STRETCH and len("\n".join([LONG] * 2)) > LONG_STRETCH
    fake = FakeSegmenter()
    s = section("a", text)
    passages = Chunker(segmenter=fake).source_passages([s])
    assert len(fake.calls) == 1 and len(fake.calls[0]) == 2  # one call, one text per long stretch
    assert s.breaks and s.breaks == sorted(s.breaks)
    assert len(passages) > 1
    for p in passages:
        assert p.breaks == [b - p.offset for b in s.breaks if p.offset < b <= p.offset + len(p.text)]
        units = sentence_units(p.text, p.colon_ends, p.statement_mark, p.breaks)
        assert all(p.text[a:b] == p.text[a:b].strip() and p.text[a:b] for a, b, _ in units)
        assert nonspace("".join(p.text[a:b] for a, b, _ in units)) == nonspace(p.text)


def test_a_source_without_long_stretches_never_loads_the_segmenter():
    fake = FakeSegmenter()
    chunker = Chunker(segmenter=fake)
    s = section("b", "جملة قصيرة. وأخرى.\nوثالثة هنا." * 30)
    passages = chunker.source_passages([s])
    assert fake.calls == [] and s.breaks == []
    assert all(p.breaks == [] for p in passages)


def test_no_segmenter_is_created_when_nothing_needs_one():
    chunker = Chunker()
    chunker.source_passages([section("c", "جملة قصيرة. وأخرى.\n" * 30)])
    assert chunker.segmenter is None


def test_passages_called_directly_are_not_segmented():
    s = section("d", LONG + ". " + LONG)
    passages = Chunker().passages(s)
    assert s.breaks is None and all(p.breaks is None for p in passages)


def test_a_passage_file_written_before_breaks_existed_still_reads(tmp_path):
    path = tmp_path / "old.jsonl"
    p = Passage(id="x-1", source_type="book", madhhab="hanafi", source="t", book="b", author="a", chapter="c",
                title="t", text="نص.", raw_file="f")  # fmt: skip
    line = p.__dict__.copy()
    line.pop("breaks")
    import json

    path.write_text(json.dumps(line, ensure_ascii=False) + "\n", encoding="utf-8")
    assert Passage.read_jsonl(path)[0].breaks is None
