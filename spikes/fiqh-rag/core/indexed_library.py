"""The library search over exactly the rows its local index was built from.

The local BM25 and vector indexes are built once (build_index.py --library); passages appended to the library file
later (e.g. the Shamela rows, 15 Dec 2026, loaded straight into Railway's Qdrant) are not in them. Pairing the whole
file with an older index would score the wrong rows, so this opens the first `num_docs` rows only, the rows the BM25
index counts, and says how many were left out."""

import json
from itertools import islice

from core.config import index_paths
from core.hybrid_search import HybridSearch
from core.keyword_index import KeywordIndex
from core.passage import Passage
from core.vector_index import VectorIndex


def open_indexed_library() -> tuple[HybridSearch, int]:
    """(the search over the indexed rows, how many rows of the file are beyond the index)."""
    passages_file, keyword_path, vector_path = index_paths(True)
    keyword = KeywordIndex(keyword_path).load()
    indexed = int(keyword.bm25.scores["num_docs"])
    with passages_file.open(encoding="utf-8") as f:
        passages = [Passage(**json.loads(line)) for line in islice(f, indexed)]
        beyond = sum(1 for _ in f)
    return HybridSearch(passages, keyword, VectorIndex(vector_path)), beyond
