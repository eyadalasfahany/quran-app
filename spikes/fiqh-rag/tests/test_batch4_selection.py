"""Batch 4 (5 Dec 2026): the selector's flags (--per-madhhab all, --no-death-limit, --delete-unchosen), the death-year
rule switched off alone, BATCH4 read like BATCH3, and the build order that keeps the fatwa rows in place. No network:
the fake metadata rows are placeholders, and the downloads are not run."""

import argparse
import importlib
import json

import pytest

from core import library_books
from core.library_books import BATCH1, BATCH2, BATCH3, BATCH4, FATWA_BOOKS, LIBRARY, build_order, load_batch
from core.openiti_catalogue import candidates

select_library_batch = importlib.import_module("select_library_batch")


def row(
    book, version, tags="Shamela@فقه حنفي", date="0500", ocr="False", title="كتاب تجريبي ١", author="مؤلف تجريبي ١"
):
    return {
        "versionUri": f"{book}.{version}",
        "book": book,
        "date": date,
        "uncorrected_OCR": ocr,
        "title_ar": title,
        "author_ar": author,
        "tags": tags,
        "url": f"https://raw.githubusercontent.com/OpenITI/0500AH/master/data/{book}/{book}.{version}",
    }


# --- --per-madhhab -------------------------------------------------------------------------------------------------


def test_per_madhhab_all_means_no_cap():
    assert select_library_batch.per_madhhab_arg("all") is None


def test_per_madhhab_number_is_unchanged():
    assert select_library_batch.per_madhhab_arg("25") == 25
    assert select_library_batch.per_madhhab_arg("1") == 1


@pytest.mark.parametrize("value", ["0", "-3", "", "many", "2.5", "ALL"])
def test_per_madhhab_rejects_anything_else(value):
    with pytest.raises(argparse.ArgumentTypeError):
        select_library_batch.per_madhhab_arg(value)


# --- --no-death-limit: the death-year rule alone --------------------------------------------------------------------


