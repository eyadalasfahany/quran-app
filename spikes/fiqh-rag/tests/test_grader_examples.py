"""Labelled examples in the grader prompt. Fakes and placeholder text only, never religious text."""

from typing import Any

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from pydantic import Field

from core.answer_grader import (
    ACCEPT_WORD,
    EXAMPLES_HEADER,
    PROMPT,
    PROMPT_EXAMPLES,
    REJECT_WORD,
    AnswerGrader,
    examples_block,
)
from core.claim import Claim
from core.grader_example import GraderExample
from core.grader_examples import GraderExamples

Q = "سؤال تجريبي"
OTHER = "سؤال آخر تجريبي"
A = Claim(passage_id="fixture-1-1", quote="نص تجريبي ١ — ليس حكمًا.")
RUBRIC = [line for line in PROMPT.splitlines() if line.startswith(("فيما", "اقبل", "ارفضه"))]


def row(i: int, label: str, question: str = OTHER) -> dict:
    """A placeholder row; its id and quote are unique to its question, so no two questions share a quote."""
    return {
        "id": f"{question}-{label}-{i}",
        "label": label,
        "question": question,
        "quote": f"نص تجريبي {i} من {question} — ليس حكمًا.",
    }


def pool(passes: int, fails: int, question: str = OTHER) -> list[dict]:
    rows = [row(i, "PASS", question) for i in range(passes)]
    return rows + [row(100 + i, "FAIL", question) for i in range(fails)]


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


def fake_grade(accepted: list[int]) -> FakeToolModel:
    call = {"name": "Grade", "args": {"accepted": accepted}, "id": "call_1"}
    return FakeToolModel(reply=AIMessage(content="", tool_calls=[call]))


def state(question: str = Q) -> dict:
    return {"question": question, "branch": "hanbali", "kept": [A]}


# for_question: a question never sees its own labels


def test_for_question_never_returns_a_row_of_the_same_question():
    rows = pool(5, 5, question=Q) + pool(5, 5, question=OTHER)
    examples = GraderExamples(rows, per_label=3).for_question(Q)
    own = {r["quote"] for r in rows if r["question"] == Q}
    assert examples and not any(e.quote in own for e in examples)
    assert all(e.question == OTHER for e in examples)


def test_surrounding_spaces_count_as_the_same_question():
    rows = pool(5, 5, question=Q) + pool(5, 5, question=OTHER)
    for asked in (f"  {Q} ", f"{Q}\n"):
        examples = GraderExamples(rows, per_label=3).for_question(asked)
        own = {r["quote"] for r in rows if r["question"] == Q}
        assert not any(e.quote in own for e in examples)


# balance and order


def test_three_and_three_when_the_pool_has_enough():
    examples = GraderExamples(pool(5, 5), per_label=3).for_question(Q)
    assert len(examples) == 6
    assert sum(e.accepted for e in examples) == 3


def test_fewer_of_a_label_when_the_pool_has_fewer():
    examples = GraderExamples(pool(5, 1), per_label=3).for_question(Q)
    assert sum(not e.accepted for e in examples) == 1
    assert sum(e.accepted for e in examples) == 3


def test_no_examples_when_the_pool_is_only_the_same_question():
    assert GraderExamples(pool(5, 5, question=Q), per_label=3).for_question(Q) == []


def test_order_alternates_fail_then_pass_with_leftovers_at_the_end():
    examples = GraderExamples(pool(5, 5), per_label=3).for_question(Q)
    assert [e.accepted for e in examples] == [False, True, False, True, False, True]
    short = GraderExamples(pool(5, 1), per_label=3).for_question(Q)
    assert [e.accepted for e in short] == [False, True, True, True]


def test_examples_carry_their_own_verdict():
    rows = pool(2, 2)
    examples = GraderExamples(rows, per_label=2).for_question(Q)
    pass_quotes = {r["quote"] for r in rows if r["label"] == "PASS"}
    assert all(isinstance(e, GraderExample) for e in examples)
    assert all(e.accepted == (e.quote in pass_quotes) for e in examples)


