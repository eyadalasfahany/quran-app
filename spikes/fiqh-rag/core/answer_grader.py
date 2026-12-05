"""The answer grader (course: Adaptive RAG): after the quote check, a second, narrower question to the model:
does each kept quote answer the exact case asked, not a nearby one? The prompt is general: it names no question,
topic or book (project rule: nothing may be written to make one test pass). Its acceptance rule is the developer's own
labelling rubric (grader_labels.json: a quote passes if any part of it gives the ruling, the disagreement or the
evidence for the case asked), as best practice gives a judge the same rubric as the human labeller.

Examples (`examples=GraderExamples(...)`, developer, 5 Dec 2026): the prompt may show a few labelled examples from the
developer's own labels, balanced FAIL and PASS, in a fixed order (core/grader_examples.py has the research and the
two conditions: a question never sees its own examples, and held-out questions get dev examples only). Examples are
not combined with evidence mode.

With `context` > 0 the model sees each quote with its neighbouring sentences (core/context.py), i.e. the text the
reader will be shown, so a quote cut from its question or its ruling is judged in its place.

Evidence mode (`evidence=True`, developer, 5 Dec 2026): on held-out labels the grader kept quotes that only mention the
question's issue and removed some that answer it. So for each quote it accepts, the model must also copy the sentence
or sentences of that quote that give the ruling, the disagreement or the evidence; core/evidence_check.py then checks
the copy letter for letter against the quote, and a quote whose evidence is not found is rejected. The quote's own text
is marked with tags in what the grader sees, because unmarked, it copied past the quote into the neighbouring sentences
(dev run 1, 5 Dec 2026). Research: judge
reasoning or evidence before the verdict within one call, and judge answer-bearing rather than topical relevance
(arXiv 2510.21440); no source describes code-verified judge evidence, so this is our own design. The rubric is the
developer's and is unchanged; the mode is used only by eval_grader.py until the developer switches it on."""

from langchain_core.language_models import BaseChatModel

from core.branch_state import BranchState
from core.config import RETRIES
from core.context import with_context
from core.evidence_check import evidence_problem
from core.evidence_grade import EvidenceGrade
from core.grade import Grade
from core.grader_example import GraderExample
from core.grader_examples import GraderExamples
from core.section_neighbours import SectionNeighbours
from core.tool_caller import ToolCaller

PROMPT = """السؤال: {question}
فيما يلي اقتباسات مرقمة من كتب الفقه. قد يبدأ الاقتباس بكلام في مسألة أخرى ثم يصل إلى المسألة المسؤول عنها.
اقبل الاقتباس إذا كان فيه، ولو في جزء منه، حكم المسألة المسؤول عنها أو خلاف العلماء فيها أو دليلها.
ارفضه فقط إذا كان كله عن مسألة أخرى.
اذكر أرقام الاقتباسات المقبولة، وأعد قائمة فارغة إن لم يُقبل شيء.

{quotes}"""

# the same rubric with a slot for the examples, right after the rubric and before the instruction to list numbers
PROMPT_EXAMPLES = PROMPT.replace(
    "ارفضه فقط إذا كان كله عن مسألة أخرى.\n", "ارفضه فقط إذا كان كله عن مسألة أخرى.\n\n{examples}\n\n", 1
)

PROMPT_EVIDENCE = """السؤال: {question}
فيما يلي اقتباسات مرقمة من كتب الفقه. قد يبدأ الاقتباس بكلام في مسألة أخرى ثم يصل إلى المسألة المسؤول عنها.
اقبل الاقتباس إذا كان فيه، ولو في جزء منه، حكم المسألة المسؤول عنها أو خلاف العلماء فيها أو دليلها.
ارفضه فقط إذا كان كله عن مسألة أخرى.
اذكر أرقام الاقتباسات المقبولة، ومع كل رقم دليله: الجملة أو الجمل التي فيها الحكم أو الخلاف أو الدليل، منسوخة حرفًا بحرف من نص الاقتباس نفسه، وهو ما بين <الاقتباس> و</الاقتباس> (لا مما قبله أو بعده، ولا معادة الصياغة، ولا مختصرة داخل جملة)، وأعد قائمة فارغة إن لم يُقبل شيء.

{quotes}"""

EXAMPLES_HEADER = "أمثلة من أسئلة أخرى حكم فيها المراجع، للتوضيح فقط:"
ACCEPT_WORD = "يُقبل"
REJECT_WORD = "يُرفض"

EVIDENCE_REASON = "grader: evidence not found in the quote"
NOT_THIS_QUESTION = "grader: not this exact question"
OPEN_MARK = "<الاقتباس>"  # marks the quote's own text in what the evidence grader sees
CLOSE_MARK = "</الاقتباس>"


