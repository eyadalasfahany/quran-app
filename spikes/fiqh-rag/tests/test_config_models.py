"""The summary model is not the grader's model: the grader moved to DeepSeek (5 Dec 2026), the summary stays on the 550B."""

from core.config import GRADER_MODEL, SUMMARY_MODEL


def test_summary_model_is_still_the_550b():
    assert SUMMARY_MODEL == "nvidia/nemotron-3-ultra-550b-a55b"


def test_grader_is_the_deepseek_model_asked_once():
    assert GRADER_MODEL == "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"
