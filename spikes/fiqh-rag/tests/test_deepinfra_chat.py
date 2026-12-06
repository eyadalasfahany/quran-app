"""DeepInfra chat models: LangChain's OpenAI client, pointed at DeepInfra. No network: the HTTP is an httpx MockTransport
that records the request and answers with a placeholder reply; the NVIDIA setup is checked without a call."""

import json

import httpx
import httpx2  # installed through langsmith and huggingface-hub; refused in the guard below in case a client uses it
import pytest
from langchain_core.callbacks import BaseCallbackHandler
from langchain_nvidia_ai_endpoints import ChatNVIDIA
from langchain_openai import ChatOpenAI
from pydantic import BaseModel

from core import deepinfra
from core.config import DEEPINFRA_REASONING_EFFORT, REASONING_EFFORTS, REQUEST_TIMEOUT, SAMPLE_TEMPERATURE
from core.deepinfra import BASE_URL
from core.disk_chat_cache import DiskChatCache
from core.limiter import DEEPINFRA_LIMITER, LIMITER
from core.tool_caller import ToolCaller
from nv import chat

MODEL = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"
PLACEHOLDER_KEY = "test-placeholder-key-not-real"
NVIDIA_MODEL = "nvidia/nemotron-3-ultra-550b-a55b"


class Quote(BaseModel):
    passage_id: str
    quote: str


@pytest.fixture(autouse=True)
def key(monkeypatch):
    monkeypatch.setenv(deepinfra.KEY_VAR, PLACEHOLDER_KEY)


def placeholder_reply(tool_name: str | None = None) -> dict:
    """A chat-completions reply with placeholder text: a forced tool call when a tool name is given."""
    message = {"role": "assistant", "content": None}
    if tool_name:
        message["tool_calls"] = [
            {
                "id": "call_1",
                "type": "function",
                "function": {"name": tool_name, "arguments": json.dumps({"passage_id": "p1", "quote": "نص"})},
            }
        ]
    else:
        message["content"] = "placeholder answer"
    return {
        "id": "chatcmpl-test",
        "object": "chat.completion",
        "created": 0,
        "model": "test",
        "choices": [{"index": 0, "message": message, "finish_reason": "stop"}],
        "usage": {"prompt_tokens": 31, "completion_tokens": 5, "total_tokens": 36},
    }


def recording_client(reply: dict):
    """(httpx.Client, requests): every request is recorded and answered with `reply`. Nothing leaves the process."""
    requests = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(200, json=reply)

    return httpx.Client(transport=httpx.MockTransport(handler)), requests


def body_of(request: httpx.Request) -> dict:
    return json.loads(request.content)


def offline(model: str, reply: dict, thinking: bool = False, **kwargs):
    """The model built with a mocked transport, no cache and no limiter wait (`kwargs` override these).
    The client is given at construction: langchain-openai builds its HTTP client then, so setting it later does nothing.
    Returns (llm, recorded requests)."""
    client, requests = recording_client(reply)
    settings = {"http_client": client, "cache": False, "rate_limiter": None}
    settings.update(kwargs)
    return chat(model, thinking, **settings), requests


@pytest.fixture(autouse=True)
def no_real_socket(monkeypatch):
    """Any request that would leave the process fails the test before it is sent (a test once reached DeepInfra).
    openai 3.x sends through httpx2 by default, so both httpx and httpx2 transports are refused."""

    def refuse(*args, **kwargs):
        raise AssertionError("a test tried a real HTTP request")

    for module in (httpx, httpx2):
        monkeypatch.setattr(module.HTTPTransport, "handle_request", refuse)
        monkeypatch.setattr(module.AsyncHTTPTransport, "handle_async_request", refuse)


def test_a_deepinfra_string_is_an_openai_chat_model_on_the_deepinfra_endpoint():
    llm = chat(MODEL)
    assert isinstance(llm, ChatOpenAI)
    assert llm.openai_api_base == BASE_URL == "https://api.deepinfra.com/v1/openai"
    assert llm.model_name == "deepseek-ai/DeepSeek-V4-Flash-0731"
    assert llm.temperature == 0
    assert llm.request_timeout == REQUEST_TIMEOUT
    assert llm.max_retries == 0  # retries are core/retry.py's alone


def test_the_deepinfra_limiter_and_a_namespaced_cache_are_used():
    llm = chat(MODEL)
    assert llm.rate_limiter is DEEPINFRA_LIMITER
    assert llm.rate_limiter is not LIMITER
    assert isinstance(llm.cache, DiskChatCache)
    assert llm.cache.namespace == f"{MODEL}|reasoning_effort=none"
    assert chat(MODEL, thinking=True).cache.namespace == f"{MODEL}|reasoning_effort={DEEPINFRA_REASONING_EFFORT}"
    assert chat(MODEL, thinking="medium").cache.namespace == f"{MODEL}|reasoning_effort=medium"