def _mark_quote(shown: str, quote: str) -> str:
    """The first occurrence of the quote in the shown text, wrapped in the tags. If the quote is not found there
    (it can differ in whitespace only), the whole shown text is wrapped."""
    if quote in shown:
        return shown.replace(quote, OPEN_MARK + quote + CLOSE_MARK, 1)
    return OPEN_MARK + shown + CLOSE_MARK


def examples_block(examples: list[GraderExample]) -> str:
    """The header, then each labelled example as «مثال n» with its question, quote and verdict."""
    parts = [
        f"مثال {n}:\nالسؤال: {e.question}\nالاقتباس: {e.quote}\nالحكم: {ACCEPT_WORD if e.accepted else REJECT_WORD}"
        for n, e in enumerate(examples, start=1)
    ]
    return "\n\n".join([EXAMPLES_HEADER, *parts])


class AnswerGrader:
    # the same context settings as the branch graph; the class defaults keep a grader built without them unchanged
    neighbours: SectionNeighbours | None = None
    max_chars: int | None = None
    evidence: bool = False
    examples: GraderExamples | None = None

    def __init__(
        self,
        llm: BaseChatModel,
        context: int = 0,
        neighbours: SectionNeighbours | None = None,
        max_chars: int | None = None,
        evidence: bool = False,
        examples: GraderExamples | None = None,
        fallback: BaseChatModel | None = None,  # asked when llm gives no verdict (developer, 5 Dec 2026)
        attempts: int = RETRIES,
    ):
        if evidence and examples is not None:
            raise ValueError("grader examples and evidence mode are not combined")
        self.evidence = evidence
        self.examples = examples
        self.caller = ToolCaller(
            llm,
            EvidenceGrade if evidence else Grade,
            attempts,
            fallback=ToolCaller(fallback, EvidenceGrade if evidence else Grade) if fallback else None,
        )
        self.context = context
        self.neighbours, self.max_chars = neighbours, max_chars

    def _shown(self, state: BranchState, claim) -> str:
        """The quote as the reader will see it: alone, or with its own neighbours (not merged with other quotes).
        In evidence mode the quote's own text is wrapped in OPEN_MARK / CLOSE_MARK."""
        if self.context:
            wide, _ = with_context({**state, "kept": [claim]}, self.context, self.neighbours, self.max_chars)
            text = wide[0].quote
        else:
            text = claim.quote
        return _mark_quote(text, claim.quote) if self.evidence else text

    def _judge_evidence(self, verdict: EvidenceGrade, kept: list) -> tuple[set[int], dict[int, str]]:
        """The quote numbers that pass (accepted, with evidence found in the quote itself), and why each other
        accepted quote fails. Several evidence entries for one number: it passes if any of them does."""
        given: dict[int, list[str]] = {}
        for item in verdict.accepted:
            if 1 <= item.number <= len(kept):
                given.setdefault(item.number, []).append(item.evidence)
        passed, failed = set(), {}
        for n, texts in given.items():
            problems = [evidence_problem(text, kept[n - 1].quote) for text in texts]
            if None in problems:
                passed.add(n)
            else:
                failed[n] = problems[0]
        return passed, failed

    def grade(self, state: BranchState) -> dict:
        kept = state["kept"]
        if not kept:
            return {}
        quotes = "\n\n".join(f"<{n}> {self._shown(state, c)}" for n, c in enumerate(kept, start=1))
        examples = self.examples.for_question(state["question"]) if self.examples else []
        if examples:
            prompt = PROMPT_EXAMPLES.format(
                question=state["question"], quotes=quotes, examples=examples_block(examples)
            )
        else:
            prompt = PROMPT_EVIDENCE if self.evidence else PROMPT
            prompt = prompt.format(question=state["question"], quotes=quotes)
        verdict, error = self.caller.call(prompt)
        if verdict is None:  # no verdict: keep the exact quotes, but say the relevance check did not run
            return {"grade_error": error or "grader made no tool call"}
        if self.evidence:
            passed, failed = self._judge_evidence(verdict, kept)
        else:
            passed, failed = {n for n in verdict.accepted if 1 <= n <= len(kept)}, {}
        rejected = [
            {**c.model_dump(), "reason": f"{EVIDENCE_REASON} ({failed[n]})" if n in failed else NOT_THIS_QUESTION}
            for n, c in enumerate(kept, 1)
            if n not in passed
        ]
        return {
            "kept": [c for n, c in enumerate(kept, 1) if n in passed],
            "rejected": state.get("rejected", []) + rejected,
        }
