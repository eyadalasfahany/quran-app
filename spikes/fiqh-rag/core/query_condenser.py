"""The condenser: one LLM call that rewrites a follow-up into a standalone question before anything else runs (ADR 0109).
The condensed question drives search, branches and summary (LlamaIndex CondenseQuestionChatEngine does the same). Any
failure keeps the original question: the run continues, and only the warning is logged (never the question's text)."""

import logging

from langchain_core.language_models import BaseChatModel

from core.config import MAX_CONDENSED, MAX_HISTORY
from core.fiqh_state import FiqhState
from core.progress import progress
from core.standalone_question import StandaloneQuestion
from core.tool_caller import ToolCaller

logger = logging.getLogger(__name__)

CONDENSE = """لديك أسئلة سابقة من محادثة فقهية، ثم متابعة من السائل.
أعد صياغة المتابعة سؤالًا مكتفيًا بذاته يُفهم دون المحادثة.
حوّل الضمائر وأسماء الإشارة والمحذوف إلى ألفاظ صريحة مما سبق.
إذا لم تكن المتابعة مرتبطة بما سبق فأعدها كما هي بالضبط.
لا تجب عن السؤال، فقط أعد صياغته. لا تضف أي معلومة لم ترد في المحادثة.

الأسئلة السابقة (الأقدم أولًا):
{prior}

المتابعة: {question}"""


class QueryCondenser:
    def __init__(self, llm: BaseChatModel):
        self.caller = ToolCaller(llm, StandaloneQuestion, attempts=1)

    def condense(self, state: FiqhState) -> dict:
        progress("condense")
        earlier = (state.get("history") or [])[-MAX_HISTORY:]
        prior = "\n".join(f"س: {q}" for q in earlier)
        # The prompt text is the cache key (core/disk_chat_cache.py): two different earlier questions give two prompts,
        # so the same follow-up after different history is never answered from the same cache entry.
        prompt = CONDENSE.format(prior=prior, question=state["question"])
        try:
            answer, error = self.caller.call(prompt)
        except Exception as failure:  # noqa: BLE001 (a failed condense only keeps the original question)
            logger.warning("condenser failed (%s); the original question is used", type(failure).__name__)
            return {}
        if answer is None or not 1 <= len(answer.question.strip()) <= MAX_CONDENSED:
            # the error text can echo the model's output (and so the question): only whether there was one is logged
            logger.warning(
                "condenser gave no usable question (%s); the original question is used",
                "error" if error else "no tool call",
            )
            return {}
        return {"condensed_question": answer.question.strip()}
