"""ToolCaller with a fallback: a call that gives no answer is asked again of the fallback model. Fakes only; the text is
placeholder text («نص تجريبي — ليس حكمًا»), never religious text."""

from typing import Any

import pytest
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from pydantic import BaseModel
from requests.exceptions import Timeout

from core import retry
from core.tool_caller import ToolCaller

PLACEHOLDER = "نص تجريبي — ليس حكمًا"
API_REFUSAL = "[422] input rejected by content safety screening"


class Quote(BaseModel):
    passage_id: str
    quote: str


class ScriptedModel(BaseChatModel):
    """Each call takes the next outcome: an AIMessage is returned, an exception is raised. The last one repeats."""

    script: Any = None
    calls: int = 0

    def _llm_type(self) -> str:
        return "scripted"

    def bind_tools(self, tools, **kwargs):
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        outcome = self.script[min(self.calls, len(self.script) - 1)]
        self.calls += 1
        if isinstance(outcome, Exception):
            raise outcome
        return ChatResult(generations=[ChatGeneration(message=outcome)])


def tool_reply(quote: str = PLACEHOLDER) -> AIMessage:
    call = {"name": "Quote", "args": {"passage_id": "fixture-1", "quote": quote}, "id": "call_1"}
    return AIMessage(content="", tool_calls=[call])


NO_TOOL = AIMessage(content=PLACEHOLDER)  # a reply with no tool call


@pytest.fixture(autouse=True)
def no_pause_and_a_fresh_count(monkeypatch):
    monkeypatch.setattr(retry, "PAUSE", 0)
    monkeypatch.setattr(ToolCaller, "fallbacks_used", 0)


def caller(primary: list, fallback: list | None = None, attempts: int = 3) -> tuple[ToolCaller, ScriptedModel]:
    primary_model = ScriptedModel(script=primary)
    fallback_caller = ToolCaller(ScriptedModel(script=fallback), Quote) if fallback is not None else None
    return ToolCaller(primary_model, Quote, attempts, fallback=fallback_caller), primary_model


def test_a_tool_call_from_the_primary_never_asks_the_fallback():
    tool_caller, _ = caller([tool_reply()], fallback=[tool_reply("نص تجريبي ٢")])
    answer, error = tool_caller.call("سؤال")
    assert answer == Quote(passage_id="fixture-1", quote=PLACEHOLDER) and error is None
    assert tool_caller.fallback.llm.calls == 0 and ToolCaller.fallbacks_used == 0


def test_no_tool_call_from_the_primary_gives_the_fallbacks_answer_and_counts_it():
    tool_caller, primary = caller([NO_TOOL], fallback=[tool_reply("نص تجريبي ٢")])
    answer, error = tool_caller.call("سؤال")
    assert answer == Quote(passage_id="fixture-1", quote="نص تجريبي ٢") and error is None
    assert primary.calls == 1 and ToolCaller.fallbacks_used == 1


def test_an_api_refusal_from_the_primary_goes_to_the_fallback_without_retrying_it():
    tool_caller, primary = caller([Exception(API_REFUSAL)], fallback=[tool_reply()])
    answer, error = tool_caller.call("سؤال")
    assert answer == Quote(passage_id="fixture-1", quote=PLACEHOLDER) and error is None
    assert primary.calls == 1 and ToolCaller.fallbacks_used == 1


def test_a_transient_error_on_every_attempt_goes_to_the_fallback_after_all_attempts():
    tool_caller, primary = caller([Timeout("placeholder timeout")], fallback=[tool_reply()], attempts=2)
    answer, error = tool_caller.call("سؤال")
    assert answer is not None and error is None
    assert primary.calls == 2 and ToolCaller.fallbacks_used == 1


def test_a_malformed_tool_call_from_the_primary_goes_to_the_fallback():
    malformed = AIMessage(
        content="", tool_calls=[{"name": "Quote", "args": {"passage_id": "fixture-1"}, "id": "call_1"}]
    )
    tool_caller, _ = caller([malformed], fallback=[tool_reply()])
    answer, error = tool_caller.call("سؤال")
    assert answer == Quote(passage_id="fixture-1", quote=PLACEHOLDER) and error is None
    assert ToolCaller.fallbacks_used == 1


def test_when_both_give_no_answer_the_error_names_both():
    tool_caller, _ = caller([NO_TOOL], fallback=[Exception(API_REFUSAL)])
    answer, error = tool_caller.call("سؤال")
    assert answer is None
    assert error == f"no tool call; fallback: model refused: {API_REFUSAL}"
    assert ToolCaller.fallbacks_used == 1


def test_a_fallback_that_times_out_is_an_error_not_a_crash():
    tool_caller, _ = caller([NO_TOOL], fallback=[Timeout("placeholder timeout")], attempts=2)
    answer, error = tool_caller.call("سؤال")
    assert answer is None and error.startswith("no tool call; fallback: model unavailable:")


def test_a_programming_error_still_raises_and_the_fallback_is_not_asked():
    tool_caller, _ = caller([ValueError("placeholder bug")], fallback=[tool_reply()])
    with pytest.raises(ValueError, match="placeholder bug"):
        tool_caller.call("سؤال")
    assert tool_caller.fallback.llm.calls == 0 and ToolCaller.fallbacks_used == 0


def test_the_fallback_is_announced_in_one_warning(caplog):
    tool_caller, _ = caller([NO_TOOL], fallback=[tool_reply()])
    with caplog.at_level("WARNING"):
        tool_caller.call("سؤال")
    assert [r.getMessage() for r in caplog.records] == ["no tool call: asking the fallback model"]


def test_without_a_fallback_a_refusal_is_an_error_as_before():
    tool_caller, _ = caller([Exception(API_REFUSAL)])
    tool_caller.fallback = None
    answer, error = tool_caller.call("سؤال")
    assert answer is None and error == f"model refused: {API_REFUSAL}"
    assert ToolCaller.fallbacks_used == 0


def test_without_a_fallback_no_tool_call_is_none_none_as_before():
    tool_caller, _ = caller([NO_TOOL])
    tool_caller.fallback = None
    assert tool_caller.call("سؤال") == (None, None)


def test_without_a_fallback_a_transient_error_still_raises_after_the_attempts():
    tool_caller, primary = caller([Timeout("placeholder timeout")], attempts=2)
    tool_caller.fallback = None
    with pytest.raises(Timeout):
        tool_caller.call("سؤال")
    assert primary.calls == 2


def test_without_a_fallback_a_programming_error_still_raises():
    tool_caller, _ = caller([ValueError("placeholder bug")])
    tool_caller.fallback = None
    with pytest.raises(ValueError):
        tool_caller.call("سؤال")
