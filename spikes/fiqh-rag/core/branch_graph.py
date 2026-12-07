"""One branch as a subgraph (course: CRAG and Adaptive RAG), run once per branch in parallel by the main graph:

retrieve → rank (rerank mode) → generate → verify → grade → context ─┬─ quotes left → END
                                                                      ├─ empty, may retry → rewrite → retrieve (once)
                                                                      └─ empty otherwise → fallback (nearest passages)

context: each kept quote is shown with its neighbouring sentences, by code (core/context.py).
"""

import itertools

from langchain_core.language_models import BaseChatModel
from langgraph.graph import END, START, StateGraph

from core.answer_grader import AnswerGrader
from core.branch_state import BranchState
from core.branches import BRANCHES
from core.config import (
    CONTEXT_MAX_CHARS,
    CONTEXT_SENTENCES,
    FALLBACK_LINKS,
    GRADER_ATTEMPTS,
    MAX_CLAIMS,
    MAX_RETRIES,
    NO_RETRY,
    PICKER_ATTEMPTS,
    RERANK_MODEL,
    TRIM_METHOD,
    USE_GRADER,
    USE_REWRITE,
    USE_TRIM,
    K,
)
from core.context import with_context
from core.hybrid_search import HybridSearch
from core.model_trimmer import ModelTrimmer
from core.pointer_mode import PointerMode
from core.progress import progress
from core.query_rewriter import QueryRewriter
from core.quote_check import quote_problem
from core.quote_mode import QuoteMode
from core.rerank_mode import RerankMode
from core.rerank_trimmer import RerankTrimmer
from core.reranker import Reranker
from core.section_neighbours import SectionNeighbours
from core.sentence_trimmer import SentenceTrimmer
from core.span_extractor import SpanExtractor
from core.tool_caller import ToolCaller
from core.window_ranker import WindowRanker
from nv import EMBEDDER

TRIM_METHODS = ("model", "embed", "rerank")

MODES = {
    "quote": QuoteMode,
    "pointer": PointerMode,
    "rerank": lambda: RerankMode(WindowRanker(EMBEDDER)),
}


