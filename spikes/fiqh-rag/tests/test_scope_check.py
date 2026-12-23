"""The scope check (ADR 0109): a question that is not fiqh ends the run with a reply; anything else runs the pipeline.
Fakes only (the recording chat model and fake branch from test_condenser, a fake search, a fake summarizer); the text is
placeholder text («س», «رد»), never religious text."""

import pytest
from langchain_core.messages import AIMessage

from core.branches import BRANCHES
from core.config import MAX_SCOPE_REPLY
from core.fiqh_graph import FiqhGraph
from core.query_condenser import QueryCondenser
from core.scope_check import SCOPE, ScopeCheck, reply_ok
from core.scope_verdict import ScopeVerdict
from core.standalone_question import StandaloneQuestion
from tests.test_condenser import CONDENSED, FOLLOW_UP, HISTORY, Branch, Recording
from tests.test_grouped_graph import FakeSearch

QUESTION = "س"
REPLY = "رد"
API_REFUSAL = "[422] input rejected by content safety screening"


def verdict(is_fiqh: bool, reply: str = "") -> AIMessage:
    call = {"name": ScopeVerdict.__name__, "args": {"is_fiqh": is_fiqh, "reply": reply}, "id": "1"}
    return AIMessage(content="", tool_calls=[call])


class Summarizer:
    """Stands in for the summarizer: counts its calls, so a run that ends early can be seen to skip it."""

    def __init__(self):
        self.calls = 0

    def summarize(self, state) -> dict:
        self.calls += 1
        return {}


def run(scope_llm, inputs: dict, *, condenser_llm=None, summarizer=None) -> tuple[dict, FakeSearch]:
    search = FakeSearch()
    condenser = QueryCondenser(condenser_llm) if condenser_llm is not None else None
    scope = ScopeCheck(scope_llm) if scope_llm is not None else None
    graph = FiqhGraph(Branch(), summarizer, search, condenser, scope).compile()
    return graph.invoke(inputs), search


def test_without_a_scope_check_the_pipeline_runs_as_before():
    final, search = run(None, {"question": QUESTION})
    assert "out_of_scope" not in final
    assert search.grouped_calls[0][0] == QUESTION
    assert all(final["branches"][b]["asked"] == QUESTION for b in BRANCHES)


def test_a_fiqh_question_runs_the_pipeline_and_has_no_out_of_scope_key():
    llm = Recording(reply=verdict(True))
    final, search = run(llm, {"question": QUESTION})
    assert len(llm.prompts) == 1
    assert "out_of_scope" not in final
    assert search.grouped_calls[0][0] == QUESTION
    assert all(final["branches"][b]["asked"] == QUESTION for b in BRANCHES)


def test_a_question_that_is_not_fiqh_ends_with_the_reply_and_nothing_else_runs():
    llm = Recording(reply=verdict(False, REPLY))
    summarizer = Summarizer()
    final, search = run(llm, {"question": QUESTION}, summarizer=summarizer)
    assert final["out_of_scope"] == {"reply": REPLY}
    assert search.grouped_calls == [] and search.filtered_calls == []
    assert "branches" not in final or final["branches"] == {}
    assert summarizer.calls == 0


@pytest.mark.parametrize(
    "text",
    ["", "   ", "س" * (MAX_SCOPE_REPLY + 1), "رد ﴿", "«رد»", "رد »", "رد 3", "رد ٣"],
)
def test_a_bad_reply_is_not_shown(text):
    assert reply_ok(text) is False


def test_a_short_plain_reply_is_shown_and_the_length_limit_is_inclusive():
    assert reply_ok(REPLY) is True
    assert reply_ok("س" * MAX_SCOPE_REPLY) is True


@pytest.mark.parametrize("text", ["", "   ", "س" * (MAX_SCOPE_REPLY + 1), "رد ﴿", "«رد»", "رد 3", "رد ٣"])
def test_a_not_fiqh_verdict_with_a_bad_reply_gives_no_reply(text):
    llm = Recording(reply=verdict(False, text))
    final, search = run(llm, {"question": QUESTION})
    assert final["out_of_scope"] == {"reply": None}
    assert search.grouped_calls == []


@pytest.mark.parametrize(
    "reply",
    [
        RuntimeError("model down"),  # a failure the check does not handle
        Exception(API_REFUSAL),  # a refusal from the API
        AIMessage(content="بدون أداة"),  # no tool call
        AIMessage(content="", tool_calls=[{"name": ScopeVerdict.__name__, "args": {"reply": REPLY}, "id": "1"}]),
    ],
)
def test_a_failed_check_is_treated_as_fiqh_and_the_pipeline_runs(reply):
    final, search = run(Recording(reply=reply), {"question": QUESTION})
    assert "out_of_scope" not in final
    assert search.grouped_calls[0][0] == QUESTION
    assert all(final["branches"][b]["asked"] == QUESTION for b in BRANCHES)


def test_with_history_the_check_gets_the_condensed_question_not_the_follow_up():
    scope_llm = Recording(reply=verdict(True))
    condenser_llm = Recording(
        reply=AIMessage(
            content="", tool_calls=[{"name": StandaloneQuestion.__name__, "args": {"question": CONDENSED}, "id": "1"}]
        )
    )
    final, _ = run(scope_llm, {"question": FOLLOW_UP, "history": HISTORY}, condenser_llm=condenser_llm)
    assert final["condensed_question"] == CONDENSED
    assert scope_llm.prompts == [SCOPE.format(question=CONDENSED)]


def test_the_same_question_twice_gives_the_same_prompt():
    # the prompt is the disk cache key (core/disk_chat_cache.py): the same question is the same cached call
    llm = Recording(reply=verdict(True))
    check = ScopeCheck(llm)
    check.check({"question": QUESTION})
    check.check({"question": QUESTION})
    assert len(llm.prompts) == 2 and llm.prompts[0] == llm.prompts[1]
