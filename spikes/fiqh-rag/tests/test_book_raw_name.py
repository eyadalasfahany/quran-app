"""A book's raw file is named by commit and version: a changed copy is never read from an older copy's file."""

from core.book import Book


def book(sha: str, version: str) -> Book:
    return Book("k", "عنوان تجريبي", "مؤلف تجريبي", "hanafi", "0200AH", sha, f"0189A/0189A.B/0189A.B.{version}", (), "")


def test_same_key_other_copy_or_commit_gets_another_file():
    first = book("a" * 40, "Shamela0001332-ara1")
    assert first.raw_name == "openiti/aaaaaaaaaa/0189A.B.Shamela0001332-ara1.txt"
    assert book("a" * 40, "JK011277-ara1").raw_name != first.raw_name
    assert book("b" * 40, "Shamela0001332-ara1").raw_name != first.raw_name
