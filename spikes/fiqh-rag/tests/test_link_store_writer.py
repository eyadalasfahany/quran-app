"""LinkStoreWriter: one row per passage with links; n and h of the passage; links sorted, non-overlapping, inside the text;
the JSON keys of plan §4.3; a rebuild replaces the file."""

import json
import sqlite3

import pytest

from core.link_store_writer import LinkStoreWriter, check_links, link_row
from core.passage_hash import PassageHash
from tests.link_fixtures import A, ayah, hadith, passage

TEXT = " ".join(A) + " ـ نص تجريبي " + " ".join(A[:2])


def rows(path):
    with sqlite3.connect(path) as db:
        return db.execute("SELECT passage_id, n, h, links FROM passage_links ORDER BY passage_id").fetchall()


def test_a_passage_with_links_is_one_row_with_its_length_hash_and_json_links(tmp_path):
    p = passage("p-1", TEXT)
    links = [ayah(0, 30), hadith(40, 50, collection="muslim", number="7 (2)")]
    path = tmp_path / "store.sqlite"
    writer = LinkStoreWriter(path)
    assert writer.add(p, links) is True
    writer.close()
    ((pid, n, h, text),) = rows(path)
    assert (pid, n, h) == ("p-1", len(TEXT), PassageHash.of(TEXT))
    assert json.loads(text) == [
        {"kind": "ayah", "start": 0, "end": 30, "verse_key": "1:1"},
        {"kind": "hadith", "start": 40, "end": 50, "collection": "muslim", "hadith_number": "7 (2)"},
    ]


def test_a_passage_without_links_has_no_row(tmp_path):
    path = tmp_path / "store.sqlite"
    writer = LinkStoreWriter(path)
    assert writer.add(passage("p-1", TEXT), []) is False
    writer.close()
    assert rows(path) == []


def test_a_rebuild_replaces_the_file(tmp_path):
    path = tmp_path / "store.sqlite"
    first = LinkStoreWriter(path)
    first.add(passage("old", TEXT), [ayah(0, 10)])
    first.close()
    second = LinkStoreWriter(path)
    second.add(passage("new", TEXT), [ayah(0, 10)])
    second.close()
    assert [r[0] for r in rows(path)] == ["new"]


def test_a_link_out_of_order_or_outside_the_text_is_refused(tmp_path):
    writer = LinkStoreWriter(tmp_path / "store.sqlite")
    with pytest.raises(ValueError):
        writer.add(passage("p-1", TEXT), [ayah(10, 20), ayah(5, 8)])
    with pytest.raises(ValueError):
        writer.add(passage("p-2", TEXT), [ayah(0, len(TEXT) + 1)])
    writer.close()


def test_an_overlap_is_refused():
    with pytest.raises(ValueError):
        check_links([ayah(0, 10), ayah(9, 12)], 100)


def test_the_link_dicts_keep_the_plan_key_order():
    assert list(link_row(ayah(1, 2))) == ["kind", "start", "end", "verse_key"]
    assert list(link_row(hadith(1, 2))) == ["kind", "start", "end", "collection", "hadith_number"]
