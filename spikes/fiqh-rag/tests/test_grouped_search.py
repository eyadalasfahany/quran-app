"""Grouped search: one scoring of every passage, each group ranked inside itself, identical to the filtered search.
A tiny in-memory library (placeholder text), a built vector index in a temporary folder, a fake embedder: no network."""

import numpy as np
import pytest
from bm25s.tokenization import convert_tokenized_to_string_list

from core import hybrid_search
from core.hybrid_search import CANDIDATES, HybridSearch
from core.keyword_index import KeywordIndex, _tokens
from core.passage import Passage
from core.rrf import rrf_merge
from core.source_selection import SourceSelection
from core.top_rows import top_rows
from core.vector_index import LABELS, VectorIndex

GROUPS = {
    "hanafi": {"madhhab": "hanafi"},
    "maliki": {"madhhab": "maliki"},
    "shafii": {"madhhab": "shafii"},
    "hanbali": {"madhhab": "hanbali"},  # no passage at all
    "fatwas": {"source_type": "fatwa"},
}
QUERIES = ["alpha", "beta", "gamma", "delta", "alpha beta", "alpha gamma beta"]
VECTORS = {"alpha": [1.0, 0.0, 0.0], "beta": [0.0, 1.0, 0.0], "gamma": [0.0, 0.0, 1.0], "alpha beta": [0.6, 0.8, 0.0]}
DEFAULT_VECTOR = [0.3, 0.3, 0.9]


def make(pid: str, text: str, madhhab: str = "hanafi", fatwa: bool = False) -> Passage:
    if fatwa:
        return Passage(
            id=pid, source_type="fatwa", madhhab="none", source="IslamHouse", book="", author="مفتٍ",
            chapter="فتاوى", title="عنوان", text=text, raw_file="x", url="https://example.invalid",
        )  # fmt: skip
    return Passage(
        id=pid, source_type="book", madhhab=madhhab, source="OpenITI", book="كتاب", author="مؤلف",
        chapter="باب", title="", text=text, raw_file="x", volume=1, page_start=1, page_end=1,
    )  # fmt: skip


# row 2 has no vector (refused by the embedder): it can only be found by BM25
PASSAGES = [
    make("h-0", "FIXTURE alpha", "hanafi"),
    make("m-1", "FIXTURE alpha beta", "maliki"),
    make("h-2", "FIXTURE beta", "hanafi"),
    make("f-3", "FIXTURE alpha alpha", fatwa=True),
    make("h-4", "FIXTURE gamma", "hanafi"),
    make("s-5", "FIXTURE alpha", "shafii"),
    make("m-6", "FIXTURE beta gamma", "maliki"),
    make("h-7", "FIXTURE beta beta beta", "hanafi"),
]
VECTOR_VALUES = {0: [1.0, 0.0, 0.0], 1: [0.6, 0.8, 0.0], 3: [1.0, 0.0, 0.0], 4: [0.0, 0.0, 1.0],
                 5: [1.0, 0.0, 0.0], 6: [0.0, 1.0, 0.0], 7: [0.5, 0.5, 0.7071]}  # fmt: skip


class FakeEmbedder:
    def __init__(self):
        self.calls = 0

    def embed_query(self, text: str) -> list[float]:
        self.calls += 1
        return [0.0, 0.0, 0.0] if text == "zero" else VECTORS.get(text, DEFAULT_VECTOR)


@pytest.fixture
def search(tmp_path, monkeypatch) -> HybridSearch:
    embedder = FakeEmbedder()
    monkeypatch.setattr(hybrid_search, "EMBEDDER", embedder)
    vector = VectorIndex(tmp_path / "v")
    vector.build([(row, VECTOR_VALUES[row], {k: getattr(PASSAGES[row], k) for k in LABELS}) for row in VECTOR_VALUES])
    keyword = KeywordIndex()
    keyword.build([p.text for p in PASSAGES])
    hs = HybridSearch(PASSAGES, keyword, VectorIndex(tmp_path / "v"))
    hs.embedder = embedder  # the tests read the embedder's call count through the search
    return hs


def ids(passages: list[Passage]) -> list[str]:
    return [p.id for p in passages]


@pytest.mark.parametrize("query", QUERIES)
@pytest.mark.parametrize("k", [1, 2, 3, 5, 10])
def test_grouped_equals_filtered_for_every_group(search, query, k):
    grouped = search.search_groups(query, k, GROUPS)
    assert set(grouped) == set(GROUPS)
    for name, labels in GROUPS.items():
        assert ids(grouped[name]) == ids(search.search(query, k, **labels)), name


