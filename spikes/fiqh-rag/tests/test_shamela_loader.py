"""The Shamela adapter on a tiny placeholder book written in tmp_path: checksums, refusals, markup removal, page and
heading anchors, كتاب cuts, exact slices and citations. No network, no model, no API."""

import hashlib
import json
import re
import unicodedata
from pathlib import Path

import pytest

from core.chunker import Chunker
from core.markup import shamela_text
from core.shamela_loader import ShamelaLoader
from core.shamela_refused import ShamelaRefused

TITLE, AUTHOR = "كتاب تجريبي", "مؤلف تجريبي"

# Placeholder text only («نص تجريبي»): four pages over two volumes, a title span, a nested title, an entity, an
# <hr><s0> pair, a footnote, a page with no printed number, and a preface before the first كتاب.
PAGES = [
    {
        "page_id": 1,
        "shamela_page_id": 11,
        "part": "1",
        "page_num": 5,
        "sequence_num": 1,
        "footnotes": "(¬١) حاشية تجريبية لا تدخل النص",
        "body": "مُقَدِّمَةٌ تَجْرِيبِيَّةٌ.\r<span data-type='title' id=toc-1>كتاب أول</span>\rنَصٌ أَوَّلُ، «قَوْلٌ».\r",
    },
    {
        "page_id": 2,
        "shamela_page_id": 12,
        "part": "1",
        "page_num": 6,
        "sequence_num": 2,
        "footnotes": None,
        "body": "نَصٌ ثانٍ&amp;تَجْرِيبِيٌّ؛ <span data-type='title' id=toc-2>فَصْلٌ ثَانٍ</span>\rنَصٌ ثالِثٌ.",
    },
    {
        "page_id": 3,
        "shamela_page_id": 13,
        "part": "2",
        "page_num": 1,
        "sequence_num": 3,
        "footnotes": None,
        "body": "<span data-type='title' id=toc-3>كتاب ثانٍ</span>\rنَصٌ رَابِعٌ.<hr><s0>\rنَصٌ خامِسٌ",
    },
    {"page_id": 4, "shamela_page_id": 14, "part": "2", "page_num": None, "sequence_num": 4, "footnotes": None, "body": "نَصٌ سادِسٌ."},
]
TOC = [
    {"title_id": 1, "page_id": 1, "parent_id": None, "shamela_title_id": 1, "title_text": "كتاب أول"},
    {"title_id": 2, "page_id": 2, "parent_id": 1, "shamela_title_id": 2, "title_text": "فَصْلٌ ثَانٍ"},
    {"title_id": 3, "page_id": 3, "parent_id": None, "shamela_title_id": 3, "title_text": "كتاب ثانٍ"},
]
NAMES = ("pages.jsonl", "toc.jsonl", "book_metadata.json")


def expected(body: str) -> str:
    """Placeholder rule for the fixture only: tags removed, «\\r» → «\\n», the one entity used decoded."""
    return re.sub(r"<[^>]*>", "", body).replace("\r", "\n").replace("&amp;", "&")


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_book(folder: Path, pages=PAGES, toc=TOC, hidden=False) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "pages.jsonl").write_text("".join(json.dumps(p, ensure_ascii=False) + "\n" for p in pages), "utf-8")
    (folder / "toc.jsonl").write_text("".join(json.dumps(t, ensure_ascii=False) + "\n" for t in toc), "utf-8")
    meta = {"title_ar": TITLE, "main_author_name_ar": AUTHOR, "is_hidden": hidden}
    (folder / "book_metadata.json").write_text(json.dumps(meta, ensure_ascii=False), "utf-8")
    files = [{"path": n, "sha256": sha(folder / n), "bytes": (folder / n).stat().st_size, "rows": 0} for n in NAMES]
    manifest = {
        "book_id": 1,
        "shamela_id": 1234,
        "title_ar": TITLE,
        "page_count": len(pages),
        "toc_count": len(toc),
        "files": files,
    }
    (folder / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), "utf-8")
    return folder


@pytest.fixture
def book(tmp_path) -> Path:
    return write_book(tmp_path / "1__تجريبي")


@pytest.fixture
def loader(book) -> ShamelaLoader:
    return ShamelaLoader(book, madhhab="hanafi", source_type="book")


def no_model(texts):  # the test book has no long unpunctuated stretch; the model must never be needed
    raise AssertionError("segmenter called")


def test_intact_book_loads_and_passes_the_checksum(loader):
    assert loader.text and loader.unplaced_titles == 0


def test_tampered_file_is_refused(book):
    (book / "pages.jsonl").write_text((book / "pages.jsonl").read_text("utf-8") + " ", "utf-8")
    with pytest.raises(ShamelaRefused) as err:
        ShamelaLoader(book, madhhab="hanafi", source_type="book")
    assert err.value.reason == "sha mismatch"


def test_hidden_book_is_refused(tmp_path):
    with pytest.raises(ShamelaRefused) as err:
        ShamelaLoader(write_book(tmp_path / "h", hidden=True), madhhab="hanafi", source_type="book")
    assert err.value.reason == "hidden"


