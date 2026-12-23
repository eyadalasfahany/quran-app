"""BM25 sparse vectors use the same tokens as KeywordIndex and a stable id, so a query hashed twice still matches."""

from bm25s.tokenization import convert_tokenized_to_string_list

from core.keyword_index import KeywordIndex, _tokens
from core.sparse_text import sparse_vector, token_id

TEXT = "نَصٌّ تَجْرِيبِيٌّ — لَيْسَ حُكْمًا"


def test_token_id_is_stable_and_not_python_hash():
    assert token_id("وضوء") == token_id("وضوء")
    assert token_id("وضوء") != token_id("صلاة")
    assert 0 <= token_id("وضوء") <= 2**32 - 1


def test_sparse_vector_counts_the_same_tokens_as_the_keyword_index():
    tokens = convert_tokenized_to_string_list(_tokens([TEXT]))[0]
    vector = sparse_vector(TEXT)
    assert vector is not None
    assert len(vector.indices) == len({token_id(t) for t in tokens})
    assert sum(vector.values) == len(tokens)
    assert vector.indices == sorted(vector.indices)


def test_empty_and_tashkeel_only_yield_no_vector():
    assert sparse_vector("") is None
    assert sparse_vector("ًٌٍَُِّْ") is None


def test_keyword_index_and_sparse_vector_see_the_same_normalised_terms():
    keyword = KeywordIndex()
    keyword.build([TEXT, "صلاة الفجر"])
    query_tokens = convert_tokenized_to_string_list(_tokens(["نص تجريبي"]))[0]
    assert query_tokens  # the tashkeel-stripped form of TEXT's first words
    vector = sparse_vector(TEXT)
    assert token_id(query_tokens[0]) in vector.indices
