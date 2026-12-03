"""LangChain chat cache on disk: same model + same settings + same prompt → stored answer, no request.

LangChain-NVIDIA leaves the model name and model_kwargs (e.g. thinking) out of the key it gives a cache, so each
model setup gets its own namespace here. The default setup (CHAT_MODEL, thinking off) keeps the old, namespace-free
key so the answers cached before this fix stay valid."""

from langchain_core.caches import BaseCache
from langchain_core.load import dumps, loads

from core.store import STORE


class DiskChatCache(BaseCache):
    def __init__(self, namespace: str = ""):
        self.namespace = namespace

    def _key(self, prompt, llm_string) -> str:
        parts = ("chat", self.namespace, llm_string, prompt) if self.namespace else ("chat", llm_string, prompt)
        return STORE.key(*parts)

    def lookup(self, prompt, llm_string):
        v = STORE.get(self._key(prompt, llm_string))
        return loads(v, allowed_objects="core") if v else None  # our own cache file, written by update()

    def update(self, prompt, llm_string, return_val):
        STORE.put(self._key(prompt, llm_string), dumps(return_val))

    def clear(self, **kwargs):
        STORE.clear()
