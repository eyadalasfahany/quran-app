"""Wraps the spike's embedder and records every call (method, texts, characters, seconds); the answers are unchanged.

Callbacks never see the embedder (it is not a LangChain runnable), so the timer wraps it instead. install() puts the
wrapper in place of the embedder in every loaded module that holds it (nv.EMBEDDER and each `from nv import EMBEDDER`
copy), so it must run before the graph is built.
"""

import sys
import threading
import time
import types

from langchain_core.embeddings import Embeddings

from core.embed_timing import EmbedTiming


class TimedEmbedder(Embeddings):
    def __init__(self, inner):
        self.inner = inner
        self.lock = threading.Lock()
        self.finished: list[EmbedTiming] = []

    def install(self) -> None:
        """Replace the inner embedder by this wrapper in every module that holds it (only the inner object itself)."""
        for module in list(sys.modules.values()):
            if isinstance(module, types.ModuleType) and vars(module).get("EMBEDDER") is self.inner:
                module.EMBEDDER = self

    def _timed(self, method: str, texts: list[str], call):
        start = time.perf_counter()
        try:
            return call()
        finally:
            seconds = time.perf_counter() - start
            with self.lock:
                self.finished.append(EmbedTiming(method, len(texts), sum(len(t) for t in texts), seconds))

    def embed_query(self, text: str):
        return self._timed("embed_query", [text], lambda: self.inner.embed_query(text))

    def embed_documents(self, texts: list[str]):
        return self._timed("embed_documents", texts, lambda: self.inner.embed_documents(texts))

    def embed_documents_or_none(self, texts: list[str]):
        return self._timed("embed_documents_or_none", texts, lambda: self.inner.embed_documents_or_none(texts))

    def calls(self) -> list[EmbedTiming]:
        with self.lock:
            return list(self.finished)