def test_the_embedder_is_called_once_per_grouped_search(search):
    before = search.embedder.calls
    search.search_groups("alpha", 5, GROUPS)
    assert search.embedder.calls == before + 1
    search.search("alpha", 5, madhhab="hanafi")
    assert search.embedder.calls == before + 2


def test_a_group_with_no_passage_gives_an_empty_list(search):
    assert search.search_groups("alpha", 5, GROUPS)["hanbali"] == []
    assert search.search("alpha", 5, madhhab="hanbali") == []


def test_each_group_gets_its_own_top_k_inside_its_labels(search):
    grouped = search.search_groups("alpha", 2, GROUPS)
    assert all(p.madhhab == "hanafi" for p in grouped["hanafi"]) and len(grouped["hanafi"]) == 2
    assert all(p.madhhab == "shafii" for p in grouped["shafii"]) and len(grouped["shafii"]) == 1
    assert all(p.source_type == "fatwa" for p in grouped["fatwas"]) and len(grouped["fatwas"]) == 1


def reference_filtered(search, query, k, labels):
    """The search as it was before grouping: vectors through VectorIndex.search, BM25 through bm25s's own retrieve
    with a 0/1 weight mask, RRF on the two lists. The grouped path must return the same passages in the same order.
    Exact BM25 ties are the one place bm25s's order is not specified, so both sides use the lower-row rule."""
    vec = search.vector.search(VECTORS.get(query, DEFAULT_VECTOR), CANDIDATES, **labels)
    dense = [row for row, _ in vec]
    allowed = np.array([all(getattr(p, key) == val for key, val in labels.items()) for p in PASSAGES], dtype=float)
    top = min(CANDIDATES, len(PASSAGES))  # bm25s refuses k above the corpus size
    rows, scores = search.keyword.bm25.retrieve(_tokens([query]), k=top, weight_mask=allowed, show_progress=False)
    # bm25s breaks exact ties in its own order; the rule here is the one core/top_rows.py states: lower row first
    ranked = sorted(((int(r), float(s)) for r, s in zip(rows[0], scores[0]) if s > 0), key=lambda x: (-x[1], x[0]))
    sparse = [r for r, _ in ranked][:CANDIDATES]
    return [PASSAGES[row] for row, _ in rrf_merge(dense, sparse)[:k]]


@pytest.mark.parametrize("query", QUERIES)
@pytest.mark.parametrize("k", [1, 3, 10])
def test_grouped_equals_the_reference_of_the_filtered_search(search, query, k):
    grouped = search.search_groups(query, k, GROUPS)
    for name, labels in GROUPS.items():
        assert ids(grouped[name]) == ids(reference_filtered(search, query, k, labels)), (name, query)


def test_a_refused_passage_has_no_vector_and_positions_map_to_rows(search):
    # with the query «beta» the hanafi vectors rank h-7 first; a position read as a row would give m-6 instead
    assert search.vector.row_numbers().tolist() == [0, 1, 3, 4, 5, 6, 7]  # no row 2
    assert ids(search.search("beta", 1, madhhab="hanafi")) == ["h-7"]
    assert ids(search.search_groups("beta", 1, {"hanafi": {"madhhab": "hanafi"}})["hanafi"]) == ["h-7"]


def test_a_refused_passage_can_still_come_from_bm25(search):
    # h-2 has no vector, but its text has the term «beta»: BM25 ranks it, and RRF keeps it
    assert "h-2" in ids(search.search("beta", 10, madhhab="hanafi"))


def test_ties_keep_row_order(search):
    # h-0, f-3 and s-5 have the same vector for «alpha»; h-0 and s-5 also tie in BM25: row order decides
    got = ids(search.search("alpha", 10))
    assert got.index("h-0") < got.index("s-5")


def test_masks_are_built_once_and_reused(search):
    search.search_groups("alpha", 3, GROUPS)
    built = dict(search._masks)
    search.search_groups("beta", 3, GROUPS)
    search.search("gamma", 3, madhhab="hanafi")
    assert set(search._masks) == set(built)
    assert all(search._masks[key] is built[key] for key in built)


def test_an_unknown_label_is_refused(search):
    with pytest.raises(ValueError):
        search.search_groups("alpha", 3, {"x": {"colour": "red"}})


def test_a_zero_query_is_refused(search):
    with pytest.raises(ValueError):
        search.search_groups("zero", 3, GROUPS)


def test_the_selection_order_is_the_order_of_scores(search):
    scores = search.vector.scores(VECTORS["alpha"])
    assert [int(search.vector.row_numbers()[p]) for p in top_rows(scores, None, 3)] == [0, 3, 5]


