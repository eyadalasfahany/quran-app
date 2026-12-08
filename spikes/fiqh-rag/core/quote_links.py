"""Maps a passage's links into a shown quote (plan §4.2), by code points, at answer time. No model, no network.

A quote is located in the text it is shown from (the joined passage for a widened quote, else the passage). A quote that
is not found, or occurs twice in that text, gets no links. Links come from the passage and from its section neighbours
(the parts of the joined text, shifted by their offset). A link is kept only when it lies wholly inside the quote, and
is re-based to the quote's offsets: a link cut by the quote's edge is dropped."""

from core.claim import Claim
from core.passage import Passage
from core.passage_links import PassageLinks


class QuoteLinks:
    def __init__(self, store: PassageLinks) -> None:
        self.store = store

    def for_claim(self, claim: Claim, result: dict) -> list[dict]:
        """The links of one kept quote of a branch result (`passages`, `shown`, `shown_parts`): [] when none."""
        passage_id = claim.passage_id
        shown, parts = result.get("shown", {}), result.get("shown_parts", {})
        if passage_id in shown:
            if passage_id not in parts:
                return []
            return self.for_quote(claim.quote, shown[passage_id].text, parts[passage_id])
        own = next((p for p in result.get("passages", []) if p.id == passage_id), None)
        if own is None:
            return []
        return self.for_quote(claim.quote, own.text, [(own, 0, len(own.text))])

    def for_quote(self, quote: str, text: str, parts: list[tuple[Passage, int, int]]) -> list[dict]:
        """`parts` are (passage, start, end) offsets in `text`, as core/section_neighbours.py gives them."""
        if not quote:
            return []
        at = text.find(quote)
        if at < 0 or text.find(quote, at + 1) >= 0:
            return []  # not found, or found twice: the links of the occurrence cannot be told apart
        end = at + len(quote)
        found: list[dict] = []
        for passage, start, stop in parts:
            if stop <= at or start >= end:
                continue  # no word of this part lies in the quote
            for link in self.store.links_for(passage):
                low, high = start + link["start"], start + link["end"]
                if at <= low and high <= end:
                    found.append({**link, "start": low - at, "end": high - at})
        return sorted(found, key=lambda link: link["start"])
