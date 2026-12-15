"""Appending passages to a live collection (core/qdrant_append.py) on an in-memory Qdrant: rows after the highest
row, a resumed run reuses the first passage's row, the dalil flag and bm25 are written, refused passages leave their
row empty. No network, no API."""

import numpy as np
from qdrant_client import QdrantClient
from qdrant_client import models as M

from core.dalil_flag import DALIL_FLAG
from core.passage import Passage
from core.qdrant_append import QdrantAppend, payload
from core.qdrant_loader import PAYLOAD_INDEXES, VECTOR
from core.sparse_text import SPARSE

DIMS = 4


def collection() -> QdrantClient:
    client = QdrantClient(":memory:")
    client.create_collection(
        "c",
        vectors_config={VECTOR: M.VectorParams(size=DIMS, distance=M.Distance.COSINE)},
        sparse_vectors_config={SPARSE: M.SparseVectorParams(modifier=M.Modifier.IDF)},
    )
    for field, schema in PAYLOAD_INDEXES.items():
        client.create_payload_index("c", field, schema)
    client.upsert("c", [M.PointStruct(id=r, vector={VECTOR: [1, 0, 0, 0]}, payload={"id": f"old-{r}", "row": r})
                        for r in (0, 1, 7)])  # fmt: skip
    return client


def passage(i: int, text: str = "قال النبي صلى الله عليه وسلم نص تجريبي.") -> Passage:
    return Passage(f"sh1-{i}", "fatwa", "none", "Shamela", "كتاب", "مؤلف", "فتاوى", "", text, "f")


def embed(texts):
    return [None if "مرفوض" in t else list(np.ones(DIMS)) for t in texts]


def test_rows_follow_the_highest_row_and_carry_flag_and_bm25():
    client = collection()
    append = QdrantAppend(client, "c")
    ps = [passage(0), passage(1, "مرفوض"), passage(2, "نص بلا دليل.")]
    first = append.first_row(ps[0])
    assert first == 8
    written = append.append(append.points(ps, first, embed, batch=2))
    assert written == 2 and append.refused == 1
    assert client.retrieve("c", ids=[9]) == []  # the refused passage's row stays empty
    got = {p.id: p for p in client.retrieve("c", ids=[8, 10], with_payload=True, with_vectors=True)}
    assert got[8].payload[DALIL_FLAG] is True and got[10].payload[DALIL_FLAG] is False
    assert SPARSE in got[8].vector
    assert append.check({8: {**payload(ps[0]), "row": 8}, 10: {**payload(ps[2]), "row": 10}}).startswith("checked 2")


def test_a_resumed_run_reuses_the_first_row():
    client = collection()
    append = QdrantAppend(client, "c")
    ps = [passage(0), passage(1)]
    append.append(append.points(ps, append.first_row(ps[0]), embed, batch=50))
    assert append.first_row(ps[0]) == 8


def test_parallel_embedding_keeps_file_order():
    client = collection()
    append = QdrantAppend(client, "c")
    ps = [passage(i, "نص.") for i in range(7)]
    rows = [row for row, _, p in append.points(ps, 8, embed, batch=2, workers=3)]
    ids = [p["id"] for _, _, p in append.points(ps, 8, embed, batch=2, workers=3)]
    assert rows == list(range(8, 15)) and ids == [p.id for p in ps]
