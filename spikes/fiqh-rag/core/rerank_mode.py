"""Generation mode "rerank" (experiment rows 15 + 16): all retrieved passages are cut into sentence windows, the
WindowRanker keeps the best few, and the model only says which of those few answer (CRAG-style grading).
Code copies the chosen windows; the model never writes text and only picks from a short list."""

from core.branch_state import BranchState
from core.claim import Claim
from core.config import MAX_CLAIMS, OTHER_FATWA_PLACES, PRIORITY_AUTHORS, TOP_WINDOWS
from core.passage import Passage
from core.selection import Selection
from core.window_ranker import WindowRanker
from core.windows import make_windows

PROMPT = """المقاطع التالية من كتب المذهب، مرقمة ومرتبة حسب قربها من السؤال.
مهمتك أن تحكم: أي المقاطع يجيب عن السؤال مباشرة، أي يذكر الحكم أو الدليل في المسألة نفسها؟
لا تختر مقطعًا يذكر كلمات السؤال في مسألة أخرى. لا تكتب أي حكم أو شرح من عندك.
أولًا: إن لم يجب أي مقطع عن السؤال مباشرة فاجعل found خطأ وأعد قائمة فارغة.
ثانيًا: إن وجدت، فاذكر أرقام المقاطع المجيبة، من 1 إلى 4.

السؤال: {question}

المقاطع:
{windows}"""


class RerankMode:
    schema = Selection

    def __init__(self, ranker: WindowRanker):
        self.ranker = ranker

    def shown(self, state: BranchState) -> list[Passage]:
        return state["passages"]

    def prepare(self, state: BranchState) -> dict:
        """The rank node: cut every retrieved passage into windows, keep the best TOP_WINDOWS."""
        windows = [w for p in state["passages"] for w in make_windows(p)]
        top, refused = self.ranker.top(state.get("query", state["question"]), windows, TOP_WINDOWS)
        return {"windows": top, "refused_windows": refused}

    def prompt(self, state: BranchState) -> str:
        lines = [f"<{n}> ({w.passage.citation}) {w.text}" for n, w in enumerate(state["windows"], start=1)]
        return PROMPT.format(question=state["question"], windows="\n\n".join(lines))

    @staticmethod
    def _not_priority(windows: list, n: int) -> bool:
        """False for a chosen excerpt by a priority author (core/config.py), True for any other or an out-of-range number."""
        return not (1 <= n <= len(windows) and windows[n - 1].passage.author in PRIORITY_AUTHORS)

    def claims(self, answer: Selection, state: BranchState) -> tuple[list[Claim], list[dict]]:
        if not answer.found:
            return [], []
        windows, claims, dropped = state["windows"], [], []
        order = sorted(set(answer.chosen))  # windows are numbered best first, so the limit keeps the best picks
        # the priority authors' fatwas first among the chosen (fatwas branch only); the rest keep their order.
        # The best other scholar's fatwa keeps OTHER_FATWA_PLACES place(s) within MAX_CLAIMS (developer, 6 Dec 2026).
        if state["branch"] == "fatwas":
            order = sorted(order, key=lambda n: (self._not_priority(windows, n), n))
            priority = [n for n in order if not self._not_priority(windows, n)]
            others = [n for n in order if self._not_priority(windows, n)]
            keep = min(len(others), OTHER_FATWA_PLACES)
            head = max(0, MAX_CLAIMS - keep)
            order = priority[:head] + others[:keep] + priority[head:] + others[keep:]
        for n in order:
            if 1 <= n <= len(windows):
                claims.append(Claim(passage_id=windows[n - 1].passage.id, quote=windows[n - 1].text))
            else:
                dropped.append({"passage_id": "", "quote": "", "reason": f"excerpt {n} outside 1–{len(windows)}"})
        return claims, dropped
