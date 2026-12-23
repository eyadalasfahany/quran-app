"""Evidence inside the picker (DALIL_STEP "pick", core/config.py): the rerank picker chooses the windows that answer the
question and copies the evidence sentence of each one in the same call, so the evidence check needs no call of its own.
Code checks each copy against the text (core/dalil_finder.py), exactly as it checks the separate finder's copy."""

from core.claim import Claim
from core.dalil_finder import DalilFinder
from core.dalil_selection import DalilSelection
from core.rerank_mode import RerankMode
from core.window_ranker import WindowRanker

PROMPT = """المقاطع التالية من كتب المذهب، مرقمة ومرتبة حسب قربها من السؤال. نص كل مقطع بين <الاقتباس> و</الاقتباس>، وبعده ما يليه في الكتاب.
مهمتك أن تحكم: أي المقاطع يجيب عن السؤال مباشرة، أي يذكر الحكم في المسألة نفسها، ومعه دليل في نصه أو فيما يليه؟
الدليل: آية من القرآن، أو حديث عن النبي صلى الله عليه وسلم بنصه أو بالإشارة إليه، أو قول صحابي أو فعله، سواء استدل به المؤلف أو ذكره حجةً لمن خالفه. لا تعدّ دليلًا قول من جاء بعد الصحابة.
لا تختر مقطعًا يذكر كلمات السؤال في مسألة أخرى، ولا مقطعًا لا دليل فيه ولا فيما يليه. لا تكتب أي حكم أو شرح من عندك.
أولًا: إن لم يجب أي مقطع عن السؤال مباشرة مع دليل فاجعل found خطأ وأعد قائمتين فارغتين.
ثانيًا: إن وجدت، فاذكر أرقام المقاطع المجيبة، من 1 إلى 4، ولكل مقطع منها انسخ الجملة التي فيها الدليل حرفًا بحرف كما هي في النص، دون إعادة صياغة ولا اختصار.

السؤال: {question}

المقاطع:
{windows}"""


class RerankDalilMode(RerankMode):
    schema = DalilSelection

    def __init__(self, ranker: WindowRanker, finder: DalilFinder):
        super().__init__(ranker)
        self.finder = finder

    def prompt(self, state) -> str:
        """Each window as the finder shows its quote: the quote between the marks, then the sentences after it."""
        return self._format(PROMPT, state)

    def _format(self, template: str, state) -> str:
        """The template filled with the question and the windows, each shown as the finder shows its quote."""
        lines = []
        for n, w in enumerate(state["windows"], start=1):
            claim = Claim(passage_id=w.passage.id, quote=w.text)
            shown = self.finder.view(state, claim)["shown"]
            lines.append(f"<{n}> ({w.passage.citation}) {shown}")
        return template.format(question=state["question"], windows="\n\n".join(lines))

    @staticmethod
    def _number(claim: Claim, answer: DalilSelection, windows: list) -> int | None:
        """The window number the claim came from: the first chosen number whose window holds the claim's quote."""
        for n in answer.chosen:
            if (
                1 <= n <= len(windows)
                and windows[n - 1].passage.id == claim.passage_id
                and windows[n - 1].text == claim.quote
            ):
                return n
        return None

    def evidence(self, answer: DalilSelection, claims: list[Claim], state) -> list[dict]:
        """For each claim: the evidence sentences the picker copied for its window (none when the window is not found)."""
        windows = state["windows"]
        out = []
        for claim in claims:
            n = self._number(claim, answer, windows)
            dalils = [e.dalil for e in answer.evidence if e.number == n] if n is not None else []
            out.append({"passage_id": claim.passage_id, "quote": claim.quote, "dalils": dalils})
        return out
