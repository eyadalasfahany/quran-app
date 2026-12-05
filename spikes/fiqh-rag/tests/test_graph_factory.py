"""GraphFactory's picker: the model that picks the windows is a keyword, defaulting to PICKER_MODEL (DeepSeek, 5 Dec 2026),
with PICKER_FALLBACK_MODEL (Lightning) asked when it gives no answer. No API, no index: `chat`, `BranchGraph` and
`FiqhGraph` are replaced by recorders, so only the arguments are checked."""

import pytest

from core import graph_factory
from core.config import CHAT_MODEL, PICKER_FALLBACK_MODEL, PICKER_MODEL, PICKER_TIMEOUT
from core.graph_factory import GraphFactory

DEEPSEEK_PICKER = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"


def factory(**kwargs) -> GraphFactory:
    options = {"library": False, "mode": "rerank", "grader": False, "extract": False, "rewrite": False}
    return GraphFactory(**options, context=0, summary=False, **kwargs)


class Recorder:
    def __init__(self, *args, **kwargs):
        self.args, self.kwargs = args, kwargs

    def compile(self):
        return self


@pytest.fixture
def calls(monkeypatch):
    """Records every chat(...) call and what the BranchGraph received as its picker and as its picker's fallback."""
    record = {"chat": [], "branch": None, "fallback": None}

    def fake_chat(**kwargs):
        record["chat"].append(kwargs)
        return ("chat", kwargs.get("model"))

    def fake_branch(search, picker_llm, *args, **kwargs):
        record["branch"] = picker_llm
        record["fallback"] = kwargs.get("picker_fallback_llm")
        return Recorder()

    monkeypatch.setattr(graph_factory, "chat", fake_chat)
    monkeypatch.setattr(graph_factory, "BranchGraph", fake_branch)
    monkeypatch.setattr(graph_factory, "FiqhGraph", lambda branch, summarizer, search: Recorder())
    return record


def picker_calls(record, model: str) -> list[dict]:
    return [call for call in record["chat"] if call.get("model") == model and "max_tokens" in call]


def test_the_picker_defaults_to_the_deepseek_model():
    assert factory().picker == PICKER_MODEL == DEEPSEEK_PICKER


def test_the_picker_is_stored_when_given():
    assert factory(picker=DEEPSEEK_PICKER).picker == DEEPSEEK_PICKER


def test_the_picker_is_keyword_only():
    with pytest.raises(TypeError):
        GraphFactory(False, "rerank", False, False, False, 0, False, DEEPSEEK_PICKER)


def test_build_asks_the_deepseek_picker_timed_and_falls_back_to_lightning(calls):
    factory().build(object())
    assert {"model": PICKER_MODEL, "max_tokens": 2000, "timeout": PICKER_TIMEOUT} in calls["chat"]
    assert calls["branch"] == ("chat", PICKER_MODEL)
    assert calls["fallback"] == ("chat", PICKER_FALLBACK_MODEL)


def test_build_passes_the_picker_model_to_chat(calls):
    factory(picker=DEEPSEEK_PICKER).build(object())
    assert calls["branch"] == ("chat", DEEPSEEK_PICKER)
    assert {"model": DEEPSEEK_PICKER, "max_tokens": 2000, "timeout": PICKER_TIMEOUT} in calls["chat"]


def test_a_nvidia_picker_is_called_as_before_with_no_timeout(calls):
    factory(picker=CHAT_MODEL).build(object())
    assert {"model": CHAT_MODEL, "max_tokens": 2000} in calls["chat"]
    assert all("timeout" not in call for call in picker_calls(calls, CHAT_MODEL))
    assert calls["branch"] == ("chat", CHAT_MODEL)


def test_the_fallback_is_passed_when_it_differs_from_the_picker(calls):
    factory(picker=DEEPSEEK_PICKER).build(object())
    assert {"model": PICKER_FALLBACK_MODEL, "max_tokens": 2000} in calls["chat"]
    assert calls["fallback"] == ("chat", PICKER_FALLBACK_MODEL)


def test_no_fallback_is_passed_when_the_picker_is_the_fallback_model(calls):
    factory(picker=PICKER_FALLBACK_MODEL).build(object())
    assert calls["fallback"] is None
    assert calls["branch"] == ("chat", PICKER_FALLBACK_MODEL)


def test_no_fallback_is_passed_when_the_fallback_is_switched_off(calls, monkeypatch):
    monkeypatch.setattr(graph_factory, "PICKER_FALLBACK_MODEL", None)
    factory(picker=DEEPSEEK_PICKER).build(object())
    assert calls["fallback"] is None
    assert not any(call.get("model") == CHAT_MODEL for call in calls["chat"])
