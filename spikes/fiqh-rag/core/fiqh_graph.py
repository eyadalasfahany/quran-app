"""The main LangGraph flow: fan out one branch subgraph per madhhab plus fatwas, collect their results, then (when
switched on) write the checked summary from the final quotes (step 5e)."""

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from core.branch_graph import BranchGraph
from core.branch_state import BranchState
from core.branches import BRANCHES
from core.fiqh_state import FiqhState
from core.summarizer import Summarizer


class FiqhGraph:
    def __init__(self, branch: BranchGraph, summarizer: Summarizer | None = None):
        self.branch, self.summarizer = branch.compile(), summarizer

    def fan_out(self, state: FiqhState) -> list[Send]:
        """One branch run per entry in BRANCHES, all in parallel (the map step)."""
        return [Send("branch", {"question": state["question"], "branch": b}) for b in BRANCHES]

    def run_branch(self, state: BranchState) -> dict:
        return {"branches": {state["branch"]: self.branch.invoke(state)}}

    def compile(self):
        graph = StateGraph(FiqhState)
        graph.add_node("branch", self.run_branch)
        graph.add_conditional_edges(START, self.fan_out, ["branch"])
        if self.summarizer:  # runs once, after every branch has finished
            graph.add_node("summarize", self.summarizer.summarize)
            graph.add_edge("branch", "summarize")
            graph.add_edge("summarize", END)
        else:
            graph.add_edge("branch", END)
        return graph.compile(name="fiqh-agent")
