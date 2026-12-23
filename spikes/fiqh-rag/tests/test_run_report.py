from core.node_timing import NodeTiming
from core.run_report import slowest, summary_outcome


def test_slowest_keeps_each_nodes_longest_run_in_order():
    nodes = [NodeTiming("grade", "hanafi", 2.0), NodeTiming("grade", "maliki", 5.0), NodeTiming("search", None, 3.0)]
    assert slowest(nodes) == "grade 5.0s, search 3.0s"


def test_summary_outcome_gives_the_kind_never_the_text():
    assert summary_outcome({"summary": object()}) == "summary shown"
    assert summary_outcome({}) == "no summary"
    assert summary_outcome({"summary_error": "judge: sentences [2] not fully supported"}) == "summary dropped (judge)"
