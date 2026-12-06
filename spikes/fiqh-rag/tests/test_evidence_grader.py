"""Evidence mode of the answer grader: the grader copies each accepted quote's evidence, and code checks the copy
letter for letter against the quote. Fakes only; the text is placeholder text, never religious text."""

from typing import Any

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from pydantic import Field

from core.answer_grader import (
    CLOSE_MARK,
    EVIDENCE_REASON,
    NOT_THIS_QUESTION,
    OPEN_MARK,
    PROMPT,
    PROMPT_EVIDENCE,
    AnswerGrader,
    _mark_quote,
)
from core.claim import Claim
from core.evidence_check import evidence_problem
from core.evidence_grade import EvidenceGrade
from core.grade import Grade
from core.passage import Passage
from core.quote_check import MIN_CHARS

Q = "سؤال تجريبي"
QA = "نص تجريبي ١ — ليس حكمًا. جملة تجريبية أولى للاختبار فقط."
QB = "نص تجريبي ٢ — ليس حكمًا. جملة تجريبية ثانية للاختبار فقط."
EA = "جملة تجريبية أولى للاختبار فقط."  # a part of QA, word for word
A = Claim(passage_id="fixture-1-1", quote=QA)
B = Claim(passage_id="fixture-1-2", quote=QB)
NOT_IN_A = "جملة تجريبية ثانية للاختبار فقط."  # a part of QB, not of QA
RUBRIC = [
    "اقبل الاقتباس إذا كان فيه، ولو في جزء منه، حكم المسألة المسؤول عنها أو خلاف العلماء فيها أو دليلها.",
    "ارفضه فقط إذا كان كله عن مسألة أخرى.",
]


class FakeToolModel(BaseChatModel):
    """Answers every call with one fixed message and records the prompts it was sent."""

    reply: Any = None
    seen: list = Field(default_factory=list)

    def _llm_type(self) -> str:
        return "fake-tool"

    def bind_tools(self, tools, **kwargs):
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        self.seen.append(messages[-1].content)
        return ChatResult(generations=[ChatGeneration(message=self.reply)])


def answer(name: str, accepted: list) -> FakeToolModel:
    call = {"name": name, "args": {"accepted": accepted}, "id": "call_1"}
    return FakeToolModel(reply=AIMessage(content="", tool_calls=[call]))


def evidence_grader(accepted: list, context: int = 0) -> tuple[AnswerGrader, FakeToolModel]:
    model = answer("EvidenceGrade", accepted)
    return AnswerGrader(model, context, evidence=True), model


def state(kept: list[Claim]) -> dict:
    return {"question": Q, "branch": "hanbali", "kept": kept}


# evidence_problem: the copy must be a part of the quote itself, letter for letter


def test_exact_evidence_passes():
    assert evidence_problem(EA, QA) is None


def test_whitespace_and_line_breaks_do_not_matter():
    quote = "نص تجريبي ١ — ليس حكمًا.\nجملة تجريبية أولى  للاختبار فقط."
    assert evidence_problem(EA, quote) is None
    assert evidence_problem("جملة تجريبية\nأولى للاختبار فقط.", QA) is None


def test_one_letter_different_fails():
    assert evidence_problem("جملة تجريبية أولي للاختبار فقط.", QA) is not None


def test_one_tashkeel_mark_different_fails():
    assert evidence_problem("جُملة تجريبية أولى للاختبار فقط.", QA) is not None


def test_evidence_shorter_than_the_minimum_fails():
    assert len("نص قصير") < MIN_CHARS
    assert evidence_problem("نص قصير", QA) is not None
    assert evidence_problem("", QA) is not None


def test_evidence_found_only_in_the_neighbouring_sentences_fails():
    neighbour = "جملة جارة تجريبية للاختبار فقط."
    assert evidence_problem(neighbour, QA) is not None  # the quote is all the check sees


# AnswerGrader with evidence on


def test_accepted_with_valid_evidence_is_kept():
    grader, _ = evidence_grader([{"number": 1, "evidence": EA}])
    out = grader.grade(state([A, B]))
    assert out["kept"] == [A] and [r["passage_id"] for r in out["rejected"]] == [B.passage_id]
    assert out["rejected"][0]["reason"] == NOT_THIS_QUESTION


def test_accepted_with_evidence_not_in_the_quote_is_rejected_with_the_evidence_reason():
    grader, _ = evidence_grader([{"number": 1, "evidence": NOT_IN_A}])
    out = grader.grade(state([A]))
    assert "kept" not in out or out["kept"] == []
    assert out["rejected"][0]["reason"] == f"{EVIDENCE_REASON} (not in this quote's own text)"


def test_not_accepted_keeps_todays_reason():
    grader, _ = evidence_grader([])
    out = grader.grade(state([A]))
    assert out["rejected"][0]["reason"] == NOT_THIS_QUESTION and out.get("kept", []) == []


def test_out_of_range_number_is_ignored():
    grader, _ = evidence_grader([{"number": 7, "evidence": EA}])
    out = grader.grade(state([A, B]))
    assert out.get("kept", []) == [] and len(out["rejected"]) == 2


def test_two_entries_for_one_number_one_valid_is_kept():
    grader, _ = evidence_grader([{"number": 1, "evidence": NOT_IN_A}, {"number": 1, "evidence": EA}])
    assert grader.grade(state([A]))["kept"] == [A]


