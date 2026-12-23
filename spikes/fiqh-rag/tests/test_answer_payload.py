"""AnswerPayload: the FiqhAnswer shape from the final state; numbering, statuses, summary states, exact quote text."""

import dataclasses
import json

from core.answer_payload import AnswerPayload
from core.branches import BRANCHES
from core.numbered_quotes import numbered_quotes
from tests.fake_graph import PLACEHOLDER, branch, claim, passage, sample_state, summary


def build(state: dict) -> dict:
    return AnswerPayload.from_state("سؤال تجريبي", state, elapsed=12.345, requests=7)


def section(payload: dict, name: str) -> dict:
    return next(s for s in payload["sections"] if s["branch"] == name)


def test_top_level_fields_and_five_sections_in_order():
    payload = build(sample_state())
    assert set(payload) == {
        "question",
        "summary",
        "summary_dropped",
        "sections",
        "elapsed_seconds",
        "api_requests",
        "summary_pending",
        "focus_pending",
        "offers",
        "pending_sections",
    }
    assert payload["question"] == "سؤال تجريبي"
    assert payload["elapsed_seconds"] == 12.3
    assert payload["api_requests"] == 7
    assert [s["branch"] for s in payload["sections"]] == list(BRANCHES)


def test_kept_quotes_make_the_section_answered():
    hanafi = section(build(sample_state()), "hanafi")
    assert hanafi["status"] == "answered"
    assert [q["passage_id"] for q in hanafi["quotes"]] == ["h-1", "h-2"]
    assert hanafi["counts"] == {"dropped": 1, "rejected": 0}
    assert hanafi["error"] is None


def test_fallback_only_makes_the_section_nearest_with_pointers_and_no_quotes():
    maliki = section(build(sample_state()), "maliki")
    assert maliki["status"] == "nearest"
    assert maliki["quotes"] == []
    assert maliki["nearest"] == ["كتاب تجريبي 2/30 [m-1]"]


def test_nothing_found_makes_the_section_none():
    hanbali = section(build(sample_state()), "hanbali")
    assert hanbali == {
        "branch": "hanbali",
        "status": "none",
        "quotes": [],
        "nearest": [],
        "nearest_passages": [],
        "error": None,
        "counts": {"dropped": 0, "rejected": 0},
    }


def test_branch_error_and_rejected_count_are_reported_as_dev_notes():
    shafii = section(build(sample_state()), "shafii")
    assert shafii["status"] == "none"
    assert shafii["error"] == "model refused"
    assert shafii["counts"]["rejected"] == 1


def test_numbers_equal_numbered_quotes_for_the_whole_answer():
    state = sample_state()
    expected = [(n, b, c.passage_id) for n, b, c in numbered_quotes(state["branches"])]
    payload = build(state)
    got = [(q["number"], s["branch"], q["passage_id"]) for s in payload["sections"] for q in s["quotes"]]
    assert got == expected
    assert [q["number"] for s in payload["sections"] for q in s["quotes"]] == [1, 2, 3]


def test_quote_text_is_byte_identical_to_the_claim_through_json():
    state = sample_state()
    payload = json.loads(json.dumps(build(state), ensure_ascii=False))
    sent = [q["quote"] for s in payload["sections"] for q in s["quotes"]]
    original = [c.quote for _, _, c in numbered_quotes(state["branches"])]
    assert [q.encode("utf-8") for q in sent] == [q.encode("utf-8") for q in original]
    assert sent[0] == PLACEHOLDER


def test_quote_carries_its_citation_fields_from_the_passage():
    hanafi = section(build(sample_state()), "hanafi")
    q = hanafi["quotes"][0]
    assert q["citation"] == "كتاب تجريبي 2/30"
    assert (q["book"], q["author"], q["volume"], q["page_start"], q["page_end"]) == (
        "كتاب تجريبي",
        "مؤلف تجريبي",
        2,
        30,
        31,
    )
    assert q["url"] == ""


def test_fatwa_quote_cites_its_source_and_title_with_a_url():
    fatwas = section(build(sample_state()), "fatwas")
    q = fatwas["quotes"][0]
    assert q["citation"] == "IslamHouse: عنوان تجريبي"
    assert q["book"] == ""
    assert q["volume"] is None
    assert q["url"] == "https://example.invalid/fatwa"


def test_summary_present_is_shaped_and_not_dropped():
    state = sample_state(summary=summary(("جملة تجريبية.", [1, 2])))
    payload = build(state)
    assert payload["summary"] == {"sentences": [{"text": "جملة تجريبية.", "cites": [1, 2]}]}
    assert payload["summary_dropped"] is False


def test_summary_absent_is_null_and_not_dropped():
    payload = build(sample_state())
    assert payload["summary"] is None
    assert payload["summary_dropped"] is False


def test_summary_dropped_is_null_with_the_flag_set():
    state = sample_state(summary_error="summary not written: TimeoutError")
    payload = build(state)
    assert payload["summary"] is None
    assert payload["summary_dropped"] is True


