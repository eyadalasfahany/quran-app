"""Section neighbours read from Qdrant payloads (`id` / `next_id`), same join rules as SectionNeighbours.

The file search holds every passage in RAM and builds prev/next once. Production has 413k passages in Qdrant, so each
join fetches at most two extra points (the previous, by `next_id == this id`; the next, by `id == this next_id`).
"""

from qdrant_client import QdrantClient
from qdrant_client import models as M

from core.passage import Passage
from core.passage_payload import passage_from_payload
from core.section_neighbours import SectionNeighbours


class QdrantSectionNeighbours:
    def __init__(self, client: QdrantClient, collection: str):
        self.client, self.collection = client, collection

    def joined(self, p: Passage) -> tuple[Passage, list[tuple[Passage, int, int]]]:
        chain = [q for q in (self._prev(p), p, self._get(p.next_id)) if q is not None]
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
