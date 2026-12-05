"""Stage timer: branch lookup, node and call records, token readings, errors, threads, and a real LangGraph graph.

Placeholder text only («نص تجريبي — ليس حكمًا»); no model, no network."""

import threading
import uuid
from typing import TypedDict

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult, Generation, LLMResult
from langgraph.graph import END, START, StateGraph

from core.stage_timer import StageTimer

PLACEHOLDER = "نص تجريبي — ليس حكمًا"


def new_id() -> uuid.UUID:
    return uuid.uuid4()


def test_branch_is_found_through_two_parents():
    timer = StageTimer()
    root, branch_run, inner, call = new_id(), new_id(), new_id(), new_id()
    timer.on_chain_start({}, {"question": PLACEHOLDER}, run_id=root)
    timer.on_chain_start({}, {"branch": "fatwas"}, run_id=branch_run, parent_run_id=root)
    timer.on_chain_start({}, {"x": 1}, run_id=inner, parent_run_id=branch_run)
    timer.on_chat_model_start({}, [], run_id=call, parent_run_id=inner, invocation_params={"model": "m"})
    timer.on_llm_end(LLMResult(generations=[[Generation(text=PLACEHOLDER)]]), run_id=call)
    assert [c.branch for c in timer.calls()] == ["fatwas"]


def test_run_outside_any_branch_has_none():
    timer, root, call = StageTimer(), new_id(), new_id()
    timer.on_chain_start({}, {"question": PLACEHOLDER}, run_id=root)
    timer.on_chat_model_start({}, [], run_id=call, parent_run_id=root, invocation_params={"model": "m"})
    timer.on_llm_end(LLMResult(generations=[[Generation(text=PLACEHOLDER)]]), run_id=call)
    assert timer.calls()[0].branch is None


def test_tokens_from_usage_metadata():
    timer, call = StageTimer(), new_id()
    message = AIMessage(
        content=PLACEHOLDER,
        usage_metadata={
            "input_tokens": 5,
            "output_tokens": 7,
            "total_tokens": 12,
            "output_token_details": {"reasoning": 3},
        },
    )
    timer.on_chat_model_start({}, [], run_id=call, invocation_params={"model": "m"})
    timer.on_llm_end(LLMResult(generations=[[ChatGeneration(message=message)]]), run_id=call)
    c = timer.calls()[0]
    assert (c.input_tokens, c.output_tokens, c.reasoning_tokens, c.model) == (5, 7, 3, "m")


def test_tokens_from_llm_output_when_no_usage_metadata():
    timer, call = StageTimer(), new_id()
    timer.on_llm_start({"kwargs": {"model": "from-kwargs"}}, [PLACEHOLDER], run_id=call)
    response = LLMResult(
        generations=[[Generation(text=PLACEHOLDER)]],
        llm_output={"token_usage": {"prompt_tokens": 4, "completion_tokens": 6}},
    )
    timer.on_llm_end(response, run_id=call)
    c = timer.calls()[0]
    assert (c.input_tokens, c.output_tokens, c.reasoning_tokens, c.model) == (4, 6, None, "from-kwargs")


def test_tokens_are_none_when_the_api_reports_none():
    timer, call = StageTimer(), new_id()
    timer.on_chat_model_start({}, [], run_id=call)
    timer.on_llm_end(LLMResult(generations=[[Generation(text=PLACEHOLDER)]]), run_id=call)
    c = timer.calls()[0]
    assert (c.input_tokens, c.output_tokens, c.reasoning_tokens, c.error) == (None, None, None, None)


def test_error_closes_the_call_with_its_message():
    timer, call = StageTimer(), new_id()
    timer.on_chat_model_start({}, [], run_id=call, invocation_params={"model": "m"})
    timer.on_llm_error(RuntimeError("x" * 500), run_id=call)
    calls = timer.calls()
    assert len(calls) == 1 and calls[0].error == "x" * 200
    assert calls[0].input_tokens is None


def test_end_without_start_records_nothing():
    timer = StageTimer()
    timer.on_chain_end({}, run_id=new_id())
    timer.on_llm_end(LLMResult(generations=[[]]), run_id=new_id())
    assert timer.nodes() == [] and timer.calls() == []


def test_concurrent_writes_keep_every_record():
    timer = StageTimer()
    per_thread, threads = 200, 8

    def work():
        for _ in range(per_thread):
            call, node = new_id(), new_id()
            timer.on_chain_start({}, {"branch": "fatwas"}, run_id=node, metadata={"langgraph_node": "n"}, name="n")
            timer.on_chat_model_start({}, [], run_id=call, parent_run_id=node, invocation_params={"model": "m"})
            timer.on_llm_end(LLMResult(generations=[[Generation(text=PLACEHOLDER)]]), run_id=call)
            timer.on_chain_end({}, run_id=node)

    pool = [threading.Thread(target=work) for _ in range(threads)]
    for t in pool:
        t.start()
    for t in pool:
        t.join()
    assert len(timer.calls()) == per_thread * threads
    assert len(timer.nodes()) == per_thread * threads
    assert all(c.branch == "fatwas" for c in timer.calls())


def test_only_a_run_named_like_its_node_is_a_node():
    timer, run = StageTimer(), new_id()
    timer.on_chain_start({}, {}, run_id=run, metadata={"langgraph_node": "retrieve"}, name="RunnableSequence")
    timer.on_chain_end({}, run_id=run)
    assert timer.nodes() == []


class FakeChatModel(BaseChatModel):
    """Reports usage like the API does, and names its model in the invocation parameters."""

    def _llm_type(self) -> str:
        return "fake-chat"

    def _get_invocation_params(self, stop=None, **kwargs):
        return {"model": "fake-model"}

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        message = AIMessage(
            content=PLACEHOLDER,
            usage_metadata={"input_tokens": 5, "output_tokens": 7, "total_tokens": 12},
        )
        return ChatResult(generations=[ChatGeneration(message=message)])


class State(TypedDict, total=False):
    question: str
    branch: str
    answer: str


def test_callbacks_reach_nodes_and_their_model_calls_in_a_real_graph():
    model = FakeChatModel()

    def first(state: State) -> dict:
        model.invoke(state["question"])
        return {}

    def second(state: State) -> dict:
        model.invoke(state["question"])
        return {"answer": PLACEHOLDER}

    builder = StateGraph(State)
    builder.add_node("first", first)
    builder.add_node("second", second)
    builder.add_edge(START, "first")
    builder.add_edge("first", "second")
    builder.add_edge("second", END)
    graph = builder.compile()

    timer = StageTimer()
    graph.invoke({"question": PLACEHOLDER, "branch": "fatwas"}, config={"callbacks": [timer]})

    assert sorted((n.node, n.branch) for n in timer.nodes()) == [("first", "fatwas"), ("second", "fatwas")]
    calls = timer.calls()
    assert sorted(c.node for c in calls) == ["first", "second"]
    assert all((c.model, c.branch, c.input_tokens, c.output_tokens) == ("fake-model", "fatwas", 5, 7) for c in calls)
