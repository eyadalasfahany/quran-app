"""The spike's graph, built one way for every entry point (ask.py and serve.py), so the two cannot drift apart.

open() loads the index; build() compiles the graph from the flags given. Same objects and same order as ask.py had
before this class existed. Production (`QDRANT_URL` set) opens the hosted collection instead of the local files.
"""

import os

from langgraph.graph.state import CompiledStateGraph

from core.branch_graph import BranchGraph
from core.config import (
    CONDENSE_MODEL,
    GRADER_FALLBACK_MODEL,
    GRADER_MODEL,
    GRADER_TIMEOUT,
    PICKER_FALLBACK_MODEL,
    PICKER_MODEL,
    PICKER_TIMEOUT,
    SCOPE_MODEL,
    SUMMARY_EFFORT,
    SUMMARY_MAX_TOKENS,
    SUMMARY_MODEL,
    SUMMARY_TIMEOUT,
)
from core.deepinfra import is_deepinfra
from core.fiqh_graph import FiqhGraph
from core.hybrid_search import HybridSearch
from core.query_condenser import QueryCondenser
from core.scope_check import ScopeCheck
from core.summarizer import Summarizer
from nv import chat


class GraphFactory:
    def __init__(
        self,
        *,
        library: bool,
        mode: str,
        grader: bool,
        extract: bool,
        rewrite: bool,
        context: int,
        summary: bool,
        picker: str = PICKER_MODEL,
        summary_model: str = SUMMARY_MODEL,
        judge_model: str = SUMMARY_MODEL,
        summary_effort: str | None = None,
        scope: bool = False,
    ):
        has_deepinfra = is_deepinfra(summary_model) or is_deepinfra(judge_model)
        if summary_effort is not None and not has_deepinfra:
            # the effort is a DeepInfra reasoning level; an NVIDIA model has no such setting (nv.chat takes bool only)
            raise ValueError("summary_effort needs a DeepInfra writer or judge (a deepinfra:<model id> string)")
        # No effort given: a DeepInfra writer or judge gets SUMMARY_EFFORT (5 Dec 2026, the measured default). Two NVIDIA
        # models get none (thinking on, as before), so the default never raises: only an explicit effort can be refused.
        if summary_effort is None and has_deepinfra:
            summary_effort = SUMMARY_EFFORT
        self.library, self.mode, self.grader, self.extract = library, mode, grader, extract
        self.rewrite, self.context, self.summary = rewrite, context, summary
        self.picker = picker  # the model that picks the windows (BranchGraph.generate); default: PICKER_MODEL
        self.summary_model, self.judge_model = summary_model, judge_model  # the summary writer and judge
        self.summary_effort = summary_effort  # the effort used by a DeepInfra writer/judge; None = thinking on (NVIDIA)
        self.scope = scope  # the scope check runs before search (core/scope_check.py); off = no call

    def _thinking(self, model: str) -> bool | str:
        """The effort for a DeepInfra summary model when one is given; otherwise True (the configured effort), as before."""
        if self.summary_effort is not None and is_deepinfra(model):
            return self.summary_effort
        return True

    def open(self) -> HybridSearch:
        """The index: Railway Qdrant when `QDRANT_URL` is set, otherwise the spike's files (or the library's)."""
        if os.environ.get("QDRANT_URL"):
            from core.qdrant_search import QdrantHybridSearch

            return QdrantHybridSearch.connect()
        return HybridSearch.open(self.library)

    def build(self, search: HybridSearch) -> CompiledStateGraph:
        """The compiled graph over `search`. The grader runs when asked for, or when the extractor is on."""
        grader_fallback = (
            chat(model=GRADER_FALLBACK_MODEL, thinking=True, max_tokens=8000) if GRADER_FALLBACK_MODEL else None
        )  # asked only when DeepSeek gives no verdict (core/tool_caller.py)
        # a DeepInfra picker is timed (PICKER_TIMEOUT); an NVIDIA picker is called as before (same cache key)
        picker_llm = (
            chat(model=self.picker, max_tokens=2000, timeout=PICKER_TIMEOUT)
            if is_deepinfra(self.picker)
            else chat(model=self.picker, max_tokens=2000)
        )
        # asked only when the picker gives no answer (core/tool_caller.py); none when it is off or is the same model
        picker_fallback = (
            chat(model=PICKER_FALLBACK_MODEL, max_tokens=2000)
            if PICKER_FALLBACK_MODEL and PICKER_FALLBACK_MODEL != self.picker
            else None
        )
        # the condenser runs only when a follow-up has history (core/query_condenser.py); a DeepInfra model is timed
        condense_llm = (
            chat(model=CONDENSE_MODEL, max_tokens=500, timeout=PICKER_TIMEOUT)
            if is_deepinfra(CONDENSE_MODEL)
            else chat(model=CONDENSE_MODEL, max_tokens=500)
        )
        # the scope check runs only when switched on (core/scope_check.py); a DeepInfra model is timed
        scope_check = None
        if self.scope:
            scope_llm = (
                chat(model=SCOPE_MODEL, max_tokens=300, timeout=PICKER_TIMEOUT)
                if is_deepinfra(SCOPE_MODEL)
                else chat(model=SCOPE_MODEL, max_tokens=300)
            )
            scope_check = ScopeCheck(scope_llm)
        branch = BranchGraph(
            search,
            picker_llm,
            self.mode,
            self.grader or self.extract,
            self.rewrite,
            chat(model=GRADER_MODEL, thinking=True, max_tokens=8000, timeout=GRADER_TIMEOUT),
            self.extract,
            self.context,
            grader_fallback_llm=grader_fallback,
            picker_fallback_llm=picker_fallback,
        )
        summarizer = (
            Summarizer(
                chat(
                    model=self.summary_model,
                    thinking=self._thinking(self.summary_model),
                    max_tokens=SUMMARY_MAX_TOKENS,
                    timeout=SUMMARY_TIMEOUT,
                ),
                chat(
                    model=self.judge_model,
                    thinking=self._thinking(self.judge_model),
                    max_tokens=SUMMARY_MAX_TOKENS,
                    timeout=SUMMARY_TIMEOUT,
                ),
            )
            if self.summary
            else None
        )
        return FiqhGraph(branch, summarizer, search, QueryCondenser(condense_llm), scope_check).compile()
