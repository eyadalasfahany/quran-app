"""Fast mode's one search (ADR 0114, decision 4): every selected source at once, only flagged passages (a sign of evidence)
when DALIL_REQUIRED, otherwise every passage (evidence first is done by the rank step, developer 15 Dec 2026).

One embedding and one scoring (`search_groups`), each selected source ranked inside itself, then one list: taken in
rank order across the sources (first of each, then second of each, ...), at most FAST_PER_BOOK from one book or one
mufti, FAST_PASSAGES in all. The window ranker then orders them by closeness to the question. Taking every source's
best first keeps one large madhhab from filling the list before the ranker sees the others.

With `dalil_only`, a source whose flagged passages give nothing is searched once more over every passage (developer,
21 Dec 2026): a source with no flagged passage on the question then still shows its closest texts, as with
`dalil_only` off, instead of nothing.
"""

from core.config import DALIL_REQUIRED, FAST_K, FAST_PASSAGES, FAST_PER_BOOK
from core.passage import Passage
from core.source_selection import SourceSelection


class FastSearch:
    def __init__(
        self,
        search,
        k: int = FAST_K,
        per_book: int = FAST_PER_BOOK,
        total: int = FAST_PASSAGES,
        dalil_only: bool = DALIL_REQUIRED,  # True: only flagged passages (the 7 Dec rule); False: every passage
    ):
        self.search, self.k, self.per_book, self.total = search, k, per_book, total
        self.dalil_only = dalil_only

    def find(self, query: str, groups: dict[str, dict[str, str]], exclude: SourceSelection | None) -> list[Passage]:
        extra = {} if exclude is None else {"exclude": exclude}
        found = self.search.search_groups(query, self.k, groups, dalil_only=self.dalil_only, **extra)
        empty = {name: labels for name, labels in groups.items() if not found.get(name)}
        if self.dalil_only and empty:  # nothing flagged for these sources: their closest texts over every passage
            found.update(self.search.search_groups(query, self.k, empty, dalil_only=False, **extra))
        merged: list[Passage] = []
        seen: set[str] = set()
        per_source: dict[str, int] = {}
        for rank in range(self.k):
            for name in groups:
                ranked = found.get(name, [])
                if rank >= len(ranked) or len(merged) >= self.total:
                    continue
                passage = ranked[rank]
                source = passage.book or passage.author  # a fatwa has no book: its mufti is the source
                if passage.id in seen or per_source.get(source, 0) >= self.per_book:
                    continue
                seen.add(passage.id)
                per_source[source] = per_source.get(source, 0) + 1
                merged.append(passage)
        return merged