def test_book_with_no_pages_is_refused(tmp_path):
    with pytest.raises(ShamelaRefused) as err:
        ShamelaLoader(write_book(tmp_path / "e", pages=[]), madhhab="hanafi", source_type="book")
    assert err.value.reason == "no pages"


def test_clean_text_is_the_bodies_with_only_markup_removed(loader):
    raw = "\n".join(expected(p["body"]) for p in PAGES)
    assert loader.text == raw
    assert shamela_text(PAGES[2]["body"]) == expected(PAGES[2]["body"])
    for group in ("L", "M", "P"):  # letters, marks (tashkeel), punctuation: none added or lost
        counts = [sum(unicodedata.category(c)[0] == group for c in t) for t in (loader.text, raw)]
        assert counts[0] == counts[1]


def test_footnotes_are_not_in_the_text(loader):
    assert "حاشية" not in loader.text
    assert all("(¬١)" not in s.text for s in loader.sections())


def test_page_anchors_give_volume_and_page_for_each_page(loader):
    sections = loader.sections()
    s1 = next(s for s in sections if s.chapter == "كتاب أول")
    at = lambda phrase: Chunker._page_at(s1, s1.text.index(phrase))
    assert at("نَصٌ أَوَّلُ") == (1, 5)
    assert at("نَصٌ ثانٍ&") == (1, 6)
    assert at("نَصٌ ثالِثٌ") == (1, 6)
    joiner = s1.text.index("نَصٌ ثانٍ&") - 1  # the newline that joins two pages belongs to the page before it
    assert Chunker._page_at(s1, joiner) == (1, 5)
    s2 = next(s for s in sections if s.chapter == "كتاب ثانٍ")
    assert Chunker._page_at(s2, s2.text.index("نَصٌ رَابِعٌ")) == (2, 1)
    assert Chunker._page_at(s2, s2.text.index("نَصٌ سادِسٌ")) == (2, 1)  # no printed number: the previous page's
    assert s2.pages[-1][0] == len(s2.text)  # the last page is closed at the section's end


def test_sections_are_cut_at_top_level_kitab_headings(loader):
    sections = loader.sections()
    assert [s.chapter for s in sections] == ["مقدمة", "كتاب أول", "كتاب ثانٍ"]
    assert sections[0].text == "مُقَدِّمَةٌ تَجْرِيبِيَّةٌ."  # the title span, not the page start, is the cut
    assert sections[1].text == "كتاب أول\nنَصٌ أَوَّلُ، «قَوْلٌ».\n\nنَصٌ ثانٍ&تَجْرِيبِيٌّ؛ فَصْلٌ ثَانٍ\nنَصٌ ثالِثٌ."
    assert sections[2].text == "كتاب ثانٍ\nنَصٌ رَابِعٌ.\nنَصٌ خامِسٌ\nنَصٌ سادِسٌ."
    assert all(s.key == "sh1234" and s.source == "Shamela" and s.book == TITLE for s in sections)
    assert all(s.author == AUTHOR and s.url == "https://shamela.ws/book/1234" for s in sections)


def test_nested_heading_stays_inside_its_kitab(loader):
    s1 = next(s for s in loader.sections() if s.chapter == "كتاب أول")
    assert (s1.text.index("فَصْلٌ ثَانٍ"), "فَصْلٌ ثَانٍ") in s1.headings
    assert ("كتاب أول" in [t for _, t in s1.headings]) and all(0 <= pos < len(s1.text) for pos, _ in s1.headings)


def test_a_book_with_no_kitab_heading_is_one_section(tmp_path):
    toc = [dict(TOC[1], parent_id=None, title_text="فَصْلٌ ثَانٍ")]
    loader = ShamelaLoader(write_book(tmp_path / "n", toc=toc), madhhab="hanafi", source_type="book")
    (section,) = loader.sections()
    assert section.chapter == TITLE and section.text == loader.text


def test_part_that_is_not_a_positive_integer_is_volume_one(tmp_path):
    pages = [dict(PAGES[3], part="", page_num=3, sequence_num=1, body="نَصٌ تَجْرِيبِيٌّ.")]
    loader = ShamelaLoader(write_book(tmp_path / "v", pages=pages, toc=[]), madhhab="hanafi", source_type="book")
    assert loader.page_spans[0][2:] == (1, 3)


def test_passages_are_exact_slices_with_citations_and_ids(loader):
    chunker = Chunker(segmenter=no_model)
    passages = loader.passages(chunker)
    sections = {f"{s.key}@{s.raw_start}": s for s in loader.sections()}
    assert passages and len({p.id for p in passages}) == len(passages)
    for p in passages:
        s = sections[p.section_id]
        assert s.text[p.offset : p.offset + len(p.text)] == p.text, p.id
        assert p.id.startswith("sh1234-") and p.url.startswith("https://shamela.ws/book/1234")
        assert p.citation.startswith(f"{TITLE} {p.volume}/{p.page_start}"), p.citation
        assert (p.volume, p.page_start) == Chunker._page_at(s, p.offset)
