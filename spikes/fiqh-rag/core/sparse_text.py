"""Term weights for Qdrant's BM25 sparse vector: same tokens as KeywordIndex; IDF is Qdrant's.

Method (ADR 0107 "Keyword search"): the spike's `normalize_ar` + `bm25s.tokenize` (no stopwords) produce the terms;
each term's weight here is its count in the text. Qdrant applies IDF at query time (`modifier: idf`). Term ids are a
stable SHA-256 prefix, not Python's randomised `hash`, so a query and a passage hashed in different processes still
meet. Empty text yields no vector (Qdrant refuses an empty sparse vector).

Sources: Qdrant hybrid search (prefetch + RRF) https://qdrant.tech/documentation/search-tuning/hybrid-search/ ;
sparse named vectors with the IDF modifier https://qdrant.tech/documentation/concepts/vectors/#sparse-vectors
"""

import hashlib
from collections import Counter

from bm25s.tokenization import convert_tokenized_to_string_list
from qdrant_client import models as M

from core.keyword_index import _tokens

SPARSE = "bm25"  # the named sparse vector next to `dense` (core/qdrant_loader.VECTOR)


def token_id(token: str) -> int:
    """A stable uint32 for `token`. Collisions merge counts; they are not tuned per source."""
    return int.from_bytes(hashlib.sha256(token.encode("utf-8")).digest()[:4], "big")


def sparse_vector(text: str) -> M.SparseVector | None:
    """The BM25 document (or query) vector for `text`, or None when it tokenises to nothing."""
    tokens = convert_tokenized_to_string_list(_tokens([text]))[0]
    if not tokens:
        return None
    counts = Counter(token_id(t) for t in tokens)
    indices = sorted(counts)
    return M.SparseVector(indices=indices, values=[float(counts[i]) for i in indices])
