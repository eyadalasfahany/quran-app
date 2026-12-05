"""DeepInfra's OpenAI-compatible API: the model-string prefix, the base URL and the key.

A model string `deepinfra:<model id>` selects DeepInfra; any other string is NVIDIA, as before. An embedding model
string may add `|<format>` (core/embed_formats.py). The key comes from DEEPINFRA_API_KEY, in `.env` (git-ignored); it is
never printed or logged.
"""

import os

PREFIX = "deepinfra:"
BASE_URL = "https://api.deepinfra.com/v1/openai"  # embeddings: BASE_URL + /embeddings
# Not usable as ChatNVIDIA's base_url: its validator appends /v1, giving .../v1/openai/v1/chat/completions (checked
# on the installed langchain-nvidia-ai-endpoints 1.5.0, 5 Dec 2026). DeepInfra chat therefore uses ChatOpenAI
# (core/deepinfra_chat.py), the client DeepInfra's docs use.
KEY_VAR = "DEEPINFRA_API_KEY"


def is_deepinfra(model: str) -> bool:
    return model.startswith(PREFIX)


def model_id(model: str) -> str:
    """The DeepInfra model id: the string without the prefix and without any `|<format>` suffix."""
    body = model[len(PREFIX) :] if is_deepinfra(model) else model
    return body.split("|", 1)[0]


def api_key() -> str:
    """The key from the environment (`.env` is loaded by core/config.py, which every caller imports)."""
    key = os.environ.get(KEY_VAR, "").strip()
    if not key:
        raise RuntimeError(f"{KEY_VAR} is not set: add it to spikes/fiqh-rag/.env (git-ignored)")
    return key
