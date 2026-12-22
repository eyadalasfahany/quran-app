"""The main LangGraph flow: one search for all branches, then fan out one branch subgraph per madhhab plus fatwas,
collect their results, then (when switched on) write the checked summary from the final quotes (step 5e).

The madhhab is metadata on each passage. The search node scores the library once and ranks each branch inside its own
labels (core/hybrid_search.py), so the branches do not search again. Without a `search` (a test's fake branch) the
branches search for themselves, as before. With a `condenser` and history, a follow-up is first made standalone
(core/query_condenser.py); the choice is made per run, because the graph is compiled once and reused."""

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from core.answer_focus import AnswerFocus
from core.branch_graph import BranchGraph
from core.branch_state import BranchState
from core.config import K
from core.fiqh_state import FiqhState, asked, exclusion_of, sections_of
from core.follow_up_offers import FollowUpOffers
from core.hybrid_search import HybridSearch
from core.intent_check import IntentCheck
from core.progress import progress
from core.query_condenser import QueryCondenser
from core.scope_check import ScopeCheck
from core.section_ready import section_ready
from core.summarizer import Summarizer


class FiqhGraph:
    def __init__(
        self,
        branch: BranchGraph,
        summarizer: Summarizer | None = None,
        search: HybridSearch | None = None,
        condenser: QueryCondenser | None = None,
        scope: ScopeCheck | None = None,
        focus: AnswerFocus | None = None,
        intent: IntentCheck | None = None,
        offers: FollowUpOffers | None = None,
    ):
        self.branch, self.summarizer, self.search, self.condenser = branch.compile(), summarizer, search, condenser
        self.scope = scope
        # ADR 0114: one intent call in place of condense and scope (both are then left out of the graph)
        self.intent = intent
        if intent is not None:
            self.condenser, self.scope = None, None
        self.focus = focus  # ADR 0110: the answer part of each quote, after every branch (core/answer_focus.py)
        self.offers = offers  # follow-up questions after the answer, beside the summary (core/follow_up_offers.py)

    def shared_search(self, state: FiqhState) -> dict:
        """The one search: every passage scored once, then each branch's own top K (same labels as its filter)."""
        exclude = exclusion_of(state)  # passed only when something is left out, so other searches need not know it
        extra = {} if exclude is None else {"exclude": exclude}
        progress("retrieve")  # the reader sees the search start, not «نفهم سؤالك…» until the first branch reports
        return {"passages_by_branch": self.search.search_groups(asked(state), K, sections_of(state), **extra)}

    def fan_out(self, state: FiqhState) -> list[Send]:
        """One branch run per entry in BRANCHES, all in parallel (the map step), each with its own passages."""
        found = state.get("passages_by_branch")
        question = asked(state)  # never the history: only the question the pipeline works on goes into a branch
        exclude = exclusion_of(state)
        left_out = {} if exclude is None else {"exclude": exclude}  # a rewrite retry searches without them too
        return [
            Send(
                "branch",
                {"question": question, "branch": b, **left_out, **({} if found is None else {"passages": found[b]})},
            )
            for b in sections_of(state)  # every branch, or only those the asker named (ADR 0114)
        ]

    def run_branch(self, state: BranchState) -> dict:
        result = self.branch.invoke(state)
        section_ready(state["branch"], result)  # published before the other branches finish (ADR 0131)
        return {"branches": {state["branch"]: result}}

    def _start(self, state: FiqhState) -> str | list[Send]:
        if self.intent is not None:
            return "intent"
        if self.condenser is not None and state.get("history"):
            return "condense"
        return self._before_scope(state)

    def _before_scope(self, state: FiqhState) -> str | list[Send]:
        return "scope" if self.scope is not None else self._after_condense(state)

    def _after_condense(self, state: FiqhState) -> str | list[Send]:
        return "search" if self.search is not None else self.fan_out(state)

    def _after_scope(self, state: FiqhState) -> str | list[Send]:
        """A question that is not fiqh ends here: no search and no branch (so no summary either)."""
        return END if state.get("out_of_scope") else self._after_condense(state)

    def compile(self):
        graph = StateGraph(FiqhState)
        graph.add_node("branch", self.run_branch)
        after = ["search", "branch"] if self.search is not None else ["branch"]
        if self.search is not None:
            graph.add_node("search", self.shared_search)
            graph.add_conditional_edges("search", self.fan_out, ["branch"])
        before = ["scope", *after] if self.scope is not None else after
        if self.scope is not None:
            graph.add_node("scope", self.scope.check)
            graph.add_conditional_edges("scope", self._after_scope, [END, *after])
        if self.condenser is not None:
            graph.add_node("condense", self.condenser.condense)
            graph.add_conditional_edges("condense", self._before_scope, before)
        if self.intent is not None:
            graph.add_node("intent", self.intent.check)
            graph.add_conditional_edges("intent", self._after_scope, [END, *after])
        start = ["condense"] if self.condenser is not None else []
        start += ["intent"] if self.intent is not None else []
        graph.add_conditional_edges(START, self._start, [*start, *before])
        if self.summarizer:  # runs once, after every branch has finished
            graph.add_node("summarize", self.summarizer.summarize)
            graph.add_edge("branch", "summarize")
            graph.add_edge("summarize", END)
        if self.focus:  # runs in parallel with the summary, after every branch has finished
            graph.add_node("focus", self.focus.focus)
            graph.add_edge("branch", "focus")
            graph.add_edge("focus", END)
        if self.offers:  # runs in parallel with the summary, after every branch has finished
            graph.add_node("offers", self.offers.offer)
            graph.add_edge("branch", "offers")
            graph.add_edge("offers", END)
        if not self.summarizer and not self.focus and not self.offers:
            graph.add_edge("branch", END)
        return graph.compile(name="fiqh-agent")
