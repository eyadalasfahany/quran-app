"""One branch's state inside its subgraph: the question, the branch, and what each step adds."""

from typing import NotRequired, TypedDict

from core.claim import Claim
from core.passage import Passage
from core.rewrite import Rewrite
from core.source_selection import SourceSelection
from core.window import Window


class BranchState(TypedDict):
    question: str
    branch: str
    exclude: NotRequired[SourceSelection]  # books and authors the asker left out (ADR 0114); a rewrite retry keeps them
    passages: NotRequired[list[Passage]]  # from retrieve
    windows: NotRequired[list[Window]]  # from rank (rerank mode): best windows, best first
    refused_windows: NotRequired[int]  # from rank: windows the API refused to embed (content filter), left out
    claims: NotRequired[list[Claim]]  # from generate, before the check
    kept: NotRequired[list[Claim]]  # from verify: quotes that passed
    dropped: NotRequired[list[dict]]  # from generate and verify: claims that failed, with the reason
    error: NotRequired[str]  # from generate: the model's output could not be read
    # from generate (DALIL_STEP "pick"): per claim, the evidence sentences the picker copied
    evidence: NotRequired[list[dict]]
    rejected: NotRequired[list[dict]]  # from grade: exact quotes that do not answer this exact question
    grade_error: NotRequired[str]  # from grade: the relevance check could not run (quotes kept, flagged)
    query: NotRequired[str]  # what retrieve searches for: the question, or the question + rewrite terms
    rewrite: NotRequired[Rewrite]  # from rewrite: the books' terms and a case not to confuse it with
    attempt: NotRequired[int]  # retries so far
    fallback: NotRequired[list[str]]  # from fallback: nearest passages, offered as links only
    nearest_passages: NotRequired[list[Passage]]  # from fallback: those passages, for the reader to open (no model)
    trim_stats: NotRequired[list[dict]]  # from trim: per quote, characters and sentence units before and after
    shown: NotRequired[dict[str, Passage]]  # from context: passage id → the joined passage a widened quote is checked
    # against and cited from (core/section_neighbours.py)
    bounds: NotRequired[dict]  # fast mode: what the bounds call did (core/quote_bounds.py)
    before: NotRequired[
        dict[str, str]
    ]  # fast mode: the sentence before each quote, for the summary (core/quote_before.py)
    shown_parts: NotRequired[
        dict[str, list[tuple[Passage, int, int]]]
    ]  # from context: the parts of each shown passage's
    # joined text (passage, start, end), so the links of a neighbour land at the right offset (core/quote_links.py)
