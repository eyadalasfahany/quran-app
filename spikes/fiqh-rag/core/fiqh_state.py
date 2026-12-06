"""The main graph's state. Branches run in parallel, so `branches` merges their results (dict union)."""

import operator
from typing import Annotated, NotRequired, TypedDict

from core.branch_state import BranchState
from core.passage import Passage
from core.summary import Summary


class FiqhState(TypedDict):
    question: str
    branches: Annotated[dict[str, BranchState], operator.or_]
    summary: NotRequired[Summary]  # step 5e: shown at the top, only when every check passed
    summary_error: NotRequired[str]  # why the summary was dropped (then only the quotes are shown)
    summary_draft: NotRequired[Summary]  # the dropped draft, kept for evaluation, never shown
    passages_by_branch: NotRequired[dict[str, list[Passage]]]  # from search: one search, each branch's own top passages