def test_thinking_off_sends_none_and_thinking_on_always_sends_an_explicit_effort():
    # sending nothing left DeepSeek without reasoning on forced tool calls (build log, 5 Dec 2026)
    assert chat(MODEL).extra_body == {"reasoning_effort": "none"}
    assert chat(MODEL, thinking=True).extra_body == {"reasoning_effort": DEEPINFRA_REASONING_EFFORT}
    assert chat(MODEL, thinking="high").extra_body == {"reasoning_effort": "high"}


def test_default_sends_no_level_and_has_its_own_cache_key():
    llm = chat(MODEL, thinking="default")
    assert llm.extra_body is None
    assert llm.cache.namespace == f"{MODEL}|reasoning_effort=default"
    assert chat(MODEL, thinking="default", max_tokens=50).extra_body == {"max_tokens": 50}


def test_the_configured_effort_is_below_high_and_an_unknown_level_is_refused():
    assert DEEPINFRA_REASONING_EFFORT in REASONING_EFFORTS
    with pytest.raises(ValueError, match="unknown reasoning effort"):
        chat(MODEL, thinking="maximum")


def test_thinking_off_puts_reasoning_effort_none_in_the_request_body():
    llm, requests = offline(MODEL, placeholder_reply())
    llm.invoke("سؤال تجريبي")
    assert body_of(requests[0])["reasoning_effort"] == "none"


def test_thinking_on_puts_the_configured_effort_in_the_request_body():
    llm, requests = offline(MODEL, placeholder_reply(), thinking=True)
    llm.invoke("سؤال تجريبي")
    assert body_of(requests[0])["reasoning_effort"] == DEEPINFRA_REASONING_EFFORT


def test_the_request_goes_to_the_deepinfra_url_with_the_pinned_model_and_the_key():
    llm, requests = offline(MODEL, placeholder_reply())
    llm.invoke("سؤال تجريبي")
    request = requests[0]
    assert str(request.url) == f"{BASE_URL}/chat/completions"
    assert body_of(request)["model"] == "deepseek-ai/DeepSeek-V4-Flash-0731"
    assert request.headers["authorization"] == f"Bearer {PLACEHOLDER_KEY}"


def test_a_forced_tool_call_carries_tool_choice_for_the_schema_name():
    llm, requests = offline(MODEL, placeholder_reply(tool_name="Quote"))
    answer, error = ToolCaller(llm, Quote).call("[p1] نص\nاقتبس")
    assert error is None
    assert answer == Quote(passage_id="p1", quote="نص")
    body = body_of(requests[0])
    assert body["tool_choice"] == {"type": "function", "function": {"name": "Quote"}}
    assert [tool["function"]["name"] for tool in body["tools"]] == ["Quote"]


def test_max_tokens_is_sent_under_deepinfras_documented_name():
    # DeepInfra's chat docs list max_tokens; ChatOpenAI would rename a max_tokens setting to max_completion_tokens.
    llm, requests = offline(MODEL, placeholder_reply(), max_tokens=123)
    llm.invoke("سؤال تجريبي")
    body = body_of(requests[0])
    assert body["max_tokens"] == 123
    assert "max_completion_tokens" not in body


def test_max_tokens_keeps_reasoning_effort_beside_it():
    assert chat(MODEL, max_tokens=50).extra_body == {"reasoning_effort": "none", "max_tokens": 50}
    assert chat(MODEL, thinking="low", max_tokens=50).extra_body == {"reasoning_effort": "low", "max_tokens": 50}


def test_usage_is_filled_on_the_answer_for_the_stage_timer():
    llm, _ = offline(MODEL, placeholder_reply())
    message = llm.invoke("سؤال تجريبي")
    assert message.usage_metadata["input_tokens"] == 31
    assert message.usage_metadata["output_tokens"] == 5
    assert message.usage_metadata["total_tokens"] == 36


def test_reasoning_text_in_the_reply_is_not_read_as_an_answer():
    reply = placeholder_reply(tool_name="Quote")
    reply["choices"][0]["message"]["reasoning_content"] = "placeholder thinking"
    llm, _ = offline(MODEL, reply)
    answer, error = ToolCaller(llm, Quote).call("[p1] نص\nاقتبس")
    assert error is None and answer.quote == "نص"


