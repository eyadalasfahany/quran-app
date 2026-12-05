"""The spike's graph, built one way for every entry point (ask.py and serve.py), so the two cannot drift apart.

open() loads the index; build() compiles the graph from the flags given. Same objects and same order as ask.py had
before this class existed."""

from langgraph.graph.state import CompiledStateGraph

from core.branch_graph import BranchGraph
from core.config import (
    GRADER_FALLBACK_MODEL,
    GRADER_MODEL,
    GRADER_TIMEOUT,
    PICKER_FALLBACK_MODEL,
    PICKER_MODEL,
    PICKER_TIMEOUT,
    SUMMARY_MAX_TOKENS,
    SUMMARY_MODEL,
    SUMMARY_TIMEOUT,
)
from core.deepinfra import is_deepinfra
from core.fiqh_graph import FiqhGraph
from core.hybrid_search import HybridSearch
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
    ):
        self.library, self.mode, self.grader, self.extract = library, mode, grader, extract
        self.rewrite, self.context, self.summary = rewrite, context, summary
        self.picker = picker  # the model that picks the windows (BranchGraph.generate); default: PICKER_MODEL

    def open(self) -> HybridSearch:
        """The index: the spike's, or the library's with `library`."""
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
                *[chat(model=SUMMARY_MODEL, thinking=True, max_tokens=SUMMARY_MAX_TOKENS, timeout=SUMMARY_TIMEOUT)] * 2
            )
            if self.summary
            else None
        )
        return FiqhGraph(branch, summarizer, search).compile()
