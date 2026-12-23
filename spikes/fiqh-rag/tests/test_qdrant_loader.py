"""The Qdrant loader on an in-memory client, with tiny placeholder passages («نص تجريبي — ليس حكمًا»).

The in-memory client ignores on-disk, HNSW, optimizer and payload-index settings (it warns about the payload indexes).
Those settings are therefore tested by recording what the loader sends, not by reading them back.
"""

import json
from collections import Counter

import numpy as np
import pytest
from qdrant_client import QdrantClient
from qdrant_client import models as M
from qdrant_client.http.exceptions import ResponseHandlingException

import load_qdrant
from core import qdrant_loader
from core.qdrant_loader import DEFAULT_INDEXING_THRESHOLD, VECTOR, QdrantLoader
from core.vector_index import VectorIndex

TEXT = "نَصٌّ تَجْرِيبِيٌّ — لَيْسَ حُكْمًا «مِثَالٌ»"  # placeholder with diacritics and «» marks
DIMS = 4


def passage(i: int, source_type: str = "book", madhhab: str = "hanafi", text: str | None = None) -> dict:
    return {
        "id": f"p{i}",
        "source_type": source_type,
        "madhhab": madhhab,
        "source": "مصدر تجريبي",
        "book": f"كتاب {i}",
        "author": "مؤلف تجريبي",
        "chapter": "باب",
        "title": "عنوان",
        "text": TEXT if text is None else text,
        "raw_file": "",
        "raw_start": i,
        "raw_end": i + 10,
        "offset": 0,
        "volume": 1,
        "page_start": 2,
        "volume_end": 1,
        "page_end": 3,
        "url": "",
        "cut_mid_sentence": False,
        "colon_ends": False,
        "statement_mark": "",
        "breaks": [4, 9],
        "section_id": f"s{i}",
        "next_id": None,
        "gap_after": "",
    }


def unit(seed: int) -> np.ndarray:
    v = np.array([seed + 1.0, 2.0, seed * 0.5, 1.0], dtype=np.float32)
    return v / np.linalg.norm(v)


class Recording:
    """Wraps a client and records every call with its keyword arguments, then runs it."""

    def __init__(self, client):
        self.client = client
        self.calls: list[tuple[str, dict]] = []

    def __getattr__(self, name):
        attr = getattr(self.client, name)
        if not callable(attr):
            return attr

        def call(*args, **kwargs):
            self.calls.append((name, kwargs))
            return attr(*args, **kwargs)

        return call

    def named(self, name: str) -> list[dict]:
        return [kwargs for n, kwargs in self.calls if n == name]


@pytest.fixture
def client():
    return QdrantClient(":memory:")


@pytest.fixture
def loader(client):
    return QdrantLoader(client, "lib_1", DIMS)


def rows_for(n: int, **kwargs):
    return [(i, unit(i), passage(i, **kwargs)) for i in range(n)]


def test_create_makes_the_named_dense_vector_on_disk(loader, client):
    loader.create()
    params = client.get_collection("lib_1").config.params.vectors
    assert list(params) == [VECTOR]
    assert params[VECTOR].size == DIMS
    assert params[VECTOR].distance == M.Distance.COSINE
    assert params[VECTOR].on_disk is True


def test_create_sends_the_disk_and_indexing_settings_and_payload_indexes():
    client = QdrantClient(":memory:")
    spy = Recording(client)
    QdrantLoader(spy, "lib_1", DIMS).create()

    (create,) = spy.named("create_collection")
    assert create["hnsw_config"].on_disk is True
    assert create["on_disk_payload"] is True
    assert create["vectors_config"][VECTOR].on_disk is True
    assert create["optimizers_config"].indexing_threshold == 0
    assert create["optimizers_config"].max_segment_size <= 500_000  # kilobytes: about 500 MB at most

    assert create["sparse_vectors_config"]["bm25"].modifier == M.Modifier.IDF
    indexes = {kw["field_name"]: kw["field_schema"] for kw in spy.named("create_payload_index")}
    assert indexes == {
        "source_type": M.PayloadSchemaType.KEYWORD,
        "madhhab": M.PayloadSchemaType.KEYWORD,
        "book": M.PayloadSchemaType.KEYWORD,
        "author": M.PayloadSchemaType.KEYWORD,
        "has_dalil_sign": M.PayloadSchemaType.BOOL,
        "row": M.PayloadSchemaType.INTEGER,
        "id": M.PayloadSchemaType.KEYWORD,
        "next_id": M.PayloadSchemaType.KEYWORD,
    }