def test_a_changed_letter_in_the_evidence_rejects_the_quote():
    grader, _ = evidence_grader([{"number": 1, "evidence": "جملة تجريبية أولي للاختبار فقط."}])
    out = grader.grade(state([A]))
    assert out["rejected"][0]["reason"].startswith(EVIDENCE_REASON)


def test_evidence_must_be_in_the_quote_not_in_the_text_shown_around_it():
    text = "قال: جملة جارة تجريبية للاختبار فقط. نص تجريبي ٣ — ليس حكمًا. جملة جارة أخيرة تجريبية للاختبار."
    p = Passage(
        id="fixture-1.1-1", source_type="book", madhhab="hanbali", source="fixture", book="كتاب تجريبي",
        author="مؤلف تجريبي", chapter="باب تجريبي", title="", text=text, raw_file="f.txt", volume=1, page_start=1,
        page_end=1,
    )  # fmt: skip
    c = Claim(passage_id=p.id, quote="نص تجريبي ٣ — ليس حكمًا.")
    grader, model = evidence_grader([{"number": 1, "evidence": "جملة جارة تجريبية للاختبار فقط."}], context=1)
    out = grader.grade({**state([c]), "passages": [p]})
    tagged = text.replace(c.quote, OPEN_MARK + c.quote + CLOSE_MARK)
    assert f"<1> {tagged}" in model.seen[0]  # the grader is shown the neighbours, the quote inside the tags
    assert out["rejected"][0]["reason"] == f"{EVIDENCE_REASON} (not in this quote's own text)"


NEIGHBOUR = "جملة جارة تجريبية للاختبار فقط."


def test_evidence_on_with_context_marks_the_quote_and_keeps_the_neighbour_outside_the_tags():
    text = f"قال: {NEIGHBOUR} {QA} {NEIGHBOUR}"
    p = Passage(
        id="fixture-1.1-2", source_type="book", madhhab="hanbali", source="fixture", book="كتاب تجريبي",
        author="مؤلف تجريبي", chapter="باب تجريبي", title="", text=text, raw_file="f.txt", volume=1, page_start=1,
        page_end=1,
    )  # fmt: skip
    c = Claim(passage_id=p.id, quote=QA)
    grader, model = evidence_grader([{"number": 1, "evidence": EA}], context=1)
    grader.grade({**state([c]), "passages": [p]})
    assert f"{OPEN_MARK}{QA}{CLOSE_MARK}" in model.seen[0]
    assert f"{OPEN_MARK}{NEIGHBOUR}" not in model.seen[0]  # no neighbour sentence inside the tags
    assert f"{NEIGHBOUR} {OPEN_MARK}{QA}{CLOSE_MARK} {NEIGHBOUR}" in model.seen[0]


def test_evidence_on_without_context_wraps_the_quote_in_the_tags():
    grader, model = evidence_grader([{"number": 1, "evidence": EA}])
    grader.grade(state([A]))
    assert model.seen[0] == PROMPT_EVIDENCE.format(question=Q, quotes=f"<1> {OPEN_MARK}{QA}{CLOSE_MARK}")


def test_evidence_off_has_no_tags_in_the_prompt():
    model = answer("Grade", [1])
    AnswerGrader(model, context=0).grade(state([A]))
    assert OPEN_MARK not in model.seen[0] and CLOSE_MARK not in model.seen[0]


def test_mark_quote_wraps_the_whole_text_when_the_quote_is_not_found_as_is():
    assert _mark_quote("جملة  واحدة", "جملة واحدة") == f"{OPEN_MARK}جملة  واحدة{CLOSE_MARK}"
    assert _mark_quote(f"قبل {QA} بعد", QA) == f"قبل {OPEN_MARK}{QA}{CLOSE_MARK} بعد"


def test_no_tool_call_gives_todays_grade_error():
    model = FakeToolModel(reply=AIMessage(content="لا أعرف"))
    out = AnswerGrader(model, evidence=True).grade(state([A]))
    assert out == {"grade_error": "grader made no tool call"}


# the prompt


def test_the_evidence_prompt_keeps_every_rubric_line_and_names_no_question():
    assert all(line in PROMPT_EVIDENCE for line in RUBRIC)
    grader, model = evidence_grader([{"number": 1, "evidence": EA}])
    grader.grade(state([A]))
    prompt = model.seen[0]
    assert prompt.startswith(f"السؤال: {Q}\n") and prompt.count(Q) == 1
    assert all(line in prompt for line in RUBRIC)


def test_the_evidence_prompt_differs_from_todays_only_in_the_last_instruction():
    before = [line for line in PROMPT.splitlines() if line not in PROMPT_EVIDENCE.splitlines()]
    assert len(before) == 1 and before[0].startswith("اذكر أرقام الاقتباسات المقبولة")
    after = [line for line in PROMPT_EVIDENCE.splitlines() if line not in PROMPT.splitlines()]
    assert len(after) == 1 and "دليله" in after[0]


def test_evidence_off_builds_todays_prompt_and_schema():
    model = answer("Grade", [1])
    grader = AnswerGrader(model)
    assert grader.evidence is False and grader.caller.parser.tools == [Grade]
    out = grader.grade(state([A]))
    assert model.seen[0] == PROMPT.format(question=Q, quotes=f"<1> {QA}")
    assert out["kept"] == [A]


def test_evidence_on_uses_the_evidence_schema():
    grader, _ = evidence_grader([])
    assert grader.caller.parser.tools == [EvidenceGrade]
