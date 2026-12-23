"""PassageLinks: the read-only store; the n/h guard per passage; no store, a missing row or a corrupt file gives []."""

import sqlite3

import pytest

from core.passage_links import PassageLinks
from tests.link_fixtures import A, ayah, hadith, passage, store_with

WORDS = " ".join(A)
TEXT = "كلام " + WORDS + " ختام"


def test_a_passage_gets_its_stored_links_in_the_payload_shape(tmp_path):
    path = store_with(tmp_path, [(passage("p-1", TEXT), [hadith(0, 4, number="1 (2)"), ayah(5, 5 + len(WORDS))])])
    store = PassageLinks(path)
    assert store.links_for(passage("p-1", TEXT)) == [
        {"kind": "hadith", "start": 0, "end": 4, "collection": "bukhari", "hadith_number": "1 (2)"},
        {"kind": "ayah", "start": 5, "end": 5 + len(WORDS), "verse_key": "1:1"},
    ]


def test_a_changed_text_gets_no_links_even_with_the_same_id(tmp_path):
    path = store_with(tmp_path, [(passage("p-1", TEXT), [ayah(5, 5 + len(WORDS))])])
    store = PassageLinks(path)
    assert store.links_for(passage("p-1", TEXT + " زيادة")) == []  # the length changed
    assert store.links_for(passage("p-1", TEXT.replace("كلام", "كلمة"))) == []  # same length, other text


def test_an_unknown_passage_has_no_links(tmp_path):
    path = store_with(tmp_path, [(passage("p-1", TEXT), [ayah(5, 10)])])
    assert PassageLinks(path).links_for(passage("p-9", TEXT)) == []


def test_no_store_gives_no_links_and_a_zero_count_without_raising(tmp_path):
    assert PassageLinks(None).links_for(passage("p-1", TEXT)) == []
    assert PassageLinks(tmp_path / "missing.sqlite").links_for(passage("p-1", TEXT)) == []
    assert PassageLinks(None).count() == 0


def test_a_file_that_is_not_a_store_gives_no_links_and_no_exception(tmp_path):
    path = tmp_path / "passage_links.sqlite"
    path.write_bytes(b"not a sqlite database at all" * 40)
    store = PassageLinks(path)
    assert store.links_for(passage("p-1", TEXT)) == []
    assert store.count() == 0


def test_the_count_is_the_number_of_link_entries(tmp_path):
    path = store_with(
        tmp_path,
        [
            (passage("p-1", TEXT), [ayah(0, 4), ayah(5, 9)]),
            (passage("p-2", TEXT), [hadith(0, 4)]),
        ],
    )
    assert PassageLinks(path).count() == 3


def test_the_store_is_opened_read_only(tmp_path):
    path = store_with(tmp_path, [(passage("p-1", TEXT), [ayah(0, 4)])])
    store = PassageLinks(path)
    with pytest.raises(sqlite3.OperationalError):
        store._db.execute("DELETE FROM passage_links")