def test_create_refuses_an_existing_collection(loader):
    loader.create()
    with pytest.raises(RuntimeError, match="already exists"):
        QdrantLoader(loader.client, "lib_1", DIMS).create()


def test_upload_writes_points_with_payload_unchanged_and_row_set(loader, client):
    loader.create()
    written = loader.upload(rows_for(3))
    assert written == 3
    points = {p.id: p for p in client.retrieve("lib_1", ids=[0, 1, 2], with_payload=True)}
    for i in range(3):
        payload = points[i].payload
        assert payload["text"] == TEXT
        assert payload["text"].encode("utf-8") == TEXT.encode("utf-8")
        assert payload["row"] == i
        assert payload == {**passage(i), "row": i}


def test_upload_does_not_change_the_passage_dict(loader):
    loader.create()
    rows = rows_for(1)
    loader.upload(rows)
    assert "row" not in rows[0][2]


def test_upload_retries_a_transient_error_then_writes(loader, monkeypatch):
    loader.create()
    monkeypatch.setattr(qdrant_loader.time, "sleep", lambda _s: None)
    real = loader.client
    failures = {"left": 1}

    class Flaky(Recording):
        def upsert(self, *args, **kwargs):
            if failures["left"]:
                failures["left"] -= 1
                raise ResponseHandlingException(OSError("connection reset"))
            return self.client.upsert(*args, **kwargs)

    loader.client = Flaky(real)
    assert loader.upload(rows_for(2)) == 2
    assert real.count("lib_1", exact=True).count == 2


def test_search_with_fatwa_filter_returns_only_fatwa_points(loader, client):
    loader.create()
    rows = [(i, unit(i), passage(i, source_type="fatwa" if i % 2 else "book")) for i in range(6)]
    loader.upload(rows)
    flt = M.Filter(must=[M.FieldCondition(key="source_type", match=M.MatchValue(value="fatwa"))])
    hits = client.query_points("lib_1", query=unit(0).tolist(), using=VECTOR, query_filter=flt, limit=10).points
    assert sorted(h.id for h in hits) == [1, 3, 5]
    assert all(h.payload["source_type"] == "fatwa" for h in hits)


def test_finish_restores_the_default_threshold_and_waits_for_green(loader, client):
    loader.create()
    loader.upload(rows_for(2))
    spy = Recording(client)
    QdrantLoader(spy, "lib_1", DIMS).finish(poll_seconds=0)
    (update,) = spy.named("update_collection")
    assert update["optimizers_config"].indexing_threshold == DEFAULT_INDEXING_THRESHOLD
    assert client.get_collection("lib_1").status == M.CollectionStatus.GREEN


def test_check_passes_on_good_data(loader):
    loader.create()
    rows = rows_for(5)
    loader.upload(rows)
    by_row = {r: p for r, _v, p in rows}
    report = loader.check(by_row, [0, 2, 4], expected_count=5)
    assert "checked 3 points" in report


def test_check_fails_when_a_text_differs(loader):
    loader.create()
    rows = rows_for(3)
    loader.upload(rows)
    by_row = {r: p for r, _v, p in rows}
    by_row[1] = {**by_row[1], "text": TEXT + " "}  # one extra space
    with pytest.raises(RuntimeError, match="row 1: text differs"):
        loader.check(by_row, [0, 1, 2])


def test_check_fails_on_a_wrong_point_count(loader):
    loader.create()
    rows = rows_for(3)
    loader.upload(rows)
    with pytest.raises(RuntimeError, match="expected 4"):
        loader.check({r: p for r, _v, p in rows}, [0], expected_count=4)


