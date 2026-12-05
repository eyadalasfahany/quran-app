"""The summary model is not the grader's model: the grader moved to DeepSeek (5 Dec 2026), the summary stays on the 550B."""

from core.config import GRADER_MODEL, SUMMARY_MODEL


def test_summary_model_is_still_the_550b():
    assert SUMMARY_MODEL == "nvidia/nemotron-3-ultra-550b-a55b"


def test_grader_is_the_deepseek_model_asked_once():
    assert GRADER_MODEL == "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"


def test_the_grader_falls_back_to_the_550b_and_is_timed_and_retried_once():
    from core.config import GRADER_ATTEMPTS, GRADER_FALLBACK_MODEL, GRADER_TIMEOUT

    assert GRADER_FALLBACK_MODEL == "nvidia/nemotron-3-ultra-550b-a55b"
    assert GRADER_TIMEOUT == 30  # measured max 15 s on 5 Dec 2026; a call past 30 s counts as failed
    assert GRADER_ATTEMPTS == 2
