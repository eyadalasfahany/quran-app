"""Building and searching read the same build: the spike's by default, the library batch's with `library`."""

from core import hybrid_search
from core.config import (
    KEYWORD_PATH,
    LIBRARY_KEYWORD_PATH,
    LIBRARY_PASSAGES_FILE,
    LIBRARY_VECTOR_PATH,
    PASSAGES_FILE,
    VECTOR_PATH,
    index_paths,
)


def test_default_is_the_spike_index():
    assert index_paths() == (PASSAGES_FILE, KEYWORD_PATH, VECTOR_PATH)


def test_library_is_its_own_folder_apart_from_the_spike():
    library = index_paths(library=True)
    assert library == (LIBRARY_PASSAGES_FILE, LIBRARY_KEYWORD_PATH, LIBRARY_VECTOR_PATH)
    assert not set(library) & set(index_paths())


def test_search_opens_the_paths_it_is_asked_for(monkeypatch):
    opened = {}

    class Keyword:
        def __init__(self, path):
            opened["keyword"] = path

        def load(self):
            return self

    monkeypatch.setattr(hybrid_search.Passage, "read_jsonl", lambda path: opened.setdefault("passages", path) and [])
    monkeypatch.setattr(hybrid_search, "KeywordIndex", Keyword)
    monkeypatch.setattr(hybrid_search, "VectorIndex", lambda path: opened.setdefault("vector", path))
    for library in (False, True):
        opened.clear()
        hybrid_search.HybridSearch.open(library)
        assert (opened["passages"], opened["keyword"], opened["vector"]) == index_paths(library)
