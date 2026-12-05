"""The answer grader and the branch graph with a grader fallback (developer, 5 Dec 2026: DeepSeek first, the 550B when
DeepSeek gives no verdict). Fakes only; the text is placeholder text («نص تجريبي — ليس حكمًا»), never religious text."""

from typing import Any

import pytest
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from requests.exceptions import Timeout

from core import retry
from core.answer_grader import AnswerGrader
from core.branch_graph import BranchGraph
from core.claim import Claim
from core.config import GRADER_ATTEMPTS, RETRIES
from core.grade import Grade
from core.tool_caller import ToolCaller

Q = "سؤال تجريبي"
QA = "نص تجريبي ١ — ليس حكمًا. جملة تجريبية أولى للاختبار فقط."
QB = "نص تجريبي ٢ — ليس حكمًا. جملة تجريبية ثانية للاختبار فقط."
A = Claim(passage_id="fixture-1-1", quote=QA)
B = Claim(passage_id="fixture-1-2", quote=QB)


class ScriptedModel(BaseChatModel):
    """Answers with the given message, or raises the given exception, on every call."""

    reply: Any = None
    calls: int = 0

    def _llm_type(self) -> str:
        return "scripted"

    def bind_tools(self, tools, **kwargs):
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        self.calls += 1
        if isinstance(self.reply, Exception):
            raise self.reply
        return ChatResult(generations=[ChatGeneration(message=self.reply)])


def accepts(*numbers: int) -> AIMessage:
    call = {"name": "Grade", "args": {"accepted": list(numbers)}, "id": "call_1"}
    return AIMessage(content="", tool_calls=[call])


NO_TOOL = AIMessage(content=QA)  # a reply with no tool call


@pytest.fixture(autouse=True)
def no_pause_and_a_fresh_count(monkeypatch):
    monkeypatch.setattr(retry, "PAUSE", 0)
    monkeypatch.setattr(ToolCaller, "fallbacks_used", 0)


def state(kept: list[Claim]) -> dict:
    return {"question": Q, "branch": "hanbali", "kept": kept}


def test_deepseek_without_a_tool_call_hands_the_grade_to_the_fallback_which_keeps_quote_one():
    primary, fallback = ScriptedModel(reply=NO_TOOL), ScriptedModel(reply=accepts(1))
    grader = AnswerGrader(primary, fallback=fallback, attempts=GRADER_ATTEMPTS)
    out = grader.grade(state([A, B]))
    assert out["kept"] == [A] and "grade_error" not in out
    assert [r["passage_id"] for r in out["rejected"]] == [B.passage_id]
    assert fallback.calls == 1 and ToolCaller.fallbacks_used == 1


def test_a_verdict_that_rejects_every_quote_is_a_verdict_and_never_asks_the_fallback():
    primary, fallback = ScriptedModel(reply=accepts()), ScriptedModel(reply=accepts(1, 2))
    out = AnswerGrader(primary, fallback=fallback).grade(state([A, B]))
    assert "kept" not in out or out["kept"] == []
    assert len(out["rejected"]) == 2 and "grade_error" not in out
    assert fallback.calls == 0 and ToolCaller.fallbacks_used == 0


def test_when_the_fallback_also_gives_no_verdict_the_quotes_are_not_shown():
    grader = AnswerGrader(ScriptedModel(reply=NO_TOOL), fallback=ScriptedModel(reply=NO_TOOL))
    out = grader.grade(state([A]))
    assert "kept" not in out
    assert out["grade_error"] == "no tool call; fallback: no tool call"


def test_a_transient_failure_of_deepseek_after_its_attempts_goes_to_the_fallback():
    primary = ScriptedModel(reply=Timeout("placeholder timeout"))
    fallback = ScriptedModel(reply=accepts(1))
    out = AnswerGrader(primary, fallback=fallback, attempts=GRADER_ATTEMPTS).grade(state([A]))
    assert out["kept"] == [A] and primary.calls == GRADER_ATTEMPTS and fallback.calls == 1


def test_a_grader_without_a_fallback_shows_no_quotes_on_no_verdict_as_before():
    out = AnswerGrader(ScriptedModel(reply=NO_TOOL)).grade(state([A]))
    assert "kept" not in out and out["grade_error"] == "grader made no tool call"
    assert ToolCaller.fallbacks_used == 0


def graph_with(grader_fallback_llm) -> BranchGraph:
    """A real BranchGraph in quote mode (no embedder is needed for it), over a search with no passages."""
    search = type("Search", (), {"passages": []})()
    return BranchGraph(
        search,
        ScriptedModel(reply=accepts(1)),
        mode="quote",
        grader=True,
        rewrite=False,
        grader_llm=ScriptedModel(reply=NO_TOOL),
        extract=False,
        context=0,
        grader_fallback_llm=grader_fallback_llm,
    )


def test_the_branch_graph_gives_its_grader_the_fallback():
    fallback = ScriptedModel(reply=accepts(1))
    graph = graph_with(fallback)
    assert isinstance(graph.grader.caller.fallback, ToolCaller)
    assert graph.grader.caller.fallback.llm is fallback  # bind_tools returns the same fake model
    assert graph.grader.caller.attempts == GRADER_ATTEMPTS


def test_the_branch_graph_without_a_fallback_builds_its_grader_as_before():
    graph = graph_with(None)
    assert graph.grader.caller.fallback is None
    assert graph.grader.caller.attempts == RETRIES


def test_the_grade_schema_is_the_same_with_and_without_the_fallback():
    assert AnswerGrader(ScriptedModel(reply=NO_TOOL)).caller.parser.tools == [Grade]
    with_fallback = AnswerGrader(ScriptedModel(reply=NO_TOOL), fallback=ScriptedModel(reply=NO_TOOL))
    assert with_fallback.caller.fallback.parser.tools == [Grade]
