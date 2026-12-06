"""Entry point for models: `chat()` and `EMBEDDER`, wired to the shared limiter and disk cache.

Every other step imports from here. The pieces live one class per file in `core/`.
"""

import time

from langchain_core.language_models import BaseChatModel
from langchain_nvidia_ai_endpoints import ChatNVIDIA

from core.cached_embeddings import CachedEmbeddings
from core.config import ACTIVE_EMBED_MODEL, CHAT_MODEL, REQUEST_TIMEOUT
from core.deepinfra import is_deepinfra
from core.deepinfra_chat import deepinfra_chat
from core.disk_chat_cache import DiskChatCache
from core.limiter import LIMITER, CountingLimiter


def chat(model: str = CHAT_MODEL, thinking: bool | str = False, sample: int = 0, **kwargs) -> BaseChatModel:
    """Chat model with the shared limiter. Thinking is off by default (it costs ~400 hidden tokens per call).
    A `deepinfra:<model id>` string goes to DeepInfra (core/deepinfra_chat.py); any other string is NVIDIA.
    `thinking` may be a reasoning level ("low", "medium", "high") for DeepInfra only; NVIDIA takes a bool.
    `sample`: 0 = the temperature-0 run; N >= 1 = a numbered sample with sampling on (DeepInfra only)."""
    if is_deepinfra(model):
        return deepinfra_chat(model, thinking, sample, **kwargs)
    if sample:
        raise ValueError("samples are only built for DeepInfra models")
    if isinstance(thinking, str):
        raise TypeError(f"a reasoning level is only for DeepInfra models, not {model!r}")
    extra = {} if thinking else {"chat_template_kwargs": {"enable_thinking": False}}
    kwargs.setdefault("timeout", REQUEST_TIMEOUT)
    default = model == CHAT_MODEL and not thinking
    cache = DiskChatCache("" if default else f"{model}|thinking={thinking}")  # see core/disk_chat_cache.py
    return ChatNVIDIA(model=model, temperature=0, rate_limiter=LIMITER, model_kwargs=extra, cache=cache, **kwargs)


EMBEDDER = CachedEmbeddings(ACTIVE_EMBED_MODEL)  # FIQH_EMBED_MODEL, default: the NVIDIA embedder as before


if __name__ == "__main__":  # smoke test: one tool call + one embedding; run twice to see the cache work
    from pydantic import BaseModel

    class Quote(BaseModel):
        passage_id: str
        quote: str

    passage = "الكلمة اسمٌ وفعلٌ وحرفٌ جاء لمعنى، وهذا قول جمهور النحاة."
    t = time.time()
    out = chat().with_structured_output(Quote).invoke(f"[p1] {passage}\nاقتبس حرفيًا من النص ما يبين أقسام الكلمة.")
    vec = EMBEDDER.embed_query("ما أقسام الكلمة؟")
    print("structured output:", out)
    print("quote is exact:", out.quote in passage)
    print("embedding dims:", len(vec))
    print(f"requests sent: {CountingLimiter.requests}  time: {time.time() - t:.1f}s")
