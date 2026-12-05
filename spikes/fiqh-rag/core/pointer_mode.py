"""Generation mode "pointer" (experiment row 14): sentences are numbered once across all shown passages (1..N, no
restarts), the model returns sentence ranges, and code copies the exact slice. Copying errors are impossible."""

from core.branch_state import BranchState
from core.claim import Claim
from core.config import SHOWN
from core.passage import Passage
from core.pointer_answer import PointerAnswer
from core.quote_mode import header
from core.sentences import sentence_spans

MAX_SENTENCES = 6  # longer ranges stop being a quote

PROMPT = """مهمتك اختيار ما في النصوص التالية من كلام يجيب عن السؤال، دون أن تكتب أي حكم أو شرح من عندك.
الجمل مرقمة ترقيمًا واحدًا متصلًا عبر كل النصوص هكذا: <1> <2> <3>.
أولًا: هل في النصوص جملة تجيب عن السؤال مباشرة؟ إن لم توجد فاجعل found خطأ وأعد قائمة فارغة.
ثانيًا: إن وجدت، فاذكر لكل نقطة رقم أول جملة وآخر جملة من المقطع المتصل الذي يجيب عن السؤال، داخل نص واحد.
اختر من 1 إلى 4 مقاطع، كل مقطع من جملة إلى ثلاث جمل.

السؤال: {question}

النصوص:
{passages}"""


def numbered(shown: list[Passage]) -> list[tuple[Passage, tuple[int, int]]]:
    """Every sentence of every shown passage, in order; sentence n is item n - 1."""
    return [(p, span) for p in shown for span in sentence_spans(p.text, p.colon_ends, p.statement_mark, p.breaks)]


class PointerMode:
    schema = PointerAnswer

    def shown(self, state: BranchState) -> list[Passage]:
        return state["passages"][:SHOWN]

    def prompt(self, state: BranchState) -> str:
        shown = self.shown(state)
        sentences, n, blocks = numbered(shown), 0, []
        for p in shown:
            lines = []
            for owner, (s, e) in sentences:
                if owner is p:
                    n += 1
                    lines.append(f"<{n}> {p.text[s:e]}")
            blocks.append(f"{header(p)}\n" + " ".join(lines))
        return PROMPT.format(question=state["question"], passages="\n\n".join(blocks))

    def claims(self, answer: PointerAnswer, state: BranchState) -> tuple[list[Claim], list[dict]]:
        """Turn each pointer into the exact text it points at; pointers that point nowhere are dropped."""
        if not answer.found:
            return [], []
        sentences, claims, dropped = numbered(self.shown(state)), [], []
        for ptr in answer.pointers:
            if not 1 <= ptr.first <= ptr.last <= len(sentences):
                problem = f"sentence range {ptr.first}–{ptr.last} outside 1–{len(sentences)}"
            elif sentences[ptr.first - 1][0] is not sentences[ptr.last - 1][0]:
                problem = "range crosses two passages"
            elif ptr.last - ptr.first + 1 > MAX_SENTENCES:
                problem = f"range longer than {MAX_SENTENCES} sentences"
            else:
                passage = sentences[ptr.first - 1][0]
                quote = passage.text[sentences[ptr.first - 1][1][0] : sentences[ptr.last - 1][1][1]]
                claims.append(Claim(passage_id=passage.id, quote=quote))
                continue
            dropped.append({**ptr.model_dump(), "passage_id": "", "quote": "", "reason": problem})
        return claims, dropped
