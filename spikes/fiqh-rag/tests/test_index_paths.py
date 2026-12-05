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


def test_another_embedding_model_gets_its_own_vector_folders_and_shares_the_rest(monkeypatch):
    from core import config

    model = "deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16|plain"
    monkeypatch.setattr(config, "ACTIVE_EMBED_MODEL", model)
    slug = config.embed_slug(model)
    passages, keyword, vector = index_paths()
    assert (passages, keyword) == (PASSAGES_FILE, KEYWORD_PATH)  # the passages and BM25 do not depend on the embedder
    assert vector == VECTOR_PATH.with_name(f"vectors.{slug}")
    library_passages, library_keyword, library_vector = index_paths(library=True)
    assert (library_passages, library_keyword) == (LIBRARY_PASSAGES_FILE, LIBRARY_KEYWORD_PATH)
    assert library_vector == LIBRARY_VECTOR_PATH.with_name(f"vectors.{slug}")
    assert vector != VECTOR_PATH and library_vector != LIBRARY_VECTOR_PATH


def test_the_nvidia_default_keeps_the_vector_folders_it_always_had(monkeypatch):
    from core import config

    monkeypatch.setattr(config, "ACTIVE_EMBED_MODEL", config.EMBED_MODEL)
    assert index_paths() == (PASSAGES_FILE, KEYWORD_PATH, VECTOR_PATH)
    assert index_paths(library=True) == (LIBRARY_PASSAGES_FILE, LIBRARY_KEYWORD_PATH, LIBRARY_VECTOR_PATH)


def test_two_model_strings_never_share_a_folder_even_when_their_readable_parts_match():
    from core.config import embed_slug

    assert embed_slug("a/b") != embed_slug("a-b")
    assert embed_slug("deepinfra:x|plain") != embed_slug("deepinfra:x|prefixed")
    assert "/" not in embed_slug("deepinfra:nvidia/Nemotron|plain") and ":" not in embed_slug("deepinfra:x|plain")