def test_a_book_whose_author_died_in_1420_is_dropped_by_default_and_kept_without_the_limit():
    rows = [row("1400Modern.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="1420")]
    by_madhhab, left_out = candidates(rows, have=set())
    assert by_madhhab["hanafi"] == []
    assert left_out == [{"book": "1400Modern.Kitab", "title": "كتاب تجريبي ١", "reason": "died after 1349 AH"}]

    by_madhhab, left_out = candidates(rows, have=set(), death_limit=False)
    assert [c.book for c in by_madhhab["hanafi"]] == ["1400Modern.Kitab"]
    assert by_madhhab["hanafi"][0].death == 1420
    assert left_out == []


def test_without_the_limit_a_usul_book_is_still_dropped():
    rows = [row("0500A.Usul", "Shamela0001-ara1", tags="Shamela@فقه حنفي :: Shamela@أصول الفقه", date="1420")]
    by_madhhab, left_out = candidates(rows, have=set(), death_limit=False)
    assert by_madhhab["hanafi"] == []
    assert left_out[0]["reason"] == "usul"


def test_without_the_limit_a_shia_marked_book_is_still_dropped():
    rows = [row("0500A.Shii", "Shamela0001-ara1", tags="GAL@shia :: Shamela@فقه حنفي", date="1420")]
    by_madhhab, left_out = candidates(rows, have=set(), death_limit=False)
    assert by_madhhab["hanafi"] == []
    assert left_out[0]["reason"] == "non-sunni"


def test_without_the_limit_a_book_already_in_the_library_is_still_left_out():
    rows = [row("0500A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="1420")]
    by_madhhab, left_out = candidates(rows, have={"0500A.Kitab"}, death_limit=False)
    assert by_madhhab["hanafi"] == []
    assert left_out[0]["reason"] == "already in library"


def test_without_the_limit_a_book_with_only_uncorrected_copies_is_still_left_out():
    rows = [row("0500A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="1420", ocr="True")]
    by_madhhab, left_out = candidates(rows, have=set(), death_limit=False)
    assert by_madhhab["hanafi"] == []
    assert left_out[0]["reason"] == "no usable copy (Shia or uncorrected only)"


def test_a_book_whose_author_died_in_1349_is_kept_by_default():
    rows = [row("0500A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="1349")]
    by_madhhab, _ = candidates(rows, have=set())
    assert [c.book for c in by_madhhab["hanafi"]] == ["0500A.Kitab"]


# --- --delete-unchosen -----------------------------------------------------------------------------------------------


def test_delete_unchosen_removes_only_the_copies_not_chosen(tmp_path, monkeypatch):
    monkeypatch.setattr(select_library_batch, "ROOT", tmp_path)
    sha = "a" * 40
    chosen = row("0500A.Kitab", "Shamela0001-ara1")
    other = row("0500A.Kitab", "Shamela0002-ara1")
    folder = tmp_path / "data" / "raw" / "candidates" / sha[:10]
    folder.mkdir(parents=True)
    for r in (chosen, other):
        (folder / f"{r['versionUri']}.txt").write_text("نص تجريبي — ملف اختبار", encoding="utf-8")
    shas = {"0500AH": sha}
    cand = select_library_batch.Candidate("0500A.Kitab", "hanafi", 500, "t", "a", [chosen, other])

    assert select_library_batch.delete_unchosen(cand, {"row": chosen}, shas) == 1
    assert (folder / f"{chosen['versionUri']}.txt").exists()
    assert not (folder / f"{other['versionUri']}.txt").exists()


def test_delete_unchosen_is_a_no_op_for_files_not_downloaded(tmp_path, monkeypatch):
    monkeypatch.setattr(select_library_batch, "ROOT", tmp_path)
    chosen = row("0500A.Kitab", "Shamela0001-ara1")
    other = row("0500A.Kitab", "Shamela0002-ara1")
    cand = select_library_batch.Candidate("0500A.Kitab", "hanafi", 500, "t", "a", [chosen, other])
    assert select_library_batch.delete_unchosen(cand, {"row": chosen}, {"0500AH": "b" * 40}) == 0


# --- BATCH4 read like BATCH3 --------------------------------------------------------------------------------------


def test_a_missing_batch_file_gives_no_books(tmp_path):
    assert load_batch(tmp_path / "library_batch4.json") == ()


def test_a_batch_file_gives_its_books_with_no_cards_or_passages(tmp_path):
    path = tmp_path / "library_batch4.json"
    path.write_text(
        json.dumps(
            [
                {
                    "key": "tajribi",
                    "title": "كتاب تجريبي ١",
                    "author": "مؤلف تجريبي ١",
                    "madhhab": "hanafi",
                    "repo": "0500AH",
                    "sha": "c" * 40,
                    "path": "0500A/0500A.Kitab/0500A.Kitab.Shamela0001-ara1",
                }
            ],
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    [book] = load_batch(path)
    assert (book.key, book.madhhab, book.repo, book.chapters, book.stop) == ("tajribi", "hanafi", "0500AH", (), "")


def test_batch4_is_read_from_its_own_file_like_batch3():
    assert BATCH4 == load_batch(library_books.BATCH4_FILE)
    assert library_books.BATCH4_FILE.name == "library_batch4.json"


# --- build order and LIBRARY ------------------------------------------------------------------------------------


def test_the_fatwa_rows_come_before_batch4_in_the_build_order():
    before, after = build_order()
    assert before == BATCH1 + BATCH2 + BATCH3
    assert after[: len(FATWA_BOOKS)] == FATWA_BOOKS
    assert after[len(FATWA_BOOKS) :] == library_books.APPENDED_BOOKS
    assert library_books.APPENDED_BATCHES[0] == BATCH4


def test_library_is_every_madhhab_book_with_batch4_last():
    assert LIBRARY == BATCH1 + BATCH2 + BATCH3 + library_books.APPENDED_BOOKS
    assert not {b.key for b in FATWA_BOOKS} & {b.key for b in LIBRARY}


def test_a_later_batch_file_is_appended_in_batch_order_with_no_code_change(tmp_path, monkeypatch):
    monkeypatch.setattr(library_books, "ROOT", tmp_path)
    for name in ("library_batch10.json", "library_batch5.json", "library_batch4.json", "library_batch3.json"):
        (tmp_path / name).write_text("[]", encoding="utf-8")
    (tmp_path / "library_batch6.json.bak").write_text("[]", encoding="utf-8")
    assert [p.name for p in library_books._later_batch_files()] == ["library_batch5.json", "library_batch10.json"]
