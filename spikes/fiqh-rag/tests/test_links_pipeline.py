"""The GitHub link rebuild's own pieces (fiqh-links.yml): the Qdrant export line and the store gate. No network, no API."""

import json
import sqlite3
from dataclasses import asdict

from compare_link_stores import main as compare
from core.passage import Passage
from export_qdrant_passages import passage_line


def test_export_line_is_the_passage_without_qdrant_fields():
    p = Passage("b-1.2-1", "book", "hanafi", "OpenITI", "ك", "م", "باب", "ع", "نص «كما هو»", "raw.txt", volume=1, page_start=2)
    line = passage_line({**asdict(p), "row": 7, "has_dalil_sign": True})
    assert Passage(**json.loads(line)) == p


def store(path, rows):
    db = sqlite3.connect(path)
    db.execute("CREATE TABLE passage_links (passage_id TEXT PRIMARY KEY, n INTEGER NOT NULL, h TEXT NOT NULL, links TEXT NOT NULL)")
    db.executemany("INSERT INTO passage_links VALUES (?, ?, ?, ?)", rows)
    db.commit()
    db.close()


def test_gate_allows_new_rows_and_refuses_a_changed_or_lost_one(tmp_path):
    old, new, bad = tmp_path / "old.sqlite", tmp_path / "new.sqlite", tmp_path / "bad.sqlite"
    store(old, [("a", 1, "h1", "[1]"), ("b", 1, "h2", "[2]")])
    store(new, [("a", 1, "h1", "[1]"), ("b", 1, "h2", "[2]"), ("c", 1, "h3", "[3]")])
    store(bad, [("a", 1, "h1", "[9]"), ("c", 1, "h3", "[3]")])
    assert compare(str(old), str(new)) == 0
    assert compare(str(old), str(bad)) == 1


def test_a_key_problem_is_never_a_refused_text():
    from core.cached_embeddings import _is_refusal

    assert _is_refusal(Exception("[422] input rejected by content safety"))
    assert not _is_refusal(Exception("[401] Unauthorized"))
    assert not _is_refusal(Exception("[403] Forbidden"))
    assert not _is_refusal(Exception("[429] Too Many Requests"))


def test_a_degraded_model_is_an_outage_not_a_refused_text():
    from core.cached_embeddings import _is_refusal
    from core.retry import is_transient

    error = Exception("[400] Bad Request Function id 'x': DEGRADED function cannot be invoked")
    assert is_transient(error) and not _is_refusal(error)
