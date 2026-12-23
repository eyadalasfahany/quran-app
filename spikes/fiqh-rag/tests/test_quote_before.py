"""The sentence before a fast quote is found by code and given to the summary's writer and judge as context only
(core/quote_before.py, core/numbered_quotes.py, core/summarizer.py). The detailed answer's prompts do not change."""

from core.claim import Claim
from core.numbered_quotes import BEFORE, as_text, befores_of, numbered_quotes
from core.passage import Passage
from core.quote_before import before_of, key_of
from core.summarizer import JUDGE_CONTEXT, WRITE_CONTEXT, Summarizer
from core.summary import Summary
from core.summary_sentence import SummarySentence as S
from core.support_verdict import SupportVerdict

S0, S1, S2, S3 = (
    "وقال فلان في المسألة قولا.",
    "وقال في الحكم: إن كثر نقض.",
    "دليلنا ما روي عن النبي.",
    "جملة أخيرة للاختبار.",
)
TEXT = f"{S0} {S1} {S2} {S3}"


def passage(pid: str = "fx-1", text: str = TEXT) -> Passage:
    return Passage(
        id=pid, source_type="book", madhhab="shafii", source="fixture", book="كتاب تجريبي", author="مؤلف تجريبي",
        chapter="باب تجريبي", title="", text=text, raw_file="f.txt", volume=1, page_start=1, page_end=1,
    )  # fmt: skip


P = passage()


def test_the_sentence_before_a_quote_is_copied_from_its_text():
    q = Claim(passage_id=P.id, quote=f"{S1} {S2}")
    assert before_of([q], [P], None) == {key_of(q): S0}


def test_a_quote_at_the_start_of_its_text_or_inside_a_sentence_has_none():
    at_start = Claim(passage_id=P.id, quote=S0)
    mid = Claim(passage_id=P.id, quote="في الحكم: إن كثر نقض.")
    missing = Claim(passage_id="other", quote=S1)
    assert before_of([at_start, mid, missing], [P], None) == {}


def test_two_sentences_before_when_asked():
    q = Claim(passage_id=P.id, quote=S2)
    assert before_of([q], [P], None, n=2) == {key_of(q): f"{S0} {S1}"}


BRANCH = {"kept": [Claim(passage_id=P.id, quote=S1)], "before": {key_of(Claim(passage_id=P.id, quote=S1)): S0}}


def test_the_writer_reads_the_sentence_before_labelled_as_context():
    numbered = numbered_quotes({"shafii": BRANCH})
    before = befores_of(numbered, {"shafii": BRANCH})
    assert before == {1: S0}
    text = as_text(numbered, before=before)
    assert f"{BEFORE}: {S0}" in text and f"النص: {S1}" in text
    assert as_text(numbered) == f"[1] (من كتب الشافعية) {S1}"  # without `before`, as before


class Stub:
    def __init__(self, answer):
        self.answer, self.prompts = answer, []

    def call(self, prompt):
        self.prompts.append(prompt)
        return self.answer, None


GOOD = Summary(sentences=[S(cites=[1], about=["shafii"], text="في كتاب تجريبي: إن كثر نقض.")])


def summarizer(fast: bool) -> Summarizer:
    s = Summarizer.__new__(Summarizer)
    s.writer, s.judge, s.fast = Stub(GOOD), Stub(SupportVerdict(unsupported=[])), fast
    return s


def test_a_fast_summary_gives_both_calls_the_context_and_its_rule():
    s = summarizer(fast=True)
    assert s.summarize({"question": "س", "branches": {"shafii": BRANCH}}) == {"summary": GOOD}
    assert WRITE_CONTEXT in s.writer.prompts[0] and f"{BEFORE}: {S0}" in s.writer.prompts[0]
    assert JUDGE_CONTEXT in s.judge.prompts[0] and f"{BEFORE}: {S0}" in s.judge.prompts[0]


def test_a_detailed_summary_has_no_context_and_no_rule():
    s = summarizer(fast=False)
    s.summarize({"question": "س", "branches": {"shafii": BRANCH}})
    assert WRITE_CONTEXT not in s.writer.prompts[0] and BEFORE not in s.writer.prompts[0]
    assert JUDGE_CONTEXT not in s.judge.prompts[0] and BEFORE not in s.judge.prompts[0]
