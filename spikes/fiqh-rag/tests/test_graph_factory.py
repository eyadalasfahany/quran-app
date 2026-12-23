"""GraphFactory's picker: the model that picks the windows is a keyword, defaulting to PICKER_MODEL (DeepSeek, 5 Dec 2026),
with PICKER_FALLBACK_MODEL (Lightning) asked when it gives no answer. No API, no index: `chat`, `BranchGraph` and
`FiqhGraph` are replaced by recorders, so only the arguments are checked."""

import pytest

from core import graph_factory
from core.config import (
    CHAT_MODEL,
    PICKER_FALLBACK_MODEL,
    PICKER_MODEL,
    PICKER_TIMEOUT,
    SCOPE_MODEL,
    SUMMARY_EFFORT,
    SUMMARY_MAX_TOKENS,
    SUMMARY_MODEL,
    SUMMARY_TIMEOUT,
)
from core.graph_factory import GraphFactory

DEEPSEEK_PICKER = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"


def factory(**kwargs) -> GraphFactory:
    options = {"library": False, "mode": "rerank", "grader": False, "extract": False, "trim": False, "rewrite": False}
    return GraphFactory(**options, context=0, summary=False, focus=False, **kwargs)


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
    monkeypatch.setattr(graph_factory, "QueryCondenser", lambda llm: ("condenser", llm))
    monkeypatch.setattr(graph_factory, "ScopeCheck", lambda llm: ("scope", llm))
    monkeypatch.setattr(graph_factory, "FiqhGraph", lambda *args: Recorder())
    return record


def test_the_scope_check_is_built_only_when_switched_on(calls):
    # SCOPE_MODEL is the picker's model, so the scope call is told apart by its own max_tokens (300)
    def scope_calls() -> list[dict]:
        return [call for call in calls["chat"] if call.get("model") == SCOPE_MODEL and call.get("max_tokens") == 300]

    factory().build(object())
    assert scope_calls() == []
    factory(scope=True).build(object())
    assert scope_calls() == [{"model": SCOPE_MODEL, "max_tokens": 300, "timeout": PICKER_TIMEOUT}]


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


# The summary writer and judge (developer, 5 Dec 2026: run DeepSeek V4 Flash as a summarizer, at a chosen effort).
# The chat fake returns its kwargs, so each summary model's call can be checked on its own.

SUMMARY_KWARGS = {"max_tokens": SUMMARY_MAX_TOKENS, "timeout": SUMMARY_TIMEOUT}


@pytest.fixture
def summary_calls(monkeypatch):
    """Records the kwargs of the summarizer's writer and of its judge (chat returns them as a dict)."""
    record = {}

    def fake_summarizer(writer, judge):
        record["writer"], record["judge"] = writer, judge
        return Recorder()

    monkeypatch.setattr(graph_factory, "chat", lambda **kwargs: dict(kwargs))
    monkeypatch.setattr(graph_factory, "BranchGraph", lambda *args, **kwargs: Recorder())
    monkeypatch.setattr(graph_factory, "Summarizer", fake_summarizer)
    monkeypatch.setattr(graph_factory, "QueryCondenser", lambda llm: ("condenser", llm))
    monkeypatch.setattr(graph_factory, "ScopeCheck", lambda llm: ("scope", llm))
    monkeypatch.setattr(graph_factory, "FiqhGraph", lambda *args: Recorder())
    return record


def summary_factory(**kwargs) -> GraphFactory:
    options = {"library": False, "mode": "rerank", "grader": False, "extract": False, "trim": False, "rewrite": False}
    return GraphFactory(**options, context=0, summary=True, focus=False, **kwargs)


def test_the_summary_defaults_are_the_deepseek_writer_and_judge_at_medium_effort(summary_calls):
    # CHANGED 5 Dec 2026: the default writer and judge were NVIDIA with thinking True; now DeepSeek at effort medium
    summary_factory().build(object())
    expected = {"model": SUMMARY_MODEL, "thinking": "medium", **SUMMARY_KWARGS}
    assert summary_calls["writer"] == expected
    assert summary_calls["judge"] == expected


