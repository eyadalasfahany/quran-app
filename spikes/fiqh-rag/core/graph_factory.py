"""The spike's graph, built one way for every entry point (ask.py and serve.py), so the two cannot drift apart.

open() loads the index; build() compiles the graph from the flags given. Same objects and same order as ask.py had
before this class existed. Production (`QDRANT_URL` set) opens the hosted collection instead of the local files.
"""

import os

from langgraph.graph.state import CompiledStateGraph

from core.answer_focus import AnswerFocus
from core.branch_graph import BranchGraph
from core.config import (
    CONDENSE_MODEL,
    DALIL_STEP,
    FAST_CONTEXT,
    GRADER_ATTEMPTS,
    GRADER_FALLBACK_MODEL,
    GRADER_MODEL,
    GRADER_TIMEOUT,
    INTENT_MODEL,
    PICKER_FALLBACK_MODEL,
    PICKER_MODEL,
    PICKER_TIMEOUT,
    SCOPE_MODEL,
    SUMMARY_EFFORT,
    SUMMARY_MAX_TOKENS,
    SUMMARY_MODEL,
    SUMMARY_TIMEOUT,
    TRIM_METHOD,
    USE_DALIL,
    USE_FOCUS,
    USE_MULTI_QUERY,
)
from core.deepinfra import is_deepinfra
from core.fast_graph import FastGraph
from core.fast_search import FastSearch
from core.fiqh_graph import FiqhGraph
from core.follow_up_offers import FollowUpOffers
from core.hybrid_search import HybridSearch
from core.indexed_library import open_indexed_library
from core.intent_check import IntentCheck
from core.model_trimmer import ModelTrimmer
from core.multi_query_search import MultiQuerySearch
from core.query_condenser import QueryCondenser
from core.query_expander import QueryExpander
from core.scope_check import ScopeCheck
from core.summarizer import Summarizer
from nv import chat


def grader_llms():
    """The grader's model and its fallback, as production builds them: used by GraphFactory.build and eval_trim.py, so
    the trimmer and the grader are the same models. The fallback is None when GRADER_FALLBACK_MODEL is unset."""
    llm = chat(model=GRADER_MODEL, thinking=True, max_tokens=8000, timeout=GRADER_TIMEOUT)
    fallback = chat(model=GRADER_FALLBACK_MODEL, thinking=True, max_tokens=8000) if GRADER_FALLBACK_MODEL else None
    return llm, fallback


