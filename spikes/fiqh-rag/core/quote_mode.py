"""Generation mode "quote" (step 5b): the model copies each quote itself."""

from core.branch_state import BranchState
from core.claim import Claim
from core.config import SHOWN
from core.madhhab_answer import MadhhabAnswer
from core.passage import Passage

PROMPT = """مهمتك جمع ما في النصوص التالية من كلام يجيب عن السؤال، دون أن تكتب أي حكم أو شرح من عندك.
لكل نقطة: انسخ من النص عبارة تجيب عن السؤال نسخًا حرفيًا، بحروفها وتشكيلها كما هي دون أي تغيير، واذكر رقم النص الذي بين المعقوفين.
اختر من 1 إلى 4 اقتباسات، كل اقتباس جملة أو جملتان.
إن لم يكن في النصوص ما يجيب عن السؤال فأعد قائمة فارغة.

السؤال: {question}

النصوص:
{passages}"""


def header(p: Passage) -> str:
    return f"[{p.id}] {p.citation} — {p.title}"


class QuoteMode:
    schema = MadhhabAnswer

    def shown(self, state: BranchState) -> list[Passage]:
        return state["passages"][:SHOWN]

    def prompt(self, state: BranchState) -> str:
        passages = "\n\n".join(f"{header(p)}\n{p.text}" for p in self.shown(state))
        return PROMPT.format(question=state["question"], passages=passages)

    def claims(self, answer: MadhhabAnswer, state: BranchState) -> tuple[list[Claim], list[dict]]:
        return answer.claims, []
