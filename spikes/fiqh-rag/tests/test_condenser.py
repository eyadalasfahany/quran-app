"""The query condenser: a follow-up is rewritten into a standalone question before search, branches and summary.
Fakes only (a recording chat model, a fake search, a fake branch); the text is placeholder text, never religious text."""

from typing import Any

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from langgraph.graph import END, START, StateGraph
from pydantic import Field

from core.branches import BRANCHES
from core.config import MAX_CONDENSED, MAX_HISTORY
from core.fiqh_graph import FiqhGraph
from core.fiqh_state import asked
from core.progress import message
from core.query_condenser import CONDENSE, QueryCondenser
from core.standalone_question import StandaloneQuestion
from tests.test_grouped_graph import FakeSearch

FOLLOW_UP = "متابعة"
CONDENSED = "س1 بعد الإعادة"
HISTORY = ["س1", "س2"]
API_REFUSAL = "[422] input rejected by content safety screening"


def answer(question: str) -> AIMessage:
    call = {"name": StandaloneQuestion.__name__, "args": {"question": question}, "id": "1"}
    return AIMessage(content="", tool_calls=[call])


class Recording(BaseChatModel):
    """Records each prompt it is sent and answers with `reply` (an AIMessage, or an exception to raise)."""

    reply: Any = None
    prompts: list = Field(default_factory=list)

    def _llm_type(self) -> str:
        return "recording"

    def bind_tools(self, tools, **kwargs):
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        self.prompts.append(messages[-1].content)
        if isinstance(self.reply, Exception):
            raise self.reply
        return ChatResult(generations=[ChatGeneration(message=self.reply)])


class Branch:
    """Stands in for BranchGraph.compile(): reports the question and whether `history` reached the branch."""

    def compile(self):
        g = StateGraph(dict)
        g.add_node("x", lambda st: {"asked": st["question"], "history_seen": "history" in st})
        g.add_edge(START, "x")
        g.add_edge("x", END)
        return g.compile()


def run(llm: BaseChatModel | None, inputs: dict, search=None) -> tuple[dict, FakeSearch]:
    search = search or FakeSearch()
    condenser = QueryCondenser(llm) if llm is not None else None
    graph = FiqhGraph(Branch(), None, search, condenser).compile()
    return graph.invoke(inputs), search


def test_without_history_the_condenser_is_never_called_and_the_branches_get_the_question():
    llm = Recording(reply=answer(CONDENSED))
    final, search = run(llm, {"question": FOLLOW_UP})
    assert llm.prompts == []
    assert "condensed_question" not in final
    assert search.grouped_calls[0][0] == FOLLOW_UP
    assert all(final["branches"][b]["asked"] == FOLLOW_UP for b in BRANCHES)


def test_an_empty_history_list_is_the_same_as_no_history():
    llm = Recording(reply=answer(CONDENSED))
    final, _ = run(llm, {"question": FOLLOW_UP, "history": []})
    assert llm.prompts == [] and "condensed_question" not in final


def test_with_history_the_condenser_runs_once_and_the_condensed_question_drives_search_and_branches():
    llm = Recording(reply=answer(CONDENSED))
    final, search = run(llm, {"question": FOLLOW_UP, "history": HISTORY})
    assert len(llm.prompts) == 1
    assert final["condensed_question"] == CONDENSED
    assert search.grouped_calls[0][0] == CONDENSED
    assert all(final["branches"][b]["asked"] == CONDENSED for b in BRANCHES)


def test_no_branch_state_contains_the_history():
    llm = Recording(reply=answer(CONDENSED))
    final, _ = run(llm, {"question": FOLLOW_UP, "history": HISTORY})
    assert not any(final["branches"][b]["history_seen"] for b in BRANCHES)


def test_without_a_search_the_branches_still_get_the_condensed_question():
    llm = Recording(reply=answer(CONDENSED))
    graph = FiqhGraph(Branch(), None, None, QueryCondenser(llm)).compile()
    final = graph.invoke({"question": FOLLOW_UP, "history": HISTORY})
    assert all(final["branches"][b]["asked"] == CONDENSED for b in BRANCHES)


def test_a_failed_condense_keeps_the_original_question_and_the_run_continues():
    cases = [
        Recording(reply=RuntimeError("model down")),  # a transient error after its retries, or any other error
        Recording(reply=Exception(API_REFUSAL)),  # a refusal from the API
        Recording(reply=AIMessage(content="بدون أداة")),  # no tool call
        Recording(reply=answer("")),  # empty
        Recording(reply=answer("س" * (MAX_CONDENSED + 1))),  # too long
    ]
    for llm in cases:
        final, search = run(llm, {"question": FOLLOW_UP, "history": HISTORY})
        assert "condensed_question" not in final
        assert search.grouped_calls[0][0] == FOLLOW_UP
        assert all(final["branches"][b]["asked"] == FOLLOW_UP for b in BRANCHES)


def test_a_condensed_question_of_the_maximum_length_is_kept():
    final, _ = run(Recording(reply=answer("س" * MAX_CONDENSED)), {"question": FOLLOW_UP, "history": HISTORY})
    assert final["condensed_question"] == "س" * MAX_CONDENSED


def test_the_prompt_has_each_earlier_question_and_the_follow_up():
    llm = Recording(reply=answer(CONDENSED))
    QueryCondenser(llm).condense({"question": FOLLOW_UP, "history": HISTORY})
    prompt = llm.prompts[0]
    assert "س: س1\nس: س2" in prompt
    assert prompt.endswith(f"المتابعة: {FOLLOW_UP}")
    assert prompt == CONDENSE.format(prior="س: س1\nس: س2", question=FOLLOW_UP)


def test_only_the_last_three_earlier_questions_are_sent():
    llm = Recording(reply=answer(CONDENSED))
    earlier = ["س1", "س2", "س3", "س4"]
    assert len(earlier) == MAX_HISTORY + 1
    QueryCondenser(llm).condense({"question": FOLLOW_UP, "history": earlier})
    prompt = llm.prompts[0]
    assert "س: س1" not in prompt
    assert "س: س2\nس: س3\nس: س4" in prompt


def test_the_same_follow_up_after_different_earlier_questions_gives_different_prompts():
    # The disk cache keys on the exact input (core/disk_chat_cache.py): different prompts are different cache keys.
    llm = Recording(reply=answer(CONDENSED))
    QueryCondenser(llm).condense({"question": FOLLOW_UP, "history": ["س1"]})
    QueryCondenser(llm).condense({"question": FOLLOW_UP, "history": ["س2"]})
    assert len(llm.prompts) == 2 and llm.prompts[0] != llm.prompts[1]


def test_the_condense_stage_is_reported_as_progress():
    llm = Recording(reply=answer(CONDENSED))
    graph = FiqhGraph(Branch(), None, FakeSearch(), QueryCondenser(llm)).compile()
    events = [part for part in graph.stream({"question": FOLLOW_UP, "history": HISTORY}, stream_mode="custom")]
    stages = [event["stage"] for event in events if "stage" in event]  # section events carry no stage (ADR 0131)
    assert "condense" in stages
    assert message({"stage": "condense"}) == "نفهم سؤالك مع ما سبق في المحادثة…"


def test_asked_is_the_condensed_question_when_there_is_one_and_the_question_otherwise():
    assert asked({"question": FOLLOW_UP}) == FOLLOW_UP
    assert asked({"question": FOLLOW_UP, "condensed_question": CONDENSED}) == CONDENSED
