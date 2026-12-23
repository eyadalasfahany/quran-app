import pytest

from core.model_pricing import UnknownModelPrice, cost_usd

DEEPSEEK_0731 = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"
EMBED = "nvidia/Nemotron-3.5-Embed-1B-BF16"


def test_deepseek_one_million_input_tokens():
    assert cost_usd(DEEPSEEK_0731, 1_000_000, 0) == pytest.approx(0.06)


def test_deepseek_one_million_output_tokens():
    assert cost_usd(DEEPSEEK_0731, 0, 1_000_000) == pytest.approx(0.18)


def test_reasoning_tokens_billed_as_output():
    assert cost_usd(DEEPSEEK_0731, 0, 0, reasoning_tokens=1_000_000) == pytest.approx(0.18)


def test_embed_one_million_input_tokens_output_free():
    assert cost_usd(EMBED, 1_000_000, 0) == pytest.approx(0.015)
    assert cost_usd(EMBED, 1_000_000, 500_000) == pytest.approx(0.015)


def test_nvidia_embed_alias_id():
    assert cost_usd("nvidia/nemotron-3.5-embed-1b", 1_000_000, 0) == pytest.approx(0.015)


def test_lightning_host_id_from_config():
    assert cost_usd("nvidia/nemotron-3.5-lightning-30b-a3b", 1_000_000, 1_000_000) == pytest.approx(0.22)


def test_ultra_550b_host_id():
    assert cost_usd("nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B", 1_000_000, 1_000_000) == pytest.approx(2.70)


def test_unknown_model_raises():
    with pytest.raises(UnknownModelPrice):
        cost_usd("vendor/unknown-model-v9", 100, 100)
