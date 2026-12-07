"""The embedding sentence trimmer: the range rule, the trim (an exact substring of whole sentences, one embedder call,
never a dropped quote), the check that reverts a bad trim, and the branch graph's trim node. A fake embedder gives exact
cosines; the text is placeholder («نص تجريبي N — ليس حكمًا.»). No network."""

import math
import re

import pytest

from core.branch_graph import BranchGraph
from core.claim import Claim
from core.passage import Passage
from core.sentence_trimmer import SentenceTrimmer, cosine, keep_range


class FakeEmbedder:
    """The question is the vector [1, 0]. Sentence N of the placeholder text gets the vector whose cosine with the
    question is scores[N], so every unit score is exact. Records each embed_documents call."""

    def __init__(self, scores: dict[int, float] | None = None, fail: bool = False):
        self.scores, self.fail = scores or {}, fail
        self.document_calls: list[list[str]] = []
        self.query_calls: list[str] = []

    def embed_query(self, text: str) -> list[float]:
        self.query_calls.append(text)
        if self.fail:
            raise RuntimeError("embedder down")
        return [1.0, 0.0]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        self.document_calls.append(list(texts))
        if self.fail:
            raise RuntimeError("embedder down")
        return [self._vector(t) for t in texts]

    def _vector(self, text: str) -> list[float]:
        s = self.scores[int(re.search(r"تجريبي (\d+)", text)[1])]
        return [s, math.sqrt(1 - s * s)]


def sentence(n: int) -> str:
    return f"نص تجريبي {n} — ليس حكمًا."


def passage(pid: str, count: int, madhhab: str = "hanafi") -> Passage:
    text = " ".join(sentence(i) for i in range(count))
    return Passage(
        id=pid, source_type="book", madhhab=madhhab, source="OpenITI", book="كتاب تجريبي", author="مؤلف تجريبي",
        chapter="باب تجريبي", title="", text=text, raw_file="x", volume=1, page_start=1, page_end=1,
    )  # fmt: skip


def span(*numbers: int) -> str:
    """The placeholder sentences with these numbers, one after another (as they sit in a passage)."""
    return " ".join(sentence(n) for n in numbers)


# keep_range: the rule on its own


def test_all_equal_scores_keep_the_whole_range():
    assert keep_range([0.5, 0.5, 0.5]) == (0, 2)


def test_one_high_score_in_the_middle_keeps_only_that_unit():
    # mean 0.3: only the middle unit is at or above it
    assert keep_range([0.1, 0.9, 0.1, 0.1]) == (1, 1)


def test_high_scores_at_both_ends_keep_the_whole_range_between_them():
    # mean 0.5: the first and last are above it, so everything between is kept
    assert keep_range([0.9, 0.1, 0.1, 0.9]) == (0, 3)


def test_rounding_of_the_mean_never_leaves_the_best_unit_out():
    assert keep_range([0.7] * 7) == (0, 6)
    assert keep_range([0.4]) == (0, 0)


def test_keep_range_needs_a_score():
    with pytest.raises(ValueError):
        keep_range([])


def test_cosine_is_computed_without_assuming_normalised_vectors():
    assert cosine([3.0, 0.0], [5.0, 0.0]) == pytest.approx(1.0)
    assert cosine([1.0, 0.0], [0.0, 2.0]) == pytest.approx(0.0)
    assert cosine([0.0, 0.0], [1.0, 1.0]) == 0.0


# trim: exact slices of whole sentences, one embedder call


def test_the_trim_is_an_exact_substring_made_of_whole_sentences():
    p = passage("p-1", 5)
    scores = {0: 0.2, 1: 0.9, 2: 0.8, 3: 0.2, 4: 0.2}  # mean 0.46: units 1 and 2 are at or above it
    embedder = FakeEmbedder(scores)
    quote = Claim(passage_id="p-1", quote=p.text)
    (out,), (stat,) = SentenceTrimmer(embedder).trim("س", [quote], {"p-1": p})
    assert out.quote == span(1, 2)
    assert out.quote in p.text and out.quote in quote.quote
    assert out.quote.startswith(sentence(1)) and out.quote.endswith(sentence(2))
    assert stat == {
        "passage_id": "p-1", "chars_before": len(p.text), "chars_after": len(out.quote), "units_before": 5,
        "units_kept": 2, "scores": [0.2, 0.9, 0.8, 0.2, 0.2],
    }  # fmt: skip


def test_all_units_of_all_quotes_go_to_the_embedder_in_one_call():
    a, b = passage("a-1", 3), passage("b-1", 4)
    embedder = FakeEmbedder({n: 0.5 for n in range(4)})
    claims = [Claim(passage_id="a-1", quote=a.text), Claim(passage_id="b-1", quote=b.text)]
    SentenceTrimmer(embedder).trim("س", claims, {"a-1": a, "b-1": b})
    assert len(embedder.document_calls) == 1 and len(embedder.document_calls[0]) == 7
    assert len(embedder.query_calls) == 1


def test_a_single_sentence_quote_is_unchanged_and_not_embedded():
    p = passage("p-1", 3)
    embedder = FakeEmbedder({0: 0.1, 1: 0.9, 2: 0.1})
    original = Claim(passage_id="p-1", quote=sentence(0))
    ((out,), (stat,)) = SentenceTrimmer(embedder).trim("س", [original], {"p-1": p})
    assert out.quote == sentence(0)
    assert stat["units_before"] == 1 and stat["units_kept"] == 1 and stat["scores"] == []
    assert embedder.document_calls == []


