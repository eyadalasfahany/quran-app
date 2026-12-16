"""The evidence finder: every quote we show must carry a daleel (developer, 7 Dec 2026: «all passages we return to users
contain a daleel, even any sign of it»). A quote with a Quran verse, a hadith of the Prophet (quoted or referred to), or
a Companion's saying or practice in it, or in the sentences right after it, is shown; a quote with none is not.

Why the quote is extended forward: the evidence often sits in the sentences after the quote. So the finder looks at the
quote and up to DALIL_FORWARD_SENTENCES sentences after it (the same passage, then the next passage of the section),
and if the evidence is after the quote, the quote is widened to the end of the sentence that holds it.

Method: the model copies the evidence sentence, and code checks the copy letter for letter against the quote and the
text after it, as core/evidence_check.py does for the grader. A copy that is not found, or is shorter than MIN_CHARS,
is no evidence. The span is then located in the text by code (whitespace-tolerant), so the quote is always an exact
slice of its passage, and the widened quote must pass core/quote_check.py against the passage it is cited from.
The prompt names no question, topic, book or ruling; it counts evidence whether the author gives it or quotes it as the
argument of someone who disagrees (developer, 7 Dec 2026).

The call runs in parallel with the answer grader's call (core/branch_graph.py), so it adds no wall time. Research and
measurement: build log, «Every shown quote carries evidence» (7 Dec 2026)."""

import re

from langchain_core.language_models import BaseChatModel

from core.answer_grader import CLOSE_MARK, OPEN_MARK
from core.branch_state import BranchState
from core.claim import Claim
from core.config import DALIL_FORWARD_SENTENCES, RETRIES
from core.context import cover, covered_units, expand_forward, passage_view
from core.dalil_quote import DalilQuote
from core.dalil_signs import has_sign
from core.dalil_verdict import DalilVerdict
from core.passage import Passage
from core.quote_check import MIN_CHARS, _spaces, quote_problem
from core.section_neighbours import SectionNeighbours
from core.tool_caller import ToolCaller

PROMPT = """فيما يلي اقتباسات مرقمة من كتب الفقه والفتاوى. نص كل اقتباس بين <الاقتباس> و</الاقتباس>، وبعده ما يليه في الكتاب.
لكل اقتباس: ابحث في نصه وفيما يليه عن دليل في المسألة التي يتكلم عنها الاقتباس: آية من القرآن، أو حديث عن النبي صلى الله عليه وسلم بنصه أو بالإشارة إليه، أو قول صحابي أو فعله، سواء استدل به المؤلف أو ذكره حجةً لمن خالفه.
لا تعدّ دليلًا قول من جاء بعد الصحابة.
إن وجدت دليلًا فاذكر رقم الاقتباس، وانسخ الجملة التي فيها الدليل حرفًا بحرف كما هي في النص، دون إعادة صياغة ولا اختصار.
لا تذكر الاقتباس الذي لا دليل فيه ولا فيما يليه، وأعد قائمة فارغة إن لم تجد دليلًا.

{quotes}"""

NO_DALIL = "no evidence (Quran, hadith or Companion) in the quote or the sentences after it"
# The copied evidence must carry a sign of a verse, the Prophet or a Companion (core/dalil_signs.py): the model's word
# that a sentence is evidence is not enough, since it may copy a scholar's own sentence that exists in the text.


def _inside(dalil: str, text: str) -> bool:
    """The copied evidence is long enough and is a part of the text, whitespace aside."""
    copy = _spaces(dalil)
    return len(copy) >= MIN_CHARS and copy in _spaces(text)


def _search(view: dict, dalil: str) -> tuple[int, int] | None:
    """Where the copied evidence sits in the joined text, from the quote's start to the end of the last forward unit.
    Whitespace may differ between the copy and the text; letters may not."""
    copy = _spaces(dalil)
    if len(copy) < MIN_CHARS:
        return None
    pattern = re.compile(r"\s+".join(map(re.escape, copy.split())))
    m = pattern.search(view["joined"].text, view["at"], view["limit"])
    return (m.start(), m.end()) if m else None


def _unit_end(units: list[tuple[int, int, bool]], k: int) -> int | None:
    """The end of the sentence unit that holds character k."""
    return next((e for s, e, _ in units if s <= k < e), None)


def _reject(claim: Claim, reason: str) -> dict:
    return {**claim.model_dump(), "reason": reason}