def test_alias_points_at_the_collection_and_repointing_moves_it(client):
    first = QdrantLoader(client, "lib_1", DIMS)
    second = QdrantLoader(client, "lib_2", DIMS)
    first.create()
    first.upload(rows_for(2))
    second.create()
    second.upload(rows_for(3))

    first.alias("fiqh_library")
    assert [(a.alias_name, a.collection_name) for a in client.get_aliases().aliases] == [("fiqh_library", "lib_1")]

    second.alias("fiqh_library")
    assert [(a.alias_name, a.collection_name) for a in client.get_aliases().aliases] == [("fiqh_library", "lib_2")]
    assert client.count("fiqh_library", exact=True).count == 3


def write_library(folder, rows_with_vectors, passage_count):
    """passages.jsonl (passage_count lines) and a vector index holding only the given rows."""
    passages = folder / "passages.jsonl"
    with open(passages, "w", encoding="utf-8") as f:
        f.writelines(json.dumps(passage(i), ensure_ascii=False) + "\n" for i in range(passage_count))
    index = VectorIndex(folder / "vectors")
    labels = {"madhhab": "hanafi", "source_type": "book", "source": "م", "book": "ك", "chapter": "ب"}
    index.build([(r, unit(r).tolist(), labels) for r in rows_with_vectors])
    return passages, folder / "vectors"


def test_streaming_reader_skips_a_row_missing_from_rows_json(tmp_path):
    # passage 2 has no vector (refused by the embedding API): it is skipped and counted
    passages, vectors_dir = write_library(tmp_path, rows_with_vectors=[0, 1, 3], passage_count=4)
    dims, rows, vectors = load_qdrant.read_index(vectors_dir)
    assert dims == DIMS and rows == [0, 1, 3]
    position = {r: p for p, r in enumerate(rows)}
    counts: Counter = Counter()
    got = list(
        load_qdrant.iter_points(
            passages,
            position,
            vectors,
            start=0,
            limit=None,
            sample_rows={3},
            samples=(samples := {}),
            counts=counts,
        )
    )
    assert [row for row, _v, _p in got] == [0, 1, 3]
    assert counts["skipped"] == 1
    assert samples[3]["text"] == TEXT  # a sampled passage is kept even when it is loaded
    np.testing.assert_allclose(got[2][1], unit(3), rtol=1e-6)


def test_streaming_reader_respects_limit_and_start_row(tmp_path):
    passages, vectors_dir = write_library(tmp_path, rows_with_vectors=[0, 1, 2, 3], passage_count=4)
    _dims, rows, vectors = load_qdrant.read_index(vectors_dir)
    position = {r: p for p, r in enumerate(rows)}
    got = list(
        load_qdrant.iter_points(
            passages, position, vectors, start=1, limit=3, sample_rows=set(), samples={}, counts=Counter()
        )
    )
    assert [row for row, _v, _p in got] == [1, 2]


def test_pick_sample_is_even_and_keeps_first_and_last():
    rows = list(range(1000))
    sample = load_qdrant.pick_sample(rows)
    assert len(sample) == load_qdrant.SAMPLE_SIZE
    assert sample[0] == 0 and sample[-1] == 999
    assert sample == sorted(set(sample))
    assert load_qdrant.pick_sample([5, 7]) == [5, 7]


def test_client_url_spells_out_the_https_port():
    assert load_qdrant.client_url("https://q.example.app") == "https://q.example.app:443"
    assert load_qdrant.client_url("https://q.example.app:6333") == "https://q.example.app:6333"
    assert load_qdrant.client_url("http://qdrant.railway.internal:6333") == "http://qdrant.railway.internal:6333"


def test_finish_stops_with_qdrants_message_when_the_collection_turns_red():
    class RedClient:
        def update_collection(self, **kwargs):
            pass

        def get_collection(self, name):
            return M.CollectionInfo.model_construct(
                status=M.CollectionStatus.RED,
                optimizer_status=M.OptimizersStatusOneOf1(error="Not enough space available"),
                points_count=3,
                indexed_vectors_count=3,
            )

    loader = QdrantLoader(RedClient(), "c", 4)
    with pytest.raises(RuntimeError, match="Not enough space"):
        loader.finish(timeout=60, poll_seconds=0)
