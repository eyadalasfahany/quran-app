"""The per-model query and passage formats come from the model cards' table; the canonical string is what caches key on."""

import pytest

from core import embed_formats
from core.embed_formats import QWEN_QUERY, canonical, formats, split, strings

NEMOTRON = "nvidia/Nemotron-3.5-Embed-1B-BF16"


def test_nemotron_prefixed_is_the_default_and_plain_is_the_text_as_it_is():
    assert formats(f"deepinfra:{NEMOTRON}") == ("query: ", "passage: ")
    assert formats(f"deepinfra:{NEMOTRON}|plain") == ("", "")


def test_qwen_puts_the_instruction_on_the_query_side_only():
    for size in ("8B", "4B", "0.6B"):
        query, passage = formats(f"deepinfra:Qwen/Qwen3-Embedding-{size}")
        assert query == QWEN_QUERY and query.startswith("Instruct: ") and query.endswith("\nQuery: ")
        assert passage == ""


def test_bge_m3_takes_both_texts_as_they_are():
    assert formats("deepinfra:BAAI/bge-m3") == ("", "")


def test_the_default_format_is_filled_into_the_canonical_string():
    assert canonical(f"deepinfra:{NEMOTRON}") == f"deepinfra:{NEMOTRON}|prefixed"
    assert canonical(f"deepinfra:{NEMOTRON}|plain") == f"deepinfra:{NEMOTRON}|plain"


def test_a_bare_and_an_explicit_default_string_share_one_cache_identity():
    assert canonical(f"deepinfra:{NEMOTRON}") == canonical(f"deepinfra:{NEMOTRON}|prefixed")


def test_split_separates_id_and_format():
    assert split(f"deepinfra:{NEMOTRON}|plain") == (NEMOTRON, "plain")
    assert split(f"deepinfra:{NEMOTRON}") == (NEMOTRON, None)


def test_strings_lists_every_format_of_a_model_or_just_the_one_named():
    assert strings(f"deepinfra:{NEMOTRON}") == [f"deepinfra:{NEMOTRON}|prefixed", f"deepinfra:{NEMOTRON}|plain"]
    assert strings(f"deepinfra:{NEMOTRON}|plain") == [f"deepinfra:{NEMOTRON}|plain"]


def test_a_model_without_a_table_entry_is_refused_with_the_known_list():
    with pytest.raises(ValueError, match="no format table"):
        canonical("deepinfra:some/unknown-embedder")


def test_an_unknown_format_is_refused():
    with pytest.raises(ValueError, match="no format 'nope'"):
        canonical(f"deepinfra:{NEMOTRON}|nope")


def test_a_nvidia_string_is_not_a_deepinfra_embedding_model():
    with pytest.raises(ValueError, match="not a DeepInfra"):
        split("nvidia/nemotron-3.5-embed-1b")


def test_the_table_has_a_default_for_every_model():
    for name, table in embed_formats.FORMATS.items():
        assert table, name
        assert all(len(pair) == 2 for pair in table.values()), name


def test_embeddinggemma_uses_its_card_retrieval_prompts():
    assert canonical("deepinfra:google/embeddinggemma-300m") == "deepinfra:google/embeddinggemma-300m|prompted"
    assert formats("deepinfra:google/embeddinggemma-300m") == ("task: search result | query: ", "title: none | text: ")
