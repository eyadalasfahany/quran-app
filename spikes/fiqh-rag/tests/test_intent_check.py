"""The intent call (ADR 0114): one call in place of scope and condense. Code decides what is used: a rewrite only for a
related follow-up with history, named sections narrow the search for this question, any failure runs the question as
typed over every section. Fakes only; the text is placeholder text, never religious text."""

import pytest
from langchain_core.messages import AIMessage

from core.branches import BRANCHES
from core.fiqh_graph import FiqhGraph
from core.fiqh_state import sections_of
from core.intent_check import NO_HISTORY, IntentCheck, chosen_sections
from core.intent_verdict import IntentVerdict
from core.query_condenser import QueryCondenser
from core.scope_check import ScopeCheck
from tests.test_condenser import API_REFUSAL, CONDENSED, FOLLOW_UP, HISTORY, Branch, Recording
from tests.test_grouped_graph import FakeSearch
from tests.test_scope_check import REPLY, Summarizer

QUESTION = "س"


def verdict(**args) -> AIMessage:
    call = {"name": IntentVerdict.__name__, "args": {"is_fiqh": True, **args}, "id": "1"}
    return AIMessage(content="", tool_calls=[call])


def run(llm, inputs: dict, *, summarizer=None) -> tuple[dict, FakeSearch]:
    search = FakeSearch()
    graph = FiqhGraph(Branch(), summarizer, search, intent=IntentCheck(llm)).compile()
    return graph.invoke(inputs), search


def test_one_call_for_a_first_question_and_every_branch_runs():
    llm = Recording(reply=verdict())
    final, search = run(llm, {"question": QUESTION})
    assert len(llm.prompts) == 1 and NO_HISTORY in llm.prompts[0]
    assert search.grouped_calls[0][0] == QUESTION and search.grouped_calls[0][2] == BRANCHES
    assert set(final["branches"]) == set(BRANCHES)
    assert final["related"] is False


def test_a_related_follow_up_uses_the_rewrite():
    llm = Recording(reply=verdict(related=True, question=CONDENSED))
    final, search = run(llm, {"question": FOLLOW_UP, "history": HISTORY})
    assert all(q in llm.prompts[0] for q in HISTORY)
    assert search.grouped_calls[0][0] == CONDENSED
    assert all(final["branches"][b]["asked"] == CONDENSED for b in BRANCHES)
    assert not any(final["branches"][b]["history_seen"] for b in BRANCHES)


def test_an_unrelated_follow_up_runs_exactly_as_typed_even_if_the_model_rewrote_it():
    llm = Recording(reply=verdict(related=False, question=CONDENSED))
    final, search = run(llm, {"question": FOLLOW_UP, "history": HISTORY})
    assert search.grouped_calls[0][0] == FOLLOW_UP
    assert "condensed_question" not in final and final["related"] is False


def test_related_without_history_is_not_related():
    llm = Recording(reply=verdict(related=True, question=CONDENSED))
    final, search = run(llm, {"question": QUESTION})
    assert search.grouped_calls[0][0] == QUESTION and final["related"] is False


def test_an_empty_rewrite_keeps_the_question():
    llm = Recording(reply=verdict(related=True, question="  "))
    final, search = run(llm, {"question": FOLLOW_UP, "history": HISTORY})
    assert search.grouped_calls[0][0] == FOLLOW_UP and final["related"] is True


def test_a_named_madhhab_searches_only_that_branch():
    llm = Recording(reply=verdict(sections=["hanbali"]))
    final, search = run(llm, {"question": QUESTION})
    assert list(search.grouped_calls[0][2]) == ["hanbali"]
    assert set(final["branches"]) == {"hanbali"}


def test_named_fatwas_search_only_the_fatwas():
    final, search = run(Recording(reply=verdict(sections=["fatwas"])), {"question": QUESTION})
    assert list(search.grouped_calls[0][2]) == ["fatwas"] and set(final["branches"]) == {"fatwas"}


def test_a_question_that_is_not_fiqh_ends_with_the_reply_and_nothing_else_runs():
    summarizer = Summarizer()
    final, search = run(
        Recording(reply=verdict(is_fiqh=False, reply=REPLY)), {"question": QUESTION}, summarizer=summarizer
    )
    assert final["out_of_scope"] == {"reply": REPLY}
    assert search.grouped_calls == [] and summarizer.calls == 0


def test_a_bad_reply_is_not_shown():
    final, _ = run(Recording(reply=verdict(is_fiqh=False, reply="«رد»")), {"question": QUESTION})
    assert final["out_of_scope"] == {"reply": None}


@pytest.mark.parametrize("reply", [ValueError(API_REFUSAL), AIMessage(content="no tool call")])
def test_a_failed_call_runs_the_question_as_typed_over_every_branch(reply):
    final, search = run(Recording(reply=reply), {"question": FOLLOW_UP, "history": HISTORY})
    assert search.grouped_calls[0][0] == FOLLOW_UP and search.grouped_calls[0][2] == BRANCHES
    assert "out_of_scope" not in final and "sections" not in final


def test_with_an_intent_call_neither_condense_nor_scope_runs():
    condense, scope = Recording(reply=AIMessage(content="")), Recording(reply=AIMessage(content=""))
    graph = FiqhGraph(
        Branch(),
        None,
        FakeSearch(),
        QueryCondenser(condense),
        ScopeCheck(scope),
        intent=IntentCheck(Recording(reply=verdict())),
    ).compile()
    graph.invoke({"question": FOLLOW_UP, "history": HISTORY})
    assert condense.prompts == [] and scope.prompts == []


@pytest.mark.parametrize(
    ("named", "expected"),
    [
        ([], None),
        (["hanafi"], ["hanafi"]),
        (["hanbali", "hanafi"], ["hanafi", "hanbali"]),
        (["hanafi", "maliki", "shafii", "hanbali"], None),
        (["hanafi", "maliki", "shafii", "hanbali", "fatwas"], None),
        (["fatwas", "maliki"], ["maliki", "fatwas"]),
    ],
)
def test_chosen_sections(named, expected):
    assert chosen_sections(named) == expected


def test_sections_of_a_state():
    assert sections_of({"question": QUESTION}) == BRANCHES
    assert list(sections_of({"question": QUESTION, "sections": ["maliki"]})) == ["maliki"]


def test_an_unknown_section_name_is_refused_by_the_verdict():
    with pytest.raises(ValueError):
        IntentVerdict(is_fiqh=True, sections=["zahiri"])


def test_all_sections_ignores_a_named_madhhab():
    final, search = run(Recording(reply=verdict(sections=["hanbali"])), {"question": QUESTION, "all_sections": True})
    assert search.grouped_calls[0][2] == BRANCHES and "sections" not in final


def test_the_intent_stage_has_wording():
    from core.progress import message

    assert message({"stage": "intent"})
