"""Qdrant (local folder, no server) holding one embedding per passage plus its citation labels."""

from pathlib import Path

from qdrant_client import QdrantClient, models

from core.serial import NUMERIC

COLLECTION = "passages"
LABELS = ("madhhab", "source_type", "source", "book", "chapter")  # filterable fields


class VectorIndex:
    def __init__(self, path: Path):
        self.client = QdrantClient(path=str(path))

    def build(self, rows: list[tuple[int, list[float], dict]]) -> None:
        """rows: (row number, vector, labels). Recreates the collection."""
        self.create(len(rows[0][1]))
        self.add(rows)

    def create(self, size: int) -> None:
        """An empty collection for vectors of this size (an existing one is deleted)."""
        if self.client.collection_exists(COLLECTION):
            self.client.delete_collection(COLLECTION)
        self.client.create_collection(
            COLLECTION, vectors_config=models.VectorParams(size=size, distance=models.Distance.COSINE)
        )

    def add(self, rows: list[tuple[int, list[float], dict]]) -> None:
        """Upserts rows (row number, vector, labels) into the collection made by `create`, 256 at a time."""
        for start in range(0, len(rows), 256):
            self.client.upsert(
                COLLECTION, [models.PointStruct(id=r, vector=v, payload=p) for r, v, p in rows[start : start + 256]]
            )

    def search(self, vector: list[float], k: int, **labels: str) -> list[tuple[int, float]]:
        """(row, score) for the top k, optionally filtered by labels, e.g. madhhab="hanbali"."""
        flt = (
            models.Filter(
                must=[models.FieldCondition(key=key, match=models.MatchValue(value=val)) for key, val in labels.items()]
            )
            if labels
            else None
        )
        with NUMERIC:  # see core/serial.py
            hits = self.client.query_points(COLLECTION, query=vector, limit=k, query_filter=flt).points
        return [(int(h.id), h.score) for h in hits]

    def close(self) -> None:
        self.client.close()  # avoids Qdrant's noisy cleanup error at interpreter exit
