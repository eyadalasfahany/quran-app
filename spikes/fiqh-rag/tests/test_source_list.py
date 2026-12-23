"""The source sheet's list (ADR 0114): books per madhhab, muftis for the fatwas, from the index; GET /sources.

Placeholder names only. No network."""

import json
import threading

from qdrant_client import QdrantClient

import serve
from core.fiqh_http_server import FiqhHttpServer
from core.hybrid_search import HybridSearch
from core.passage import Passage
from core.qdrant_loader import QdrantLoader
from core.qdrant_search import QdrantHybridSearch
from core.question_runner import QuestionRunner
from core.source_list import SourceList
from tests.test_qdrant_search import FakeEmbedder, make, unit
from tests.test_serve import KEY, FakeGraph, call


def passage(pid: str, madhhab: str, book: str, author: str, fatwa: bool = False) -> Passage:
    return Passage(
        id=pid, source_type="fatwa" if fatwa else "book", madhhab="none" if fatwa else madhhab, source="مصدر",
        book=book, author=author, chapter="باب", title="", text="نص تجريبي", raw_file="x",
    )  # fmt: skip


LIBRARY = [
    passage("1", "hanafi", "كتاب ب", "مؤلف أ"),
    passage("2", "hanafi", "كتاب أ", "مؤلف أ"),
    passage("3", "hanafi", "كتاب ب", "مؤلف أ"),
    passage("4", "maliki", "كتاب ج", "مؤلف ب"),
    passage("5", "", "", "مفتٍ ب", fatwa=True),
    passage("6", "", "مجموع فتاوى", "مفتٍ أ", fatwa=True),
]


def local() -> HybridSearch:
    search = HybridSearch.__new__(HybridSearch)
    search.passages = LIBRARY
    return search


def test_lists_books_per_madhhab_and_muftis_for_fatwas_sorted_and_distinct():
    listed = SourceList(local().names).to_json()
    assert listed == {
        "branches": [
            {"branch": "hanafi", "books": ["كتاب أ", "كتاب ب"]},
            {"branch": "maliki", "books": ["كتاب ج"]},
            {"branch": "shafii", "books": []},
            {"branch": "hanbali", "books": []},
            {"branch": "fatwas", "authors": ["مفتٍ أ", "مفتٍ ب"]},
        ]
    }


def test_blank_names_are_left_out():
    listed = SourceList(lambda field, labels: ["", "  ", "كتاب"]).to_json()
    assert listed["branches"][0]["books"] == ["كتاب"]


def test_qdrant_names_come_from_a_facet_on_the_label_filter():
    client = QdrantClient(":memory:")
    loader = QdrantLoader(client, "lib", 4)
    loader.create()
    rows = [
        (0, unit(0), make(0, "hanafi")),
        (1, unit(1), {**make(1, "hanafi"), "book": "كتاب آخر"}),
        (2, unit(2), {**make(2, "maliki"), "book": "كتاب مالكي"}),
    ]
    loader.upload(rows)
    search = QdrantHybridSearch(client, "lib", embedder=FakeEmbedder())
    assert search.names("book", {"madhhab": "hanafi"}) == sorted(["كتاب", "كتاب آخر"])
    assert search.names("book", {"madhhab": "maliki"}) == ["كتاب مالكي"]
    assert search.names("author", {"source_type": "fatwa"}) == []


def serving_with(sources):
    runner = QuestionRunner(FakeGraph([]), report=lambda line: None)
    server = FiqhHttpServer(("127.0.0.1", 0), runner, KEY, passages=1, sources=sources)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def test_get_sources_returns_the_list_and_needs_the_key():
    listed = SourceList(local().names).to_json()
    server = serving_with(listed)
    try:
        status, text = call(server, "GET", "/sources")
        assert status == 200
        assert json.loads(text) == listed
        assert call(server, "GET", "/sources", key="wrong")[0] == 401
        assert call(server, "GET", "/sources", key=None)[0] == 401
    finally:
        server.shutdown()
        server.server_close()


def test_get_sources_is_503_when_the_list_could_not_be_read():
    server = serving_with(None)
    try:
        status, text = call(server, "GET", "/sources")
    finally:
        server.shutdown()
        server.server_close()
    assert status == 503
    assert '"unavailable"' in text


def test_a_failing_index_gives_no_list_and_no_failed_start(capsys):
    class Broken:
        def names(self, field, labels):
            raise ConnectionError("secret detail")

    assert serve.source_list(Broken()) is None
    out = capsys.readouterr().out
    assert "ConnectionError" in out and "secret detail" not in out
