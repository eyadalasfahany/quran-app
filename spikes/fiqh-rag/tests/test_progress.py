"""Progress messages: every step announces itself on the stream, the reader gets fixed Arabic wording (never the
model's own text), and a step called outside a graph does not fail."""

from langgraph.graph import END, START, StateGraph

from core.branch_graph import BranchGraph
from core.branch_state import BranchState
from core.progress import message, progress


def test_fixed_wording_per_stage_and_branch():
    assert message({"stage": "retrieve", "branch": "hanafi"}) == "نبحث في كتب الحنفية…"
    assert message({"stage": "grade", "branch": "fatwas"}) == "نتأكد أن نصوص الفتاوى تجيب عن السؤال نفسه…"
    assert message({"stage": "summarize", "branch": None}) == "نكتب ملخصًا لما وجدناه…"
    assert message({"stage": "context", "branch": "maliki"}) is None  # instant steps are not shown


def test_progress_outside_a_graph_is_a_no_op():
    progress("retrieve", "hanafi")


def test_a_step_announces_itself_before_it_runs():
    g = StateGraph(BranchState)  # the branch's real state, so the branch name reaches the step
    g.add_node("retrieve", BranchGraph._announced("retrieve", lambda st: {"passages": []}))
    g.add_edge(START, "retrieve")
    g.add_edge("retrieve", END)
    parts = list(g.compile().stream({"branch": "shafii"}, stream_mode="custom", version="v2"))
    assert [p["data"] for p in parts] == [{"stage": "retrieve", "branch": "shafii"}]
