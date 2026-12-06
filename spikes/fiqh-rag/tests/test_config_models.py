"""The summary writer and judge: DeepSeek V4 Flash at effort medium (developer, 5 Dec 2026). The grader is DeepSeek too."""

from core.config import GRADER_MODEL, SUMMARY_EFFORT, SUMMARY_MODEL


def test_summary_model_is_the_deepseek_model():
    assert SUMMARY_MODEL == "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"


def test_summary_effort_is_medium():
    assert SUMMARY_EFFORT == "medium"  # the effort of the measured writer run (5 Dec 2026)


def test_grader_is_the_deepseek_model_asked_once():
    assert GRADER_MODEL == "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"


def test_the_grader_falls_back_to_the_550b_and_is_timed_and_retried_once():
    from core.config import GRADER_ATTEMPTS, GRADER_FALLBACK_MODEL, GRADER_TIMEOUT

    assert GRADER_FALLBACK_MODEL == "nvidia/nemotron-3-ultra-550b-a55b"
    assert GRADER_TIMEOUT == 30  # measured max 15 s on 5 Dec 2026; a call past 30 s counts as failed
    assert GRADER_ATTEMPTS == 2


def test_the_picker_is_the_deepseek_model_with_a_timeout_and_two_tries():
    from core.config import PICKER_ATTEMPTS, PICKER_MODEL, PICKER_TIMEOUT

    assert PICKER_MODEL == "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"
    assert PICKER_TIMEOUT == 30  # thinking off; the dev picker step took about 8 s for all five branches
    assert PICKER_ATTEMPTS == 2


def test_the_picker_falls_back_to_the_chat_model():
    from core.config import CHAT_MODEL, PICKER_FALLBACK_MODEL

    assert PICKER_FALLBACK_MODEL == CHAT_MODEL


def test_chat_model_is_still_lightning():
    from core.config import CHAT_MODEL

    assert CHAT_MODEL == "nvidia/nemotron-3.5-lightning-30b-a3b"
