"""Evidence found by code before the picker (DALIL_STEP "filter", core/config.py; developer, 7 Dec 2026: «should evidence
be before picker so model chooses only ones we can show?»). Every window is kept only if it, or the sentences right after
it, carries a sign of evidence (DALIL_SIGNS: a verse, the Prophet or a Companion); then the best TOP_WINDOWS of those are
shown to the picker with its usual prompt. So the picker spends its picks only on quotes that can be shown. The kept
quote is later widened to the sentence that holds the sign by core/dalil_finder.py (DalilFinder.signed, then apply)."""

from core.branch_state import BranchState
from core.claim import Claim
from core.config import TOP_WINDOWS
from core.dalil_finder import DalilFinder
from core.dalil_signs import has_sign
from core.rerank_mode import RerankMode
from core.window_ranker import WindowRanker
from core.windows import make_windows


class RerankFilterMode(RerankMode):
    def __init__(self, ranker: WindowRanker, finder: DalilFinder):
        super().__init__(ranker)
        self.finder = finder

    def _signed(self, state: BranchState, window) -> bool:
        return signed(self.finder, state, window)

    def prepare(self, state: BranchState) -> dict:
        return prepare_signed(self, state)


def signed(finder: DalilFinder, state: BranchState, window) -> bool:
    """The window, or the sentences right after it, carries a sign of evidence (DALIL_SIGNS)."""
    claim = Claim(passage_id=window.passage.id, quote=window.text)
    view = finder.view(state, claim)
    return any(has_sign(piece) for piece in finder.span(view, claim))


def prepare_signed(mode, state: BranchState) -> dict:
    """The rank node of a mode with `ranker` and `finder`: windows with a sign of evidence in them or after them, then
    the best TOP_WINDOWS of those."""
    windows = [w for p in state["passages"] for w in make_windows(p)]
    kept = [w for w in windows if signed(mode.finder, state, w)]
    top, refused = mode.ranker.top(state.get("query", state["question"]), kept, TOP_WINDOWS)
    return {"windows": top, "refused_windows": refused}


def prepare_signed_first(mode, state: BranchState) -> dict:
    """The rank node when evidence is not required (DALIL_REQUIRED False, developer 15 Dec 2026): every window is
    ranked, the best TOP_WINDOWS are kept, and those with a sign of evidence in them or after them come first (rank
    order kept inside each group). Nothing is dropped for lacking evidence."""
    windows = [w for p in state["passages"] for w in make_windows(p)]
    top, refused = mode.ranker.top(state.get("query", state["question"]), windows, TOP_WINDOWS)
    flags = [signed(mode.finder, state, w) for w in top]
    ordered = [w for w, s in zip(top, flags) if s] + [w for w, s in zip(top, flags) if not s]
    return {"windows": ordered, "refused_windows": refused}
