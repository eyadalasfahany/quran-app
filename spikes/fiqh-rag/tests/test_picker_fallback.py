"""The branch graph's picker with a fallback (5 Dec 2026: DeepSeek picks, Lightning is asked when DeepSeek gives no answer).
Fakes only; the text is placeholder text («نص تجريبي — ليس حكمًا»), never religious text."""

from typing import Any

import pytest
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult

from core import retry
from core.branch_graph import BranchGraph
from core.config import PICKER_ATTEMPTS, RETRIES
from core.tool_caller import ToolCaller
from tests.fake_graph import passage

Q = "سؤال تجريبي"
QUOTE = "نص تجريبي ١ — ليس حكمًا"
API_REFUSAL = "[422] input rejected by content safety screening"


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


def picks(quote: str = QUOTE) -> AIMessage:
    call = {"name": "MadhhabAnswer", "args": {"claims": [{"passage_id": "fixture-1", "quote": quote}]}, "id": "call_1"}
    return AIMessage(content="", tool_calls=[call])


NO_TOOL = AIMessage(content=QUOTE)  # a reply with no tool call


@pytest.fixture(autouse=True)
def no_pause_and_a_fresh_count(monkeypatch):
    monkeypatch.setattr(retry, "PAUSE", 0)
    monkeypatch.setattr(ToolCaller, "fallbacks_used", 0)


def graph(picker: ScriptedModel, picker_fallback: ScriptedModel | None = None) -> BranchGraph:
    """A real BranchGraph in quote mode (no embedder is needed), with one passage to pick from."""
    search = type("Search", (), {"passages": []})()
    return BranchGraph(
        search,
        picker,
        mode="quote",
        grader=False,
        rewrite=False,
        grader_llm=ScriptedModel(reply=NO_TOOL),
        extract=False,
        context=0,
        picker_fallback_llm=picker_fallback,
    )


def state() -> dict:
    return {"question": Q, "branch": "hanbali", "passages": [passage("fixture-1")]}


def test_a_picker_without_a_tool_call_gets_its_claims_from_the_fallback():
    picker, fallback = ScriptedModel(reply=NO_TOOL), ScriptedModel(reply=picks())
    out = graph(picker, fallback).generate(state())
    assert [c.quote for c in out["claims"]] == [QUOTE]
    assert "error" not in out and out["dropped"] == []
    assert picker.calls == 1 and fallback.calls == 1 and ToolCaller.fallbacks_used == 1


def test_a_picker_that_answers_never_asks_the_fallback():
    picker, fallback = ScriptedModel(reply=picks()), ScriptedModel(reply=picks("نص تجريبي ٢ — ليس حكمًا"))
    out = graph(picker, fallback).generate(state())
    assert [c.quote for c in out["claims"]] == [QUOTE]
    assert fallback.calls == 0 and ToolCaller.fallbacks_used == 0


def test_without_a_fallback_a_refused_picker_gives_the_empty_branch_with_the_error():
    picker = ScriptedModel(reply=Exception(API_REFUSAL))
    out = graph(picker).generate(state())
    assert out["claims"] == [] and out["dropped"] == []
    assert out["error"].startswith("model refused")


def test_without_a_fallback_a_picker_with_no_tool_call_gives_the_empty_branch_as_before():
    out = graph(ScriptedModel(reply=NO_TOOL)).generate(state())
    assert out == {"claims": [], "dropped": []}
    assert ToolCaller.fallbacks_used == 0


def test_the_picker_is_built_with_the_picker_attempts_and_the_fallback():
    g = graph(ScriptedModel(reply=NO_TOOL), ScriptedModel(reply=picks()))
    assert isinstance(g.caller.fallback, ToolCaller)
    assert g.caller.attempts == PICKER_ATTEMPTS
    assert g.caller.fallback.llm.reply is not None  # the fallback's model, bound to the schema


def test_without_a_fallback_the_picker_is_built_as_before():
    g = graph(ScriptedModel(reply=NO_TOOL))
    assert g.caller.fallback is None
    assert g.caller.attempts == RETRIES
