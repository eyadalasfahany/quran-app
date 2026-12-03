"""Tests must not send traces to LangSmith, even after .env is loaded (tests/conftest.py)."""

from langsmith import utils

import core.config  # noqa: F401  (loads .env)


def test_tracing_is_off_in_tests():
    assert not utils.tracing_is_enabled()
