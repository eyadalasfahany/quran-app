"""Appends new passages to the live collection in place (plan docs/plans/fiqh-shamela-library.md, step 8; developer,
9 Dec 2026: «DeepInfra, append live»). Existing points are never written.

A new point carries what the live points carry since 8–9 Dec 2026: every passage field and `row` in the payload, the
dalil flag (`has_dalil_sign`, core/dalil_flag.py), the dense vector and the `bm25` sparse vector (core/qdrant_loader.py
adds both). The payload indexes are already on the collection.

Rows: point ids are rows. The first passage's row is the row it already has in the collection (a resumed run rewrites
the same points), else one past the collection's highest row. Every later passage takes the next row, in file order,
whether or not the embedding API refuses it (a refused passage is skipped and counted, its row left empty, as in
load_qdrant.py), so a full rebuild gives the same rows.
"""

import time
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict

import numpy as np
from qdrant_client import QdrantClient
from qdrant_client import models as M

from core.dalil_flag import DALIL_FLAG, has_dalil_sign
from core.limiter import CountingLimiter
from core.passage import Passage
from core.qdrant_loader import QdrantLoader


def payload(passage: Passage) -> dict:
    return {**asdict(passage), DALIL_FLAG: has_dalil_sign(passage.text)}


PROGRESS_GROUPS = 10  # groups of workers × 2 batches between progress lines


class QdrantAppend:
    def __init__(self, client: QdrantClient, collection: str):
        self.client, self.collection = client, collection

    def row_of(self, passage_id: str) -> int | None:
        points, _ = self.client.scroll(
            self.collection,
            scroll_filter=M.Filter(must=[M.FieldCondition(key="id", match=M.MatchValue(value=passage_id))]),
            limit=1,
            with_payload=["row"],
        )
        return int(points[0].payload["row"]) if points else None

    def max_row(self) -> int:
        points, _ = self.client.scroll(
            self.collection, limit=1, with_payload=["row"], order_by=M.OrderBy(key="row", direction=M.Direction.DESC)
        )
        return int(points[0].payload["row"]) if points else -1

    def first_row(self, first: Passage) -> int:
        existing = self.row_of(first.id)
        return existing if existing is not None else self.max_row() + 1

    def points(
        self,
        passages: list[Passage],
        first_row: int,
        embed: Callable[[list[str]], list[list[float] | None]],
        batch: int,
        workers: int = 1,
    ) -> Iterator[tuple[int, np.ndarray, dict]]:
        """(row, vector, payload) for every passage the API embeds, in file order; refused ones are counted in
        self.refused. With workers > 1, that many batches are embedded at once (the embedder's rate limiter still
        bounds the requests); only workers × 2 batches are held at a time, so memory stays small."""
        self.refused = 0
        starts = list(range(0, len(passages), batch))
        started, embedded = time.monotonic(), 0
        with ThreadPoolExecutor(max_workers=workers) as pool:
            for w in range(0, len(starts), workers * 2):
                group = starts[w : w + workers * 2]
                chunks = [passages[s : s + batch] for s in group]
                for start, chunk, vectors in zip(group, chunks, pool.map(lambda c: embed([p.text for p in c]), chunks)):
                    for offset, (p, vector) in enumerate(zip(chunk, vectors)):
                        if vector is None:
                            self.refused += 1
                            continue
                        yield first_row + start + offset, np.asarray(vector, dtype=np.float32), payload(p)
                    embedded += len(chunk)
                if (w // (workers * 2)) % PROGRESS_GROUPS == 0:  # a live line in the job log, every few minutes
                    print(f"embedded {embedded:,} of {len(passages):,} passages, refused {self.refused:,}, "
                          f"requests {CountingLimiter.requests:,}, {(time.monotonic() - started) / 60:.0f} min",
                          flush=True)  # fmt: skip

    def append(self, points: Iterator[tuple[int, np.ndarray, dict]]) -> int:
        return QdrantLoader(self.client, self.collection, 0).upload(points)

    def check(self, expected: dict[int, dict]) -> str:
        """Raises unless every sampled row holds exactly its payload (text byte for byte) and a bm25 vector."""
        got = {p.id: p for p in self.client.retrieve(self.collection, ids=list(expected), with_payload=True,
                                                     with_vectors=["bm25"])}  # fmt: skip
        for row, want in expected.items():
            point = got.get(row)
            if point is None:
                raise RuntimeError(f"row {row} is missing")
            have = point.payload or {}
            if have.get("text") != want["text"]:
                raise RuntimeError(f"row {row}: text differs")
            differing = sorted(k for k in set(want) | set(have) if have.get(k) != want.get(k))
            if differing:
                raise RuntimeError(f"row {row}: payload fields differ: {differing}")
            if "bm25" not in (point.vector or {}):
                raise RuntimeError(f"row {row}: no bm25 vector")
        return f"checked {len(expected)} points: text, every field and bm25 present"
