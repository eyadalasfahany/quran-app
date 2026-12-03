"""The main graph's state. Branches run in parallel, so `branches` merges their results (dict union)."""

import operator
from typing import Annotated, TypedDict

from core.branch_state import BranchState


class FiqhState(TypedDict):
    question: str
    branches: Annotated[dict[str, BranchState], operator.or_]
