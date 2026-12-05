"""Errors from the OpenAI client (DeepInfra chat) carry their HTTP status as status_code: the same rule as the text
replies from langchain-nvidia. Built in memory, no network."""

import httpx
import openai

from core.retry import is_api_error, is_transient


def api_status_error(status: int) -> openai.APIStatusError:
    request = httpx.Request("POST", "https://api.deepinfra.com/v1/openai/chat/completions")
    response = httpx.Response(status, request=request)
    return openai.APIStatusError("placeholder error", response=response, body=None)


def test_a_429_or_5xx_status_is_transient():
    assert is_transient(
        openai.RateLimitError(
            "placeholder", response=httpx.Response(429, request=httpx.Request("POST", "https://x")), body=None
        )
    )
    assert is_transient(api_status_error(429))
    assert is_transient(api_status_error(503))
    assert is_transient(api_status_error(500))


def test_other_4xx_statuses_are_not_transient_and_are_api_errors():
    for status in (400, 401, 404, 422):
        error = api_status_error(status)
        assert not is_transient(error)
        assert is_api_error(error)


def test_an_openai_timeout_or_dropped_connection_is_transient_but_not_an_api_error():
    request = httpx.Request("POST", "https://api.deepinfra.com/v1/openai/chat/completions")
    timeout = openai.APITimeoutError(request=request)
    dropped = openai.APIConnectionError(message="placeholder", request=request)
    for error in (timeout, dropped):
        assert is_transient(error)
        assert not is_api_error(error)


def test_text_errors_still_work_as_before():
    assert is_transient(Exception("[503] Service temporarily unavailable"))
    assert not is_transient(Exception("[422] input rejected by content safety screening"))
    assert is_api_error(Exception("[422] input rejected by content safety screening"))
    assert not is_api_error(Exception("something else broke"))


def test_a_status_error_with_a_non_int_status_is_not_read_as_http():
    class Odd(Exception):
        status_code = "429"

    assert not is_transient(Odd("placeholder"))
    assert not is_api_error(Odd("placeholder"))
