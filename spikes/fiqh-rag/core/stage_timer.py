"""Times every graph node and every model call of one question, and the tokens each call reported.

Passed as config={"callbacks": [timer]} to graph.stream(); LangGraph hands it to every node and nested model call.
Branches run in parallel threads, so every write holds one lock. Records are read with nodes() and calls().

Metadata relied on (checked in the installed langgraph 1.2 and langchain-core 1.8):
- a node is a chain run whose name (the `name` keyword of on_chain_start) equals metadata["langgraph_node"]; LangGraph
  sets that metadata on every task, and nested runnables inside a node carry the node's metadata with another name;
- a branch is the `branch` key of a run's inputs (a string), set by the fan-out's Send payload and kept in every
  BranchState; a run without one inherits the branch of its nearest tagged parent;
- a model call's node is metadata["langgraph_node"]; its model name is invocation_params["model"].
"""

import threading
import time
from uuid import UUID

from langchain_core.callbacks import BaseCallbackHandler

from core.call_timing import CallTiming
from core.node_timing import NodeTiming


class StageTimer(BaseCallbackHandler):
    def __init__(self):
        self.lock = threading.Lock()
        self.parent: dict[UUID, UUID | None] = {}
        self.branch: dict[UUID, str] = {}
        self.open_nodes: dict[UUID, tuple[str, str | None, float]] = {}  # run -> (node, branch, start)
        self.open_calls: dict[
            UUID, tuple[str | None, str | None, str | None, float]
        ] = {}  # run -> (model, node, branch, start)
        self.finished_nodes: list[NodeTiming] = []
        self.finished_calls: list[CallTiming] = []

    def _branch_of(self, run_id: UUID) -> str | None:
        """The branch of the nearest run (this one or a parent) that has one; None outside any branch. Lock held."""
        current = run_id
        while current is not None:
            if current in self.branch:
                return self.branch[current]
            current = self.parent.get(current)
        return None

    def _remember(self, run_id: UUID, parent_run_id: UUID | None, inputs=None) -> None:
        """Lock held by the caller. Keeps the parent link and, when the inputs name a branch, the branch."""
        self.parent[run_id] = parent_run_id
        if isinstance(inputs, dict) and isinstance(inputs.get("branch"), str):
            self.branch[run_id] = inputs["branch"]

    def on_chain_start(self, serialized, inputs, *, run_id, parent_run_id=None, metadata=None, **kwargs):
        name = kwargs.get("name")
        with self.lock:
            self._remember(run_id, parent_run_id, inputs)
            if metadata and name is not None and metadata.get("langgraph_node") == name:
                self.open_nodes[run_id] = (name, self._branch_of(run_id), time.perf_counter())

    def _close_node(self, run_id: UUID) -> None:
        with self.lock:
            if (opened := self.open_nodes.pop(run_id, None)) is None:
                return  # not a node (a nested runnable, or a run that never started as one)
            node, branch, start = opened
            now = time.perf_counter()
            self.finished_nodes.append(NodeTiming(node, branch, now - start, started=start))

    def on_chain_end(self, outputs, *, run_id, **kwargs):
        self._close_node(run_id)

    def on_chain_error(self, error, *, run_id, **kwargs):
        self._close_node(run_id)

    def _open_call(self, serialized, run_id, parent_run_id, metadata, invocation_params) -> None:
        model_kwargs = ((serialized or {}).get("kwargs") or {}) if isinstance(serialized, dict) else {}
        model = (invocation_params or {}).get("model") or model_kwargs.get("model")
        node = (metadata or {}).get("langgraph_node")
        with self.lock:
            self._remember(run_id, parent_run_id)
            self.open_calls[run_id] = (model, node, self._branch_of(run_id), time.perf_counter())

    def on_chat_model_start(
        self, serialized, messages, *, run_id, parent_run_id=None, metadata=None, invocation_params=None, **kwargs
    ):
        self._open_call(serialized, run_id, parent_run_id, metadata, invocation_params)

    def on_llm_start(self, serialized, prompts, *, run_id, parent_run_id=None, metadata=None, **kwargs):
        self._open_call(serialized, run_id, parent_run_id, metadata, kwargs.get("invocation_params"))

    def _close_call(self, run_id: UUID, tokens: tuple, error: str | None) -> None:
        with self.lock:
            if (opened := self.open_calls.pop(run_id, None)) is None:
                return
            model, node, branch, start = opened
            seconds = time.perf_counter() - start
            self.finished_calls.append(CallTiming(model, node, branch, seconds, *tokens, error))

    def on_llm_end(self, response, *, run_id, **kwargs):
        self._close_call(run_id, tokens_of(response), None)

    def on_llm_error(self, error, *, run_id, **kwargs):
        self._close_call(run_id, (None, None, None), str(error)[:200])

    def nodes(self) -> list[NodeTiming]:
        with self.lock:
            return list(self.finished_nodes)

    def calls(self) -> list[CallTiming]:
        with self.lock:
            return list(self.finished_calls)


def tokens_of(response) -> tuple[int | None, int | None, int | None]:
    """(input, output, reasoning) from the chat message's usage_metadata; else from llm_output's token_usage; else None."""
    generations = getattr(response, "generations", None) or [[]]
    first = generations[0][0] if generations[0] else None
    usage = getattr(getattr(first, "message", None), "usage_metadata", None)
    if usage:
        details = usage.get("output_token_details") or {}
        return usage.get("input_tokens"), usage.get("output_tokens"), details.get("reasoning")
    token_usage = (getattr(response, "llm_output", None) or {}).get("token_usage")
    if token_usage:
        return token_usage.get("prompt_tokens"), token_usage.get("completion_tokens"), None
    return None, None, None
