"""Hybrid search over the Railway Qdrant collection (ADR 0107): dense + BM25 sparse, fused with RRF.

One question embedding, then one filtered query per group (the four madhhabs and the fatwas). Prefetch depth and RRF
k match the file search (`CANDIDATES`, `RRF_K`). HNSW is approximate, so the ranked lists are measured against the
file search on the eval sets (report, never tune).
"""

import os

from qdrant_client import QdrantClient
from qdrant_client import models as M

from core.hybrid_search import CANDIDATES
from core.passage import Passage
from core.passage_payload import passage_from_payload
from core.qdrant_loader import VECTOR
from core.qdrant_neighbours import QdrantSectionNeighbours
from core.rrf import RRF_K
from core.sparse_text import SPARSE, sparse_vector
from load_qdrant import CLIENT_TIMEOUT, KEY_ENV, client_url

ALIAS = "fiqh_library"


class QdrantHybridSearch:
    def __init__(self, client: QdrantClient, collection: str, embedder):
        self.client, self.collection, self.embedder = client, collection, embedder
        self.neighbours = QdrantSectionNeighbours(client, collection)

    @classmethod
    def connect(cls, url: str | None = None, collection: str | None = None, api_key: str | None = None):
        """Opens the hosted collection. URL and key come from the environment when omitted (`QDRANT_URL`, `QDRANT_API_KEY`)."""
        address = url or os.environ.get("QDRANT_URL") or ""
        if not address:
            raise RuntimeError("QDRANT_URL is not set")
        key = api_key if api_key is not None else os.environ.get(KEY_ENV, "")
        from nv import EMBEDDER

        client = QdrantClient(url=client_url(address), api_key=key or None, timeout=CLIENT_TIMEOUT)
        return cls(client, collection or os.environ.get("QDRANT_COLLECTION") or ALIAS, EMBEDDER)

    @property
    def passage_count(self) -> int:
        return int(self.client.count(self.collection, exact=True).count)

    def close(self) -> None:
        self.client.close()

    def search(self, query: str, k: int = 10, **labels: str) -> list[Passage]:
        return self.search_groups(query, k, {"_": labels})["_"]

    def search_groups(self, query: str, k: int, groups: dict[str, dict[str, str]]) -> dict[str, list[Passage]]:
        dense = list(self.embedder.embed_query(query))
        sparse = sparse_vector(query)
        return {name: self._group(dense, sparse, k, labels) for name, labels in groups.items()}

    def _group(
        self, dense: list[float], sparse: M.SparseVector | None, k: int, labels: dict[str, str]
    ) -> list[Passage]:
        group = _filter(labels)
        prefetch = [M.Prefetch(query=dense, using=VECTOR, limit=CANDIDATES, filter=group)]
        if sparse is not None:
            prefetch.append(M.Prefetch(query=sparse, using=SPARSE, limit=CANDIDATES, filter=group))
        hits = self.client.query_points(
            self.collection,
            prefetch=prefetch,
            query=M.RrfQuery(rrf=M.Rrf(k=RRF_K)),
            query_filter=group,
            limit=k,
            with_payload=True,
        ).points
        return [passage_from_payload(hit.payload) for hit in hits if hit.payload]


def _filter(labels: dict[str, str]) -> M.Filter:
    return M.Filter(must=[M.FieldCondition(key=key, match=M.MatchValue(value=value)) for key, value in labels.items()])
