"""Rerank claims in the fatwas branch: a chosen excerpt by a priority author is claimed first (only a reorder). Other
branches keep the chosen order. No network: the ranker is not called, the windows are built by hand."""

from core import rerank_mode
from core.branch_state import BranchState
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
