"""GraphFactory's picker: the model that picks the windows is a keyword, defaulting to today's chat model. No API, no
index: `chat`, `BranchGraph` and `FiqhGraph` are replaced by recorders, so only the arguments are checked."""

import pytest

from core import graph_factory
from core.config import CHAT_MODEL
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
    """Records every chat(...) call and what the BranchGraph received as its picker."""
    record = {"chat": [], "branch": None}

    def fake_chat(**kwargs):
        record["chat"].append(kwargs)
        return ("chat", kwargs.get("model"))

    def fake_branch(search, picker_llm, *args, **kwargs):
        record["branch"] = picker_llm
        return Recorder()

    monkeypatch.setattr(graph_factory, "chat", fake_chat)
    monkeypatch.setattr(graph_factory, "BranchGraph", fake_branch)
    monkeypatch.setattr(graph_factory, "FiqhGraph", lambda branch, summarizer, search: Recorder())
    return record


def test_the_picker_defaults_to_the_chat_model():
    assert factory().picker == CHAT_MODEL
    assert CHAT_MODEL == "nvidia/nemotron-3.5-lightning-30b-a3b"


def test_the_picker_is_stored_when_given():
    assert factory(picker=DEEPSEEK_PICKER).picker == DEEPSEEK_PICKER


def test_the_picker_is_keyword_only():
    with pytest.raises(TypeError):
        GraphFactory(False, "rerank", False, False, False, 0, False, DEEPSEEK_PICKER)


def test_build_asks_chat_for_the_default_model_with_the_old_limit(calls):
    factory().build(object())
    assert {"model": CHAT_MODEL, "max_tokens": 2000} in calls["chat"]
    assert calls["branch"] == ("chat", CHAT_MODEL)


def test_build_passes_the_picker_model_to_chat(calls):
    factory(picker=DEEPSEEK_PICKER).build(object())
    assert calls["branch"] == ("chat", DEEPSEEK_PICKER)
    assert {"model": DEEPSEEK_PICKER, "max_tokens": 2000} in calls["chat"]
