"""One branch as a subgraph (course: CRAG and Adaptive RAG), run once per branch in parallel by the main graph:

retrieve → rank (rerank mode) → generate → verify → grade → context ─┬─ quotes left → END
                                                                      ├─ empty, may retry → rewrite → retrieve (once)
                                                                      └─ empty otherwise → fallback (nearest passages)

context: each kept quote is shown with its neighbouring sentences, by code (core/context.py); quotes of one passage that
overlap or touch are then merged into one (core/quote_merge.py). In fast mode a bounds step follows: one call picks
each quote's start and end from its neighbouring sentences (core/quote_bounds.py).
"""

import itertools
from concurrent.futures import ThreadPoolExecutor

from langchain_core.language_models import BaseChatModel
from langgraph.graph import END, START, StateGraph

from core.answer_grader import AnswerGrader
from core.branch_state import BranchState
from core.branches import labels_of
from core.config import (
    CONTEXT_MAX_CHARS,
    CONTEXT_SENTENCES,
    DALIL_REQUIRED,
    DALIL_STEP,
    DALIL_STEPS,
    FALLBACK_LINKS,
    GRADER_ATTEMPTS,
    MAX_CLAIMS,
    MAX_RETRIES,
    NO_RETRY,
    PICKER_ATTEMPTS,
    RERANK_MODEL,
    TRIM_METHOD,
    USE_DALIL,
    USE_GRADER,
    USE_REWRITE,
    USE_TRIM,
    K,
)
from core.context import with_context_parts
from core.dalil_finder import DalilFinder
from core.dalil_quote import DalilQuote
from core.dalil_verdict import DalilVerdict
from core.hybrid_search import HybridSearch
from core.model_trimmer import ModelTrimmer
from core.pointer_mode import PointerMode
from core.progress import progress
from core.query_rewriter import QueryRewriter
from core.quote_before import before_of
from core.quote_bounds import QuoteBounds
from core.quote_check import quote_problem
from core.quote_merge import merge_overlaps
from core.quote_mode import QuoteMode
from core.rerank_both_first_mode import RerankBothFirstMode
from core.rerank_both_mode import RerankBothMode
from core.rerank_dalil_mode import RerankDalilMode
from core.rerank_filter_mode import RerankFilterMode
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
    finder: DalilFinder | None = None  # class default: a graph built without __init__ runs with the finder off
    dalil_step: str = DALIL_STEP  # class default: "grade", as before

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
        dalil: bool = USE_DALIL,  # every kept quote must carry evidence (core/dalil_finder.py); off = as before
        # "grade": the finder's call; "pick": the picker copies it; "filter": code, before the picker; "both": filter + pick.
        # None = DALIL_STEP in rerank mode; the other modes have no windows, so only "grade" applies to them.
        dalil_step: str | None = None,
        dalil_required: bool = DALIL_REQUIRED,  # False: a quote with no evidence is kept, after the ones with evidence
        bounds_llm: BaseChatModel | None = None,  # fast mode: picks each quote's start and end (core/quote_bounds.py)
        bounds_fallback_llm: BaseChatModel | None = None,
    ):
        if dalil_step is None:
            dalil_step = DALIL_STEP if mode == "rerank" else "grade"
        if dalil_step not in DALIL_STEPS:
            raise ValueError(f"dalil_step must be one of {DALIL_STEPS}, not {dalil_step!r}")
        if dalil and dalil_step in ("pick", "filter", "both") and mode != "rerank":
            raise ValueError(f"dalil_step {dalil_step!r} needs mode 'rerank'")
        self.search = search
        self.use_grader, self.use_rewrite = grader, rewrite
        self.dalil_step = dalil_step
        self.dalil_required = dalil_required
        self.context = 0 if extract else context  # the extractor already chooses the range
        self.neighbours = getattr(search, "neighbours", None) or SectionNeighbours(getattr(search, "passages", []))
        self.bounds = QuoteBounds(bounds_llm, self.neighbours, bounds_fallback_llm) if bounds_llm is not None else None
        judge = grader_llm or llm
        # the fallback and its attempts are passed only when a fallback is set: without one, the grader is built as before
        fallback = {"fallback": grader_fallback_llm, "attempts": GRADER_ATTEMPTS} if grader_fallback_llm else {}
        # the evidence finder: the same judge and fallback as the grader; none when dalil is off
        self.finder = DalilFinder(judge, self.neighbours, CONTEXT_MAX_CHARS, **fallback) if dalil else None
        if dalil and dalil_step == "pick":  # the picker also copies the evidence (core/rerank_dalil_mode.py)
            self.mode = RerankDalilMode(WindowRanker(EMBEDDER), self.finder)
        elif (
            dalil and dalil_step == "both" and dalil_required
        ):  # code filter first, then the picker (core/rerank_both_mode.py)
            self.mode = RerankBothMode(WindowRanker(EMBEDDER), self.finder)
        elif (
            dalil and dalil_step == "both"
        ):  # no evidence needed: all windows ranked, evidence first (developer, 15 Dec 2026)
            self.mode = RerankBothFirstMode(WindowRanker(EMBEDDER), self.finder)
        elif dalil and dalil_step == "filter":  # code keeps only windows with a sign (core/rerank_filter_mode.py)
            self.mode = RerankFilterMode(WindowRanker(EMBEDDER), self.finder)
        else:
            self.mode = MODES[mode]()
        # the picker's fallback and its attempts are passed only when a fallback is set: without one, the picker is built as before
        if picker_fallback_llm is None:
            self.caller = ToolCaller(llm, self.mode.schema)
        else:
            picker_fallback = ToolCaller(picker_fallback_llm, self.mode.schema)
            self.caller = ToolCaller(llm, self.mode.schema, PICKER_ATTEMPTS, fallback=picker_fallback)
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
        extra = {"exclude": state["exclude"]} if "exclude" in state else {}  # books and authors left out (ADR 0114)
        return {"passages": self.search.search(query, K, **extra, **labels_of(state["branch"]))}

    def generate(self, state: BranchState) -> dict:
        answer, error = self.caller.call(self.mode.prompt(state))
        if answer is None:  # refused, malformed, or no tool call: this branch shows nothing, the others carry on
            return {"claims": [], "dropped": [], **({"error": error} if error else {})}
        claims, dropped = self.mode.claims(answer, state)
        dropped += [{**c.model_dump(), "reason": f"over the {MAX_CLAIMS}-quote limit"} for c in claims[MAX_CLAIMS:]]
        out = {"claims": claims[:MAX_CLAIMS], "dropped": dropped}
        if hasattr(self.mode, "evidence"):  # DALIL_STEP "pick": the evidence the picker copied, per claim
            out["evidence"] = self.mode.evidence(answer, claims[:MAX_CLAIMS], state)
        return out

    def verify(self, state: BranchState) -> dict:
        """The quote check runs in every mode, even when code copied the text."""
        kept, failed = self._checked(state["claims"], state)
        return {"kept": kept, "dropped": state["dropped"] + failed}

    def _checked(self, claims: list, state: BranchState) -> tuple[list, list[dict]]:
        shown, labels = self.mode.shown(state), labels_of(state["branch"])
        kept, failed = [], []
        for claim in claims:
            problem = quote_problem(claim, shown, labels)
            if problem:
                failed.append({**claim.model_dump(), "reason": problem})
            else:
                kept.append(claim)
        return kept, failed

    def _grade_quotes(self, state: BranchState) -> dict:
        out = self.grader.grade(state)
        if out.get("grade_error"):  # unjudged quotes are never shown (developer, 3 Dec 2026): the section falls back
            unjudged = [{**c.model_dump(), "reason": "grader did not run"} for c in state.get("kept", [])]
            return {**out, "kept": [], "rejected": state.get("rejected", []) + unjudged}
        if "kept" in out:  # whatever the grader hands back is checked again, letter for letter
            out["kept"], failed = self._checked(out["kept"], state)
            out["dropped"] = state["dropped"] + failed
        return out

    def grade(self, state: BranchState) -> dict:
        if self.finder is None or not state.get("kept"):
            return self._grade_quotes(state) if self.use_grader else {}
        if self.dalil_step == "filter":  # code finds the sentence with a sign of evidence: no model call
            views = self.finder.views(state, state["kept"])
            out = self._grade_quotes(state) if self.use_grader else {}
            return self._with_evidence(state, out, self.finder.signed(state["kept"], views), None, views)
        if self.dalil_step in ("pick", "both"):  # the picker already copied the evidence: no finder call
            views = self.finder.views(state, state["kept"])
            out = self._grade_quotes(state) if self.use_grader else {}
            return self._with_evidence(state, out, self._picked_verdict(state), None, views)
        if self.use_grader:  # both calls at once: the evidence check adds no wall time (developer, 7 Dec 2026)
            with ThreadPoolExecutor(max_workers=2) as pool:
                graded = pool.submit(self._grade_quotes, state)
                asked = pool.submit(self.finder.ask, state)
                out, (verdict, error, views) = graded.result(), asked.result()
        else:
            out, (verdict, error, views) = {}, self.finder.ask(state)
        return self._with_evidence(state, out, verdict, error, views)

    @staticmethod
    def _picked_verdict(state: BranchState) -> DalilVerdict:
        """The evidence the picker copied, numbered as state["kept"] is (one number per kept quote)."""
        found = []
        for i, claim in enumerate(state["kept"]):
            for entry in state.get("evidence", []):
                if entry["passage_id"] == claim.passage_id and entry["quote"] == claim.quote:
                    found += [DalilQuote(number=i + 1, dalil=d) for d in entry["dalils"]]
        return DalilVerdict(found=found)

    def _with_evidence(self, state: BranchState, out: dict, verdict, error, views: list) -> dict:
        """The shared tail of both evidence steps: map the quotes the grader kept back to their numbers, then apply."""
        if out.get("grade_error"):
            return out
        kept_now = out.get("kept", state["kept"])
        if not kept_now:
            return out
        # the finder numbered the quotes as they were before grading: map each kept quote back to its own number
        ids = {id(c) for c in kept_now}
        keep = [i for i, c in enumerate(state["kept"]) if id(c) in ids]
        numbers = {old + 1: new + 1 for new, old in enumerate(keep)}
        sub = None
        if verdict is not None:
            found = [DalilQuote(number=numbers[e.number], dalil=e.dalil) for e in verdict.found if e.number in numbers]
            sub = DalilVerdict(found=found)
        result = self.finder.apply(
            {**state, **out},
            sub,
            [views[i] for i in keep],
            labels_of(state["branch"]),
            error,
            keep_unsigned=not self.dalil_required,
        )
        return {**out, **result}

    def add_context(self, state: BranchState) -> dict:
        """Neighbouring sentences around each kept quote (none when context is 0), then quotes of one passage that
        overlap or touch are merged into one (core/quote_merge.py)."""
        if not state.get("kept"):
            return {}
        out: dict = {}
        if self.context:
            wide, shown, parts = with_context_parts(state, self.context, self.neighbours, CONTEXT_MAX_CHARS)
            labels = labels_of(state["branch"])
            # a widened quote must pass the same check against the passage it is shown from, else the originals stay
            failed = [c for c in wide if c.passage_id in shown and quote_problem(c, [shown[c.passage_id]], labels)]
            if not failed:
                out = {"kept": wide, "shown": shown, "shown_parts": parts}
        return self._merged(state, out)

    def set_bounds(self, state: BranchState) -> dict:
        """Fast mode: each quote's start and end, chosen by one call over its neighbouring sentences
        (core/quote_bounds.py); quotes that now overlap are merged again."""
        out = self._merged(state, self.bounds.bound(state, labels_of(state["branch"])))
        kept = out.get("kept", state.get("kept") or [])
        # the sentence before each quote, for the summary's writer and judge only (core/quote_before.py)
        return {**out, "before": before_of(kept, state.get("passages", []), self.neighbours)}

    @staticmethod
    def _merged(state: BranchState, out: dict) -> dict:
        """`out` with the kept quotes of one passage that overlap or touch merged into one (core/quote_merge.py)."""
        kept = out.get("kept", state.get("kept") or [])
        shown = out.get("shown", state.get("shown", {}))
        by_id = {p.id: p for p in state.get("passages", [])}

        def text_of(pid: str) -> str | None:
            passage = shown.get(pid) or by_id.get(pid)
            return passage.text if passage else None

        merged = merge_overlaps(kept, text_of)
        return {**out, "kept": merged} if len(merged) < len(kept) else out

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
        claims, stats = self.trimmer.check(trimmed, kept, stats, passage_for, labels_of(state["branch"]))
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
        if self.bounds is not None:
            steps.append(("bounds", self.set_bounds))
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
        return graph.compile(name="branch_steps")
