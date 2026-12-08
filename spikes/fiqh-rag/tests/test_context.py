"""Context by code: a kept quote is shown with its neighbouring sentences, as an exact slice of whole sentences
that still passes the quote check; it is clipped at the passage's ends; touching quotes share one block; and a
quote is never lost."""

from core.chunker import Chunker
from core.claim import Claim
from core.context import with_context
from core.passage import Passage
from core.quote_check import quote_problem
from core.section import Section
from core.section_neighbours import SectionNeighbours
from core.sentences import sentence_units

TEXT = (
    "فصل في الجلد. قلت: أرأيت الجلد يقع في الماء؟ قال: لا بأس به. "
    "قلت: فالمجنون أعليه الغسل إذا أفاق؟ قال: لا، ولكن عليه الوضوء. قال: وكان مالك يأمر بذلك. "
    "باب آخر في السفر. وفيه مسائل كثيرة. منها القصر. ومنها الجمع."
)
P = Passage(
    id="mudawwana-1.121-1", source_type="book", madhhab="maliki", source="OpenITI", book="المدونة",
    author="سحنون", chapter="كتاب الوضوء", title="", text=TEXT, raw_file="m.txt", volume=1, page_start=121, page_end=121,
)  # fmt: skip
ANSWER = "قال: لا، ولكن عليه الوضوء."  # a reply whose question is the sentence before it


def state(*quotes):
    return {
        "question": "س",
        "branch": "maliki",
        "passages": [P],
        "kept": [Claim(passage_id=P.id, quote=q) for q in quotes],
    }


def test_one_neighbour_each_side_is_an_exact_slice_that_passes_the_quote_check():
    (wide,), _ = with_context(state(ANSWER), 1)
    assert wide.quote == "قلت: فالمجنون أعليه الغسل إذا أفاق؟ قال: لا، ولكن عليه الوضوء. قال: وكان مالك يأمر بذلك."
    assert wide.quote in TEXT and quote_problem(wide, [P], {"madhhab": "maliki"}) is None


def test_context_is_clipped_at_the_passage_ends():
    (first,), _ = with_context(state("فصل في الجلد."), 2)
    (last,), _ = with_context(state("ومنها الجمع."), 2)
    assert first.quote.startswith("فصل في الجلد.") and first.quote.endswith("قال: لا بأس به.")
    assert last.quote == "وفيه مسائل كثيرة. منها القصر. ومنها الجمع."


def test_touching_quotes_become_one_block_and_zero_keeps_the_quote_as_it_is():
    assert len(with_context(state(ANSWER, "قال: وكان مالك يأمر بذلك."), 1)[0]) == 1
    assert [c.quote for c in with_context(state(ANSWER), 0)[0]] == [ANSWER]


def test_a_quote_that_cannot_be_placed_is_kept_unchanged():
    odd = "قال:  لا، ولكن عليه الوضوء."  # differs from the passage in whitespace only
    assert [c.quote for c in with_context(state(odd), 2)[0]] == [odd]


def test_a_neighbour_longer_than_the_cap_is_not_added():
    (capped,), _ = with_context(state(ANSWER), 1, max_chars=10)  # both neighbours are longer than 10 characters
    assert capped.quote == ANSWER
    (wide,), _ = with_context(state(ANSWER), 1, max_chars=200)
    assert wide.quote.startswith("قلت: فالمجنون") and wide.quote.endswith("قال: وكان مالك يأمر بذلك.")


SENTENCE = "جملة رقم {} تنتهي هنا."
LONG = "".join(SENTENCE.format(i) + ("\n" if i % 4 == 3 else " ") for i in range(40)).rstrip() + "\n"


