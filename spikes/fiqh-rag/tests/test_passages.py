"""The source text is never changed, for any source: adapters only remove markup, and every passage is an exact
slice of its section's clean text. Passages are about one page or more, end at a sentence, and cover everything."""

import os
from pathlib import Path

import pytest

from core.config import PASSAGES_FILE
from core.download import RAW
from core.islamhouse_loader import raw_html
from core.markup import TAG, arabic_only, clean_openiti, html_to_text, removed_html_comments, strip_markup
from core.passage import Passage
from core.sentences import ends

# FIQH_PASSAGES checks another build with the same tests, e.g. data/library/passages.jsonl (library batches)
FILE = Path(os.environ.get("FIQH_PASSAGES", PASSAGES_FILE))
PASSAGES = Passage.read_jsonl(FILE) if FILE.exists() else []
# Passages a build left out for a broken page citation (see build_library.py): still part of the source's coverage
UNCITED = Passage.read_jsonl(FILE.with_name("uncited.jsonl")) if FILE.with_name("uncited.jsonl").exists() else []
built = pytest.mark.skipif(not PASSAGES, reason="run build_passages.py first")
RAW_FILES: dict[str, str] = {}


def raw_file(name: str) -> str:
    if name not in RAW_FILES:
        RAW_FILES[name] = (RAW / name).read_text(encoding="utf-8")
    return RAW_FILES[name]


SECTIONS: dict[tuple, str] = {}


def section_text(p: Passage) -> str:
    """The clean text of the section a passage was cut from, rebuilt from the raw source (once per section)."""
    key = (p.raw_file, p.raw_start, p.raw_end) if p.source_type == "book" else (p.raw_file, p.id.rsplit("-", 1)[0])
    if key not in SECTIONS:
        if p.source_type == "fatwa":
            SECTIONS[key] = html_to_text(raw_html(p))
        else:
            SECTIONS[key] = strip_markup(raw_file(p.raw_file)[p.raw_start : p.raw_end])
    return SECTIONS[key]


def by_section(passages: list[Passage] | None = None) -> dict[tuple, list[Passage]]:
    groups: dict[tuple, list[Passage]] = {}
    for p in PASSAGES if passages is None else passages:
        key = (p.raw_file, p.raw_start, p.raw_end) if p.source_type == "book" else p.id.rsplit("-", 1)[0]
        groups.setdefault(key, []).append(p)
    return groups


def test_strip_markup_removes_only_markup():
    raw = "# قال: الكلمةُ اسمٌ ms0001 وفعلٌ\n~~وحرفٌ PageV01P010 جاء لمعنى\n### | [باب]\n# فصلٌ"
    assert strip_markup(raw) == "قال: الكلمةُ اسمٌ وفعلٌ وحرفٌ جاء لمعنى\nفصلٌ"


def test_anchors_mark_where_pages_and_headings_start():
    text, pages, headings = clean_openiti("# أولُ الصفحة PageV01P010 ثانيها.\n### | [باب الماء]\n# فصلٌ")
    assert text == "أولُ الصفحة ثانيها.\nفصلٌ"
    assert pages == [(text.index("ثانيها"), 1, 10)]  # the marker ends page 10; the next text starts after it
    assert headings == [(text.index("فصلٌ"), "[باب الماء]")]


def test_span_markup_is_removed_and_the_rule_starts_a_paragraph():
    raw = '# <span class="matn">قال المصنفُ\n# </span><span class="matn-hr"> </span>\n# (قوله) شرحٌ<span class="matn-hr"> </span>تتمةٌ\n### ||| (فرع) </span>\n# بعده'
    assert strip_markup(raw) == "قال المصنفُ\n(قوله) شرحٌ\nتتمةٌ\nبعده"
    assert [title for _, title in clean_openiti(raw)[2]] == ["(فرع)"]


