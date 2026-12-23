"""Rerank claims in the fatwas branch: a chosen excerpt by a priority author is claimed first (only a reorder). Other
branches keep the chosen order. No network: the ranker is not called, the windows are built by hand."""

from core import rerank_mode
from core.branch_state import BranchState
from core.config import MAX_CLAIMS
from core.passage import Passage
from core.rerank_mode import RerankMode
from core.selection import Selection
from core.window import Window


def _window(author: str, n: int) -> Window:
    text = f"نص تجريبي {n} — ليس حكمًا."
    passage = Passage(
        id=f"fatwa-{n}", source_type="fatwa", madhhab="none", source="OpenITI", book="كتاب تجريبي",
        author=author, chapter="فتاوى", title="عنوان تجريبي", text=text, raw_file="x.txt",
    )  # fmt: skip
    return Window(passage=passage, start=0, end=len(text))


def _state(branch: str) -> BranchState:
    windows = [_window("مؤلف تجريبي", 1), _window("مؤلف تجريبي", 2), _window("عبد العزيز بن باز", 3)]
    return {"question": "سؤال تجريبي", "branch": branch, "windows": windows}  # type: ignore[typeddict-item]


def test_a_priority_authors_fatwa_is_claimed_first_in_the_fatwas_branch():
    claims, dropped = RerankMode(ranker=None).claims(Selection(found=True, chosen=[1, 2, 3]), _state("fatwas"))
    assert [c.passage_id for c in claims] == ["fatwa-3", "fatwa-1", "fatwa-2"]
    assert dropped == []


def test_with_no_priority_authors_the_order_is_unchanged(monkeypatch):
    monkeypatch.setattr(rerank_mode, "PRIORITY_AUTHORS", ())
    claims, _ = RerankMode(ranker=None).claims(Selection(found=True, chosen=[1, 2, 3]), _state("fatwas"))
    assert [c.passage_id for c in claims] == ["fatwa-1", "fatwa-2", "fatwa-3"]


def test_a_madhhab_branch_is_never_reordered():
    claims, _ = RerankMode(ranker=None).claims(Selection(found=True, chosen=[1, 2, 3]), _state("hanbali"))
    assert [c.passage_id for c in claims] == ["fatwa-1", "fatwa-2", "fatwa-3"]


def test_not_found_gives_no_claims_in_the_fatwas_branch():
    assert RerankMode(ranker=None).claims(Selection(found=False, chosen=[3]), _state("fatwas")) == ([], [])


def _five_priority_and_one_other() -> dict:
    windows = [_window("عبد العزيز بن باز", n) for n in (1, 2, 3, 4, 5)] + [_window("مؤلف تجريبي", 6)]
    return {"question": "سؤال تجريبي", "branch": "fatwas", "windows": windows}  # type: ignore[typeddict-item]


def test_the_best_other_scholars_fatwa_keeps_a_place_when_priority_authors_would_fill_the_section():
    claims, _ = RerankMode(ranker=None).claims(
        Selection(found=True, chosen=[1, 2, 3, 4, 5, 6]), _five_priority_and_one_other()
    )
    assert [c.passage_id for c in claims][:MAX_CLAIMS] == ["fatwa-1", "fatwa-2", "fatwa-3", "fatwa-6"]
    assert len(claims) == 6  # the limit is applied later, in branch_graph


def test_with_no_other_place_the_priority_authors_fill_the_section(monkeypatch):
    monkeypatch.setattr(rerank_mode, "OTHER_FATWA_PLACES", 0)
    claims, _ = RerankMode(ranker=None).claims(
        Selection(found=True, chosen=[1, 2, 3, 4, 5, 6]), _five_priority_and_one_other()
    )
    assert [c.passage_id for c in claims] == ["fatwa-1", "fatwa-2", "fatwa-3", "fatwa-4", "fatwa-5", "fatwa-6"]


def test_two_priority_and_two_other_chosen_keep_window_order_under_the_limit():
    windows = [
        _window("مؤلف تجريبي", 1),
        _window("عبد العزيز بن باز", 2),
        _window("مؤلف تجريبي", 3),
        _window("محمد بن صالح العثيمين", 4),
    ]
    state = {"question": "سؤال تجريبي", "branch": "fatwas", "windows": windows}  # type: ignore[typeddict-item]
    claims, _ = RerankMode(ranker=None).claims(Selection(found=True, chosen=[1, 2, 3, 4]), state)
    assert [c.passage_id for c in claims] == ["fatwa-2", "fatwa-4", "fatwa-1", "fatwa-3"]
