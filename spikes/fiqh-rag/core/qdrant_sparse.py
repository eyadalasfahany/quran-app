"""Add the BM25 sparse named vector to a collection that already has dense points (ADR 0107).

Since Qdrant 1.18 a named vector can be added without recreating the collection
(https://qdrant.tech/documentation/manage-data/collections/ «Update Vector Schema»). Existing points have no sparse
value until `update_vectors` writes one; the weights come from each payload's exact `text` through `sparse_vector`.
"""

import time

from qdrant_client import QdrantClient
from qdrant_client import models as M
from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

from core.qdrant_loader import ATTEMPTS, PAUSE, PAYLOAD_INDEXES, UPLOAD_BATCH
from core.sparse_text import SPARSE, sparse_vector

PROGRESS_EVERY = 5000
NEIGHBOUR_INDEXES: dict[str, M.PayloadSchemaType] = {
    "id": M.PayloadSchemaType.KEYWORD,
    "next_id": M.PayloadSchemaType.KEYWORD,
}


class QdrantSparse:
    def __init__(self, client: QdrantClient, collection: str):
        self.client, self.collection = client, collection

    def ensure(self) -> str:
        """Creates the `bm25` named vector (IDF) and the neighbour payload indexes if they are missing. Idempotent."""
        info = self.client.get_collection(self.collection)
        sparse = info.config.params.sparse_vectors or {}
        added = SPARSE not in sparse
        if added:
            self.client.create_vector_name(
                collection_name=self.collection,
                vector_name=SPARSE,
                vector_name_config=M.SparseVectorNameConfig(sparse=M.SparseVectorConfig(modifier=M.Modifier.IDF)),
            )
        have = set(info.payload_schema or {})
        for field, schema in {**PAYLOAD_INDEXES, **NEIGHBOUR_INDEXES}.items():
            if field in have:
                continue
            try:
                self.client.create_payload_index(collection_name=self.collection, field_name=field, field_schema=schema)
            except UnexpectedResponse:
                pass  # already there
        return f"added {SPARSE}" if added else "already present"

    def backfill(self) -> int:
        """Writes a sparse vector for every point that has payload text. Returns the number of points updated."""
        written, offset, started = 0, None, time.monotonic()
        batch: list[M.PointVectors] = []
        while True:
            points, offset = self.client.scroll(
                self.collection, offset=offset, limit=UPLOAD_BATCH, with_payload=True, with_vectors=False
            )
            for point in points:
                text = (point.payload or {}).get("text") or ""
                vector = sparse_vector(text)
                if vector is None:
                    continue
                batch.append(M.PointVectors(id=point.id, vector={SPARSE: vector}))
            if batch:
                before = written
                written += self._send(batch)
                batch = []
                if written // PROGRESS_EVERY > before // PROGRESS_EVERY:
                    print(f"sparse {written} points, {time.monotonic() - started:.0f} s", flush=True)
            if offset is None:
                break
        return written

    def _send(self, points: list[M.PointVectors]) -> int:
        for attempt in range(1, ATTEMPTS + 1):
            try:
                self.client.update_vectors(collection_name=self.collection, points=points, wait=True)
                return len(points)
            except (ResponseHandlingException, UnexpectedResponse) as error:
                if attempt == ATTEMPTS or not _transient(error):
                    raise
                print(f"sparse update attempt {attempt} failed ({type(error).__name__}); retrying", flush=True)
                time.sleep(PAUSE * attempt)
        raise AssertionError("unreachable")


def _transient(error: Exception) -> bool:
    if isinstance(error, ResponseHandlingException):
        return True
    status = getattr(error, "status_code", None)
    return status == 429 or (status is not None and 500 <= status <= 599)
