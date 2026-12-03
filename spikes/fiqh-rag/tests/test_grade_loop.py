"""5d: the answer grader keeps only quotes it accepts, and an empty madhhab section is retried once, then falls back."""

from langgraph.graph import END

from core.answer_grader import AnswerGrader
from core.branch_graph import BranchGraph
from core.claim import Claim
from core.grade import Grade
from core.rewrite import Rewrite

A = Claim(passage_id="mughni-1.138-1", quote="أكل لحم الإبل ينقض الوضوء على كل حال")
B = Claim(passage_id="mughni-1.125-1", quote="والخارج من السبيلين ينقض الوضوء إجماعا")


class StubCaller:
    def __init__(self, answer=None, error=None):
        self.answer, self.error, self.prompts = answer, error, []

    def call(self, prompt):
        self.prompts.append(prompt)
        return self.answer, self.error


def grader(answer=None, error=None) -> AnswerGrader:
    g = AnswerGrader.__new__(AnswerGrader)  # no model needed
    g.caller, g.context = StubCaller(answer, error), 0
    return g


def test_grader_keeps_only_accepted_quotes_and_ignores_bad_numbers():
    out = grader(Grade(accepted=[1, 7])).grade({"question": "س", "branch": "hanbali", "kept": [A, B]})
    assert out["kept"] == [A] and [r["passage_id"] for r in out["rejected"]] == [B.passage_id]


def test_grader_failure_keeps_the_exact_quotes_but_flags_it():
    out = grader(error="model refused: [422]").grade({"question": "س", "branch": "hanbali", "kept": [A]})
    assert "kept" not in out and out["grade_error"].startswith("model refused")


def test_the_grader_prompt_names_no_question_and_carries_no_exclusion():
    g = grader(Grade(accepted=[1]))
    g.grade({"question": "س", "branch": "hanbali", "kept": [A], "rewrite": Rewrite(terms=["الرعاف"])})
    assert "لا تشمل" not in g.caller.prompts[0]


def test_with_context_the_grader_sees_each_quote_with_its_neighbours():
    from core.passage import Passage

    text = "قلت: أرأيت من مس ذكره؟ قال: لا، ولكن عليه الوضوء. باب آخر في السفر."
    p = Passage(
        id="mudawwana-1.121-1", source_type="book", madhhab="maliki", source="OpenITI", book="المدونة",
        author="سحنون", chapter="كتاب الوضوء", title="", text=text, raw_file="m.txt", volume=1, page_start=121,
        page_end=121,
    )  # fmt: skip
    c = Claim(passage_id=p.id, quote="قال: لا، ولكن عليه الوضوء.")
    g = grader(Grade(accepted=[1]))
    g.context = 1
    out = g.grade({"question": "س", "branch": "maliki", "passages": [p], "kept": [c]})
    assert f"<1> {text}" in g.caller.prompts[0] and out["kept"] == [c]  # judged in place, the quote itself returned


def graph(rewrite: bool) -> BranchGraph:
    g = BranchGraph.__new__(BranchGraph)  # no model needed
    g.use_rewrite = rewrite
    return g


def test_route_retries_an_empty_madhhab_once_then_falls_back():
    g = graph(rewrite=True)
    assert g.route({"branch": "hanbali", "kept": [A]}) == END
    assert g.route({"branch": "hanbali", "kept": []}) == "rewrite"
    assert g.route({"branch": "hanbali", "kept": [], "attempt": 1}) == "fallback"
    assert g.route({"branch": "fatwas", "kept": []}) == END  # no fatwa on the topic is normal


def test_with_rewrite_off_an_empty_section_falls_back_at_once():
    assert graph(rewrite=False).route({"branch": "hanbali", "kept": []}) == "fallback"


def test_rewrite_adds_the_books_terms_to_the_search():
    g = BranchGraph.__new__(BranchGraph)
    g.rewriter = type("R", (), {"rewrite": lambda self, q: (Rewrite(terms=["الرعاف", "الحجامة"]), None)})()
    out = g.rewrite({"question": "هل خروج الدم ينقض؟", "branch": "maliki"})
    assert out["query"] == "هل خروج الدم ينقض؟ الرعاف الحجامة" and out["attempt"] == 1
    assert g.after_rewrite({**out}) == "retrieve"
    g.rewriter = type("R", (), {"rewrite": lambda self, q: (None, "rewriter gave no terms")})()
    assert g.after_rewrite(g.rewrite({"question": "س", "branch": "maliki"})) == "fallback"


def test_rewrite_terms_sent_as_one_string_are_split():
    assert Rewrite(terms="الرعاف، الحجامة, القيء").terms == ["الرعاف", "الحجامة", "القيء"]


def test_when_the_grader_fails_the_section_shows_nothing_and_falls_back():
    g = graph(rewrite=False)
    g.use_grader, g.grader = True, grader(error="ReadTimeout")
    out = g.grade({"question": "س", "branch": "hanbali", "kept": [A]})
    assert out["kept"] == [] and out["rejected"][0]["reason"] == "grader did not run" and out["grade_error"]
    assert g.route({"branch": "hanbali", **out}) == "fallback"
