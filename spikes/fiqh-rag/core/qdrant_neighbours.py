"""Section neighbours read from Qdrant payloads (`id` / `next_id`), same join rules as SectionNeighbours.

The file search holds every passage in RAM and builds prev/next once. Production has 413k passages in Qdrant, so each
join fetches at most two extra points (the previous, by `next_id == this id`; the next, by `id == this next_id`).
"""

from collections import OrderedDict
from threading import Lock

from qdrant_client import QdrantClient
from qdrant_client import models as M

from core.passage import Passage
from core.passage_payload import passage_from_payload
from core.section_neighbours import SectionNeighbours

CACHE_SIZE = 4096  # joined passages kept: the evidence filter (core/rerank_filter_mode.py) joins every window's passage


class QdrantSectionNeighbours:
    def __init__(self, client: QdrantClient, collection: str):
        self.client, self.collection = client, collection
        self._chains: OrderedDict[str, list[Passage]] = OrderedDict()  # passage id -> its chain, least recent first
        self._lock = Lock()  # the five branches run in parallel

    def joined(self, p: Passage) -> tuple[Passage, list[tuple[Passage, int, int]]]:
        """p joined with its section neighbours. The neighbours of a passage are fetched once (two Qdrant reads) and
        kept, so several windows of one passage cost no extra reads."""
        with self._lock:
            chain = self._chains.get(p.id)
            if chain is not None:
                self._chains.move_to_end(p.id)
        if chain is None:
            chain = [q for q in (self._prev(p), p, self._get(p.next_id)) if q is not None]
            with self._lock:
                self._chains[p.id] = chain
                if len(self._chains) > CACHE_SIZE:
                    self._chains.popitem(last=False)
        chain = [p if q.id == p.id else q for q in chain]  # the caller's own object, so parts point at it
        return SectionNeighbours(chain).joined(p)

    def covering(self, joined: Passage, parts: list[tuple[Passage, int, int]], start: int, end: int) -> Passage:
        return SectionNeighbours([]).covering(joined, parts, start, end)

    def _get(self, passage_id: str | None) -> Passage | None:
        if not passage_id:
            return None
        return self._one(M.FieldCondition(key="id", match=M.MatchValue(value=passage_id)))

    def _prev(self, p: Passage) -> Passage | None:
        return self._one(M.FieldCondition(key="next_id", match=M.MatchValue(value=p.id)))

    def _one(self, condition: M.FieldCondition) -> Passage | None:
        points, _offset = self.client.scroll(
            self.collection, scroll_filter=M.Filter(must=[condition]), limit=1, with_payload=True
        )
        if not points or not points[0].payload:
            return None
        return passage_from_payload(points[0].payload)
