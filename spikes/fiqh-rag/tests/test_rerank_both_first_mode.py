"""The evidence-first rank and prompt (DALIL_REQUIRED False, core/rerank_both_first_mode.py; developer, 15 Dec 2026).
Fakes only: a ranker that keeps the windows in order and a finder whose quote is its own text. The text is placeholder
text («نص تجريبي»), never religious text; the sign is a placeholder word too."""

from types import SimpleNamespace

import pytest

from core import dalil_signs
from core.branch_graph import BranchGraph
from core.dalil_selection_first import DalilSelectionFirst
from core.dalil_signs import compile_signs
from core.passage import Passage
from core.rerank_both_first_mode import PROMPT_FIRST, RerankBothFirstMode
from core.rerank_both_mode import RerankBothMode
from core.windows import make_windows
from tests.test_dalil_finder import SchemaFake

Q = "سؤال تجريبي"
FILLER = "نص تجريبي " * 22  # about 240 characters: two such sentences are two windows (WINDOW_CHARS is 400)
PLAIN_A = FILLER + "جملة أولى بلا إشارة."
SIGNED_B = FILLER + "جملة ثانية فيها علامة علامه."
PLAIN_C = FILLER + "جملة ثالثة بلا إشارة."
P = Passage(
    id="fixture-first-1", source_type="book", madhhab="hanbali", source="fixture", book="كتاب تجريبي",
    author="مؤلف تجريبي", chapter="باب تجريبي", title="", text=f"{PLAIN_A} {SIGNED_B} {PLAIN_C}", raw_file="f.txt",
    volume=1, page_start=1, page_end=1,
)  # fmt: skip


@pytest.fixture(autouse=True)
def placeholder_sign(monkeypatch):
    """The word «علامه» stands in for a sign of evidence here, so the test does not need a real one."""
    monkeypatch.setattr(dalil_signs, "SIGN_PATTERN", compile_signs(("علامة",)))


class FirstN:
    """A ranker that keeps the windows in their order and refuses none."""

    def top(self, query, windows, n):
        return windows[:n], 0


class FakeFinder:
    """Shows a quote as itself and finds a sign in a window exactly when its text carries one."""

    def view(self, state, claim):
        return {"shown": claim.quote}

    def span(self, view, claim):
        return [claim.quote]


def mode_with(ranker) -> RerankBothFirstMode:
    return RerankBothFirstMode(ranker, FakeFinder())


def state() -> dict:
    return {"question": Q, "query": Q, "branch": "hanbali", "passages": [P]}


def test_prepare_keeps_the_windows_without_a_sign_and_puts_the_signed_one_first():
    windows = make_windows(P)
    assert len(windows) == 3 and "علامه" in windows[1].text
    out = mode_with(FirstN()).prepare(state())
    assert [w.text for w in out["windows"]] == [windows[1].text, windows[0].text, windows[2].text]
    assert out["refused_windows"] == 0


def test_prepare_keeps_rank_order_inside_each_group_and_passes_refusals_on():
    class Refusing:
        def top(self, query, windows, n):
            return [windows[2], windows[0], windows[1]][:n], 2

    out = mode_with(Refusing()).prepare(state())
    texts = [w.text for w in out["windows"]]
    assert texts == [make_windows(P)[1].text, make_windows(P)[2].text, make_windows(P)[0].text]
    assert out["refused_windows"] == 2


def test_prompt_shows_the_question_and_the_first_order_rule_and_no_keep_out_line():
    windows = make_windows(P)
    st = {**state(), "windows": [windows[1], windows[0]]}
    prompt = mode_with(FirstN()).prompt(st)
    assert Q in prompt and "وما فيه علامة دليل منها مقدَّم" in prompt
    assert "ولا مقطعًا لا دليل فيه" not in prompt
    assert "<1> " in prompt and "<2> " in prompt and "<3> " not in prompt


def test_the_schema_allows_a_quote_with_no_evidence():
    assert RerankBothFirstMode.schema is DalilSelectionFirst
    assert "ولا مقطعًا لا دليل فيه" not in PROMPT_FIRST


def test_the_branch_graph_uses_the_first_mode_unless_evidence_is_required():
    judge = SchemaFake(replies={}, log=[])
    base = {
        "mode": "rerank",
        "grader": False,
        "rewrite": False,
        "grader_llm": judge,
        "context": 0,
        "trim": False,
        "dalil": True,
    }
    free = BranchGraph(SimpleNamespace(passages=[P]), judge, dalil_step="both", **base)
    strict = BranchGraph(SimpleNamespace(passages=[P]), judge, dalil_step="both", dalil_required=True, **base)
    assert isinstance(free.mode, RerankBothFirstMode) and free.dalil_required is False
    assert type(strict.mode) is RerankBothMode and strict.dalil_required is True
