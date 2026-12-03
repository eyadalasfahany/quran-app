"""Ranking metrics on a hand-made ranked list: by answer words when a label has them, by page otherwise."""

from core.passage import Passage
from core.ranking_metrics import phrases, scores


def page(pid: str, vol: int, start: int, end: int, text: str = "نص") -> Passage:
    return Passage(
        id=pid, source_type="book", madhhab="hanbali", source="OpenITI", book="المغني", author="ابن قدامة",
        chapter="كتاب الطهارة", title="", text=text, raw_file="m.txt", volume=vol, page_start=start, page_end=end,
    )  # fmt: skip


RESULTS = [page("a", 1, 10, 11), page("b", 1, 30, 30), page("c", 1, 50, 51)]
EXPECTED = [
    {"volume": 1, "page": 30, "id": "x"},
    {"volume": 1, "page": 51, "id": "y"},
    {"volume": 2, "page": 5, "id": "z"},
]
RULING = "يوما وليلة للمقيم، وثلاثة أيام ولياليهن للمسافر"


def test_scores_at_k_by_page():
    s = scores(RESULTS, EXPECTED, 3)
    assert s["hit"] == 1.0
    assert s["rr"] == 1 / 2  # first relevant at rank 2
    assert s["recall"] == 2 / 3  # pages 1/30 and 1/51 found, 2/5 not
    assert s["precision"] == 2 / 3


def test_nothing_relevant_in_the_top_k():
    assert scores(RESULTS, EXPECTED, 1) == {"hit": 0.0, "recall": 0.0, "precision": 0.0, "rr": 0.0}


def test_answer_words_follow_the_text_when_the_passages_are_recut():
    # the label was made when the ruling sat in the passage starting on page 208; a re-cut moved it to 209
    expected = [{"volume": 1, "page": 208, "id": "old-208", "answer": [RULING]}]
    recut = [
        page("p207", 1, 207, 209, "فصل في لبس الخف قبل كمال الطهارة."),
        page("p209", 1, 209, 210, f"مسألة: قال: ({RULING}) ."),
    ]
    s = scores(recut, expected, 2)
    assert s["hit"] == 1.0 and s["recall"] == 1.0
    assert s["rr"] == 1 / 2 and s["precision"] == 1 / 2  # the neighbour covering page 208 gets no credit


def test_an_answer_split_over_two_passages_is_found_only_if_both_are_there():
    expected = [
        {
            "volume": 1,
            "page": 5,
            "id": "x",
            "answer": ["الجزء الأول من الجواب في هذا الموضع", "والجزء الثاني منه في الذي يليه"],
        }
    ]
    first, second = (
        page("a", 1, 5, 5, "… الجزء الأول من الجواب في هذا الموضع"),
        page("b", 1, 6, 6, "والجزء الثاني منه في الذي يليه …"),
    )
    assert scores([first, second], expected, 2)["recall"] == 1.0
    assert scores([first], expected, 1)["recall"] == 0.0 and scores([first], expected, 1)["hit"] == 1.0


def test_phrases_split_at_ellipses_and_drop_short_ones():
    assert phrases([f"{RULING} … قال أحمد", "قصير"]) == [RULING]
