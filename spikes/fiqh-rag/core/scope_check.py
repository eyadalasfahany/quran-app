"""The scope check: one fast call before any search. The tab answers fiqh questions only (developer, 6 Dec 2026): a
question that is not fiqh gets a short reply and the run ends. Any failure, or any doubt, keeps the pipeline running
(fail open), so a broken check never blocks a fiqh question (ADR 0109)."""

import logging

from langchain_core.language_models import BaseChatModel

from core.config import MAX_SCOPE_REPLY
from core.fiqh_state import FiqhState, asked
from core.scope_verdict import ScopeVerdict
from core.tool_caller import ToolCaller

logger = logging.getLogger(__name__)

SCOPE = """أنت تفرز الأسئلة الواردة إلى قسم «اسأل في الفقه» في تطبيق طيبة. هذا القسم يجيب فقط عن الأسئلة الفقهية: السؤال عن حكم شرعي عملي أو مسألة فقهية (في العبادات أو المعاملات أو الأسرة ونحوها)، من نصوص كتب الفقه والفتاوى.
كل ما سوى ذلك خارج القسم: الموضوعات غير الإسلامية، والموضوعات الإسلامية التي ليست سؤالًا عن حكم فقهي، والتحيات، والكلام غير المفهوم، وأي طلب آخر.
إذا كان السؤال فقهيًا أو لم تكن متأكدًا فأجب is_fiqh = true واترك reply فارغًا.
إذا كان خارج القسم فأجب is_fiqh = false واكتب في reply ردًا قصيرًا مهذبًا بلغة السؤال: أن هذا القسم يجيب عن الأسئلة الفقهية من كتب الفقه والفتاوى فقط، وادعُ السائل إلى سؤال فقهي.
لا تجب عن السؤال نفسه. لا تذكر حكمًا شرعيًا، ولا آية ولا حديثًا، ولا أي قول ديني، ولا أرقامًا.

السؤال: {question}"""

BAD_CHARS = "﴿﴾«»"  # Quran ornament marks and guillemets: the reply must not quote or set off text


def reply_ok(text: str) -> bool:
    """A reply the tab may show: short, not empty, no Quran marks or guillemets, and no digit of any script."""
    stripped = text.strip()
    return (
        1 <= len(stripped) <= MAX_SCOPE_REPLY
        and not any(ch in BAD_CHARS for ch in stripped)
        and not any(ch.isdigit() for ch in stripped)
    )


class ScopeCheck:
    def __init__(self, llm: BaseChatModel):
        self.caller = ToolCaller(llm, ScopeVerdict, attempts=1)

    def check(self, state: FiqhState) -> dict:
        # The prompt text is the cache key (core/disk_chat_cache.py), so the same question always gives the same call.
        prompt = SCOPE.format(question=asked(state))
        try:
            answer, error = self.caller.call(prompt)
        except Exception as failure:  # noqa: BLE001 (a failed check keeps the question: the pipeline runs)
            logger.warning("scope check failed (%s); the question goes on", type(failure).__name__)
            return {}
        if answer is None:
            # the error text can echo the model's output (and so the question): only whether there was one is logged
            logger.warning(
                "scope check gave no verdict (%s); the question goes on", "error" if error else "no tool call"
            )
            return {}
        if answer.is_fiqh:
            return {}
        return {"out_of_scope": {"reply": answer.reply.strip() if reply_ok(answer.reply) else None}}
