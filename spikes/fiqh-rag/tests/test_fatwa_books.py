"""Fatwa books (5 Dec 2026): the Book's source_type, its pass-through to the Section, and the FATWA_BOOKS list. No network:
the loader's download is replaced by a tiny local file."""

import re

from core import openiti_loader
from core.book import Book
from core.library_books import FATWA_BOOKS, LIBRARY
from core.openiti_loader import OpenITILoader

SHA = "6d71d2af1be5a49f1db3b52cdda15ea11da569de"
RAW = """######OpenITI#
#META#Header#End#
### | كتاب تجريبي
PageV01P001 نص تجريبي ١ — ليس حكمًا
PageV01P002 نص تجريبي ٢ — ليس حكمًا
"""


def test_a_book_is_a_book_unless_it_says_otherwise():
    plain = Book("k", "عنوان تجريبي", "مؤلف تجريبي", "hanafi", "0200AH", "a" * 40, "0189A/0189A.B/0189A.B.x", (), "")
    fatwa = Book("k", "عنوان تجريبي", "مؤلف تجريبي", "none", "1425AH", "a" * 40, "x/y/z", (), "", "fatwa")
    assert plain.source_type == "book"
    assert fatwa.source_type == "fatwa"


def test_the_loader_passes_the_source_type_to_its_sections(tmp_path, monkeypatch):
    raw = tmp_path / "fatwa.txt"
    raw.write_text(RAW, encoding="utf-8")
    monkeypatch.setattr(openiti_loader, "download", lambda url, name: raw)
    fatwa = Book("binbaz_test", "عنوان تجريبي", "مؤلف تجريبي", "none", "1425AH", SHA, "x/y/z", (), "", "fatwa")
    sections = OpenITILoader(fatwa).sections()
    assert sections and all(s.source_type == "fatwa" and s.madhhab == "none" for s in sections)


def test_the_loader_still_marks_a_madhhab_book_as_a_book(tmp_path, monkeypatch):
    raw = tmp_path / "book.txt"
    raw.write_text(RAW, encoding="utf-8")
    monkeypatch.setattr(openiti_loader, "download", lambda url, name: raw)
    book = Book("k", "عنوان تجريبي", "مؤلف تجريبي", "hanafi", "0200AH", SHA, "x/y/z", (), "")
    assert all(s.source_type == "book" for s in OpenITILoader(book).sections())


def test_fatwa_books_are_four_pinned_fatwa_books_apart_from_the_madhhab_library():
    assert len(FATWA_BOOKS) == 4
    keys = [b.key for b in FATWA_BOOKS]
    assert len(set(keys)) == len(keys)
    assert not {b.key for b in FATWA_BOOKS} & {b.key for b in LIBRARY}
    assert all("-" not in k for k in keys)
    assert all(b.madhhab == "none" and b.source_type == "fatwa" for b in FATWA_BOOKS)
    assert all(re.fullmatch(r"[0-9a-f]{40}", b.sha) for b in FATWA_BOOKS)
    assert all(b.chapters == () and b.stop == "" for b in FATWA_BOOKS)
    assert {b.author for b in FATWA_BOOKS} == {"عبد العزيز بن باز", "محمد بن صالح العثيمين"}


def test_ibn_uthaymeens_nur_ala_darb_is_left_out():
    uthaymeen = [b for b in FATWA_BOOKS if b.author == "محمد بن صالح العثيمين"]
    assert uthaymeen and not any("NurCalaDarb" in b.path or "نور على الدرب" in b.title for b in uthaymeen)