class BranchGraph:
    def __init__(
        self,
        search: HybridSearch,
        llm: BaseChatModel,
        mode: str = "rerank",
        grader: bool = USE_GRADER,
        rewrite: bool = USE_REWRITE,
        grader_llm: BaseChatModel | None = None,  # grader and rewriter need reasoning (thinking on)
        extract: bool = False,  # the grader also picks the sentence range to show (core/span_extractor.py)
        context: int = CONTEXT_SENTENCES,  # neighbouring sentences shown around each kept quote; 0 = off
        grader_fallback_llm: BaseChatModel | None = None,  # asked when the grader's model gives no verdict
        picker_fallback_llm: BaseChatModel | None = None,  # asked when the picker's model gives no answer
        trim: bool = USE_TRIM,  # the embedding sentence trimmer after context (core/sentence_trimmer.py)
        embedder=None,  # for the embedding trimmer; None = nv.EMBEDDER
        trim_method: str = TRIM_METHOD,  # "model" (ModelTrimmer), "embed" (SentenceTrimmer) or "rerank" (RerankTrimmer)
    ):
        self.search = search
        self.use_grader, self.use_rewrite = grader, rewrite
        self.context = 0 if extract else context  # the extractor already chooses the range
        self.neighbours = getattr(search, "neighbours", None) or SectionNeighbours(getattr(search, "passages", []))
        self.mode = MODES[mode]()
        # the picker's fallback and its attempts are passed only when a fallback is set: without one, the picker is built as before
        if picker_fallback_llm is None:
            self.caller = ToolCaller(llm, self.mode.schema)
        else:
            picker_fallback = ToolCaller(picker_fallback_llm, self.mode.schema)
            self.caller = ToolCaller(llm, self.mode.schema, PICKER_ATTEMPTS, fallback=picker_fallback)
        judge = grader_llm or llm
        # the fallback and its attempts are passed only when a fallback is set: without one, the grader is built as before
        fallback = {"fallback": grader_fallback_llm, "attempts": GRADER_ATTEMPTS} if grader_fallback_llm else {}
        self.grader = (
            SpanExtractor(judge)
            if extract
            else AnswerGrader(judge, context, self.neighbours, CONTEXT_MAX_CHARS, **fallback)
        )  # judged as shown
        self.rewriter = QueryRewriter(grader_llm or llm)  # rewriting also needs reasoning (5d)
        if trim_method not in TRIM_METHODS:
            raise ValueError(f"trim_method must be one of {TRIM_METHODS}, not {trim_method!r}")
        self.trimmer = None
        if trim and trim_method == "model":  # the grader's model and fallback, as the grader uses them
            self.trimmer = ModelTrimmer(judge, **fallback)
        elif trim and trim_method == "rerank":  # the cross-encoder reranker (core/reranker.py, RERANK_MODEL)
            self.trimmer = RerankTrimmer(Reranker(RERANK_MODEL))
        elif trim:
            self.trimmer = SentenceTrimmer(EMBEDDER if embedder is None else embedder)

    def retrieve(self, state: BranchState) -> dict:
        if "passages" in state and "query" not in state:  # the shared search ran first (core/fiqh_graph.py)
            return {}
        query = state.get("query", state["question"])  # a rewrite retry, or a branch run on its own, searches here
        return {"passages": self.search.search(query, K, **BRANCHES[state["branch"]])}

    def generate(self, state: BranchState) -> dict:
        answer, error = self.caller.call(self.mode.prompt(state))
        if answer is None:  # refused, malformed, or no tool call: this branch shows nothing, the others carry on
            return {"claims": [], "dropped": [], **({"error": error} if error else {})}
        claims, dropped = self.mode.claims(answer, state)
        dropped += [{**c.model_dump(), "reason": f"over the {MAX_CLAIMS}-quote limit"} for c in claims[MAX_CLAIMS:]]
        return {"claims": claims[:MAX_CLAIMS], "dropped": dropped}

    def verify(self, state: BranchState) -> dict:
        """The quote check runs in every mode, even when code copied the text."""
        kept, failed = self._checked(state["claims"], state)
        return {"kept": kept, "dropped": state["dropped"] + failed}

    def _checked(self, claims: list, state: BranchState) -> tuple[list, list[dict]]:
        shown, labels = self.mode.shown(state), BRANCHES[state["branch"]]
        kept, failed = [], []
        for claim in claims:
            problem = quote_problem(claim, shown, labels)
            if problem:
                failed.append({**claim.model_dump(), "reason": problem})
            else:
                kept.append(claim)
        return kept, failed

    def grade(self, state: BranchState) -> dict:
        if not self.use_grader:
            return {}
        out = self.grader.grade(state)
        if out.get("grade_error"):  # unjudged quotes are never shown (developer, 3 Dec 2026): the section falls back
            unjudged = [{**c.model_dump(), "reason": "grader did not run"} for c in state.get("kept", [])]
            return {**out, "kept": [], "rejected": state.get("rejected", []) + unjudged}
        if "kept" in out:  # whatever the grader hands back is checked again, letter for letter
            out["kept"], failed = self._checked(out["kept"], state)
            out["dropped"] = state["dropped"] + failed
        return out

    def add_context(self, state: BranchState) -> dict:
        if not self.context or not state.get("kept"):
            return {}
        wide, shown = with_context(state, self.context, self.neighbours, CONTEXT_MAX_CHARS)
        labels = BRANCHES[state["branch"]]
        # a widened quote must pass the same check against the passage it is shown from, else the originals stay
        failed = [c for c in wide if c.passage_id in shown and quote_problem(c, [shown[c.passage_id]], labels)]
        return {} if failed else {"kept": wide, "shown": shown}

    def trim_sentences(self, state: BranchState) -> dict:
        """Cuts off-topic sentences at the start and end of each shown quote (core/sentence_trimmer.py). A trimmed quote
        that fails the quote check against its passage is replaced by its untrimmed quote."""
        kept = state.get("kept")
        if not kept:
            return {}
        by_id = {p.id: p for p in state.get("passages", [])}
        shown = state.get("shown", {})

        def passage_for(claim):
            return shown[claim.passage_id] if claim.passage_id in shown else by_id.get(claim.passage_id)

        trimmed, stats = self.trimmer.trim(state["question"], kept, passage_for)
        claims, stats = self.trimmer.check(trimmed, kept, stats, passage_for, BRANCHES[state["branch"]])
        return {"kept": claims, "trim_stats": stats}

    def route(self, state: BranchState) -> str:
        if state["kept"]:
            return END
        if state["branch"] in NO_RETRY:
            return END
        retry = self.use_rewrite and state.get("attempt", 0) < MAX_RETRIES
        return "rewrite" if retry else "fallback"

    def rewrite(self, state: BranchState) -> dict:
        rewrite, error = self.rewriter.rewrite(state["question"])
        attempt = state.get("attempt", 0) + 1
        if rewrite is None:  # no rewrite: go straight to the fallback
            return {"attempt": MAX_RETRIES, "error": error or "rewriter made no tool call"}
        return {"query": f"{state['question']} {' '.join(rewrite.terms)}", "rewrite": rewrite, "attempt": attempt}

    def after_rewrite(self, state: BranchState) -> str:
        return "retrieve" if "rewrite" in state else "fallback"

    def fallback(self, state: BranchState) -> dict:
        nearest = state["passages"][:FALLBACK_LINKS]
        # the passages go to the reader only (the answer payload), never to a model: they open in the citation sheet
        return {"fallback": [f"{p.citation} [{p.id}]" for p in nearest], "nearest_passages": list(nearest)}

    @staticmethod
    def _announced(name: str, node):
        """The node, announcing its stage on the progress stream first (core/progress.py)."""

        def run(state: BranchState) -> dict:
            progress(name, state.get("branch"))
            return node(state)

        return run

    def compile(self):
        graph = StateGraph(BranchState)
        steps = [
            ("retrieve", self.retrieve),
            ("generate", self.generate),
            ("verify", self.verify),
            ("grade", self.grade),
            ("context", self.add_context),
        ]
        if hasattr(self.mode, "prepare"):
            steps.insert(1, ("rank", self.mode.prepare))
        if self.trimmer is not None:
            steps.append(("trim", self.trim_sentences))
        for name, node in [*steps, ("rewrite", self.rewrite), ("fallback", self.fallback)]:
            graph.add_node(name, self._announced(name, node))
        graph.add_edge(START, "retrieve")
        for (a, _), (b, _) in itertools.pairwise(steps):
            graph.add_edge(a, b)
        graph.add_conditional_edges(steps[-1][0], self.route, ["rewrite", "fallback", END])  # the last step routes
        graph.add_conditional_edges("rewrite", self.after_rewrite, ["retrieve", "fallback"])
        graph.add_edge("fallback", END)
        return graph.compile(name="branch")
