"""AnswerFocus (ADR 0110): the answer part of each kept quote as code-point offsets; a fake trimmer, no API, no index.
Placeholder text only («نص تجريبي»), never real religious text."""

import dataclasses

import pytest
from langgraph.graph import END, START, StateGraph

from core import graph_factory
from core.answer_focus import AnswerFocus, offsets
from core.branches import BRANCHES
from core.claim import Claim
from core.fiqh_graph import FiqhGraph
from core.graph_factory import GraphFactory
from core.quote_trimmer import QuoteTrimmer
from core.summary import Summary
from core.summary_sentence import SummarySentence
from tests.fake_graph import PLACEHOLDER, branch, claim, passage

ARABIC = "ذَهَبَ الرَّجُلُ إلى السُّوقِ ثم رجع"  # placeholder words with tashkeel: offsets count code points


class ScriptedTrimmer(QuoteTrimmer):
    """Returns the given replacement for each claim, in call order; records the calls it was given."""

    def __init__(self, replies: dict[str, str | Exception]):
        self.replies, self.calls = replies, []

    def trim(self, question, claims, passages_for):
        self.calls.append((question, [c.quote for c in claims], passages_for))
        out, stats = [], []
        for c in claims:
            reply = self.replies.get(c.quote, c.quote)
            if isinstance(reply, Exception):
                raise reply
            out.append(Claim(passage_id=c.passage_id, quote=reply))
            stats.append({})
        return out, stats


def state_with(**branches) -> dict:
    return {"question": "سؤال تجريبي", "branches": branches}


def test_offsets_are_the_position_of_the_trimmed_text_end_exclusive():
    assert offsets("أ ب ج د", "ب ج") == {"start": 2, "end": 5}


def test_offsets_of_the_whole_quote_or_no_quote_are_none():
    assert offsets("أ ب ج", "أ ب ج") is None
    assert offsets("أ ب ج", "") is None


def test_text_that_is_not_in_the_quote_has_no_offsets():
    assert offsets("أ ب ج", "س ص") is None


def test_offsets_count_code_points_with_tashkeel():
    trimmed = "الرَّجُلُ"
    got = offsets(ARABIC, trimmed)
    assert got == {"start": len("ذَهَبَ "), "end": len("ذَهَبَ ") + len(trimmed)}
    assert ARABIC[got["start"] : got["end"]] == trimmed


def test_the_focus_step_gives_one_focus_per_kept_quote_in_order():
    first, second = claim("h-1", ARABIC), claim("h-1", PLACEHOLDER)
    trimmer = ScriptedTrimmer({ARABIC: "الرَّجُلُ"})  # the second quote is kept whole
    out = AnswerFocus(trimmer).focus(state_with(hanafi=branch(kept=[first, second], passages=[passage("h-1")])))
    start = len("ذَهَبَ ")
    assert out == {"focus": {"hanafi": [{"start": start, "end": start + len("الرَّجُلُ")}, None]}}


def test_a_quote_the_trimmer_leaves_whole_has_no_focus():
    trimmer = ScriptedTrimmer({})
    out = AnswerFocus(trimmer).focus(state_with(hanafi=branch(kept=[claim("h-1")], passages=[passage("h-1")])))
    assert out == {"focus": {"hanafi": [None]}}


def test_a_trimmer_error_gives_none_for_that_branch_and_never_raises():
    trimmer = ScriptedTrimmer({ARABIC: RuntimeError("model down"), PLACEHOLDER: "نص تجريبي"})
    state = state_with(
        hanafi=branch(kept=[claim("h-1", ARABIC)], passages=[passage("h-1")]),
        shafii=branch(kept=[claim("s-1", PLACEHOLDER)], passages=[passage("s-1", "shafii")]),
    )
    out = AnswerFocus(trimmer).focus(state)
    assert out["focus"]["hanafi"] == [None]
    assert out["focus"]["shafii"] == [{"start": 0, "end": len("نص تجريبي")}]


def test_branches_without_kept_quotes_are_left_out():
    out = AnswerFocus(ScriptedTrimmer({})).focus(state_with(hanafi=branch(), maliki=branch(fallback=["x"])))
    assert out == {"focus": {}}


def test_the_question_is_the_condensed_one_when_there_is_one():
    trimmer = ScriptedTrimmer({})
    state = {**state_with(hanafi=branch(kept=[claim("h-1")], passages=[passage("h-1")])), "condensed_question": "س م"}
    AnswerFocus(trimmer).focus(state)
    assert trimmer.calls[0][0] == "س م"


def test_the_passage_is_the_shown_one_when_there_is_one_else_the_passage_by_id():
    widened = passage("h-1")
    own = passage("h-2")
    seen = {}

    class Recording(ScriptedTrimmer):
        def trim(self, question, claims, passages_for):
            seen.update({c.passage_id: passages_for(c) for c in claims})
            return [*claims], [{}] * len(claims)

    result = branch(kept=[claim("h-1"), claim("h-2")], passages=[own, widened])
    result["shown"] = {"h-1": dataclasses.replace(widened, id="h-1", text="نص مجمع")}
    AnswerFocus(Recording({})).focus(state_with(hanafi=result))
    assert seen["h-1"].text == "نص مجمع"
    assert seen["h-2"] is own


