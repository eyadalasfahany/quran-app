"""The chat model for a `deepinfra:<model id>` string: LangChain's OpenAI client pointed at DeepInfra.

ChatNVIDIA cannot reach DeepInfra (its base_url gets /v1 appended; see core/deepinfra.py), so this uses ChatOpenAI, the
client DeepInfra's own docs use. Same shared pieces as the NVIDIA path: DEEPINFRA_LIMITER (its own budget) and the disk
cache, whose namespace is the full model string plus the reasoning effort sent. Retries: the SDK retries 429, 5xx, timeouts and
connection errors only through core/retry.py (the SDK's own retries are off, max_retries=0), so one retry rule holds
for every provider: an outage can never multiply into SDK retries times ours.

`max_tokens` is sent in the request body under that name: ChatOpenAI would rename it `max_completion_tokens`, a field
DeepInfra's chat docs (docs.deepinfra.com/chat/overview.md) do not list, so the cap could be ignored.

A numbered sample (`sample >= 1`) asks the same model again with sampling on (SAMPLE_TEMPERATURE): a vote over
several samples is self-consistency (Wang et al. 2022, arXiv 2203.11171; for LLM judges arXiv 2510.27106). Each sample
has its own cache namespace, so a sample is a real, independent answer and a rerun replays it. Sample 0 is the
temperature-0 run, with the namespace it has always had.

Thinking is off by default: `reasoning_effort: "none"` (docs.deepinfra.com/chat/reasoning.md). Thinking on always sends
an explicit effort (DEEPINFRA_REASONING_EFFORT, or the level given): sending nothing was meant to leave DeepInfra's
default ("high"), but with a forced tool call DeepSeek V4 Flash answered without reasoning (8–20 output tokens on all
34 grader calls, 5 Dec 2026), so the level is never left to a default unless "default" is asked for by name (the 550B
reasons with nothing sent, as on NVIDIA; that is how its NVIDIA grader scores are matched).
"""

from langchain_openai import ChatOpenAI

from core.config import DEEPINFRA_REASONING_EFFORT, REASONING_EFFORTS, REQUEST_TIMEOUT, SAMPLE_TEMPERATURE
from core.deepinfra import BASE_URL, api_key, model_id
from core.disk_chat_cache import DiskChatCache
from core.limiter import DEEPINFRA_LIMITER


def reasoning_effort(thinking: bool | str) -> str:
    """The `reasoning_effort` sent: "none" for thinking off, the configured level for thinking on, or a level given."""
    effort = "none" if thinking is False else DEEPINFRA_REASONING_EFFORT if thinking is True else thinking
    if effort != "none" and effort not in REASONING_EFFORTS:
        raise ValueError(f"unknown reasoning effort {effort!r}: one of {REASONING_EFFORTS}")
    return effort


def deepinfra_chat(model: str, thinking: bool | str = False, sample: int = 0, **kwargs) -> ChatOpenAI:
    """`thinking`: False, True (the configured effort) or a level ("low", "medium", "high", "default": nothing sent).
    `sample`: 0 = the temperature-0 run; N >= 1 = sample N, sampling on, its own cache (see the docstring).
    `kwargs` (e.g. callbacks, an http_client in tests) override these settings."""
    if sample < 0:
        raise ValueError(f"sample must be 0 or more, not {sample}")
    effort = reasoning_effort(thinking)
    namespace = f"{model}|reasoning_effort={effort}" + (f"|sample={sample}" if sample else "")
    settings = {
        "model": model_id(model),
        "base_url": BASE_URL,
        "api_key": api_key(),  # raises a clear error when DEEPINFRA_API_KEY is missing
        "temperature": SAMPLE_TEMPERATURE if sample else 0,
        "rate_limiter": DEEPINFRA_LIMITER,
        "timeout": REQUEST_TIMEOUT,
        "max_retries": 0,  # retries are core/retry.py's alone (see the docstring)
        "cache": DiskChatCache(namespace),
    }
    body = {} if effort == "default" else {"reasoning_effort": effort}
    if "max_tokens" in kwargs:
        body["max_tokens"] = kwargs.pop("max_tokens")  # DeepInfra's documented name (see the docstring)
    if body:
        settings["extra_body"] = body
    settings.update(kwargs)
    return ChatOpenAI(**settings)