def test_missing_branches_are_empty_sections_not_errors():
    payload = AnswerPayload.from_state("سؤال تجريبي", {"question": "x", "branches": {}}, 1.0, 0)
    assert [s["status"] for s in payload["sections"]] == ["none"] * 5


def test_numbering_helper_uses_the_branch_order_of_numbered_quotes():
    # the payload relies on numbered_quotes walking BRANCHES in order; a quote in a later branch gets a later number
    state = {
        "branches": {
            "fatwas": branch(kept=[claim("f-1")], passages=[passage("f-1", fatwa=True)]),
            "hanafi": branch(kept=[claim("h-1")], passages=[passage("h-1")]),
        }
    }
    payload = AnswerPayload.from_state("سؤال تجريبي", state, 0.0, 0)
    assert [q["number"] for s in payload["sections"] for q in s["quotes"]] == [1, 2]


def test_a_widened_quote_is_cited_from_the_shown_passage_with_the_pages_it_covers():
    p = passage("h-1")
    shown = dataclasses.replace(p, volume_end=2, page_end=32)  # the joined passage: its quote runs onto page 32
    state = {
        "question": "x",
        "branches": {"hanafi": {**branch(kept=[claim("h-1")], passages=[p]), "shown": {"h-1": shown}}},
    }
    q = section(build(state), "hanafi")["quotes"][0]
    assert (q["citation"], q["page_start"], q["page_end"]) == ("كتاب تجريبي 2/30–32", 30, 32)


def build_pending(state: dict) -> dict:
    return AnswerPayload.from_state("سؤال تجريبي", state, elapsed=12.345, requests=7, summary_pending=True)


def test_summary_pending_is_false_by_default_when_the_summary_is_shown():
    assert build(sample_state(summary=summary(("جملة تجريبية.", [1]))))["summary_pending"] is False


def test_summary_pending_is_false_by_default_when_the_summary_is_dropped():
    assert build(sample_state(summary_error="summary not written: TimeoutError"))["summary_pending"] is False


def test_summary_pending_is_false_by_default_when_there_is_no_summary():
    assert build(sample_state())["summary_pending"] is False


def test_pending_ignores_a_summary_in_the_state():
    state = sample_state(summary=summary(("جملة تجريبية.", [1, 2])))
    payload = build_pending(state)
    assert payload["summary"] is None
    assert payload["summary_dropped"] is False
    assert payload["summary_pending"] is True


def test_pending_ignores_a_summary_error_in_the_state():
    payload = build_pending(sample_state(summary_error="summary not written: TimeoutError"))
    assert payload["summary_dropped"] is False
    assert payload["summary"] is None
    assert payload["summary_pending"] is True


def test_pending_and_done_payloads_share_identical_quote_and_section_objects():
    state = sample_state(summary=summary(("جملة تجريبية.", [1])))
    pending = build_pending(state)
    done = build(state)
    assert pending["sections"] == done["sections"]
    assert [q["quote"] for s in pending["sections"] for q in s["quotes"]] == [
        q["quote"] for s in done["sections"] for q in s["quotes"]
    ]
    assert next(q["quote"] for s in pending["sections"] for q in s["quotes"]) == PLACEHOLDER


def focus_state(focus=None, **extra) -> dict:
    """sample_state with a focus from the focus step (ADR 0110), when given."""
    state = sample_state(**extra)
    if focus is not None:
        state["focus"] = focus
    return state


def test_each_quote_carries_its_focus_by_branch_and_kept_index():
    payload = build(focus_state({"hanafi": [{"start": 2, "end": 9}, None]}))
    hanafi = section(payload, "hanafi")
    assert [q["focus"] for q in hanafi["quotes"]] == [{"start": 2, "end": 9}, None]


def test_a_fatwa_quote_takes_the_fatwas_focus_list():
    payload = build(focus_state({"fatwas": [{"start": 0, "end": 4}]}))
    assert section(payload, "fatwas")["quotes"][0]["focus"] == {"start": 0, "end": 4}


def test_a_quote_with_no_focus_entry_has_none():
    payload = build(sample_state())
    assert all(q["focus"] is None for s in payload["sections"] for q in s["quotes"])


def test_focus_pending_is_false_in_the_final_answer_without_a_focus_step():
    assert build(sample_state())["focus_pending"] is False


def test_focus_pending_follows_the_summary_when_no_focus_is_given_pending():
    payload = AnswerPayload.from_state("سؤال تجريبي", sample_state(), 0.0, 0, summary_pending=True)
    assert payload["focus_pending"] is True


def test_focus_pending_is_true_while_a_focus_is_expected_and_not_yet_in_the_state():
    payload = AnswerPayload.from_state("سؤال تجريبي", sample_state(), 0.0, 0, summary_pending=False, focus_pending=True)
    assert payload["focus_pending"] is True
    assert all(q["focus"] is None for s in payload["sections"] for q in s["quotes"])