def test_branches_run_in_parallel_each_with_its_own_result():
    trimmer = ScriptedTrimmer({ARABIC: "السُّوقِ", PLACEHOLDER: "نص تجريبي"})
    state = state_with(
        hanafi=branch(kept=[claim("h-1", ARABIC)], passages=[passage("h-1")]),
        maliki=branch(kept=[claim("m-1", PLACEHOLDER)], passages=[passage("m-1", "maliki")]),
    )
    out = AnswerFocus(trimmer).focus(state)
    assert set(out["focus"]) == {"hanafi", "maliki"}
    assert out["focus"]["maliki"] == [{"start": 0, "end": len("نص تجريبي")}]
    assert out["focus"]["hanafi"][0]["end"] - out["focus"]["hanafi"][0]["start"] == len("السُّوقِ")


class FakeBranch:
    """A branch subgraph that keeps one quote in hanafi (the shown quote is the placeholder)."""

    def compile(self):
        g = StateGraph(dict)
        g.add_node("x", lambda st: {"kept": [claim("h-1", ARABIC)], "passages": [passage("h-1")]})
        g.add_edge(START, "x")
        g.add_edge("x", END)
        return g.compile()


class FakeSummarizer:
    def __init__(self):
        self.calls = []

    def summarize(self, state):
        self.calls.append(sorted(state["branches"]))
        return {"summary": Summary(sentences=[SummarySentence(cites=[1], about=["hanafi"], text="نص تجريبي")])}


def test_a_graph_with_focus_runs_it_after_the_branches_in_parallel_with_the_summary():
    summarizer = FakeSummarizer()
    trimmer = ScriptedTrimmer({ARABIC: "الرَّجُلُ"})
    graph = FiqhGraph(FakeBranch(), summarizer, None, None, None, AnswerFocus(trimmer)).compile()
    assert "focus" in graph.get_graph().nodes and "summarize" in graph.get_graph().nodes
    final = graph.invoke({"question": "س"})
    assert summarizer.calls == [sorted(BRANCHES)]  # with no search every branch runs, as in test_summary
    assert set(final["focus"]) == set(BRANCHES)
    assert final["focus"]["hanafi"][0] is not None
    assert final["summary"] is not None


def test_a_graph_with_focus_and_no_summarizer_still_publishes_the_focus():
    trimmer = ScriptedTrimmer({ARABIC: "الرَّجُلُ"})
    final = FiqhGraph(FakeBranch(), None, None, None, None, AnswerFocus(trimmer)).compile().invoke({"question": "س"})
    assert final["focus"]["hanafi"][0] is not None
    assert "summary" not in final


def test_a_graph_without_focus_has_no_focus_node():
    graph = FiqhGraph(FakeBranch(), None).compile()
    assert "focus" not in graph.get_graph().nodes
    assert "focus" not in graph.invoke({"question": "س"})


@pytest.fixture
def recorded(monkeypatch):
    """GraphFactory.build with no API and no index: records the FiqhGraph arguments (the focus is the last one)."""
    record = {}

    class Recorder:
        def compile(self):
            return self

    def fake_fiqh(*args):
        record["args"] = args
        return Recorder()

    monkeypatch.setattr(graph_factory, "chat", lambda **kwargs: dict(kwargs))
    monkeypatch.setattr(graph_factory, "BranchGraph", lambda *args, **kwargs: Recorder())
    monkeypatch.setattr(graph_factory, "QueryCondenser", lambda llm: ("condenser", llm))
    monkeypatch.setattr(graph_factory, "FiqhGraph", fake_fiqh)
    monkeypatch.setattr(graph_factory, "ModelTrimmer", lambda llm, **kwargs: ("trimmer", llm))  # no tool binding here
    return record


def factory(**kwargs) -> GraphFactory:
    options = {"library": False, "mode": "rerank", "grader": False, "extract": False, "trim": False, "rewrite": False}
    return GraphFactory(**options, context=0, summary=False, **kwargs)


def test_the_factory_builds_the_focus_step_when_switched_on(recorded):
    factory(focus=True).build(object())
    assert isinstance(recorded["args"][-1], AnswerFocus)


def test_the_factory_builds_no_focus_step_when_switched_off(recorded):
    factory(focus=False).build(object())
    assert recorded["args"][-1] is None


def test_the_focus_trimmer_is_the_grader_model_with_its_fallback(recorded, monkeypatch):
    seen = {}

    def fake_trimmer(llm, **kwargs):
        seen["llm"], seen["kwargs"] = llm, kwargs
        return ("trimmer", llm)

    monkeypatch.setattr(graph_factory, "ModelTrimmer", fake_trimmer)
    monkeypatch.setattr(graph_factory, "grader_llms", lambda: ("grader", "fallback"))
    factory(focus=True).build(object())
    assert seen["llm"] == "grader"
    assert seen["kwargs"] == {"fallback": "fallback", "attempts": graph_factory.GRADER_ATTEMPTS}


def test_the_focus_is_on_by_default_and_off_for_a_factory_built_with_focus_false():
    assert factory().focus is True
    assert factory(focus=False).focus is False
