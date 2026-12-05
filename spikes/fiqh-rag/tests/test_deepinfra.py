"""DeepInfra's model strings and key: no network, and the key value never appears in a message."""

import pytest

from core import deepinfra
from core.deepinfra import BASE_URL, PREFIX, api_key, is_deepinfra, model_id

PLACEHOLDER_KEY = "test-placeholder-key-not-real"


def test_a_prefixed_string_is_deepinfra_and_any_other_is_not():
    assert is_deepinfra("deepinfra:deepseek-ai/DeepSeek-V4-Flash")
    assert PREFIX == "deepinfra:"
    assert not is_deepinfra("nvidia/nemotron-3.5-embed-1b")
    assert not is_deepinfra("nvidia/nemotron-3-ultra-550b-a55b")


def test_model_id_drops_the_prefix_and_any_format_suffix():
    assert model_id("deepinfra:deepseek-ai/DeepSeek-V4-Flash") == "deepseek-ai/DeepSeek-V4-Flash"
    assert model_id("deepinfra:nvidia/Nemotron-3.5-Embed-1B-BF16|plain") == "nvidia/Nemotron-3.5-Embed-1B-BF16"
    assert model_id("nvidia/nemotron-3.5-embed-1b") == "nvidia/nemotron-3.5-embed-1b"


def test_base_url_is_the_documented_openai_compatible_root():
    assert BASE_URL == "https://api.deepinfra.com/v1/openai"


def test_missing_key_is_a_clear_error_that_holds_no_value(monkeypatch):
    monkeypatch.delenv(deepinfra.KEY_VAR, raising=False)
    with pytest.raises(RuntimeError, match="DEEPINFRA_API_KEY is not set") as error:
        api_key()
    assert PLACEHOLDER_KEY not in str(error.value)


def test_blank_key_counts_as_missing(monkeypatch):
    monkeypatch.setenv(deepinfra.KEY_VAR, "   ")
    with pytest.raises(RuntimeError, match="not set"):
        api_key()


def test_key_is_read_from_the_environment_and_not_printed(monkeypatch, capsys):
    monkeypatch.setenv(deepinfra.KEY_VAR, PLACEHOLDER_KEY)
    assert api_key() == PLACEHOLDER_KEY
    assert capsys.readouterr().out == ""
