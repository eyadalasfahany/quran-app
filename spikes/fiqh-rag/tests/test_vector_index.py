"""The memory-mapped vector index: written in batches, reopened, searched exactly. Tiny vectors in a temporary folder."""

import json

import numpy as np
import pytest

from core.vector_index import LABELS, META_FILE, VECTORS_FILE, VectorIndex


def labels(madhhab="hanafi", source="كتاب", chapter="باب"):
    return {"madhhab": madhhab, "source_type": "book", "source": source, "book": "ب", "chapter": chapter}


ROWS = [
    (0, [1.0, 0.0, 0.0], labels("hanafi")),
    (1, [0.0, 2.0, 0.0], labels("maliki")),
    (2, [0.6, 0.8, 0.0], labels("hanafi")),
    (3, [3.0, 0.0, 4.0], labels("hanafi", source="آخر")),
    (4, [-1.0, 0.0, 0.0], labels("maliki")),
]


def reference(rows, query, k, keep=lambda r: True):
    """Brute-force cosine in numpy, the reference the index must match."""
    q = np.asarray(query, dtype=np.float64)
    q = q / np.linalg.norm(q)
    hits = []
    for row, vec, lab in rows:
        if not keep(lab):
            continue
        v = np.asarray(vec, dtype=np.float64)
        n = np.linalg.norm(v)
        hits.append((row, float(v @ q / n) if n else 0.0))
    hits.sort(key=lambda h: -h[1])  # stable: file order on ties
    return hits[:k]


def test_create_add_in_two_batches_close_then_reopen_and_search(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.create(3)
    index.add(ROWS[:2])
    index.add(ROWS[2:])
    index.close()
    assert (tmp_path / "v" / VECTORS_FILE).stat().st_size == 5 * 3 * 4
    assert json.loads((tmp_path / "v" / META_FILE).read_text()) == {
        "dims": 3, "count": 5, "distance": "cosine", "format": 1,
    }  # fmt: skip

    reopened = VectorIndex(tmp_path / "v")
    got = reopened.search([1.0, 0.0, 0.0], 5)
    want = reference(ROWS, [1.0, 0.0, 0.0], 5)
    assert [r for r, _ in got] == [r for r, _ in want]
    assert [s for _, s in got] == pytest.approx([s for _, s in want], abs=1e-6)
    reopened.close()


def test_search_returns_the_top_k_in_order_with_cosine_scores(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.build(ROWS)
    got = VectorIndex(tmp_path / "v").search([0.0, 1.0, 0.0], 3)
    assert [r for r, _ in got] == [1, 2, 0]  # scores 1.0, 0.8, then the zero scores in file order (rows 0, 3, 4)
    assert [s for _, s in got] == pytest.approx([1.0, 0.8, 0.0], abs=1e-6)
    assert [r for r, _ in got] == [r for r, _ in reference(ROWS, [0.0, 1.0, 0.0], 3)]
    assert all(isinstance(r, int) and isinstance(s, float) for r, s in got)


def test_label_filter_keeps_only_matching_rows(tmp_path):
    VectorIndex(tmp_path / "v").build(ROWS)
    index = VectorIndex(tmp_path / "v")
    got = index.search([1.0, 0.0, 0.0], 10, madhhab="maliki")
    want = reference(ROWS, [1.0, 0.0, 0.0], 10, lambda lab: lab["madhhab"] == "maliki")
    assert [r for r, _ in got] == [r for r, _ in want] == [1, 4]
    assert [s for _, s in got] == pytest.approx([s for _, s in want], abs=1e-6)
    assert [r for r, _ in index.search([1.0, 0.0, 0.0], 10, madhhab="hanafi", source="آخر")] == [3]
    index.close()


def test_k_larger_than_the_matches_returns_all_matches(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.build(ROWS)
    got = VectorIndex(tmp_path / "v").search([1.0, 0.0, 0.0], 50, madhhab="maliki")
    assert len(got) == 2
    assert VectorIndex(tmp_path / "v").search([1.0, 0.0, 0.0], 0) == []


def test_no_match_returns_an_empty_list(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.build(ROWS)
    assert VectorIndex(tmp_path / "v").search([1.0, 0.0, 0.0], 5, madhhab="shafii") == []


def test_ties_keep_file_order(tmp_path):
    rows = [(7, [1.0, 0.0], labels()), (3, [2.0, 0.0], labels()), (9, [0.0, 1.0], labels())]
    index = VectorIndex(tmp_path / "v")
    index.build(rows)
    got = VectorIndex(tmp_path / "v").search([1.0, 0.0], 2)
    assert [r for r, _ in got] == [7, 3]  # equal scores: the row written first comes first


def test_unknown_label_is_refused(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.build(ROWS)
    with pytest.raises(ValueError):
        VectorIndex(tmp_path / "v").search([1.0, 0.0, 0.0], 3, colour="red")


def test_unbuilt_folder_is_refused_with_a_clear_message(tmp_path):
    index = VectorIndex(tmp_path / "empty")
    with pytest.raises(FileNotFoundError, match="no built vector index"):
        index.search([1.0, 0.0, 0.0], 3)
    index.create(3)
    index.add(ROWS[:1])
    with pytest.raises(FileNotFoundError):
        VectorIndex(tmp_path / "empty").search([1.0, 0.0, 0.0], 3)  # still being written: not built yet
    index.close()


def test_zero_query_is_refused(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.build(ROWS)
    with pytest.raises(ValueError):
        VectorIndex(tmp_path / "v").search([0.0, 0.0, 0.0], 3)


def test_stored_vectors_are_normalised_and_zero_vectors_stay_zero(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.build([(0, [3.0, 4.0], labels()), (1, [0.0, 0.0], labels())])
    stored = np.fromfile(tmp_path / "v" / VECTORS_FILE, dtype=np.float32).reshape(2, 2)
    assert stored[0] == pytest.approx([0.6, 0.8], abs=1e-6)
    assert np.allclose(stored[1], 0.0)
    got = VectorIndex(tmp_path / "v").search([3.0, 4.0], 2)
    assert got[0][0] == 0 and got[0][1] == pytest.approx(1.0, abs=1e-6)
    assert got[1] == (1, 0.0)


def test_add_with_wrong_size_is_refused(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.create(3)
    with pytest.raises(ValueError):
        index.add([(0, [1.0, 2.0], labels())])
    index.close()


def test_labels_file_holds_only_the_label_keys(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.build([(0, [1.0, 0.0], {**labels(), "extra": "x"})])
    line = json.loads((tmp_path / "v" / "labels.jsonl").read_text().splitlines()[0])
    assert set(line) == set(LABELS)


def test_create_empties_an_existing_index(tmp_path):
    index = VectorIndex(tmp_path / "v")
    index.build(ROWS)
    VectorIndex(tmp_path / "v").build(ROWS[:1])
    assert [r for r, _ in VectorIndex(tmp_path / "v").search([1.0, 0.0, 0.0], 10)] == [0]
