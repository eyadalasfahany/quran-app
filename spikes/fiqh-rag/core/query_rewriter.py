"""The query rewriter (course: query translation, HyDE): when a madhhab section ends empty, restate the question in
the books' own vocabulary and search once more. The rewrite only steers search and grading; it is never shown."""

from langchain_core.language_models import BaseChatModel

from core.rewrite import Rewrite
from core.tool_caller import ToolCaller

PROMPT = """أعد صياغة السؤال الفقهي التالي بمصطلحات كتب الفقه المتقدمة، دون أن تذكر أي حكم:
terms: من 3 إلى 6 كلمات أو عبارات قصيرة تستعملها كتب الفقه لهذه المسألة بعينها.

السؤال: {question}"""


class QueryRewriter:
    def __init__(self, llm: BaseChatModel):
        self.caller = ToolCaller(llm, Rewrite)

    def rewrite(self, question: str) -> tuple[Rewrite | None, str | None]:
        rewrite, error = self.caller.call(PROMPT.format(question=question))
        if rewrite is not None and not rewrite.terms:
            return None, "rewriter gave no terms"
        return rewrite, error
