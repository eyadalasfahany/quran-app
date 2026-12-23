"""QdrantSectionNeighbours: joins a passage with its section neighbours read from Qdrant, and fetches each passage's
neighbours once. Fake client only; placeholder text («نص تجريبي — ليس حكمًا»), never religious text."""

from dataclasses import asdict
from types import SimpleNamespace

from core.passage import Passage
from core.qdrant_neighbours import QdrantSectionNeighbours


def passage(pid: str, text: str, next_id: str | None) -> Passage:
    return Passage(
        id=pid, source_type="book", madhhab="hanbali", source="fixture", book="كتاب تجريبي", author="مؤلف تجريبي",
        chapter="باب تجريبي", title="", text=text, raw_file="f.txt", volume=1, page_start=1, page_end=1,
        next_id=next_id, section_id="sec-1",
    )  # fmt: skip


A = passage("s-1", "نص تجريبي أول — ليس حكمًا.", "s-2")
B = passage("s-2", "نص تجريبي ثان — ليس حكمًا.", "s-3")
C = passage("s-3", "نص تجريبي ثالث — ليس حكمًا.", None)


class FakeClient:
    """Answers scroll() by the filter's key and value, and counts the calls."""

    def __init__(self, passages: list[Passage]):
        self.passages, self.calls = passages, 0

    def scroll(self, collection, scroll_filter, limit, with_payload):
        self.calls += 1
        condition = scroll_filter.must[0]
        key, value = condition.key, condition.match.value
        hits = [p for p in self.passages if getattr(p, key) == value][:limit]
        return [SimpleNamespace(payload=asdict(p)) for p in hits], None


def test_joined_reads_the_previous_and_next_passage():
    client = FakeClient([A, B, C])
    joined, parts = QdrantSectionNeighbours(client, "c").joined(B)
    assert A.text in joined.text and B.text in joined.text and C.text in joined.text
    assert any(q is B for q, _, _ in parts)


def test_a_passage_is_read_from_qdrant_once():
    client = FakeClient([A, B, C])
    neighbours = QdrantSectionNeighbours(client, "c")
    first = neighbours.joined(B)
    reads = client.calls
    second = neighbours.joined(B)
    assert client.calls == reads == 2 and first[0].text == second[0].text
    assert any(q is B for q, _, _ in second[1])  # the caller's own object, as before the cache
