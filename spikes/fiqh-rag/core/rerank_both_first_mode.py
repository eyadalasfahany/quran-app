"""Both evidence steps when evidence is not required (DALIL_REQUIRED False, core/config.py; developer, 15 Dec 2026: «lets
not drop what has [no] evidence but when we grade or rank we put them first»). Every window is ranked (no drop for lacking
evidence); the best are shown to the picker, with those that carry a sign of evidence first; the picker chooses and
copies the evidence where there is one, and code checks each copy (core/dalil_finder.py). A quote with no evidence is
kept as it is. Still one picker call; no evidence call."""

from core.branch_state import BranchState
from core.dalil_selection_first import DalilSelectionFirst
from core.rerank_both_mode import RerankBothMode
from core.rerank_filter_mode import prepare_signed_first

PROMPT_FIRST = """المقاطع التالية من كتب المذهب، مرقمة ومرتبة حسب قربها من السؤال، وما فيه علامة دليل منها مقدَّم. نص كل مقطع بين <الاقتباس> و</الاقتباس>، وبعده ما يليه في الكتاب.
مهمتك أن تحكم: أي المقاطع يجيب عن السؤال مباشرة، أي يذكر الحكم في المسألة نفسها؟ ثم لكل مقطع مجيب: هل معه دليل في نصه أو فيما يليه؟
الدليل: آية من القرآن، أو حديث عن النبي صلى الله عليه وسلم بنصه أو بالإشارة إليه، أو قول صحابي أو فعله، سواء استدل به المؤلف أو ذكره حجةً لمن خالفه. لا تعدّ دليلًا قول من جاء بعد الصحابة.
لا تختر مقطعًا يذكر كلمات السؤال في مسألة أخرى. لا تكتب أي حكم أو شرح من عندك.
أولًا: إن لم يجب أي مقطع عن السؤال مباشرة فاجعل found خطأ وأعد قائمتين فارغتين.
ثانيًا: إن وجدت، فاذكر أرقام المقاطع المجيبة، من 1 إلى 4، وقدّم ما معه دليل. ولكل مقطع مجيب معه دليل انسخ الجملة التي فيها الدليل حرفًا بحرف كما هي في النص، دون إعادة صياغة ولا اختصار. والمقطع المجيب الذي لا دليل فيه ولا فيما يليه اختره ولا تنسخ له شيئًا.

السؤال: {question}

المقاطع:
{windows}"""


class RerankBothFirstMode(RerankBothMode):
    schema = DalilSelectionFirst

    def prepare(self, state: BranchState) -> dict:
        return prepare_signed_first(self, state)

    def prompt(self, state: BranchState) -> str:
        return self._format(PROMPT_FIRST, state)