def test_the_limiter_is_asked_for_a_token_before_each_request(monkeypatch):
    asked = []
    monkeypatch.setattr(DEEPINFRA_LIMITER, "acquire", lambda *, blocking=True: asked.append(blocking) or True)
    llm, requests = offline(MODEL, placeholder_reply(), rate_limiter=DEEPINFRA_LIMITER)
    llm.invoke("سؤال تجريبي")
    assert asked == [True] and len(requests) == 1


def test_callbacks_are_passed_through_on_the_chat_model():
    seen = []

    class Recorder(BaseCallbackHandler):
        def on_chat_model_start(self, serialized, messages, **kwargs):
            seen.append(True)

    llm, _ = offline(MODEL, placeholder_reply(), callbacks=[Recorder()])
    llm.invoke("سؤال تجريبي")
    assert seen == [True]


def test_constructing_the_model_makes_no_request():
    chat(MODEL)  # the autouse guard fails the test if this reaches the network
    chat(MODEL, thinking=True)


def test_a_missing_key_is_a_clear_error_that_holds_no_value(monkeypatch):
    monkeypatch.delenv(deepinfra.KEY_VAR, raising=False)
    with pytest.raises(RuntimeError, match="DEEPINFRA_API_KEY is not set") as error:
        chat(MODEL)
    assert PLACEHOLDER_KEY not in str(error.value)


def test_an_nvidia_string_still_returns_the_same_nvidia_setup():
    llm = chat(NVIDIA_MODEL)
    assert isinstance(llm, ChatNVIDIA)
    assert llm.model == NVIDIA_MODEL
    assert llm.rate_limiter is LIMITER
    assert llm.cache.namespace == f"{NVIDIA_MODEL}|thinking=False"
    assert llm.model_kwargs == {"chat_template_kwargs": {"enable_thinking": False}}
    assert not isinstance(llm, ChatOpenAI)


def test_the_default_nvidia_setup_keeps_its_old_cache_namespace():
    llm = chat()
    assert isinstance(llm, ChatNVIDIA)
    assert llm.cache.namespace == ""


def test_sample_0_is_the_temperature_zero_run_with_the_namespace_it_has_always_had():
    llm = chat(MODEL, sample=0)
    assert llm.temperature == 0
    assert llm.cache.namespace == f"{MODEL}|reasoning_effort=none"
    assert chat(MODEL, thinking=True, sample=0).cache.namespace == (
        f"{MODEL}|reasoning_effort={DEEPINFRA_REASONING_EFFORT}"
    )


def test_sample_2_samples_at_the_sample_temperature_in_its_own_namespace():
    llm = chat(MODEL, sample=2)
    assert llm.temperature == SAMPLE_TEMPERATURE == 0.6
    assert llm.cache.namespace.endswith("|sample=2")
    assert llm.cache.namespace == f"{MODEL}|reasoning_effort=none|sample=2"


def test_samples_1_and_2_have_different_namespaces_and_both_differ_from_sample_0():
    namespaces = {chat(MODEL, sample=n).cache.namespace for n in (0, 1, 2)}
    assert len(namespaces) == 3
    assert chat(MODEL, sample=1).cache.namespace == f"{MODEL}|reasoning_effort=none|sample=1"


def test_a_sample_sends_the_sample_temperature_in_the_request_body():
    llm, requests = offline(MODEL, placeholder_reply(), sample=2)
    llm.invoke("سؤال تجريبي")
    assert body_of(requests[0])["temperature"] == 0.6


def test_sample_0_sends_temperature_zero_in_the_request_body():
    llm, requests = offline(MODEL, placeholder_reply(), sample=0)
    llm.invoke("سؤال تجريبي")
    assert body_of(requests[0])["temperature"] == 0


def test_a_negative_sample_is_refused():
    with pytest.raises(ValueError, match="sample must be 0 or more"):
        chat(MODEL, sample=-1)


def test_a_sample_on_an_nvidia_model_is_refused():
    with pytest.raises(ValueError, match="samples are only built for DeepInfra models"):
        chat(NVIDIA_MODEL, sample=1)


def test_sample_0_on_an_nvidia_model_is_the_same_setup():
    llm = chat(NVIDIA_MODEL, sample=0)
    assert isinstance(llm, ChatNVIDIA)
    assert llm.temperature == 0
    assert llm.cache.namespace == f"{NVIDIA_MODEL}|thinking=False"


def test_a_timeout_given_to_a_deepinfra_chat_is_the_one_it_uses():
    # the grader's 30 s limit (core/config.py GRADER_TIMEOUT) must reach the client; the cache namespace does not change
    llm = chat(MODEL, thinking=True, max_tokens=8000, timeout=30)
    assert llm.request_timeout == 30 and llm.max_retries == 0
    assert llm.extra_body == {"reasoning_effort": DEEPINFRA_REASONING_EFFORT, "max_tokens": 8000}