def test_a_focus_in_the_state_is_used_even_when_pending_and_then_not_pending():
    state = focus_state({"hanafi": [{"start": 1, "end": 3}, None]})
    payload = AnswerPayload.from_state("سؤال تجريبي", state, 0.0, 0, summary_pending=True, focus_pending=True)
    assert section(payload, "hanafi")["quotes"][0]["focus"] == {"start": 1, "end": 3}
    assert payload["focus_pending"] is False


def test_nearest_passages_carry_the_exact_stored_text_for_the_reader():
    from core.branch_graph import BranchGraph
    from tests.fake_graph import passage

    found = [passage("m-1"), passage("m-2")]
    out = BranchGraph.fallback(None, {"passages": found})
    state = sample_state()
    state["branches"]["maliki"] = {**state["branches"]["maliki"], **out}
    maliki = section(build(state), "maliki")
    assert [p["passage_id"] for p in maliki["nearest_passages"]] == ["m-1", "m-2"]
    assert [p["text"] for p in maliki["nearest_passages"]] == [p.text for p in found]  # byte for byte
    assert maliki["quotes"] == []


class StubLinks:
    """Stands in for core/quote_links.py: one fixed link per quote, and the calls it was given."""

    def __init__(self, links):
        self.links = links
        self.calls = []

    def for_claim(self, claim, result):
        self.calls.append((claim.passage_id, claim.quote))
        return self.links


def test_links_are_an_empty_list_on_every_quote_when_quote_links_is_off():
    payload = build(sample_state())
    assert all(q["links"] == [] for s in payload["sections"] for q in s["quotes"])


def test_each_quote_carries_the_links_its_quote_gets_and_is_asked_once_per_quote():
    stub = StubLinks([{"kind": "ayah", "start": 0, "end": 4, "verse_key": "1:1"}])
    payload = AnswerPayload.from_state("سؤال تجريبي", sample_state(), 0.0, 0, quote_links=stub)
    assert all(q["links"] == stub.links for s in payload["sections"] for q in s["quotes"])
    assert len(stub.calls) == 3  # two hanafi quotes and one fatwa


def test_a_real_store_gives_the_quote_its_link_and_the_quote_text_is_unchanged(tmp_path):
    from core.passage_links import PassageLinks
    from core.quote_links import QuoteLinks
    from tests.fake_graph import PLACEHOLDER
    from tests.link_fixtures import ayah, passage, store_with

    path = store_with(tmp_path, [(passage("h-1", PLACEHOLDER), [ayah(0, len(PLACEHOLDER), "1:1")])])
    payload = AnswerPayload.from_state(
        "سؤال تجريبي", sample_state(), 0.0, 0, quote_links=QuoteLinks(PassageLinks(path))
    )
    hanafi = section(payload, "hanafi")
    first, second = hanafi["quotes"]
    assert first["quote"] == PLACEHOLDER
    assert first["links"] == [{"kind": "ayah", "start": 0, "end": len(PLACEHOLDER), "verse_key": "1:1"}]
    assert second["links"] == []  # its passage h-2 has no row in the store


def test_a_narrowed_answer_lists_only_the_sections_searched_and_names_them():
    state = {**sample_state(), "sections": ["hanbali"]}
    state["branches"] = {"hanbali": sample_state()["branches"]["hanbali"]}
    payload = build(state)
    assert payload["narrowed_to"] == ["hanbali"]
    assert [s["branch"] for s in payload["sections"]] == ["hanbali"]


def test_an_answer_that_is_not_narrowed_has_no_narrowed_to():
    assert "narrowed_to" not in build(sample_state())


def test_an_answer_from_a_filtered_selection_says_so_and_lists_only_its_sections():
    from core.source_selection import SourceSelection

    state = {**sample_state(), "sources": SourceSelection(branches=("hanbali",))}
    state["branches"] = {"hanbali": sample_state()["branches"]["hanbali"]}
    payload = build(state)
    assert payload["filtered"] is True
    assert [s["branch"] for s in payload["sections"]] == ["hanbali"]
    assert "narrowed_to" not in payload


def test_left_out_books_alone_also_mark_the_answer_filtered():
    from core.source_selection import SourceSelection

    assert build({**sample_state(), "sources": SourceSelection(excluded_books=frozenset({"كتاب"}))})["filtered"] is True


def test_an_answer_searched_everywhere_is_not_filtered():
    from core.source_selection import SourceSelection

    assert "filtered" not in build(sample_state())
    everything = {**sample_state(), "sources": SourceSelection(branches=("hanafi",)), "all_sections": True}
    assert "filtered" not in build(everything)


def test_pending_sections_are_left_out_of_the_sections_and_listed_in_order():
    payload = AnswerPayload.from_state(
        "سؤال تجريبي", sample_state(), 1.0, 1, summary_pending=True, pending_sections=["hanbali", "fatwas"]
    )
    assert [s["branch"] for s in payload["sections"]] == ["hanafi", "maliki", "shafii"]
    assert payload["pending_sections"] == ["hanbali", "fatwas"]
