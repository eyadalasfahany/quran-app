"""The main LangGraph flow: fan out one branch subgraph per madhhab plus fatwas, collect their results."""

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send

from core.branch_graph import BranchGraph
from core.branch_state import BranchState
from core.branches import BRANCHES
from core.fiqh_state import FiqhState


class FiqhGraph:
    def __init__(self, branch: BranchGraph):
        self.branch = branch.compile()

    def fan_out(self, state: FiqhState) -> list[Send]:
        """One branch run per entry in BRANCHES, all in parallel (the map step)."""
        return [Send("branch", {"question": state["question"], "branch": b}) for b in BRANCHES]

    def run_branch(self, state: BranchState) -> dict:
        return {"branches": {state["branch"]: self.branch.invoke(state)}}

    def compile(self):
        graph = StateGraph(FiqhState)
        graph.add_node("branch", self.run_branch)
        graph.add_conditional_edges(START, self.fan_out, ["branch"])
        graph.add_edge("branch", END)
        return graph.compile(name="fiqh-agent")