def test_a_tag_broken_across_a_line_wrap_is_removed():
    raw = '# شرحٌ مسبب على سبب<span class\n~~="matn-hr">\xa0</span>\n~~تتمةٌ'
    assert strip_markup(raw) == "شرحٌ مسبب على سبب\nتتمةٌ"


def test_html_to_text_keeps_text_and_tashkeel():
    assert (
        html_to_text("<p><strong>س: ما الطَّهورُ؟</strong></p>ج:&nbsp;الماءُ<br>المطلق")
        == "س: ما الطَّهورُ؟\nج: الماءُ\nالمطلق"
    )


def test_html_to_text_drops_css_and_comments_only():
    html = "<p><style>p.MsoNormal {font-size:12pt}</style>الحمدُ لله&lt;!--\n p.Mso {margin:0} --&gt;وحده</p>"
    assert html_to_text(html) == "الحمدُ للهوحده"
    assert removed_html_comments(html) == ["<!--\n p.Mso {margin:0} -->"]


@built
def test_every_passage_is_an_exact_slice_of_its_section():
    for p in PASSAGES:
        assert section_text(p)[p.offset : p.offset + len(p.text)] == p.text, p.id


@built
def test_no_markup_tag_is_left_in_any_passage():
    for p in PASSAGES:
        assert not TAG.search(p.text), p.id


@built
def test_cleaning_removes_no_arabic_text():
    for (raw_name, start, end), _ in ((k, v) for k, v in by_section().items() if isinstance(k, tuple)):
        raw = raw_file(raw_name)[start:end]
        no_headings = "\n".join(line for line in raw.split("\n") if not line.startswith("### "))
        assert arabic_only(strip_markup(raw)) == arabic_only(no_headings), (raw_name, start)
    for p in PASSAGES:
        if p.source_type == "fatwa":
            assert not any(arabic_only(c) for c in removed_html_comments(raw_html(p))), p.id


@built
def test_passages_cover_each_section_with_only_whitespace_between():
    for key, group in by_section(PASSAGES + UNCITED).items():
        text = section_text(group[0])
        group.sort(key=lambda p: p.offset)
        pos = 0
        for p in group:
            assert not text[pos : p.offset].strip(), (key, p.id)
            pos = p.offset + len(p.text)
        assert not text[pos:].strip(), key


@built
def test_passages_end_at_a_sentence_or_are_flagged():
    for group in by_section().values():
        group.sort(key=lambda p: p.offset)
        for p in group[:-1]:  # the last passage of a section ends where the section ends
            text = section_text(p)
            at_break = (
                p.text[-1] in ends(p.colon_ends)
                or "\n" in text[p.offset + len(p.text) : p.offset + len(p.text) + 2]
                or len(p.text) in (p.breaks or [])  # a model sentence break (core/segmenter.py)
            )
            assert at_break or p.cut_mid_sentence, p.id
    assert sum(p.cut_mid_sentence for p in PASSAGES) <= len(PASSAGES) // 100  # the fallback stays rare


@built
def test_every_passage_has_a_citation():
    for p in PASSAGES:
        assert p.text and p.url and p.source and p.chapter and (p.book or p.source_type == "fatwa"), p.id
        if p.source_type == "book":
            assert p.volume > 0 and p.page_start > 0 and (p.volume, p.page_start) <= (p.volume_end, p.page_end), p.id
            assert p.id.startswith(f"{p.id.split('-')[0]}-{p.volume}.{p.page_start}-"), p.id


@built
def test_every_next_id_points_at_the_next_passage_of_the_same_section():
    if not any(p.section_id for p in PASSAGES):
        pytest.skip("rebuild needed: the built passages file has no section_id fields")
    by_id = {p.id: p for p in PASSAGES}
    for p in PASSAGES:
        if p.next_id is None:
            assert p.gap_after == "", p.id
            continue
        nxt = by_id.get(p.next_id)
        assert nxt is not None, p.id
        assert nxt.section_id == p.section_id, p.id
        assert nxt.offset == p.offset + len(p.text) + len(p.gap_after), p.id
