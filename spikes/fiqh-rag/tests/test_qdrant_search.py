"""Qdrant hybrid search on an in-memory collection: dense + BM25 sparse, filtered by madhhab, neighbours from payload.

Placeholder text only. A fake embedder: no network.
"""

import numpy as np
import pytest
from qdrant_client import QdrantClient

from core.passage import Passage
from core.qdrant_loader import QdrantLoader
from core.qdrant_search import QdrantHybridSearch
from core.qdrant_sparse import QdrantSparse

TEXT = "نَصٌّ تَجْرِيبِيٌّ — لَيْسَ حُكْمًا"


def unit(seed: int, dims: int = 4) -> np.ndarray:
    v = np.array([seed + 1.0, 2.0, seed * 0.5, 1.0][:dims], dtype=np.float32)
    return v / np.linalg.norm(v)


def make(i: int, madhhab: str = "hanafi", next_id: str | None = None, text: str | None = None) -> dict:
    body = text if text is not None else f"{TEXT} {i}"
    return {
        "id": f"p{i}",
        "source_type": "book",
        "madhhab": madhhab,
        "source": "مصدر تجريبي",
        "book": "كتاب",
        "author": "مؤلف تجريبي",
        "chapter": "باب",
        "title": "عنوان",
        "text": body,
        "raw_file": "",
        "raw_start": i,
        "raw_end": i + 10,
        "offset": 0,
        "volume": 1,
        "page_start": i + 1,
        "volume_end": 1,
        "page_end": i + 1,
        "url": "",
        "cut_mid_sentence": False,
        "colon_ends": False,
        "statement_mark": "",
        "breaks": None,
        "section_id": "s0",
        "next_id": next_id,
        "gap_after": " " if next_id else "",
    }


class FakeEmbedder:
    def embed_query(self, text: str) -> list[float]:
        return unit(0).tolist()


@pytest.fixture
def search():
    client = QdrantClient(":memory:")
    loader = QdrantLoader(client, "lib", 4)
    loader.create()
    rows = [
        (0, unit(0), make(0, "hanafi", next_id="p1")),
        (1, unit(1), make(1, "hanafi", next_id="p2")),
        (2, unit(2), make(2, "maliki")),
        (3, unit(3), make(3, "hanafi", text="وضوء من مس الذكر " + TEXT)),
    ]
    loader.upload(rows)
    return QdrantHybridSearch(client, "lib", embedder=FakeEmbedder())


def test_search_filters_by_madhhab(search):
    found = search.search("نص تجريبي", k=10, madhhab="hanafi")
    assert {p.id for p in found} <= {"p0", "p1", "p3"}
    assert all(p.madhhab == "hanafi" for p in found)
    assert all(p.text.startswith("نَصٌّ") or "وضوء" in p.text for p in found)


def test_search_groups_runs_one_embed_and_keeps_groups_apart(search):
    groups = search.search_groups("نص تجريبي", 5, {"hanafi": {"madhhab": "hanafi"}, "maliki": {"madhhab": "maliki"}})
    assert {p.madhhab for p in groups["hanafi"]} <= {"hanafi"}
    assert {p.madhhab for p in groups["maliki"]} <= {"maliki"}
    assert groups["maliki"][0].id == "p2"


def test_passage_count_and_text_byte_for_byte(search):
    assert search.passage_count == 4
    found = search.search("نص تجريبي", k=10, madhhab="maliki")
    assert found[0].text.encode("utf-8") == make(2, "maliki")["text"].encode("utf-8")


def test_neighbours_join_exact_text(search):
    p1 = Passage(**{k: v for k, v in make(1, "hanafi", next_id="p2").items()})
    joined, parts = search.neighbours.joined(p1)
    assert [part.id for part, _, _ in parts] == ["p0", "p1", "p2"]
    assert (
        joined.text
        == make(0, next_id="p1")["text"] + " " + make(1, next_id="p2")["text"] + " " + make(2, "maliki")["text"]
    )


def test_ensure_on_a_collection_that_already_has_sparse_is_idempotent(search):
    report = QdrantSparse(search.client, "lib").ensure()
    assert report == "already present"


def test_ensure_adds_sparse_to_a_dense_only_collection_and_backfill_writes_it():
    from qdrant_client import models as M

    client = QdrantClient(":memory:")
    client.create_collection("old", vectors_config={"dense": M.VectorParams(size=4, distance=M.Distance.COSINE)})
    client.upsert(
        "old",
        points=[M.PointStruct(id=0, vector={"dense": unit(0).tolist()}, payload=make(0))],
    )
    sparse = QdrantSparse(client, "old")
    assert "bm25" in sparse.ensure()
    assert sparse.backfill() == 1
    retrieved = client.retrieve("old", ids=[0], with_vectors=True)[0]
    assert "bm25" in retrieved.vector


def test_left_out_books_and_authors_are_filtered_in_qdrant(search):
    from core.source_selection import SourceSelection

    every = {p.id for p in search.search("نص تجريبي", k=10, madhhab="hanafi")}
    assert every == {"p0", "p1", "p3"}
    none = search.search(
        "نص تجريبي", k=10, exclude=SourceSelection(excluded_books=frozenset({"كتاب"})), madhhab="hanafi"
    )
    assert none == []
    by_author = SourceSelection(excluded_authors=frozenset({"مؤلف تجريبي"}))
    assert search.search_groups("نص تجريبي", 5, {"maliki": {"madhhab": "maliki"}}, by_author) == {"maliki": []}
    other = SourceSelection(excluded_books=frozenset({"كتاب آخر"}))
    assert {p.id for p in search.search("نص تجريبي", k=10, exclude=other, madhhab="hanafi")} == every


def test_several_queries_go_to_one_rrf_query_per_group_and_each_is_embedded(search):
    asked = []
    search.embedder.embed_query = lambda text: asked.append(text) or unit(0).tolist()
    sent = []
    real = search.client.query_points
    search.client.query_points = lambda *a, **kw: sent.append(kw) or real(*a, **kw)
    found = search.search_groups(["نص تجريبي", "وضوء"], 2, {"hanafi": {"madhhab": "hanafi"}})
    assert asked == ["نص تجريبي", "وضوء"] and len(sent) == 1
    assert len(sent[0]["prefetch"]) == 4  # a dense and a sparse list for each query, fused together
    assert all(p.madhhab == "hanafi" for p in found["hanafi"]) and len(found["hanafi"]) == 2
