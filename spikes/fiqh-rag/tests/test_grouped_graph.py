"""The graph searches once: the search node ranks every branch, the branches use those passages on the first pass,
and only a rewrite retry (or a branch run on its own) searches again. Fake search and fake branches, no network."""

from langgraph.graph import END, START, StateGraph

from core.branch_graph import BranchGraph
from core.branches import BRANCHES
from core.config import K
from core.fiqh_graph import FiqhGraph
from tests.fake_graph import passage


class FakeSearch:
    """Records each call. Every branch gets its own passage, so the test can tell whose list a branch received."""

    def __init__(self):
        self.grouped_calls: list[tuple] = []
        self.filtered_calls: list[tuple] = []

    def search_groups(self, query, k, groups):
        self.grouped_calls.append((query, k, dict(groups)))
        return {name: [passage(f"{name}-shared")] for name in groups}

    def search(self, query, k, **labels):
        self.filtered_calls.append((query, k, labels))
        return [passage(f"own-{labels}")]


class Branch:
    """Stands in for BranchGraph.compile(): one node that reports the passages the branch started with."""

    def compile(self):
        g = StateGraph(dict)
        g.add_node("x", lambda st: {"seen": [p.id for p in st["passages"]] if "passages" in st else None})
        g.add_edge(START, "x")
        g.add_edge("x", END)
        return g.compile()


def test_the_search_runs_once_and_each_branch_gets_its_own_passages():
    search = FakeSearch()
    final = FiqhGraph(Branch(), None, search).compile().invoke({"question": "س"})
    assert search.grouped_calls == [("س", K, BRANCHES)]
    assert search.filtered_calls == []  # no branch searched again
    for name in BRANCHES:
        assert final["branches"][name]["seen"] == [f"{name}-shared"]


def test_without_a_search_the_branches_run_as_before():
    final = FiqhGraph(Branch()).compile().invoke({"question": "س"})
    assert all(final["branches"][name]["seen"] is None for name in BRANCHES)


def branch_with(search) -> BranchGraph:
    g = BranchGraph.__new__(BranchGraph)  # no model needed: only the search is used here
    g.search = search
    return g


def test_retrieve_uses_the_passages_it_was_given_on_the_first_pass():
    search = FakeSearch()
    out = branch_with(search).retrieve({"question": "س", "branch": "hanafi", "passages": []})
    assert out == {} and search.filtered_calls == []  # an empty list from the shared search is still an answer


def test_retrieve_searches_when_it_was_not_given_passages():
    search = FakeSearch()
    out = branch_with(search).retrieve({"question": "س", "branch": "hanafi"})
    assert search.filtered_calls == [("س", K, {"madhhab": "hanafi"})]
    assert out["passages"][0].id == "own-{'madhhab': 'hanafi'}"


def test_the_rewrite_retry_still_searches_its_own_branch():
    search = FakeSearch()
    state = {"question": "س", "branch": "maliki", "passages": [passage("m-1")], "query": "س الكلمات"}
    out = branch_with(search).retrieve(state)
    assert search.filtered_calls == [("س الكلمات", K, {"madhhab": "maliki"})]
    assert out["passages"][0].id == "own-{'madhhab': 'maliki'}"
    assert search.grouped_calls == []


def test_the_fan_out_sends_each_branch_its_passages_from_the_shared_search():
    search = FakeSearch()
    fiqh = FiqhGraph(Branch(), None, search)
    sends = fiqh.fan_out({"question": "س", "passages_by_branch": {b: [passage(f"{b}-1")] for b in BRANCHES}})
    got = {s.arg["branch"]: [p.id for p in s.arg["passages"]] for s in sends}
    assert got == {b: [f"{b}-1"] for b in BRANCHES}
    assert all(s.arg["question"] == "س" for s in sends)
