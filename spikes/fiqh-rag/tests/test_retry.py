"""Free-tier hiccups are retried; real errors (bad request, refused input) fail at once."""

import pytest

from core import retry
from core.retry import is_api_error, is_transient, with_retries


class ApiError(Exception):
    """langchain-nvidia raises a plain Exception whose message starts with the HTTP status."""


def test_which_errors_are_retried():
    assert is_transient(Exception("[503] Service temporarily unavailable"))
    assert is_transient(Exception("[429] Too Many Requests"))
    assert not is_transient(Exception("[400] unknown field guided_json"))
    assert not is_transient(Exception("[422] input rejected by content safety screening"))


def test_retries_then_succeeds(monkeypatch):
    monkeypatch.setattr(retry, "PAUSE", 0)
    calls = []

    def flaky():
        calls.append(1)
        if len(calls) < 2:
            raise ApiError("[503] Service temporarily unavailable")
        return "ok"

    assert with_retries(flaky) == "ok" and len(calls) == 2


def test_bad_request_is_not_retried(monkeypatch):
    monkeypatch.setattr(retry, "PAUSE", 0)
    calls = []

    def bad():
        calls.append(1)
        raise ApiError("[400] bad")

    with pytest.raises(ApiError, match="400"):
        with_retries(bad)
    assert len(calls) == 1


def test_api_errors_are_recognised():
    assert is_api_error(ApiError("[422] input rejected by content safety screening"))
    assert not is_api_error(ApiError("something else broke"))
