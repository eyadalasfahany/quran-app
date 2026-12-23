"""Loads the library into one new Qdrant collection: create, upload, finish (HNSW build), alias, check (ADR 0107).

The collection holds one point per passage: the id is the passage's row number, the named dense vector `dense` is the
passage's embedding, and the payload is every field of the passage plus `row`, unchanged. A load always goes to a new
collection; the service switches to it by moving an alias, so the previous collection stays for rollback.

Upload runs with HNSW indexing off (`indexing_threshold=0`): the graph is built once, in `finish`, after the points are in.
Vectors, graph and payload are on disk. `max_segment_size` is about 400 MB of vectors per segment. A merge writes the new
segment (vectors, payload and graph) while the old ones still exist: on the first Railway load (5 Dec 2026, 276,611
points in 7 segments) Qdrant asked for 1.03 GiB of spare disk to merge, the 5 GB volume had 636 MiB, and the collection
turned red. So `default_segment_number` is set above the number of segments a load makes: the merge optimizer leaves
them as they are (search over 7 segments matched exact search on 50 of 50 queries), and no merge needs spare disk.
"""

import time
from collections.abc import Iterable

import numpy as np
from qdrant_client import QdrantClient
from qdrant_client import models as M
from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

from core.config import RETRIES
from core.sparse_text import SPARSE, sparse_vector

VECTOR = "dense"
UPLOAD_BATCH = 128  # points per upsert request
PROGRESS_EVERY = 5000  # points between progress lines
ATTEMPTS = RETRIES  # tries per upsert on a transient error, the same count as core/retry.py (FIQH_RETRIES)
PAUSE = 5  # seconds, times the attempt number
MAX_SEGMENT_SIZE = 400_000  # kilobytes (about 400 MB); see the module docstring
DEFAULT_INDEXING_THRESHOLD = 20_000  # kilobytes: Qdrant's default, restored by finish()
POLL_SECONDS = 10
FINISH_TIMEOUT = 3 * 3600  # seconds
DEFAULT_SEGMENTS = 16  # above the 7 segments the 276k-point load made, so no merge runs (module docstring)
PAYLOAD_INDEXES: dict[str, M.PayloadSchemaType] = {
    "source_type": M.PayloadSchemaType.KEYWORD,
    "madhhab": M.PayloadSchemaType.KEYWORD,
    "book": M.PayloadSchemaType.KEYWORD,
    "author": M.PayloadSchemaType.KEYWORD,  # the source sheet leaves muftis out by author (ADR 0114)
    "has_dalil_sign": M.PayloadSchemaType.BOOL,  # fast mode searches only flagged passages (core/dalil_flag.py)
    "row": M.PayloadSchemaType.INTEGER,
    "id": M.PayloadSchemaType.KEYWORD,  # neighbour lookup (core/qdrant_neighbours.py)
    "next_id": M.PayloadSchemaType.KEYWORD,
}


