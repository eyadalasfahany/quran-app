"""The main graph's state. Branches run in parallel, so `branches` merges their results (dict union)."""

import operator
from typing import Annotated, NotRequired, TypedDict

from core.branch_state import BranchState
from core.branches import BRANCHES
from core.passage import Passage
from core.summary import Summary


class FiqhState(TypedDict):
    question: str
    history: NotRequired[list[str]]  # earlier questions, oldest first (input only; never passed into a branch)
    condensed_question: NotRequired[str]  # from condense: the standalone question the pipeline works on
    branches: Annotated[dict[str, BranchState], operator.or_]
    summary: NotRequired[Summary]  # step 5e: shown at the top, only when every check passed
    summary_error: NotRequired[str]  # why the summary was dropped (then only the quotes are shown)
    summary_draft: NotRequired[Summary]  # the dropped draft, kept for evaluation, never shown
    focus: NotRequired[dict]  # from focus (ADR 0110): branch -> one {start, end} or None per kept quote, in order
    passages_by_branch: NotRequired[dict[str, list[Passage]]]  # from search: one search, each branch's own top passages
    all_sections: NotRequired[bool]  # input (ADR 0114): «ابحث في كل المذاهب», so a named section does not narrow
    related: NotRequired[bool]  # from intent (ADR 0114): the question continues the earlier ones
    sections: NotRequired[list[str]]  # from intent (ADR 0114): the only BRANCHES searched for this question
    out_of_scope: NotRequired[
        dict | None
    ]  # from scope: set when the question is not fiqh; the run ends with this reply


def sections_of(state: FiqhState) -> dict:
    """The branches this question searches: the ones the asker named (ADR 0114), else every branch."""
    chosen = state.get("sections")
    return {b: labels for b, labels in BRANCHES.items() if not chosen or b in chosen}


def asked(state: FiqhState) -> str:
    """The question the pipeline works on: the condensed one when a follow-up was rewritten, else the question."""
    return state.get("condensed_question") or state["question"]
