"""The dalil flag (ADR 0114, plan step 4): computed by code from each passage's exact text, written as a payload update."""

import numpy as np
from qdrant_client import QdrantClient

from core.dalil_flag import DALIL_FLAG, has_dalil_sign
from core.passage_payload import passage_from_payload, payload_from_passage
from core.qdrant_dalil_flag import QdrantDalilFlag
from core.qdrant_loader import QdrantLoader
from tests.test_qdrant_search import TEXT, make, unit

SIGNED = "نص تجريبي قال النبي صلى الله عليه وسلم كلامًا تجريبيًا"


def test_a_sign_of_evidence_flags_the_text_and_plain_text_does_not():
    assert has_dalil_sign(SIGNED)
    assert has_dalil_sign("قال تعالى في نص تجريبي")
    assert not has_dalil_sign(TEXT)


def test_a_new_payload_carries_the_flag_and_reads_back_to_the_same_passage():
    passage = passage_from_payload(make(0, text=SIGNED))
    payload = payload_from_passage(passage, 7)
    assert payload[DALIL_FLAG] is True and payload["row"] == 7
    assert passage_from_payload(payload) == passage  # the flag is not a Passage field: dropped on the way back


def loaded(rows) -> QdrantClient:
    client = QdrantClient(":memory:")
    loader = QdrantLoader(client, "lib", 4)
    loader.create()
    loader.upload(rows)
    return client


def test_backfill_writes_the_flag_from_each_point_s_text():
    client = loaded([(0, unit(0), make(0, text=SIGNED)), (1, unit(1), make(1)), (2, unit(2), make(2, text=SIGNED))])
    for point in client.scroll("lib", limit=10, with_payload=True)[0]:  # stand in for a collection loaded before
        client.delete_payload("lib", keys=[DALIL_FLAG], points=[point.id])
    result = QdrantDalilFlag(client, "lib").backfill()
    assert (result["flagged"], result["unflagged"], result["no_text"]) == (2, 1, 0)
    flags = {p.payload["id"]: p.payload[DALIL_FLAG] for p in client.scroll("lib", limit=10, with_payload=True)[0]}
    assert flags == {"p0": True, "p1": False, "p2": True}
    assert set(result["samples"]["flagged"]) == {"p0", "p2"} and result["samples"]["unflagged"] == ["p1"]


def test_count_only_writes_nothing():
    client = loaded([(0, unit(0), make(0, text=SIGNED))])
    client.delete_payload("lib", keys=[DALIL_FLAG], points=[0])
    result = QdrantDalilFlag(client, "lib").backfill(write=False)
    assert result["flagged"] == 1
    assert DALIL_FLAG not in client.scroll("lib", limit=10, with_payload=True)[0][0].payload


def test_the_text_is_never_changed_by_the_flag():
    client = loaded([(0, unit(0), make(0, text=SIGNED)), (1, unit(1), make(1))])
    before = {p.id: p.payload["text"] for p in client.scroll("lib", limit=10, with_payload=True)[0]}
    QdrantDalilFlag(client, "lib").backfill()
    after = {p.id: p.payload["text"] for p in client.scroll("lib", limit=10, with_payload=True)[0]}
    assert after == before
    assert np.array_equal(np.array(sorted(before)), np.array(sorted(after)))
