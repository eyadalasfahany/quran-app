"""Library label batches: the batches partition the library, batch 1 is unchanged by the batch refactor, and the readers'
check reads an explicit draft and snapshot. No network and no search index."""

import importlib
import json
import sys

from core.book import BOOKS
from core.config import ROOT
from core.library_batches import LABEL_BATCHES
from core.library_books import LIBRARY

sys.path.insert(0, str(ROOT / "library-picks"))
build_library_labels = importlib.import_module("build_library_labels")
check_picks = importlib.import_module("check_picks")

SPIKE_KEYS = {b.key for b in BOOKS}
BATCH1_KEYS = {b.key for b in LABEL_BATCHES["batch1"][0]}
BATCH2_KEYS = {b.key for b in LABEL_BATCHES["batch2"][0]}
BATCH3_KEYS = {b.key for b in LABEL_BATCHES["batch3"][0]}
BATCH4_KEYS = {b.key for b in LABEL_BATCHES["batch4"][0]}


def silent(_message: str) -> None:
    pass


def test_batches_are_disjoint_and_with_the_spike_books_are_the_library():
    assert len({b.key for b in LIBRARY}) == len(LIBRARY)
    assert not BATCH1_KEYS & BATCH2_KEYS
    assert not BATCH1_KEYS & BATCH3_KEYS
    assert not BATCH2_KEYS & BATCH3_KEYS
    assert not BATCH1_KEYS & SPIKE_KEYS
    assert not BATCH2_KEYS & SPIKE_KEYS
    assert not BATCH3_KEYS & SPIKE_KEYS
    assert not BATCH4_KEYS & (BATCH1_KEYS | BATCH2_KEYS | BATCH3_KEYS | SPIKE_KEYS)
    assert BATCH1_KEYS | BATCH2_KEYS | BATCH3_KEYS | BATCH4_KEYS | SPIKE_KEYS == {b.key for b in LIBRARY}


def test_batch1_excludes_the_spike_books_and_batches_have_their_own_files():
    assert len(BATCH1_KEYS) == 16
    assert len(BATCH2_KEYS) == 20
    assert LABEL_BATCHES["batch1"][1] == ROOT / "library_labels.draft.json"
    assert LABEL_BATCHES["batch1"][2] == ROOT / "library-picks"
    assert LABEL_BATCHES["batch2"][1] == ROOT / "library_labels.batch2.draft.json"
    assert LABEL_BATCHES["batch2"][2] == ROOT / "library-picks" / "batch2"
    assert LABEL_BATCHES["batch4"][1] == ROOT / "library_labels.batch4.draft.json"
    assert LABEL_BATCHES["batch4"][2] == ROOT / "library-picks" / "batch4"


def test_all_batches_reproduce_the_built_library_sets_exactly():
    cases_by_set, rewrites, counts = build_library_labels.build(log=silent)
    draft_cards = sum(len(json.loads(draft.read_text(encoding="utf-8"))) for _, draft, _ in LABEL_BATCHES.values())
    assert counts["cards"] == draft_cards
    # every neighbour a reader named is already in its batch's snapshot, so nothing is taken from the library
    assert rewrites == {}
    for name, cases in cases_by_set.items():
        built = (ROOT / name.replace(".json", ".library.json")).read_text(encoding="utf-8")
        assert json.dumps(cases, ensure_ascii=False, indent=2) + "\n" == built


def test_a_later_batch_only_adds_after_batch1_labels():
    """Batch 1 alone gives exactly the start of every built expected list: later batches never change its labels."""
    alone, _, _ = build_library_labels.build(batches={"batch1": LABEL_BATCHES["batch1"]}, log=silent)
    for name, cases in alone.items():
        built = json.loads((ROOT / name.replace(".json", ".library.json")).read_text(encoding="utf-8"))
        for case, full in zip(cases, built, strict=True):
            for branch, expected in case["expected"].items():
                assert full["expected"][branch][: len(expected)] == expected


def test_a_batch_without_pick_files_is_skipped(tmp_path):
    logged = []
    cases_by_set, rewrites, counts = build_library_labels.build(
        batches={"empty": (LABEL_BATCHES["batch2"][0], ROOT / "missing.json", tmp_path)}, log=logged.append
    )
    assert logged == ["empty: no pick files yet, skipped"]
    assert rewrites == {} and counts["added"] == 0
    for name, cases in cases_by_set.items():
        assert cases == json.loads((ROOT / name).read_text(encoding="utf-8"))


def test_check_picks_load_reads_an_explicit_draft_and_snapshot(tmp_path):
    text = "نص تجريبي — ليس حكمًا، وهو لاختبار الدالة فقط"  # long enough for a quotation (25+ characters)
    draft = tmp_path / "draft.json"
    draft.write_text(
        json.dumps([{"card": "d01-hanafi", "candidates": [{"passage_id": "tiny-1.1-1"}]}], ensure_ascii=False),
        encoding="utf-8",
    )
    snapshot = tmp_path / "snapshot.jsonl"
    snapshot.write_text(json.dumps({"id": "tiny-1.1-1", "text": text}, ensure_ascii=False) + "\n", encoding="utf-8")
    cards, texts = check_picks.load(draft, snapshot)
    assert set(cards) == {"d01-hanafi"}
    assert texts == {"tiny-1.1-1": text}
    pick = {
        "d01-hanafi": {
            "picks": ["tiny-1.1-1"],
            "none": False,
            "reasons": {"tiny-1.1-1": "يذكر: «نص تجريبي — ليس حكمًا، وهو لاختبار الدالة فقط»"},
            "missing": "",
            "web_sources": [],
        }
    }
    assert check_picks.problems(pick, cards, texts) == []
