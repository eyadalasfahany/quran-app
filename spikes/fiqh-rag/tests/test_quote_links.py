"""QuoteLinks: plan §4.2 on placeholder text. Offsets are code points; a link lands in a quote only when it lies wholly
inside it; a quote found twice, or not found, gets none; a neighbour's links land at the right offset."""

from core.claim import Claim
from core.passage_links import PassageLinks
from core.quote_links import QuoteLinks
from core.section_neighbours import SectionNeighbours
from tests.link_fixtures import A, B, ayah, passage, store_with

WORDS = " ".join(A)
PREFIX = "كلام "
OWN = PREFIX + WORDS + " ختام"


def links_of(folder, *rows) -> QuoteLinks:
    return QuoteLinks(PassageLinks(store_with(folder, list(rows))))


def test_a_quote_that_holds_the_link_gets_it_at_its_own_offsets(tmp_path):
    p = passage("p-1", OWN)
    quotes = links_of(tmp_path, (p, [ayah(len(PREFIX), len(PREFIX) + len(WORDS))]))
    quote = OWN[3:]  # starts inside the prefix
    (link,) = quotes.for_quote(quote, OWN, [(p, 0, len(OWN))])
    assert (link["start"], link["end"]) == (len(PREFIX) - 3, len(PREFIX) - 3 + len(WORDS))
    assert quote[link["start"] : link["end"]] == WORDS


def test_a_link_cut_by_the_quotes_start_or_end_is_dropped(tmp_path):
    p = passage("p-1", OWN)
    quotes = links_of(tmp_path, (p, [ayah(len(PREFIX), len(PREFIX) + len(WORDS))]))
    cut_start = OWN[len(PREFIX) + 3 :]
    cut_end = OWN[: len(PREFIX) + len(WORDS) - 3]
    assert quotes.for_quote(cut_start, OWN, [(p, 0, len(OWN))]) == []
    assert quotes.for_quote(cut_end, OWN, [(p, 0, len(OWN))]) == []


def test_a_quote_found_twice_gets_no_links(tmp_path):
    text = WORDS + " فاصل " + WORDS
    p = passage("p-1", text)
    quotes = links_of(tmp_path, (p, [ayah(0, len(WORDS))]))
    assert quotes.for_quote(WORDS, text, [(p, 0, len(text))]) == []


def test_a_quote_not_found_in_its_text_gets_no_links(tmp_path):
    p = passage("p-1", OWN)
    quotes = links_of(tmp_path, (p, [ayah(0, 4)]))
    assert quotes.for_quote("نص غير موجود", OWN, [(p, 0, len(OWN))]) == []
    assert quotes.for_quote("", OWN, [(p, 0, len(OWN))]) == []


def test_a_widened_quote_takes_the_links_of_a_neighbour_at_its_offset(tmp_path):
    first = passage("p-1", "أول " + " ".join(B[:2]) + " ختام")
    second = passage("p-2", "بداية " + WORDS + " نهاية")
    joined = first.text + "\n" + second.text
    parts = [(first, 0, len(first.text)), (second, len(first.text) + 1, len(joined))]
    quotes = links_of(
        tmp_path,
        (first, []),
        (second, [ayah(len("بداية "), len("بداية ") + len(WORDS), "2:1")]),
    )
    quote = joined[len("أول ") :]  # from the first passage into the second
    (link,) = quotes.for_quote(quote, joined, parts)
    assert quote[link["start"] : link["end"]] == WORDS
    assert link["verse_key"] == "2:1"


def test_neighbour_links_come_from_its_own_passage_only_when_its_text_still_matches(tmp_path):
    first = passage("p-1", "أول " + " ".join(B[:2]) + " ختام")
    second = passage("p-2", "بداية " + WORDS + " نهاية")
    joined = first.text + "\n" + second.text
    parts = [(first, 0, len(first.text)), (second, len(first.text) + 1, len(joined))]
    quotes = links_of(tmp_path, (second, [ayah(len("بداية "), len("بداية ") + len(WORDS), "2:1")]))
    changed = passage("p-2", second.text + " تغيّر")  # the neighbour's text changed after the build
    quote = joined[len("أول ") :]
    assert quotes.for_quote(quote, joined, [parts[0], (changed, parts[1][1], parts[1][1] + len(changed.text))]) == []


def test_offsets_after_a_non_bmp_code_point_count_code_points(tmp_path):
    text = "𝒜𝒜 " + WORDS + " ختام"  # two characters outside the BMP before the words
    p = passage("p-1", text)
    quotes = links_of(tmp_path, (p, [ayah(3, 3 + len(WORDS))]))
    assert text[3 : 3 + len(WORDS)] == WORDS
    quote = text[1:]  # starts after the first non-BMP character
    (link,) = quotes.for_quote(quote, text, [(p, 0, len(text))])
    assert link["start"] == 2 and quote[link["start"] : link["end"]] == WORDS


def test_for_claim_uses_the_shown_joined_text_and_its_parts(tmp_path):
    p = passage("p-1", OWN)
    shown_text = OWN + " زيادة"
    shown = passage("p-1", shown_text)
    result = {
        "passages": [p],
        "shown": {"p-1": shown},
        "shown_parts": {"p-1": [(p, 0, len(OWN)), (passage("p-x", " زيادة"), len(OWN), len(shown_text))]},
    }
    quotes = links_of(tmp_path, (p, [ayah(len(PREFIX), len(PREFIX) + len(WORDS))]))
    claim = Claim(passage_id="p-1", quote=shown_text[3:])
    (link,) = quotes.for_claim(claim, result)
    assert shown_text[3:][link["start"] : link["end"]] == WORDS


def test_a_shown_passage_without_its_parts_gets_no_links(tmp_path):
    p = passage("p-1", OWN)
    result = {"passages": [p], "shown": {"p-1": p}}
    quotes = links_of(tmp_path, (p, [ayah(0, 4)]))
    assert quotes.for_claim(Claim(passage_id="p-1", quote=OWN), result) == []


def test_a_passage_not_in_the_result_gets_no_links(tmp_path):
    quotes = links_of(tmp_path, (passage("p-1", OWN), [ayah(0, 4)]))
    assert quotes.for_claim(Claim(passage_id="p-9", quote=OWN), {"passages": []}) == []


def test_no_store_gives_an_empty_list_for_every_quote_and_no_exception(tmp_path):
    p = passage("p-1", OWN)
    quotes = QuoteLinks(PassageLinks(tmp_path / "missing.sqlite"))
    assert quotes.for_claim(Claim(passage_id="p-1", quote=OWN), {"passages": [p]}) == []


def test_the_neighbours_of_a_real_section_join_give_the_right_parts(tmp_path):
    first = passage("p-1", "أول " + " ".join(B[:2]) + " ختام")
    second = passage("p-2", "بداية " + WORDS + " نهاية")
    first.section_id, second.section_id = "s@1", "s@1"
    first.next_id, first.gap_after = "p-2", " "
    second.gap_after = ""
    joined, parts = SectionNeighbours([first, second]).joined(first)
    quotes = links_of(tmp_path, (second, [ayah(len("بداية "), len("بداية ") + len(WORDS))]))
    start = joined.text.index("بداية")
    quote = joined.text[start:]
    (link,) = quotes.for_quote(quote, joined.text, parts)
    assert quote[link["start"] : link["end"]] == WORDS