def test_same_inputs_give_identical_examples():
    rows = pool(10, 10)
    first = GraderExamples(rows, per_label=3, seed=0).for_question(Q)
    again = GraderExamples(list(rows), per_label=3, seed=0).for_question(Q)
    assert first == again


def test_a_different_seed_can_give_a_different_draw():
    rows = pool(10, 10)
    draws = {tuple(e.quote for e in GraderExamples(rows, 3, seed).for_question(Q)) for seed in range(5)}
    assert len(draws) > 1


def test_the_draw_depends_on_the_question():
    rows = pool(10, 10)
    a = [e.quote for e in GraderExamples(rows, 3).for_question("سؤال أول")]
    b = [e.quote for e in GraderExamples(rows, 3).for_question("سؤال ثان")]
    assert a != b


# the prompt


def test_examples_block_has_the_header_numbers_and_both_verdict_words():
    block = examples_block([GraderExample(question=Q, quote="نص أ", accepted=True),
                            GraderExample(question=OTHER, quote="نص ب", accepted=False)])  # fmt: skip
    assert block == (
        f"{EXAMPLES_HEADER}\n\n"
        f"مثال 1:\nالسؤال: {Q}\nالاقتباس: نص أ\nالحكم: {ACCEPT_WORD}\n\n"
        f"مثال 2:\nالسؤال: {OTHER}\nالاقتباس: نص ب\nالحكم: {REJECT_WORD}"
    )


def test_prompt_examples_is_the_rubric_with_one_slot():
    assert PROMPT_EXAMPLES.count("{examples}") == 1
    assert PROMPT_EXAMPLES.replace("\n\n{examples}\n\n", "\n") == PROMPT


def test_grader_with_examples_puts_the_block_between_the_rubric_and_the_instruction():
    rows = pool(3, 3)
    model = fake_grade([])
    AnswerGrader(model, examples=GraderExamples(rows, per_label=3)).grade(state())
    prompt = model.seen[0]
    assert EXAMPLES_HEADER in prompt and "مثال 1:" in prompt
    assert ACCEPT_WORD in prompt and REJECT_WORD in prompt
    assert prompt.startswith(f"السؤال: {Q}\n") and prompt.count(Q) == 1
    positions = [prompt.index(line) for line in RUBRIC]
    assert positions == sorted(positions)  # every rubric line, unchanged and in order
    block_at = prompt.index(EXAMPLES_HEADER)
    assert prompt.index(RUBRIC[-1]) < block_at < prompt.index("اذكر أرقام الاقتباسات المقبولة")


def test_grader_with_examples_shows_its_examples_and_no_labels_of_its_own_question():
    rows = pool(3, 3, question=Q) + pool(3, 3, question=OTHER)
    model = fake_grade([])
    AnswerGrader(model, examples=GraderExamples(rows, per_label=3)).grade(state())
    own = [r["quote"] for r in rows if r["question"] == Q]
    assert not any(quote in model.seen[0] for quote in own)


def test_without_examples_the_prompt_is_todays_prompt():
    model = fake_grade([])
    AnswerGrader(model).grade(state())
    assert model.seen[0] == PROMPT.format(question=Q, quotes=f"<1> {A.quote}")
    assert EXAMPLES_HEADER not in model.seen[0]


def test_examples_with_no_examples_for_the_question_give_todays_prompt():
    model = fake_grade([])
    AnswerGrader(model, examples=GraderExamples(pool(3, 3, question=Q))).grade(state())
    assert model.seen[0] == PROMPT.format(question=Q, quotes=f"<1> {A.quote}")


def test_examples_with_evidence_mode_raise():
    try:
        AnswerGrader(fake_grade([]), evidence=True, examples=GraderExamples(pool(3, 3)))
    except ValueError as error:
        assert "not combined" in str(error)
    else:
        raise AssertionError("expected ValueError")


def test_evidence_mode_alone_has_no_examples():
    grader = AnswerGrader(fake_grade([]), evidence=True)
    assert grader.examples is None and grader.evidence is True
