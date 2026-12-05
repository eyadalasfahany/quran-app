"""The chat model for a `deepinfra:<model id>` string: LangChain's OpenAI client pointed at DeepInfra.

ChatNVIDIA cannot reach DeepInfra (its base_url gets /v1 appended; see core/deepinfra.py), so this uses ChatOpenAI, the
client DeepInfra's own docs use. Same shared pieces as the NVIDIA path: DEEPINFRA_LIMITER (its own budget) and the disk
cache, whose namespace is the full model string plus the thinking flag. Retries: the SDK retries 429, 5xx, timeouts and
connection errors only through core/retry.py (the SDK's own retries are off, max_retries=0), so one retry rule holds
for every provider: an outage can never multiply into SDK retries times ours.

`max_tokens` is sent in the request body under that name: ChatOpenAI would rename it `max_completion_tokens`, a field
DeepInfra's chat docs (docs.deepinfra.com/chat/overview.md) do not list, so the cap could be ignored.

Thinking is off by default. DeepInfra's documented switch is `reasoning_effort: "none"` in the request body
(docs.deepinfra.com/chat/reasoning.md); thinking on sends nothing extra.
"""

from langchain_openai import ChatOpenAI

from core.config import REQUEST_TIMEOUT
from core.deepinfra import BASE_URL, api_key, model_id
from core.disk_chat_cache import DiskChatCache
from core.limiter import DEEPINFRA_LIMITER


def deepinfra_chat(model: str, thinking: bool = False, **kwargs) -> ChatOpenAI:
    """`kwargs` (e.g. callbacks, an http_client in tests) override these settings."""
    settings = {
        "model": model_id(model),
        "base_url": BASE_URL,
        "api_key": api_key(),  # raises a clear error when DEEPINFRA_API_KEY is missing
        "temperature": 0,
        "rate_limiter": DEEPINFRA_LIMITER,
        "timeout": REQUEST_TIMEOUT,
        "max_retries": 0,  # retries are core/retry.py's alone (see the docstring)
        "cache": DiskChatCache(f"{model}|thinking={thinking}"),
    }
    body = {} if thinking else {"reasoning_effort": "none"}
    if "max_tokens" in kwargs:
        body["max_tokens"] = kwargs.pop("max_tokens")  # DeepInfra's documented name (see the docstring)
    if body:
        settings["extra_body"] = body
    settings.update(kwargs)
    return ChatOpenAI(**settings)
