"""The span extractor (sentence-window retrieval + extractive compression): the grader and the context fix in one.

Each kept quote is shown inside its neighbourhood (CONTEXT_SENTENCES before and after, same passage), every sentence
numbered. The model returns, per block, the range of sentences that answers the question and reads on its own, or
nothing if the block is about another issue. Code copies that range from the passage, so the text is still exact and
made of whole sentences. Like the grader, the prompt is general and carries the developer's labelling rubric."""

from functools import partial

from langchain_core.language_models import BaseChatModel

from core.branch_state import BranchState
from core.claim import Claim
from core.context import context_blocks
from core.extraction import Extraction
from core.tool_caller import ToolCaller

PROMPT = """السؤال: {question}

فيما يلي مقاطع من كتب الفقه رُشّحت للإجابة، وجملها مرقمة ترقيمًا واحدًا متصلًا هكذا: <1> <2> <3>.
لكل مقطع: إن كان فيه حكم المسألة المسؤول عنها أو خلاف العلماء فيها أو دليلها، فاذكر رقم أول جملة وآخر جملة من الجزء المتصل الذي يذكر ذلك.
اختر الجزء بحيث يُفهم وحده: ابدأ من الجملة التي يبدأ عندها الكلام في المسألة (كالسؤال قبل جوابه، والقول قبل دليله)، وانتهِ حيث يتم المعنى، ولا تُدخل ما قبله أو بعده من مسائل أخرى.
إن كان المقطع كله في مسألة أخرى فلا تذكر له شيئًا. لا تكتب أي نص من عندك.

{blocks}"""


class SpanExtractor:
    def __init__(self, llm: BaseChatModel):
        self.caller = ToolCaller(llm, Extraction)

    # shared with the code-only context step (core/context.py); 2 neighbours, as the extractor was measured
    _blocks = staticmethod(partial(context_blocks, n=2))

    def grade(self, state: BranchState) -> dict:
        kept = state["kept"]
        if not kept:
            return {}
        blocks, numbered, shown = self._blocks(state), [], []  # numbered[n - 1] = (block, unit index)
        for b_no, block in enumerate(blocks, start=1):
            p, parts = block["passage"], []
            for u in range(block["lo"], block["hi"] + 1):
                numbered.append((block, u))
                s, e, _ = block["units"][u]
                parts.append(f"<{len(numbered)}> {p.text[s:e]}")
            shown.append(f"مقطع {b_no} ({p.citation}):\n" + " ".join(parts))
        answer, error = self.caller.call(PROMPT.format(question=state["question"], blocks="\n\n".join(shown)))
        if answer is None:  # no verdict: keep the exact quotes, but say the check did not run
            return {"grade_error": error or "extractor made no tool call"}
        spans: list[tuple[dict, int, int]] = []
        for ptr in answer.spans:
            if not 1 <= ptr.first <= ptr.last <= len(numbered):
                continue
            (block, first), (other, last) = numbered[ptr.first - 1], numbered[ptr.last - 1]
            overlaps = any(b is block and first <= hi and last >= lo for b, lo, hi in spans)
            if block is other and not overlaps:  # a range must stay inside one block and not repeat text
                spans.append((block, first, last))
        new = [
            Claim(passage_id=b["passage"].id, quote=b["passage"].text[b["units"][f][0] : b["units"][last][1]])
            for b, f, last in spans
        ]
        answered = {
            i for b, f, last in spans for i, (c_first, c_last) in b["claims"].items() if f <= c_last and last >= c_first
        }
        rejected = [
            {**c.model_dump(), "reason": "extractor: no part of it answers this question"}
            for i, c in enumerate(kept)
            if i not in answered
        ]
        return {"kept": new, "rejected": state.get("rejected", []) + rejected}
