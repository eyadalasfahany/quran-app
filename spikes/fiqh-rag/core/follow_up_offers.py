"""Closing offers (developer, 14 Dec 2026: «do you want also to know about…»; plan `docs/plans/fiqh-conversational-answer.md`
point 4): after the answer, up to three short questions the asker may want to ask next, shown as buttons.

They are questions, never answers: no ruling, evidence or preference is shown in them, and a tapped offer is asked
through the whole pipeline, which quotes checked text or says «لم نجد نصًا». Grounding (code, not the model): an offer
is kept only when it names something the shown quotes themselves mention (a content word of the quotes, after Arabic
normalisation, that the question did not already use), so the library is offered only on issues its own texts raise.
Method and sources: suggested follow-ups grounded in the retrieved context, as in Perplexity's related questions and
Bing Chat's suggestion chips; the generate-then-filter pattern for suggestions (Rosset et al. 2020, "Leading
Conversational Search by Suggesting Useful Questions", WWW '20). Any failure fails open: no offers are shown."""

import logging
import re

from langchain_core.language_models import BaseChatModel

from core.config import OFFER_MAX_CHARS, OFFERS
from core.follow_up_list import FollowUpList
from core.normalize import normalize_ar
from core.tool_caller import ToolCaller

logger = logging.getLogger(__name__)

PROMPT = """سأل سائل سؤالًا فقهيًا، وهذه نصوص من كتب الفقه والفتاوى عُرضت له جوابًا.
اقترح حتى {n} أسئلة قصيرة قد يرغب السائل أن يسألها بعد ذلك، عن مسائل قريبة مذكورة في هذه النصوص نفسها.
- كل سؤال جملة استفهام واحدة قصيرة تنتهي بعلامة «؟»، بصيغة يسأل بها السائل نفسه.
- لا تكتب أي حكم، ولا ترجيحًا، ولا دليلًا، ولا اسم مذهب أو كتاب، ولا تكرر سؤال السائل.

سؤال السائل: {question}

النصوص:
{quotes}"""

WORD = re.compile(r"[\u0621-\u064A]{4,}")  # Arabic content words of four letters or more (after normalisation)


class FollowUpOffers:
    def __init__(self, llm: BaseChatModel, n: int = OFFERS):
        self.llm, self.n, self._caller = llm, n, None

    @property
    def caller(self) -> ToolCaller:
        """Bound on first use, so building a graph binds no tool before a question is asked."""
        if self._caller is None:
            self._caller = ToolCaller(self.llm, FollowUpList, attempts=1)
        return self._caller

    @staticmethod
    def _words(text: str) -> set[str]:
        return set(WORD.findall(normalize_ar(text)))

    @staticmethod
    def quotes_of(state: dict) -> list[str]:
        """Every kept quote of the answer, in branch order."""
        return [claim.quote for result in state.get("branches", {}).values() for claim in result.get("kept", [])]

    def offers(self, question: str, quotes: list[str]) -> list[str]:
        """Up to `n` grounded follow-up questions; none when nothing was quoted or on any failure."""
        if not quotes:
            return []
        listed = "\n\n".join(f"<{i}> {q}" for i, q in enumerate(quotes, start=1))
        try:
            answer, _error = self.caller.call(PROMPT.format(n=self.n, question=question, quotes=listed))
        except Exception as failure:  # noqa: BLE001 (no offers is a normal answer)
            logger.warning("follow-up offers failed (%s); none shown", type(failure).__name__)
            return []
        if answer is None:
            return []
        asked, quoted = self._words(question), self._words(" ".join(quotes))
        out, seen = [], {normalize_ar(question).strip()}
        for raw in answer.questions:
            text = raw.strip()
            key = normalize_ar(text).strip()
            if not text.endswith(("؟", "?")) or len(text) > OFFER_MAX_CHARS or key in seen:
                continue
            if not (self._words(text) - asked) & quoted:  # must name something new that the quotes mention
                continue
            seen.add(key)
            out.append(text)
            if len(out) == self.n:
                break
        return out

    def offer(self, state: dict) -> dict:
        """The graph node: the offers for the asked (standalone) question."""
        question = state.get("condensed_question") or state["question"]
        return {"offers": self.offers(question, self.quotes_of(state))}