def test_a_deepinfra_writer_gets_the_effort_and_the_judge_keeps_the_default(summary_calls):
    # CHANGED 5 Dec 2026: the judge is passed as NVIDIA, since the default judge is now DeepSeek (the NVIDIA path is kept)
    summary_factory(summary_model=DEEPSEEK_PICKER, judge_model=CHAT_MODEL, summary_effort="medium").build(object())
    assert summary_calls["writer"] == {"model": DEEPSEEK_PICKER, "thinking": "medium", **SUMMARY_KWARGS}
    assert summary_calls["judge"] == {"model": CHAT_MODEL, "thinking": True, **SUMMARY_KWARGS}


def test_a_deepinfra_judge_gets_the_effort_and_the_writer_keeps_the_default(summary_calls):
    # CHANGED 5 Dec 2026: the writer is passed as NVIDIA, since the default writer is now DeepSeek (the NVIDIA path is kept)
    summary_factory(summary_model=CHAT_MODEL, judge_model=DEEPSEEK_PICKER, summary_effort="high").build(object())
    assert summary_calls["judge"] == {"model": DEEPSEEK_PICKER, "thinking": "high", **SUMMARY_KWARGS}
    assert summary_calls["writer"] == {"model": CHAT_MODEL, "thinking": True, **SUMMARY_KWARGS}


def test_two_deepinfra_models_both_get_the_effort(summary_calls):
    summary_factory(summary_model=DEEPSEEK_PICKER, judge_model=DEEPSEEK_PICKER, summary_effort="low").build(object())
    assert summary_calls["writer"]["thinking"] == "low"
    assert summary_calls["judge"]["thinking"] == "low"


def test_no_effort_gives_a_deepinfra_summary_model_the_default_effort(summary_calls):
    # CHANGED 5 Dec 2026: was "no effort leaves a DeepInfra model on thinking True"; the default effort is now SUMMARY_EFFORT
    summary_factory(summary_model=DEEPSEEK_PICKER, judge_model=DEEPSEEK_PICKER).build(object())
    assert summary_calls["writer"] == {"model": DEEPSEEK_PICKER, "thinking": "medium", **SUMMARY_KWARGS}
    assert summary_calls["judge"] == {"model": DEEPSEEK_PICKER, "thinking": "medium", **SUMMARY_KWARGS}


def test_two_nvidia_models_with_no_effort_are_built_without_error(summary_calls):
    # NEW 5 Dec 2026: the default effort never raises; two NVIDIA models keep thinking True
    summary_factory(summary_model=CHAT_MODEL, judge_model=CHAT_MODEL).build(object())
    assert summary_calls["writer"] == {"model": CHAT_MODEL, "thinking": True, **SUMMARY_KWARGS}
    assert summary_calls["judge"] == {"model": CHAT_MODEL, "thinking": True, **SUMMARY_KWARGS}


def test_the_default_effort_is_stored_for_a_deepinfra_writer():
    # NEW 5 Dec 2026
    assert summary_factory().summary_effort == SUMMARY_EFFORT == "medium"
    assert summary_factory(summary_model=CHAT_MODEL, judge_model=CHAT_MODEL).summary_effort is None


def test_an_effort_with_two_nvidia_models_is_refused():
    # CHANGED 5 Dec 2026: the models are passed as NVIDIA explicitly, since the default writer is now DeepSeek
    with pytest.raises(ValueError, match="DeepInfra"):
        summary_factory(summary_model=CHAT_MODEL, judge_model=CHAT_MODEL, summary_effort="medium")


def test_open_uses_qdrant_when_the_url_is_set(monkeypatch):
    monkeypatch.setenv("QDRANT_URL", "http://qdrant.example.invalid")
    monkeypatch.setattr("core.qdrant_search.QdrantHybridSearch.connect", classmethod(lambda cls: "qdrant-index"))
    assert factory().open() == "qdrant-index"


def test_the_summary_models_and_effort_are_stored():
    built = summary_factory(summary_model=DEEPSEEK_PICKER, judge_model=CHAT_MODEL, summary_effort="high")
    assert (built.summary_model, built.judge_model, built.summary_effort) == (DEEPSEEK_PICKER, CHAT_MODEL, "high")