class GraphFactory:
    def __init__(
        self,
        *,
        library: bool,
        mode: str,
        grader: bool,
        extract: bool,
        trim: bool,
        rewrite: bool,
        trim_method: str = TRIM_METHOD,
        context: int,
        summary: bool,
        picker: str = PICKER_MODEL,
        summary_model: str = SUMMARY_MODEL,
        judge_model: str = SUMMARY_MODEL,
        summary_effort: str | None = None,
        scope: bool = False,
        intent: bool = False,
        focus: bool = USE_FOCUS,
        dalil: bool = USE_DALIL,
        dalil_step: str | None = None,  # None = DALIL_STEP in rerank mode, "grade" otherwise (core/branch_graph.py)
        offers: bool = False,  # follow-up questions after the answer (core/follow_up_offers.py); the service turns it on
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
        self.offers = offers
        self.trim = trim  # the sentence trimmer after context (core/model_trimmer.py or core/sentence_trimmer.py)
        self.trim_method = trim_method  # "model" or "embed" (TRIM_METHOD by default)
        self.rewrite, self.context, self.summary = rewrite, context, summary
        self.picker = picker  # the model that picks the windows (BranchGraph.generate); default: PICKER_MODEL
        self.summary_model, self.judge_model = summary_model, judge_model  # the summary writer and judge
        self.summary_effort = summary_effort  # the effort used by a DeepInfra writer/judge; None = thinking on (NVIDIA)
        self.intent = intent  # ADR 0114: one intent call in place of condense and scope (core/intent_check.py)
        self.scope = scope  # the scope check runs before search (core/scope_check.py); off = no call
        self.focus = focus  # ADR 0110: the model trimmer marks the answer part of each quote; off = no call
        self.dalil = dalil  # every kept quote must carry evidence (core/dalil_finder.py); off = no call
        # where the evidence check runs (core/config.py DALIL_STEPS); rerank mode takes DALIL_STEP, other modes "grade"
        self.dalil_step = dalil_step if dalil_step is not None else (DALIL_STEP if mode == "rerank" else "grade")

    def _thinking(self, model: str) -> bool | str:
        """The effort for a DeepInfra summary model when one is given; otherwise True (the configured effort), as before."""
        if self.summary_effort is not None and is_deepinfra(model):
            return self.summary_effort
        return True

    @staticmethod
    def _fast_llm():
        """The intent model (DeepSeek V4 Flash, thinking off): the intent call and the query expander."""
        if is_deepinfra(INTENT_MODEL):
            return chat(model=INTENT_MODEL, max_tokens=600, timeout=PICKER_TIMEOUT)
        return chat(model=INTENT_MODEL, max_tokens=600)

    @classmethod
    def _shared(cls, search):
        """The search each mode's one shared search uses: with multi-query (core/multi_query_search.py) when
        USE_MULTI_QUERY, else the plain search. Branch retries always use the plain one."""
        return MultiQuerySearch(search, QueryExpander(cls._fast_llm())) if USE_MULTI_QUERY else search

    def open(self) -> HybridSearch:
        """The index: Railway Qdrant when `QDRANT_URL` is set, otherwise the spike's files, or the library's rows that
        its local index covers (core/indexed_library.py)."""
        if os.environ.get("QDRANT_URL"):
            from core.qdrant_search import QdrantHybridSearch

            return QdrantHybridSearch.connect()
        if self.library:
            return open_indexed_library()[0]
        return HybridSearch.open()

    def build(self, search: HybridSearch) -> CompiledStateGraph:
        """The compiled graph over `search`. The grader runs when asked for, or when the extractor is on."""
        grader_model, grader_fallback = grader_llms()  # the fallback is asked only when DeepSeek gives no verdict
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
        intent_check = None
        if self.intent:
            intent_check = IntentCheck(self._fast_llm())
        branch = BranchGraph(
            search,
            picker_llm,
            self.mode,
            self.grader or self.extract,
            self.rewrite,
            grader_model,
            self.extract,
            self.context,
            grader_fallback_llm=grader_fallback,
            picker_fallback_llm=picker_fallback,
            trim=self.trim,
            trim_method=self.trim_method,
            dalil=self.dalil,
            dalil_step=self.dalil_step,
        )
        # the focus step runs only when switched on (ADR 0110); the grader's model and fallback, as branch_graph uses them
        focus_node = None
        if self.focus:
            trimmer_kwargs = {"fallback": grader_fallback, "attempts": GRADER_ATTEMPTS} if grader_fallback else {}
            focus_node = AnswerFocus(ModelTrimmer(grader_model, **trimmer_kwargs))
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
        # the intent call is passed only when switched on, so a graph without it is built exactly as before
        extra = {"intent": intent_check} if intent_check is not None else {}
        if self.offers:
            extra["offers"] = FollowUpOffers(self._fast_llm())
        return FiqhGraph(
            branch, summarizer, self._shared(search), QueryCondenser(condense_llm), scope_check, focus_node, **extra
        ).compile()

    def build_fast(self, search: HybridSearch) -> CompiledStateGraph:
        """Fast mode's graph over the same `search` (ADR 0114): the intent call, one search with the dalil flag, one
        pick with the evidence copied and checked, no grader, then the fast summary and its judge. The models are the
        detailed graph's own, so a fast answer and a detailed one differ only in the steps they run."""
        grader_model, grader_fallback = grader_llms()  # the evidence views use the finder; it makes no call here
        picker_llm = (
            chat(model=self.picker, max_tokens=2000, timeout=PICKER_TIMEOUT)
            if is_deepinfra(self.picker)
            else chat(model=self.picker, max_tokens=2000)
        )
        picker_fallback = (
            chat(model=PICKER_FALLBACK_MODEL, max_tokens=2000)
            if PICKER_FALLBACK_MODEL and PICKER_FALLBACK_MODEL != self.picker
            else None
        )
        branch = BranchGraph(
            search,
            picker_llm,
            "rerank",  # windows ranked by closeness to the question, as in detailed mode
            False,  # no grader: the evidence and quote checks are code
            False,  # no rewrite retry
            grader_model,
            False,
            # No neighbouring sentences: in fast mode the highlight marks the evidence, so nothing would show where the
            # quote itself starts, and the sentence before is often the end of another answer (9 Dec 2026, build log
            # «Why fast quotes started a sentence early»). The evidence step still widens a quote to its evidence.
            FAST_CONTEXT,
            grader_fallback_llm=grader_fallback,
            picker_fallback_llm=picker_fallback,
            trim=False,
            trim_method=self.trim_method,
            dalil=True,  # every fast quote carries evidence (decision 5)
            dalil_step="both",  # code keeps windows with a sign, the picker copies the evidence, code checks the copy
            # each quote's start and end, picked by the picker's model from its neighbouring sentences (9 Dec 2026)
            bounds_llm=picker_llm,
            bounds_fallback_llm=picker_fallback,
        )
        summarizer = None
        if self.summary:
            summarizer = Summarizer(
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
                fast=True,
            )
        # the offers are passed only when switched on, so a graph without them is built exactly as before
        extra = {"offers": FollowUpOffers(self._fast_llm())} if self.offers else {}
        return FastGraph(
            branch, summarizer, FastSearch(self._shared(search)), IntentCheck(self._fast_llm()), **extra
        ).compile()
