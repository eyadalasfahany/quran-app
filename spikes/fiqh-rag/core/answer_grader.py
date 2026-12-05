"""The answer grader (course: Adaptive RAG): after the quote check, a second, narrower question to the model:
does each kept quote answer the exact case asked, not a nearby one? The prompt is general: it names no question,
topic or book (project rule: nothing may be written to make one test pass). Its acceptance rule is the developer's own
labelling rubric (grader_labels.json: a quote passes if any part of it gives the ruling, the disagreement or the
evidence for the case asked), as best practice gives a judge the same rubric as the human labeller.

With `context` > 0 the model sees each quote with its neighbouring sentences (core/context.py), i.e. the text the
reader will be shown, so a quote cut from its question or its ruling is judged in its place."""

from langchain_core.language_models import BaseChatModel

from core.branch_state import BranchState
from core.context import with_context
from core.grade import Grade
from core.section_neighbours import SectionNeighbours
from core.tool_caller import ToolCaller

PROMPT = """السؤال: {question}
فيما يلي اقتباسات مرقمة من كتب الفقه. قد يبدأ الاقتباس بكلام في مسألة أخرى ثم يصل إلى المسألة المسؤول عنها.
اقبل الاقتباس إذا كان فيه، ولو في جزء منه، حكم المسألة المسؤول عنها أو خلاف العلماء فيها أو دليلها.
ارفضه فقط إذا كان كله عن مسألة أخرى.
اذكر أرقام الاقتباسات المقبولة، وأعد قائمة فارغة إن لم يُقبل شيء.

{quotes}"""


class AnswerGrader:
    # the same context settings as the branch graph; the class defaults keep a grader built without them unchanged
    neighbours: SectionNeighbours | None = None
    max_chars: int | None = None

    def __init__(
        self,
        llm: BaseChatModel,
        context: int = 0,
        neighbours: SectionNeighbours | None = None,
        max_chars: int | None = None,
    ):
        self.caller, self.context = ToolCaller(llm, Grade), context
        self.neighbours, self.max_chars = neighbours, max_chars

    def _shown(self, state: BranchState, claim) -> str:
        """The quote as the reader will see it: alone, or with its own neighbours (not merged with other quotes)."""
        if not self.context:
            return claim.quote
        wide, _ = with_context({**state, "kept": [claim]}, self.context, self.neighbours, self.max_chars)
        return wide[0].quote

    def grade(self, state: BranchState) -> dict:
        kept = state["kept"]
        if not kept:
            return {}
        quotes = "\n\n".join(f"<{n}> {self._shown(state, c)}" for n, c in enumerate(kept, start=1))
        grade, error = self.caller.call(PROMPT.format(question=state["question"], quotes=quotes))
        if grade is None:  # no verdict: keep the exact quotes, but say the relevance check did not run
            return {"grade_error": error or "grader made no tool call"}
        accepted = {n for n in grade.accepted if 1 <= n <= len(kept)}
        rejected = [
            {**c.model_dump(), "reason": "grader: not this exact question"}
            for n, c in enumerate(kept, 1)
            if n not in accepted
        ]
        return {
            "kept": [c for n, c in enumerate(kept, 1) if n in accepted],
            "rejected": state.get("rejected", []) + rejected,
        }
