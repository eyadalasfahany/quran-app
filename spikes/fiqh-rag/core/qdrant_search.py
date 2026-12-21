"""Hybrid search over the Railway Qdrant collection (ADR 0107): dense + BM25 sparse, fused with RRF.

One question embedding, then one filtered query per group (the four madhhabs and the fatwas). Prefetch depth and RRF
k match the file search (`CANDIDATES`, `RRF_K`). HNSW is approximate, so the ranked lists are measured against the
file search on the eval sets (report, never tune).
"""

import os
from concurrent.futures import ThreadPoolExecutor

from qdrant_client import QdrantClient
from qdrant_client import models as M

from core.dalil_flag import DALIL_FLAG
from core.hybrid_search import CANDIDATES
from core.passage import Passage
from core.passage_payload import passage_from_payload
from core.qdrant_loader import VECTOR
from core.qdrant_neighbours import QdrantSectionNeighbours
from core.rrf import RRF_K
from core.source_selection import SourceSelection
from core.sparse_text import SPARSE, sparse_vector
from load_qdrant import CLIENT_TIMEOUT, KEY_ENV, client_url

ALIAS = "fiqh_library"
FACET_LIMIT = 10_000  # far above the books and muftis of the library; the sheet lists them all


# The collection keeps an int8 copy of its vectors in memory (scalar quantization, 21 Dec 2026). Twice the candidates
# are taken from it and rescored with the full vectors: measured on the live collection, the top 30 are then the same
# as a full-precision search (300/300, same top-10 order) at a fraction of the time (build log «Faster search»).
RESCORED = M.SearchParams(quantization=M.QuantizationSearchParams(rescore=True, oversampling=2.0))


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

    def names(self, field: str, labels: dict[str, str]) -> list[str]:
        """The distinct values of `field` among the passages carrying `labels`: one exact facet count on the keyword
        index (Qdrant «Facet counts»), no scroll and no embedding."""
        hits = self.client.facet(
            self.collection, key=field, facet_filter=_filter(labels), limit=FACET_LIMIT, exact=True
        ).hits
        return sorted(str(hit.value) for hit in hits)

    def search(self, query: str, k: int = 10, exclude: SourceSelection | None = None, **labels: str) -> list[Passage]:
        return self.search_groups(query, k, {"_": labels}, exclude)["_"]

    def search_groups(
        self,
        query: str | list[str],
        k: int,
        groups: dict[str, dict[str, str]],
        exclude: SourceSelection | None = None,
        dalil_only: bool = False,
    ) -> dict[str, list[Passage]]:
        """As HybridSearch.search_groups: several queries (multi-query) add a dense and a sparse prefetch each to the
        same RRF query, so one request per group still fuses every list."""
        queries = [query] if isinstance(query, str) else query
        vectors = [(list(self.embedder.embed_query(q)), sparse_vector(q)) for q in queries]
        # the groups run at once (one thread each): their Qdrant queries wait on the server, not on Python, so the
        # search takes as long as its slowest group instead of the sum of all (measured 21 Dec 2026: 31 s → ~12 s)
        with ThreadPoolExecutor(max_workers=max(1, len(groups))) as pool:
            jobs = {
                name: pool.submit(self._group, vectors, k, labels, exclude, dalil_only)
                for name, labels in groups.items()
            }
            return {name: job.result() for name, job in jobs.items()}

    def _group(
        self,
        vectors: list[tuple[list[float], M.SparseVector | None]],
        k: int,
        labels: dict[str, str],
        exclude: SourceSelection | None = None,
        dalil_only: bool = False,
    ) -> list[Passage]:
        group = _filter(labels, exclude, dalil_only)
        prefetch = []
        for dense, sparse in vectors:
            prefetch.append(M.Prefetch(query=dense, using=VECTOR, limit=CANDIDATES, filter=group, params=RESCORED))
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


def _filter(labels: dict[str, str], exclude: SourceSelection | None = None, dalil_only: bool = False) -> M.Filter:
    """The labels must match; the books and authors the asker left out must not (ADR 0114). `dalil_only`: only
    passages flagged with a sign of evidence (core/dalil_flag.py)."""
    must = [M.FieldCondition(key=key, match=M.MatchValue(value=value)) for key, value in labels.items()]
    if dalil_only:
        must.append(M.FieldCondition(key=DALIL_FLAG, match=M.MatchValue(value=True)))
    must_not = []
    if exclude is not None and exclude.excluded_books:
        must_not.append(M.FieldCondition(key="book", match=M.MatchAny(any=sorted(exclude.excluded_books))))
    if exclude is not None and exclude.excluded_authors:
        must_not.append(M.FieldCondition(key="author", match=M.MatchAny(any=sorted(exclude.excluded_authors))))
    return M.Filter(must=must, must_not=must_not or None)
