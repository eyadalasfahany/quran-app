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
from core.branches import BRANCHES
from core.config import K
from core.fiqh_state import FiqhState, asked
from core.hybrid_search import HybridSearch
from core.query_condenser import QueryCondenser
from core.scope_check import ScopeCheck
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
    ):
        self.branch, self.summarizer, self.search, self.condenser = branch.compile(), summarizer, search, condenser
        self.scope = scope
        self.focus = focus  # ADR 0110: the answer part of each quote, after every branch (core/answer_focus.py)

    def shared_search(self, state: FiqhState) -> dict:
        """The one search: every passage scored once, then each branch's own top K (same labels as its filter)."""
        return {"passages_by_branch": self.search.search_groups(asked(state), K, BRANCHES)}

    def fan_out(self, state: FiqhState) -> list[Send]:
        """One branch run per entry in BRANCHES, all in parallel (the map step), each with its own passages."""
        found = state.get("passages_by_branch")
        question = asked(state)  # never the history: only the question the pipeline works on goes into a branch
        return [
            Send(
                "branch",
                {"question": question, "branch": b, **({} if found is None else {"passages": found[b]})},
            )
            for b in BRANCHES
        ]

    def run_branch(self, state: BranchState) -> dict:
        return {"branches": {state["branch"]: self.branch.invoke(state)}}

    def _start(self, state: FiqhState) -> str | list[Send]:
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
        start = ["condense"] if self.condenser is not None else []
        graph.add_conditional_edges(START, self._start, [*start, *before])
        if self.summarizer:  # runs once, after every branch has finished
            graph.add_node("summarize", self.summarizer.summarize)
            graph.add_edge("branch", "summarize")
            graph.add_edge("summarize", END)
        if self.focus:  # runs in parallel with the summary, after every branch has finished
            graph.add_node("focus", self.focus.focus)
            graph.add_edge("branch", "focus")
            graph.add_edge("focus", END)
        if not self.summarizer and not self.focus:
            graph.add_edge("branch", END)
        return graph.compile(name="fiqh-agent")
