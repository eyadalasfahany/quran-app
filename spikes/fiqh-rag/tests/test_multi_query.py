"""Multi-query search (RAG-Fusion): the expander's phrasings, both searches fusing every query with one RRF, the
wrapper used by each mode's shared search, and fast mode's search over every passage when nothing is flagged.
Placeholder text only; fake models and embedders: no network."""

import pytest

from core.fast_search import FastSearch
from core.hybrid_search import CANDIDATES
from core.multi_query_search import MultiQuerySearch
from core.query_expander import PROMPT, QueryExpander
from core.rrf import rrf_merge
from core.search_queries import SearchQueries
from core.top_rows import top_rows
from tests.fake_graph import passage
from tests.test_grouped_search import GROUPS, ids, search  # noqa: F401 (the fixture)

# --- the expander


class FakeCaller:
    def __init__(self, reply=None, error=None, fail=False):
        self.reply, self.error, self.fail, self.prompts = reply, error, fail, []

    def call(self, prompt):
        self.prompts.append(prompt)
        if self.fail:
            raise TimeoutError("placeholder")
        return self.reply, self.error


def expander(caller, n=3) -> QueryExpander:
    e = QueryExpander(llm=None, n=n)
    e._caller = caller
    return e


def test_the_question_comes_first_then_distinct_phrasings_up_to_n():
    caller = FakeCaller(SearchQueries(queries=["صيغة أ", "س", "صيغة أ", " صيغة ب ", "صيغة ج", "صيغة د"]))
    assert expander(caller).queries("س") == ["س", "صيغة أ", "صيغة ب", "صيغة ج"]
    assert "س" in caller.prompts[0]


def test_a_long_phrasing_is_cut_and_an_empty_one_dropped():
    out = expander(FakeCaller(SearchQueries(queries=["", "ص" * 500]))).queries("س")
    assert out[0] == "س" and len(out) == 2 and len(out[1]) == 200


@pytest.mark.parametrize("caller", [FakeCaller(None, "refused"), FakeCaller(None, None), FakeCaller(fail=True)])
def test_any_failure_searches_the_question_alone(caller):
    assert expander(caller).queries("س") == ["س"]


def test_phrasings_sent_as_one_string_are_split():
    assert SearchQueries(queries="صيغة أ\nصيغة ب؛ صيغة ج").queries == ["صيغة أ", "صيغة ب", "صيغة ج"]


def test_the_prompt_names_no_case_only_the_question():
    filled = PROMPT.format(n=3, question="QUESTION")
    assert filled.count("QUESTION") == 1 and filled.rstrip().endswith("QUESTION")


def test_building_the_expander_binds_no_tool():
    QueryExpander(llm=object())  # a bare object would fail bind_tools: binding waits for the first question


# --- the local search fuses every query


def reference(search, queries, k, labels):  # noqa: F811
    """Each query's dense and BM25 lists inside the group's labels, all fused with one RRF, written out longhand."""
    vector_mask, row_mask = search._vector_mask(labels), search._mask(**labels)
    rows = search.vector.row_numbers()
    lists = []
    for q in queries:
        dense = search.vector.scores(search.embedder.embed_query(q))
        lists.append([int(rows[p]) for p in top_rows(dense, vector_mask, CANDIDATES)])
        lists.append(top_rows(search.keyword.scores(q), row_mask, CANDIDATES, positive=True))
    return [search.passages[row].id for row, _ in rrf_merge(*lists)[:k]]


@pytest.mark.parametrize("queries", [["alpha", "beta"], ["gamma", "alpha beta", "delta"], ["beta", "beta"]])
@pytest.mark.parametrize("k", [1, 3, 10])
def test_several_queries_are_fused_with_one_rrf_in_every_group(search, queries, k):  # noqa: F811
    grouped = search.search_groups(queries, k, GROUPS)
    for name, labels in GROUPS.items():
        assert ids(grouped[name]) == reference(search, queries, k, labels), name


def test_a_one_query_list_is_the_plain_search(search):  # noqa: F811
    assert search.search_groups(["alpha"], 5, GROUPS) == search.search_groups("alpha", 5, GROUPS)


def test_a_second_query_finds_what_the_first_misses(search):  # noqa: F811
    alone = ids(search.search_groups("gamma", 10, GROUPS)["hanafi"])
    both = ids(search.search_groups(["gamma", "beta"], 10, GROUPS)["hanafi"])
    assert set(alone) <= set(both) and "h-7" in both


def test_one_embedding_per_query(search):  # noqa: F811
    before = search.embedder.calls
    search.search_groups(["alpha", "beta", "gamma"], 5, GROUPS)
    assert search.embedder.calls == before + 3


# --- the wrapper each mode's shared search uses


class Recording:
    passage_count = 7

    def __init__(self):
        self.calls = []

    def search_groups(self, query, k, groups, **options):
        self.calls.append((query, k, options))
        return {name: [] for name in groups}


class CountingExpander:
    def __init__(self):
        self.asked = []

    def queries(self, question):
        self.asked.append(question)
        return [question, f"{question} صيغة"]


def test_the_wrapper_searches_the_question_with_its_phrasings_and_asks_once_per_question():
    inner, exp = Recording(), CountingExpander()
    wrapped = MultiQuerySearch(inner, exp)
    wrapped.search_groups("س", 5, GROUPS, dalil_only=True)
    wrapped.search_groups("س", 5, GROUPS)
    wrapped.search_groups("ع", 5, GROUPS)
    assert inner.calls[0] == (["س", "س صيغة"], 5, {"dalil_only": True})
    assert exp.asked == ["س", "ع"] and wrapped.passage_count == 7


def test_the_wrapper_passes_a_list_of_queries_through():
    inner, exp = Recording(), CountingExpander()
    MultiQuerySearch(inner, exp).search_groups(["أ", "ب"], 5, GROUPS)
    assert inner.calls[0][0] == ["أ", "ب"] and exp.asked == []


# --- fast mode: nothing flagged in a source, so that source's closest texts over every passage


class FlaggedOnly:
    def __init__(self, flagged: dict, every: dict):
        self.flagged, self.every, self.calls = flagged, every, []

    def search_groups(self, query, k, groups, exclude=None, dalil_only=False):
        self.calls.append((dict(groups), dalil_only))
        source = self.flagged if dalil_only else self.every
        return {name: source.get(name, [])[:k] for name in groups}


SOURCES = {"hanafi": {"madhhab": "hanafi"}, "maliki": {"madhhab": "maliki"}}


def test_a_source_with_nothing_flagged_is_searched_again_over_every_passage():
    flagged = FlaggedOnly({"hanafi": [passage("h1")]}, {"hanafi": [passage("h9")], "maliki": [passage("m1", "maliki")]})
    merged = FastSearch(flagged, k=4, per_book=4, total=12, dalil_only=True).find("س", SOURCES, None)
    assert [p.id for p in merged] == ["h1", "m1"]  # the flagged Hanafi passage is kept, only Maliki is searched again
    assert flagged.calls == [(SOURCES, True), ({"maliki": SOURCES["maliki"]}, False)]


def test_no_second_search_when_every_source_has_flagged_passages_or_the_filter_is_off():
    both = {"hanafi": [passage("h1")], "maliki": [passage("m1", "maliki")]}
    flagged = FlaggedOnly(both, {})
    FastSearch(flagged, dalil_only=True).find("س", SOURCES, None)
    assert len(flagged.calls) == 1
    flagged = FlaggedOnly({}, {})
    FastSearch(flagged, dalil_only=False).find("س", SOURCES, None)
    assert flagged.calls == [(SOURCES, False)]
