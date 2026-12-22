"""The search with multi-query (RAG-Fusion, core/query_expander.py): `search_groups` given the question searches the
question and its phrasings in the books' words together, fused with RRF by the search itself. Used for the one shared
search of each mode (detailed and fast); a branch's own retry search is the plain search. Everything else is the
wrapped search's own. A question's phrasings are asked for once per run (fast mode may search twice)."""


class MultiQuerySearch:
    def __init__(self, search, expander):
        self.search, self.expander = search, expander
        self._last: tuple[str, list[str]] | None = None

    def queries(self, question: str) -> list[str]:
        if self._last is None or self._last[0] != question:
            self._last = (question, self.expander.queries(question))
        return self._last[1]

    def search_groups(self, query, k, groups, **options):
        queries = self.queries(query) if isinstance(query, str) else query
        return self.search.search_groups(queries, k, groups, **options)

    def __getattr__(self, name):
        return getattr(self.search, name)