class QdrantLoader:
    def __init__(self, client: QdrantClient, collection: str, dims: int):
        self.client = client
        self.collection = collection
        self.dims = dims
        self._started = time.monotonic()

    def create(self) -> None:
        """A new collection with the named dense vector, on-disk storage, no HNSW build yet, and the payload indexes."""
        if self.client.collection_exists(self.collection):
            raise RuntimeError(f"collection {self.collection} already exists; a load goes to a new collection")
        self.client.create_collection(
            collection_name=self.collection,
            vectors_config={VECTOR: M.VectorParams(size=self.dims, distance=M.Distance.COSINE, on_disk=True)},
            sparse_vectors_config={SPARSE: M.SparseVectorParams(modifier=M.Modifier.IDF)},
            hnsw_config=M.HnswConfigDiff(on_disk=True),
            on_disk_payload=True,
            optimizers_config=M.OptimizersConfigDiff(
                indexing_threshold=0, max_segment_size=MAX_SEGMENT_SIZE, default_segment_number=DEFAULT_SEGMENTS
            ),
        )
        for field, schema in PAYLOAD_INDEXES.items():
            self.client.create_payload_index(collection_name=self.collection, field_name=field, field_schema=schema)

    def upload(self, rows: Iterable[tuple[int, np.ndarray, dict]]) -> int:
        """Upserts (row, normalised vector, passage payload) in batches; returns the number of points written."""
        self._started = time.monotonic()
        written = 0
        batch: list[M.PointStruct] = []
        for row, vector, payload in rows:
            named = {VECTOR: np.asarray(vector, dtype=np.float32).tolist()}
            sparse = sparse_vector(payload.get("text") or "")
            if sparse is not None:
                named[SPARSE] = sparse
            point = M.PointStruct(
                id=int(row),
                vector=named,
                payload={**payload, "row": int(row)},
            )
            batch.append(point)
            if len(batch) == UPLOAD_BATCH:
                before = written
                written += self._send(batch)
                batch = []
                if written // PROGRESS_EVERY > before // PROGRESS_EVERY:
                    print(f"uploaded {written} points, {time.monotonic() - self._started:.0f} s", flush=True)
        if batch:
            written += self._send(batch)
        return written

    def finish(self, timeout: float = FINISH_TIMEOUT, poll_seconds: float = POLL_SECONDS) -> None:
        """Restores Qdrant's indexing threshold so the HNSW graph is built, then waits until the collection is green.
        Raises at once when it turns red (an optimizer error, such as too little disk), with Qdrant's own message."""
        self.client.update_collection(
            collection_name=self.collection,
            optimizers_config=M.OptimizersConfigDiff(indexing_threshold=DEFAULT_INDEXING_THRESHOLD),
        )
        started = time.monotonic()
        while True:
            info = self.client.get_collection(self.collection)
            if info.status == M.CollectionStatus.GREEN:
                print(f"collection {self.collection} is green, {info.points_count} points", flush=True)
                return
            if info.status == M.CollectionStatus.RED:
                raise RuntimeError(f"collection {self.collection} is red: {info.optimizer_status}")
            elapsed = time.monotonic() - started
            if elapsed >= timeout:
                raise TimeoutError(f"collection {self.collection} is {info.status} after {elapsed:.0f} s")
            print(
                f"indexing: {info.status}, indexed {info.indexed_vectors_count or 0} of {info.points_count}, "
                f"{elapsed:.0f} s",
                flush=True,
            )
            time.sleep(poll_seconds)

    def alias(self, name: str) -> None:
        """Points the alias `name` at this collection in one request (the old target is removed first, if any)."""
        operations: list = []
        if any(a.alias_name == name for a in self.client.get_aliases().aliases):
            operations.append(M.DeleteAliasOperation(delete_alias=M.DeleteAlias(alias_name=name)))
        operations.append(
            M.CreateAliasOperation(create_alias=M.CreateAlias(collection_name=self.collection, alias_name=name))
        )
        self.client.update_collection_aliases(change_aliases_operations=operations)

    def check(self, passages_by_row: dict[int, dict], sample: list[int], expected_count: int | None = None) -> str:
        """Raises RuntimeError unless the sampled points hold exactly their passages (text byte for byte, every field)
        and, when given, the collection holds `expected_count` points. Returns a one-line report."""
        if not sample:
            raise RuntimeError("check: no rows to sample")
        if expected_count is not None:
            count = self.client.count(collection_name=self.collection, exact=True).count
            if count != expected_count:
                raise RuntimeError(f"collection holds {count} points, expected {expected_count}")
        points = {p.id: p for p in self.client.retrieve(self.collection, ids=sample, with_payload=True)}
        for row in sample:
            if row not in passages_by_row:
                raise RuntimeError(f"check: no passage given for row {row}")
            if row not in points:
                raise RuntimeError(f"row {row} is missing from the collection")
            expected = {**passages_by_row[row], "row": row}
            payload = points[row].payload or {}
            if payload.get("text") != expected["text"]:
                raise RuntimeError(f"row {row}: text differs from passages.jsonl")
            differing = sorted(k for k in set(expected) | set(payload) if payload.get(k) != expected.get(k))
            if differing:
                raise RuntimeError(f"row {row}: payload fields differ: {differing}")
        return f"checked {len(sample)} points: text and every field equal passages.jsonl"

    def _send(self, points: list[M.PointStruct]) -> int:
        """One upsert with `wait=True`, retried on transient errors. Point ids are rows, so a retry is safe."""
        for attempt in range(1, ATTEMPTS + 1):
            try:
                self.client.upsert(collection_name=self.collection, points=points, wait=True)
                return len(points)
            except (ResponseHandlingException, UnexpectedResponse) as error:
                if attempt == ATTEMPTS or not _transient(error):
                    raise
                print(f"upsert attempt {attempt} failed ({type(error).__name__}); retrying", flush=True)
                time.sleep(PAUSE * attempt)
        raise AssertionError("unreachable")  # the loop returns or raises


def _transient(error: Exception) -> bool:
    """Connection and timeout errors (ResponseHandlingException) and HTTP 429 or 5xx; other HTTP errors fail at once."""
    if isinstance(error, ResponseHandlingException):
        return True
    status = getattr(error, "status_code", None)
    return status == 429 or (status is not None and 500 <= status <= 599)