def test_an_embedder_failure_keeps_every_quote_unchanged():
    p = passage("p-1", 4)
    claims = [Claim(passage_id="p-1", quote=p.text)]
    out, stats = SentenceTrimmer(FakeEmbedder(fail=True)).trim("س", claims, {"p-1": p})
    assert out == claims
    assert stats[0]["chars_after"] == stats[0]["chars_before"] and stats[0]["scores"] == []


def test_the_number_and_order_of_quotes_never_change_and_a_quote_not_found_is_kept():
    a, b = passage("a-1", 5), passage("b-1", 2)
    embedder = FakeEmbedder({0: 0.9, 1: 0.1, 2: 0.1, 3: 0.1, 4: 0.9, 5: 0.9, 6: 0.1})
    claims = [
        Claim(passage_id="b-1", quote=b.text),
        Claim(passage_id="a-1", quote="نص غير موجود في النص ولا في غيره"),  # not in the passage: kept as it is
        Claim(passage_id="a-1", quote=a.text),
    ]
    out, stats = SentenceTrimmer(embedder).trim("س", claims, {"a-1": a, "b-1": b})
    assert [c.passage_id for c in out] == ["b-1", "a-1", "a-1"]
    assert len(stats) == len(claims)
    assert out[1].quote == claims[1].quote
    assert out[2].quote == span(
        0, 1, 2, 3, 4
    )  # mean 0.42 over 0.9, 0.1, 0.1, 0.1, 0.9: both ends are above it, so everything between is kept


def test_a_dict_of_passages_is_accepted_as_well_as_a_function():
    p = passage("p-1", 3)
    embedder = FakeEmbedder({0: 0.1, 1: 0.9, 2: 0.1})
    (out,), _ = SentenceTrimmer(embedder).trim("س", [Claim(passage_id="p-1", quote=p.text)], {"p-1": p})
    assert out.quote == sentence(1)


# check: a trimmed quote that fails the quote check is replaced by its untrimmed quote


def test_a_trimmed_quote_that_fails_the_quote_check_gets_its_untrimmed_quote_back():
    p = passage("p-1", 3)
    original = [Claim(passage_id="p-1", quote=p.text)]
    trimmed = [Claim(passage_id="p-1", quote=f"{sentence(0)} نص تجريبي 1")]  # ends mid-sentence: not whole sentences
    stat = {
        "passage_id": "p-1",
        "chars_before": len(p.text),
        "chars_after": 40,
        "units_before": 3,
        "units_kept": 2,
        "scores": [],
    }
    claims, stats = SentenceTrimmer(FakeEmbedder()).check(trimmed, original, [stat], {"p-1": p}, {"madhhab": "hanafi"})
    assert claims == original
    assert stats[0]["chars_after"] == len(p.text) and stats[0]["units_kept"] == 3


def test_a_trimmed_quote_that_passes_the_check_is_kept():
    p = passage("p-1", 3)
    original = [Claim(passage_id="p-1", quote=p.text)]
    trimmed = [Claim(passage_id="p-1", quote=sentence(1))]
    stat = {
        "passage_id": "p-1",
        "chars_before": len(p.text),
        "chars_after": len(sentence(1)),
        "units_before": 3,
        "units_kept": 1,
        "scores": [],
    }
    claims, stats = SentenceTrimmer(FakeEmbedder()).check(trimmed, original, [stat], {"p-1": p}, {"madhhab": "hanafi"})
    assert claims == trimmed and stats == [stat]


# the branch graph: the trim node exists only when it is on


class _Model:
    """Never called: the graph is built and inspected, not run. It only has to accept the tool binding."""

    def bind_tools(self, *args, **kwargs):
        return self


def graph(trim: bool, embedder=None, trim_method: str = "embed") -> BranchGraph:
    search = type("Search", (), {"passages": []})()
    return BranchGraph(
        search, _Model(), mode="quote", grader=False, rewrite=False, grader_llm=_Model(), extract=False, context=0,
        trim=trim, embedder=embedder, trim_method=trim_method,
    )  # fmt: skip


def edges(compiled) -> set[tuple[str, str]]:
    return {(e.source, e.target) for e in compiled.get_graph().edges}


def test_with_trim_off_the_graph_has_no_trim_node_and_context_routes_as_before():
    compiled = graph(trim=False).compile()
    assert "trim" not in compiled.get_graph().nodes
    assert ("context", "fallback") in edges(compiled)


def test_with_trim_on_the_trim_node_follows_context_and_routes_the_graph():
    compiled = graph(trim=True, embedder=FakeEmbedder()).compile()
    assert "trim" in compiled.get_graph().nodes
    assert ("context", "trim") in edges(compiled)
    assert ("trim", "fallback") in edges(compiled)
    assert ("context", "fallback") not in edges(compiled)


def test_the_trim_node_returns_nothing_when_no_quote_is_kept():
    assert (
        graph(trim=True, embedder=FakeEmbedder()).trim_sentences({"question": "س", "branch": "hanafi", "kept": []})
        == {}
    )


def test_the_trim_node_trims_the_kept_quote_and_records_its_stats():
    p = passage("p-1", 3)
    state = {
        "question": "س", "branch": "hanafi", "passages": [p], "kept": [Claim(passage_id="p-1", quote=p.text)],
    }  # fmt: skip
    out = graph(trim=True, embedder=FakeEmbedder({0: 0.1, 1: 0.9, 2: 0.1})).trim_sentences(state)
    assert out["kept"] == [Claim(passage_id="p-1", quote=sentence(1))]
    assert out["trim_stats"][0]["units_kept"] == 1