class DalilFinder:
    def __init__(
        self,
        llm: BaseChatModel,
        neighbours: SectionNeighbours | None,
        max_chars: int | None,
        forward: int = DALIL_FORWARD_SENTENCES,
        fallback: BaseChatModel | None = None,
        attempts: int = RETRIES,
    ):
        self.caller = ToolCaller(
            llm,
            DalilVerdict,
            attempts,
            fallback=ToolCaller(fallback, DalilVerdict) if fallback else None,
        )
        self.neighbours, self.max_chars, self.forward = neighbours, max_chars, forward

    def _view(self, state: BranchState, claim: Claim) -> dict:
        """What the model sees of one quote (the quote, then up to `forward` sentences) and what is needed to place
        the copied evidence afterwards. A quote that is not found in its passage gets no forward text."""
        p = {q.id: q for q in state["passages"]}[claim.passage_id]
        joined, parts, units, start = passage_view(p, self.neighbours)
        at = joined.text.find(claim.quote, start)
        inside = covered_units(units, at, len(claim.quote)) if at != -1 else []
        if not inside:
            shown = OPEN_MARK + claim.quote + CLOSE_MARK
            return {"joined": joined, "parts": parts, "units": units, "at": None, "limit": None, "shown": shown}
        last = inside[-1]
        hi = expand_forward(units, last, self.forward, self.max_chars)
        forward = joined.text[units[last + 1][0] : units[hi][1]] if hi > last else ""
        shown = OPEN_MARK + claim.quote + CLOSE_MARK + (f" {forward}" if forward else "")
        return {
            "joined": joined,
            "parts": parts,
            "units": units,
            "at": at,
            "limit": units[hi][1],
            "shown": shown,
        }

    def views(self, state: BranchState, claims: list[Claim]) -> list[dict]:
        """What the model sees of each claim (see _view), in order."""
        return [self._view(state, claim) for claim in claims]

    def view(self, state: BranchState, claim: Claim) -> dict:
        """What the model sees of one claim (see _view)."""
        return self._view(state, claim)

    @staticmethod
    def span(view: dict, claim: Claim) -> list[str]:
        """The quote and the sentences after it, one sentence unit at a time (the first unit cut at the quote's start).
        A quote not located in its passage is one piece: itself."""
        if view["at"] is None:
            return [claim.quote]
        text, at, limit = view["joined"].text, view["at"], view["limit"]
        return [text[max(s, at) : e] for s, e, _ in view["units"] if e > at and s < limit]

    def signed(self, claims: list[Claim], views: list) -> DalilVerdict:
        """The evidence found by code (DALIL_STEP "filter"): for each claim, the first sentence of the quote or of the
        sentences after it that carries a sign of evidence (DALIL_SIGNS). No model call."""
        found = []
        for n, (claim, view) in enumerate(zip(claims, views), start=1):
            first = next((piece for piece in self.span(view, claim) if has_sign(piece)), None)
            if first is not None:
                found.append(DalilQuote(number=n, dalil=first))
        return DalilVerdict(found=found)

    def ask(self, state: BranchState) -> tuple[DalilVerdict | None, str | None, list]:
        """One call for all kept quotes: (verdict, error, views). The views are in the order of state["kept"]."""
        kept = state.get("kept", [])
        if not kept:
            return DalilVerdict(found=[]), None, []
        views = self.views(state, kept)
        quotes = "\n\n".join(f"<{n}> {view['shown']}" for n, view in enumerate(views, start=1))
        verdict, error = self.caller.call(PROMPT.format(quotes=quotes))
        return verdict, error, views

    def _decide(self, claim: Claim, view: dict, dalils: list[str], labels: dict[str, str]):
        """(claim to show, passage it is cited from) or (None, None) when it has no evidence. The claim is unchanged
        when its evidence lies in the quote; it is widened to the sentence that holds the evidence when that lies after
        the quote, and then must pass the quote check against the passage it is cited from."""
        dalils = [d for d in dalils if has_sign(d)]  # a copy with no sign of evidence is not evidence
        if view["at"] is None:  # not located: only evidence in the quote itself counts
            return (claim, None) if any(_inside(d, claim.quote) for d in dalils) else (None, None)
        spans = [span for span in (_search(view, d) for d in dalils) if span]
        if not spans:
            return None, None
        start = view["at"]
        _, end = min(spans, key=lambda span: span[1])  # the nearest evidence, which lies in the quote if any does
        if end <= start + len(claim.quote):
            return claim, None
        unit_end = _unit_end(view["units"], end - 1)
        if unit_end is None:
            return None, None
        joined, parts = view["joined"], view["parts"]
        widened = Claim(passage_id=claim.passage_id, quote=joined.text[start:unit_end])
        passage = cover(self.neighbours, joined, parts, start, unit_end)
        if quote_problem(widened, [passage], labels):
            return None, None
        return widened, passage

    def apply(
        self,
        state: BranchState,
        verdict: DalilVerdict | None,
        views: list,
        labels: dict[str, str],
        error: str | None = None,  # the model's error, when there is no verdict (the reason says so)
        keep_unsigned: bool = False,  # True: a quote with no evidence is kept, after the quotes with evidence
    ) -> dict:
        """Keeps the quotes with evidence (widened where it lies after them) and rejects the others. `shown` maps each
        widened quote's passage id to the passage it is checked against and cited from.

        keep_unsigned (DALIL_REQUIRED False, developer 15 Dec 2026): a quote with no evidence, or every quote when there
        is no verdict, is not rejected; it is kept unchanged, with no `shown` entry, and comes after the quotes with
        evidence (each group in its original order). Nothing is rejected for lacking evidence in that case.
        False = the 7 Dec rule: every shown quote carries evidence."""
        kept, unsigned, rejected = [], [], []
        shown: dict[str, Passage] = dict(state.get("shown", {}))
        for n, (claim, view) in enumerate(zip(state.get("kept", []), views), start=1):
            if verdict is None:
                if keep_unsigned:
                    unsigned.append(claim)
                else:
                    rejected.append(_reject(claim, f"evidence check did not run: {error or 'no tool call'}"))
                continue
            dalils = [e.dalil for e in verdict.found if e.number == n]
            new, passage = self._decide(claim, view, dalils, labels)
            if new is None:
                if keep_unsigned:
                    unsigned.append(claim)
                else:
                    rejected.append(_reject(claim, NO_DALIL))
                continue
            kept.append(new)
            if passage is not None:
                shown[claim.passage_id] = passage
        return {"kept": kept + unsigned, "rejected": state.get("rejected", []) + rejected, "shown": shown}