def test_top_rows_orders_best_first_and_ties_by_lower_index():
    scores = np.array([0.5, 0.9, 0.9, 0.1, 0.9], dtype=np.float32)
    assert top_rows(scores, None, 3) == [1, 2, 4]
    assert top_rows(scores, None, 10) == [1, 2, 4, 0, 3]


def test_top_rows_keeps_only_the_allowed_rows():
    scores = np.array([0.5, 0.9, 0.9, 0.1, 0.9], dtype=np.float32)
    allowed = np.array([True, False, True, True, False])
    assert top_rows(scores, allowed, 2) == [2, 0]
    assert top_rows(scores, np.array([0, 1, 0, 0, 0]), 5) == [1]  # a 0/1 mask works too
    assert top_rows(scores, np.zeros(5, dtype=bool), 3) == []


def test_top_rows_drops_zero_scores_when_positive_only():
    scores = np.array([0.0, 2.0, 0.0, 1.0], dtype=np.float32)
    assert top_rows(scores, None, 10, positive=True) == [1, 3]
    assert top_rows(scores, None, 10) == [1, 3, 0, 2]  # without it, zeros come after, in row order
    assert top_rows(np.zeros(3, dtype=np.float32), None, 2, positive=True) == []


def test_top_rows_with_no_rows_or_no_n():
    assert top_rows(np.zeros(0, dtype=np.float32), None, 3) == []
    assert top_rows(np.array([1.0, 2.0]), None, 0) == []


def test_bm25_scores_are_the_scores_retrieve_ranks_by():
    texts = ["FIXTURE alpha", "FIXTURE alpha alpha beta", "FIXTURE gamma", "FIXTURE beta beta", "FIXTURE delta"]
    kw = KeywordIndex()
    kw.build(texts)
    for query in ["alpha", "beta alpha", "gamma zeta", "zeta"]:
        mine = kw.scores(query)
        rows, retrieved = kw.bm25.retrieve(_tokens([query]), k=len(texts), show_progress=False)
        by_row = dict(zip(rows[0].tolist(), retrieved[0].tolist()))
        for row in range(len(texts)):
            assert float(mine[row]) == pytest.approx(by_row.get(row, 0.0), abs=1e-6), (query, row)
        expected = [int(r) for r, s in zip(rows[0], retrieved[0]) if s > 0]
        assert top_rows(mine, None, 5, positive=True) == expected[:5], query


def test_bm25_tokens_are_the_ones_retrieve_uses():
    assert convert_tokenized_to_string_list(_tokens(["Alpha"]))[0] == ["alpha"]
    kw = KeywordIndex()
    kw.build(["FIXTURE alpha", "FIXTURE beta"])
    assert kw.scores("alpha")[0] > 0 and kw.scores("alpha")[1] == 0
    assert kw.scores("unknownword").tolist() == [0.0, 0.0]  # a term outside the index scores nothing
    assert len(kw.scores("")) == 2 and not kw.scores("").any()


def test_keyword_search_still_returns_row_and_score_for_positive_rows(search):
    got = search.keyword.search("alpha", 10)
    assert got and all(s > 0 for _, s in got)
    assert [r for r, _ in got] == top_rows(search.keyword.scores("alpha"), None, 10, positive=True)


def test_candidates_is_the_documented_value():
    assert CANDIDATES == 30


def test_left_out_books_and_authors_are_never_returned_and_others_still_fill_k(search):
    library = [
        make("h-a", "FIXTURE alpha", "hanafi"),
        make("h-b", "FIXTURE alpha beta", "hanafi"),
        make("f-c", "FIXTURE alpha", fatwa=True),
    ]
    library[0] = Passage(**{**library[0].__dict__, "book": "كتاب متروك"})
    search.passages = library
    search.keyword = KeywordIndex()
    search.keyword.build([p.text for p in library])
    search.vector.build([(row, [1.0, 0.0, 0.0], {k: getattr(p, k) for k in LABELS}) for row, p in enumerate(library)])
    search._masks.clear()
    exclude = SourceSelection(excluded_books=frozenset({"كتاب متروك"}), excluded_authors=frozenset({"مفتٍ"}))
    found = search.search_groups("alpha", 5, GROUPS, exclude)
    assert ids(found["hanafi"]) == ["h-b"]
    assert found["fatwas"] == []
    assert ids(search.search_groups("alpha", 5, GROUPS)["hanafi"]) == ["h-a", "h-b"]  # nothing left out: as before
