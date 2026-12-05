"""The main LangGraph flow: one search for all branches, then fan out one branch subgraph per madhhab plus fatwas,
collect their results, then (when switched on) write the checked summary from the final quotes (step 5e).

The madhhab is metadata on each passage. The search node scores the library once and ranks each branch inside its own
labels (core/hybrid_search.py), so the branches do not search again. Without a `search` (a test's fake branch) the
branches search for themselves, as before."""

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from core.branch_graph import BranchGraph
from core.branch_state import BranchState
from core.branches import BRANCHES
from core.config import K
from core.fiqh_state import FiqhState
from core.hybrid_search import HybridSearch
from core.summarizer import Summarizer


class FiqhGraph:
    def __init__(self, branch: BranchGraph, summarizer: Summarizer | None = None, search: HybridSearch | None = None):
        self.branch, self.summarizer, self.search = branch.compile(), summarizer, search

    def shared_search(self, state: FiqhState) -> dict:
        """The one search: every passage scored once, then each branch's own top K (same labels as its filter)."""
        return {"passages_by_branch": self.search.search_groups(state["question"], K, BRANCHES)}

    def fan_out(self, state: FiqhState) -> list[Send]:
        """One branch run per entry in BRANCHES, all in parallel (the map step), each with its own passages."""
        found = state.get("passages_by_branch")
        return [
            Send(
                "branch",
                {"question": state["question"], "branch": b, **({} if found is None else {"passages": found[b]})},
            )
            for b in BRANCHES
        ]

    def run_branch(self, state: BranchState) -> dict:
        return {"branches": {state["branch"]: self.branch.invoke(state)}}

    def compile(self):
        graph = StateGraph(FiqhState)
        graph.add_node("branch", self.run_branch)
        if self.search is not None:
            graph.add_node("search", self.shared_search)
            graph.add_edge(START, "search")
            graph.add_conditional_edges("search", self.fan_out, ["branch"])
        else:
            graph.add_conditional_edges(START, self.fan_out, ["branch"])
        if self.summarizer:  # runs once, after every branch has finished
            graph.add_node("summarize", self.summarizer.summarize)
            graph.add_edge("branch", "summarize")
            graph.add_edge("summarize", END)
        else:
            graph.add_edge("branch", END)
        return graph.compile(name="fiqh-agent")
