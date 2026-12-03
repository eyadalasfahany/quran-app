"""Ranking metrics on a hand-made ranked list."""

from core.passage import Passage
from core.ranking_metrics import scores


def page(pid: str, vol: int, start: int, end: int) -> Passage:
    return Passage(
        id=pid, source_type="book", madhhab="hanbali", source="OpenITI", book="المغني", author="ابن قدامة",
        chapter="كتاب الطهارة", title="", text="نص", raw_file="m.txt", volume=vol, page_start=start, page_end=end,
    )  # fmt: skip


RESULTS = [page("a", 1, 10, 11), page("b", 1, 30, 30), page("c", 1, 50, 51)]
EXPECTED = [
    {"volume": 1, "page": 30, "id": "x"},
    {"volume": 1, "page": 51, "id": "y"},
    {"volume": 2, "page": 5, "id": "z"},
]


def test_scores_at_k():
    s = scores(RESULTS, EXPECTED, 3)
    assert s["hit"] == 1.0
    assert s["rr"] == 1 / 2  # first relevant at rank 2
    assert s["recall"] == 2 / 3  # pages 1/30 and 1/51 found, 2/5 not
    assert s["precision"] == 2 / 3


def test_nothing_relevant_in_the_top_k():
    assert scores(RESULTS, EXPECTED, 1) == {"hit": 0.0, "recall": 0.0, "precision": 0.0, "rr": 0.0}
