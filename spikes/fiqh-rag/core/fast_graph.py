"""Fast mode's graph (ADR 0114, decision 4): a subset of the detailed pipeline, built from the same node classes.

intent → search (every selected source at once, only passages with a sign of evidence) → one branch run over that one
list (rank windows, pick with the evidence copied, the quote and evidence checks letter for letter, context) → split
by madhhab → summary and judge. No branch per madhhab, no grader, no condense and no focus: about four model calls
(intent, pick, write, judge) where the detailed answer makes about sixteen.
"""

from langgraph.graph import END, START, StateGraph

from core.branches import FAST
from core.fast_search import FastSearch
from core.fast_split import split_fast
from core.fiqh_state import FiqhState, asked, exclusion_of, sections_of
from core.progress import progress


class FastGraph:
    def __init__(self, branch, summarizer, search: FastSearch, intent=None, offers=None):
        """`branch` is a BranchGraph built for fast mode (no grader, no rewrite); `summarizer` a fast Summarizer or
        None; `intent` the intent call (decision 7: it runs on every question), None only in tests."""
        self.branch, self.summarizer, self.search, self.intent = branch.compile(), summarizer, search, intent
        self.offers = offers  # follow-up questions after the answer, beside the summary (core/follow_up_offers.py)

    def find(self, state: FiqhState) -> dict:
        progress("retrieve")  # the reader sees the search start (no branch: every selected source at once)
        return {"fast_passages": self.search.find(asked(state), sections_of(state), exclusion_of(state))}

    def run(self, state: FiqhState) -> dict:
        """The one fast run, then its quotes split back into the selected branches."""
        exclude = exclusion_of(state)
        result = self.branch.invoke(
            {
                "question": asked(state),
                "branch": FAST,
                "passages": state.get("fast_passages", []),
                **({} if exclude is None else {"exclude": exclude}),
            }
        )
        return {"branches": split_fast(result, list(sections_of(state)))}

    @staticmethod
    def _after_intent(state: FiqhState) -> str:
        """A question that is not fiqh ends here, as in the detailed graph: no search, no answer, no summary."""
        return END if state.get("out_of_scope") else "search"

    def compile(self):
        graph = StateGraph(FiqhState)
        graph.add_node("search", self.find)
        graph.add_node("branch", self.run)
        graph.add_edge("search", "branch")
        if self.intent is not None:
            graph.add_node("intent", self.intent.check)
            graph.add_edge(START, "intent")
            graph.add_conditional_edges("intent", self._after_intent, [END, "search"])
        else:
            graph.add_edge(START, "search")
        if self.summarizer is not None:
            graph.add_node("summarize", self.summarizer.summarize)
            graph.add_edge("branch", "summarize")
            graph.add_edge("summarize", END)
        if self.offers is not None:  # beside the summary, after the one fast run
            graph.add_node("offers", self.offers.offer)
            graph.add_edge("branch", "offers")
            graph.add_edge("offers", END)
        if self.summarizer is None and self.offers is None:
            graph.add_edge("branch", END)
        return graph.compile(name="fiqh-agent-fast")