def chunked() -> list[Passage]:
    """Three printed pages: passage one starts on page 30 and runs onto page 31; everything after it is on page 32.
    The page anchors come from a first chunking, since page starts are offsets into the section text."""

    def section(pages):
        return Section(
            key="a", source_type="book", madhhab="maliki", source="OpenITI", book="المدونة", author="سحنون",
            chapter="كتاب الوضوء", text=LONG, raw_file="m.txt", url="u", raw_start=0, page_chars=100, pages=pages,
        )  # fmt: skip

    first = Chunker().passages(section([]))
    end = first[0].offset + len(first[0].text)
    return Chunker().passages(section([(end // 2, 1, 30), (end, 1, 31), (10**6, 1, 32)]))


def kept_in(passages: list[Passage], p: Passage, quote: str) -> dict:
    return {"question": "س", "branch": "maliki", "passages": passages, "kept": [Claim(passage_id=p.id, quote=quote)]}


def units_of(p: Passage) -> list[tuple[int, int, bool]]:
    return sentence_units(p.text, p.colon_ends, p.statement_mark, p.breaks)


def test_a_quote_at_the_end_of_a_passage_takes_its_next_sentence_from_the_next_passage():
    ps = chunked()
    p0, p1 = ps[0], ps[1]
    last = units_of(p0)[-1]
    quote = p0.text[last[0] : last[1]]
    (wide,), shown = with_context(kept_in(ps, p0, quote), 1, SectionNeighbours(ps))
    first_next = units_of(p1)[0]
    # one sentence before the quote, the quote, its gap, and the first sentence of the next passage
    assert wide.quote == p0.text[units_of(p0)[-2][0] :] + p0.gap_after + p1.text[: first_next[1]]
    assert quote_problem(wide, [shown[p0.id]], {"madhhab": "maliki"}) is None
    assert shown[p0.id].text == SectionNeighbours(ps).joined(p0)[0].text
    assert (shown[p0.id].page_start, shown[p0.id].page_end) == (p0.page_start, p1.page_end)
    assert p1.page_end != p0.page_end  # the widened citation really runs onto the next passage's page


def test_a_quote_in_the_middle_of_a_passage_keeps_that_passages_own_pages():
    ps = chunked()
    p0 = ps[0]
    units = units_of(p0)
    assert len(units) >= 3
    k = len(units) // 2
    quote = p0.text[units[k][0] : units[k][1]]
    (wide,), shown = with_context(kept_in(ps, p0, quote), 1, SectionNeighbours(ps))
    assert wide.quote in LONG and quote_problem(wide, [shown[p0.id]], {"madhhab": "maliki"}) is None
    assert (shown[p0.id].page_start, shown[p0.id].page_end) == (p0.page_start, p0.page_end)


def test_the_cap_applies_to_neighbours_in_the_joined_text():
    ps = chunked()
    p0 = ps[0]
    last = units_of(p0)[-1]
    quote = p0.text[last[0] : last[1]]
    (wide,), _ = with_context(kept_in(ps, p0, quote), 1, SectionNeighbours(ps), max_chars=10)
    assert wide.quote == quote  # every neighbouring sentence is longer than 10 characters, so none is added


def test_with_context_parts_gives_the_joined_parts_of_each_shown_passage_and_with_context_is_unchanged():
    from core.context import with_context_parts

    ps = chunked()
    p0 = ps[0]
    last = units_of(p0)[-1]
    quote = p0.text[last[0] : last[1]]
    neighbours = SectionNeighbours(ps)
    wide, shown, parts = with_context_parts(kept_in(ps, p0, quote), 1, neighbours)
    plain_wide, plain_shown = with_context(kept_in(ps, p0, quote), 1, neighbours)
    assert [c.quote for c in wide] == [c.quote for c in plain_wide]
    assert shown.keys() == plain_shown.keys() == {p0.id}
    (joined, joined_parts) = neighbours.joined(p0)[0], neighbours.joined(p0)[1]
    assert parts[p0.id] == joined_parts
    assert [q.id for q, _, _ in parts[p0.id]] == [p0.id, ps[1].id]
    assert all(joined.text[s:e] == q.text for q, s, e in parts[p0.id])
