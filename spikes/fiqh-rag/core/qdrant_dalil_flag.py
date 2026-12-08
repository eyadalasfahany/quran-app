"""Writes the dalil flag into the payload of every point of a Qdrant collection (ADR 0114, plan step 4).

A payload update, no re-embedding: Qdrant's `set_payload` adds a key to existing points
(https://qdrant.tech/documentation/concepts/payload/ «Set payload»). The flag is a new key, so a reader that does not
know it is unaffected, and `delete_payload` takes it away again. The flag is computed from each point's exact `text`.
"""

import time

from qdrant_client import QdrantClient
from qdrant_client import models as M
from qdrant_client.http.exceptions import UnexpectedResponse

from core.dalil_flag import DALIL_FLAG, has_dalil_sign
from core.qdrant_loader import PAYLOAD_INDEXES, UPLOAD_BATCH

PROGRESS_EVERY = 20000
SAMPLE = 5  # flagged and unflagged passages kept for the reader to check before the flag is used


class QdrantDalilFlag:
    def __init__(self, client: QdrantClient, collection: str):
        self.client, self.collection = client, collection

    def ensure_indexes(self) -> list[str]:
        """Creates the payload indexes new collections get (the flag's and `author`'s) when missing. Idempotent."""
        have = set(self.client.get_collection(self.collection).payload_schema or {})
        added = []
        for field, schema in PAYLOAD_INDEXES.items():
            if field in have:
                continue
            try:
                self.client.create_payload_index(collection_name=self.collection, field_name=field, field_schema=schema)
                added.append(field)
            except UnexpectedResponse:
                pass  # created meanwhile
        return added

    def backfill(self, write: bool = True) -> dict:
        """Flags every point from its text. With `write` False nothing is written: only counted and sampled."""
        counts = {"flagged": 0, "unflagged": 0, "no_text": 0}
        samples: dict[str, list[str]] = {"flagged": [], "unflagged": []}
        offset, started = None, time.monotonic()
        while True:
            points, offset = self.client.scroll(
                self.collection, offset=offset, limit=UPLOAD_BATCH, with_payload=["text", "id"], with_vectors=False
            )
            groups: dict[bool, list] = {True: [], False: []}
            for point in points:
                text = (point.payload or {}).get("text") or ""
                if not text:
                    counts["no_text"] += 1
                    continue
                flagged = has_dalil_sign(text)
                groups[flagged].append(point.id)
                name = "flagged" if flagged else "unflagged"
                counts[name] += 1
                if len(samples[name]) < SAMPLE:
                    samples[name].append((point.payload or {}).get("id", str(point.id)))
            if write:
                for flagged, ids in groups.items():
                    if ids:
                        self.client.set_payload(self.collection, payload={DALIL_FLAG: flagged}, points=ids, wait=True)
            done = counts["flagged"] + counts["unflagged"]
            if done // PROGRESS_EVERY > (done - len(points)) // PROGRESS_EVERY:
                print(f"dalil flag: {done} points, {time.monotonic() - started:.0f} s", flush=True)
            if offset is None:
                break
        return {**counts, "samples": samples}
