"""The intent call (ADR 0114): one fast call before any search, in place of the scope check and the condenser.

It returns whether the question is fiqh (as core/scope_check.py), whether it continues the earlier questions, the
question rewritten to stand alone, and the madhhabs (or the fatwas) the asker named. Code, not the model, decides what
is used:
- a rewrite is used only when there is history and the model says the question is related; an unrelated follow-up
  runs exactly as typed, so an earlier subject never mixes into a new one (developer, 8 Dec 2026);
- named sections narrow the search to them for this question only (developer, 8 Dec 2026); a name that is not a
  known section is dropped, and naming every madhhab is no narrowing at all.
Any failure fails open: the question runs as typed over every section, as with no intent call.

Method: a condense-question step (LlamaIndex CondenseQuestionChatEngine, ADR 0109) gated on a topic-switch verdict,
as CHIQ refines the history with topic-switch detection before rewriting (arXiv 2406.05013), plus a self-query
metadata filter taken from the question (LangChain self-query retriever). Build log, «The intent call»."""

import logging

from langchain_core.language_models import BaseChatModel

from core.branches import BRANCHES
from core.config import MAX_CONDENSED, MAX_HISTORY
from core.fiqh_state import FiqhState
from core.intent_verdict import IntentVerdict
from core.progress import progress
from core.scope_check import reply_ok
from core.tool_caller import ToolCaller

logger = logging.getLogger(__name__)

INTENT = """أنت تفرز الأسئلة الواردة إلى قسم «اسأل في الفقه» في تطبيق طيبة. هذا القسم يجيب فقط عن الأسئلة الفقهية: السؤال عن حكم شرعي عملي أو مسألة فقهية (في العبادات أو المعاملات أو الأسرة ونحوها)، من نصوص كتب الفقه والفتاوى.
كل ما سوى ذلك خارج القسم: الموضوعات غير الإسلامية، والموضوعات الإسلامية التي ليست سؤالًا عن حكم فقهي، والتحيات، والكلام غير المفهوم، وأي طلب آخر.

أجب عن أربعة أمور:
1. is_fiqh: إذا كان السؤال فقهيًا أو لم تكن متأكدًا فأجب true واترك reply فارغًا. إذا كان خارج القسم فأجب false واكتب في reply ردًا قصيرًا مهذبًا بلغة السؤال: أن هذا القسم يجيب عن الأسئلة الفقهية من كتب الفقه والفتاوى فقط، وادعُ السائل إلى سؤال فقهي. لا تذكر في الرد حكمًا شرعيًا، ولا آية ولا حديثًا، ولا أي قول ديني، ولا أرقامًا.
2. related: true فقط إذا كان السؤال متابعة للأسئلة السابقة لا يُفهم وحده (فيه ضمير أو إشارة أو حذف يعود إليها، أو يكمل مسألتها نفسها). إذا كان عن مسألة أخرى، أو يُفهم وحده تمامًا، أو لم تكن هناك أسئلة سابقة، فأجب false.
3. question: إذا كان related = true فأعد صياغة السؤال سؤالًا مكتفيًا بذاته، وحوّل الضمائر وأسماء الإشارة والمحذوف إلى ألفاظ صريحة من الأسئلة السابقة، دون أن تضيف معلومة لم ترد فيها. وإلا فاتركه فارغًا.
4. sections: إذا سمّى السائل مذهبًا أو أكثر صراحةً فاذكرها: hanafi للحنفية، maliki للمالكية، shafii للشافعية، hanbali للحنابلة. وإذا طلب فتوى أو فتاوى صراحةً فاذكر fatwas. إذا لم يسمِّ شيئًا فأعد قائمة فارغة. لا تستنتج مذهبًا لم يُذكر.

لا تجب عن السؤال نفسه.

الأسئلة السابقة (الأقدم أولًا):
{prior}

السؤال: {question}"""

NO_HISTORY = "لا توجد"
MADHHABS = [b for b in BRANCHES if b != "fatwas"]


def chosen_sections(named: list[str]) -> list[str] | None:
    """The sections to search, in BRANCHES order, or None for all. Unknown names are dropped; naming every madhhab
    (with or without the fatwas) is not a narrowing, since the asker wants them all."""
    known = [b for b in BRANCHES if b in set(named)]
    if not known or all(m in known for m in MADHHABS):
        return None
    return known


class IntentCheck:
    def __init__(self, llm: BaseChatModel):
        self.caller = ToolCaller(llm, IntentVerdict, attempts=1)

    def check(self, state: FiqhState) -> dict:
        # "condense" is the stage Laravel knows (FiqhStage); an "intent" stage waits for the contract change (plan step 7)
        progress("condense")
        earlier = (state.get("history") or [])[-MAX_HISTORY:]
        prior = "\n".join(f"س: {q}" for q in earlier) or NO_HISTORY
        # The prompt text is the cache key (core/disk_chat_cache.py): different history gives a different prompt.
        prompt = INTENT.format(prior=prior, question=state["question"])
        try:
            answer, error = self.caller.call(prompt)
        except Exception as failure:  # noqa: BLE001 (a failed intent call keeps the question: the pipeline runs)
            logger.warning("intent call failed (%s); the question goes on as typed", type(failure).__name__)
            return {}
        if answer is None:
            # the error text can echo the model's output (and so the question): only whether there was one is logged
            logger.warning(
                "intent call gave no verdict (%s); the question goes on as typed", "error" if error else "no tool call"
            )
            return {}
        if not answer.is_fiqh:
            return {"out_of_scope": {"reply": answer.reply.strip() if reply_ok(answer.reply) else None}}
        update: dict = {"related": bool(earlier) and answer.related}
        rewritten = answer.question.strip()
        if update["related"] and 1 <= len(rewritten) <= MAX_CONDENSED:
            update["condensed_question"] = rewritten
        sections = chosen_sections(answer.sections)
        if sections is not None:
            update["sections"] = sections
        return update
