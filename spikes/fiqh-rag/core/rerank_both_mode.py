"""Both evidence steps together (DALIL_STEP "both", core/config.py; developer, 7 Dec 2026): code first keeps only windows
with a sign of evidence in them or after them (core/rerank_filter_mode.py), then the picker chooses among those and
copies each one's evidence sentence (core/rerank_dalil_mode.py), and code checks the copy exists and carries a sign
(core/dalil_finder.py). Still one picker call; no evidence call."""

from core.branch_state import BranchState
from core.rerank_dalil_mode import RerankDalilMode
from core.rerank_filter_mode import prepare_signed


class RerankBothMode(RerankDalilMode):
    def prepare(self, state: BranchState) -> dict:
        return prepare_signed(self, state)
