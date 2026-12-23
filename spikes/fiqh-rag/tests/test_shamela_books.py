"""Which Shamela books join the library and how they are cited (core/shamela_books.py, the loader's page links and
Shamela-numbering mark). Placeholder books in tmp_path; no network, no model, no API."""

import json
from types import SimpleNamespace

from core.book import Book
from core.chunker import Chunker
from core.passage import Passage
from core.shamela_books import BATCH2, CATEGORIES, FATWA_BRANCH, printed_pages, shamela_books
from core.shamela_loader import ShamelaLoader
from tests.test_shamela_loader import PAGES, write_book

HANAFI, FATWAS = "14__الفقه-الحنفي", "22__الفتاوى"
PRINTED = "عدد الأجزاء: ٢[ترقيم الكتاب موافق للمطبوع]"


def shelf(tmp_path, category, sid, author_id, author, card):
    folder = write_book(tmp_path / category / f"{sid}__كتاب")
    manifest = json.loads((folder / "manifest.json").read_text("utf-8"))
    (folder / "manifest.json").write_text(json.dumps({**manifest, "shamela_id": sid}, ensure_ascii=False), "utf-8")
    meta = json.loads((folder / "book_metadata.json").read_text("utf-8"))
    meta |= {"main_author_id": author_id, "main_author_name_ar": author, "betaka_text": card}
    (folder / "book_metadata.json").write_text(json.dumps(meta, ensure_ascii=False), "utf-8")
    return folder  # metadata changed after write_book: rehash() before reading


def rehash(folder):
    import hashlib

    manifest = json.loads((folder / "manifest.json").read_text("utf-8"))
    for f in manifest["files"]:
        f["sha256"] = hashlib.sha256((folder / f["path"]).read_bytes()).hexdigest()
    (folder / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), "utf-8")


def library_book(author, sid):
    return Book("k", "t", author, "hanafi", "r", "s", f"x/y.Shamela{sid:07d}-ara1", (), "")


def make_tree(tmp_path):
    for category in CATEGORIES:
        (tmp_path / category).mkdir(parents=True, exist_ok=True)
    shelf(tmp_path, HANAFI, 5, 67, "ابن باز", PRINTED)  # already in the library as an OpenITI copy
    shelf(tmp_path, HANAFI, 7, 99, "مؤلف آخر", "[الكتاب مرقم آليا]")
    shelf(tmp_path, FATWAS, 9, 67, "ابن باز", PRINTED)
    shelf(tmp_path, FATWAS, 3, 67, "ابن باز", "")
    for folder in tmp_path.glob("*/*"):
        rehash(folder)


def test_selection_order_branch_author_and_numbering(tmp_path):
    make_tree(tmp_path)
    books = shamela_books(tmp_path, (library_book("عبد العزيز بن باز", 5),))
    assert [b.shamela_id for b in books] == [7, 3, 9]  # print 5 left out; category order, then id
    by_id = {b.shamela_id: b for b in books}
    assert (by_id[7].madhhab, by_id[7].source_type) == ("hanafi", "book")
    assert (by_id[9].madhhab, by_id[9].source_type) == ("none", "fatwa")
    assert by_id[9].author == "عبد العزيز بن باز"  # the library's name for author id 67
    assert by_id[7].author == "مؤلف آخر"  # no library print of this author: Shamela's name
    assert by_id[7].shamela_pages and by_id[3].shamela_pages and not by_id[9].shamela_pages


def test_developer_books_go_to_the_fatwas_branch(tmp_path):
    make_tree(tmp_path)
    sid = next(iter(FATWA_BRANCH))
    rehash(shelf(tmp_path, "17__الفقه-الحنبلي", sid, 57, "ابن عثيمين", PRINTED))
    book = next(b for b in shamela_books(tmp_path, ()) if b.shamela_id == sid)
    assert (book.madhhab, book.source_type) == ("none", "fatwa")


def test_printed_note():
    assert printed_pages(PRINTED)
    assert printed_pages("[ترقيم الكتاب موافق للأصل]")
    assert not printed_pages("[الكتاب مرقم آليا]")
    assert not printed_pages("[كتاب إلكتروني بترقيم الشاملة]")
    assert not printed_pages("")


def no_model(texts):
    raise AssertionError("segmenter called")


def test_each_passage_links_to_its_own_shamela_page(tmp_path):
    folder = write_book(tmp_path / "1__ك")
    loader = ShamelaLoader(folder, "hanafi", "book", author="اسم المكتبة", shamela_pages=True)
    passages = loader.passages(Chunker(segmenter=SimpleNamespace(breaks=no_model)))
    assert passages
    starts = [s for s, *_ in loader.page_spans]
    for p in passages:
        position = p.raw_start + p.offset
        page = max(i for i, s in enumerate(starts) if s <= position)
        assert p.url == f"https://shamela.ws/book/1234/{PAGES[page]['shamela_page_id']}"
        assert p.page_numbering == "shamela" and p.author == "اسم المكتبة"
        assert p.citation.endswith("(ترقيم الشاملة)")


def test_printed_book_has_no_mark():
    p = Passage("i", "book", "hanafi", "Shamela", "كتاب", "م", "باب", "", "نص", "f", volume=2, page_start=30)
    assert p.citation == "كتاب 2/30" and p.page_numbering == ""


def test_unnumbered_pages_of_a_numbered_book_are_not_cited(tmp_path):
    pages = [dict(PAGES[0], part="المقدمة"), *PAGES[1:]]  # an editor's preface before volume 1
    loader = ShamelaLoader(write_book(tmp_path / "1__ك", pages=pages), "hanafi", "book")
    assert [v for *_, v, _ in loader.page_spans] == [0, 1, 2, 2]


def test_a_book_without_volume_numbers_is_volume_one(tmp_path):
    pages = [dict(p, part="") for p in PAGES]
    loader = ShamelaLoader(write_book(tmp_path / "1__ك", pages=pages), "hanafi", "book")
    assert {v for *_, v, _ in loader.page_spans} == {1}


def test_new_shariah_categories_come_after_the_first_five_and_go_to_the_fatwas_branch():
    names = list(CATEGORIES)
    assert names[:5] == ["14__الفقه-الحنفي", "15__الفقه-المالكي", "16__الفقه-الشافعي", "17__الفقه-الحنبلي", "22__الفتاوى"]
    assert all(CATEGORIES[c] == ("none", "fatwa") for c in names[5:]) and len(names) == 11


def test_a_new_category_book_joins_only_when_every_reader_says_sunni(tmp_path):
    make_tree(tmp_path)
    for sid in (11, 12, 13, 14):
        rehash(shelf(tmp_path, BATCH2[0], sid, 80 + sid, "مؤلف", PRINTED))
    yes, no = {"label": "sunni", "reason": ""}, {"label": "not_sunni", "reason": ""}
    labels = {"11": [yes, yes], "12": [yes, no], "13": [yes], "14": [yes, {"label": "unsure", "reason": ""}]}
    books = [b for b in shamela_books(tmp_path, (), labels) if b.folder.parent.name == BATCH2[0]]
    assert [(b.shamela_id, b.madhhab, b.source_type) for b in books] == [(11, "none", "fatwa")]
    assert not [b for b in shamela_books(tmp_path, (), {}) if b.folder.parent.name == BATCH2[0]]  # no labels: none join
