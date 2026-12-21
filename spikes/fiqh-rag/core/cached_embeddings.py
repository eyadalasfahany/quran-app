"""Embeddings through the shared limiter, in batches, only for texts not seen before."""

import json
import os
import re
import threading

from langchain_core.embeddings import Embeddings
from langchain_nvidia_ai_endpoints import NVIDIAEmbeddings

from core import embed_formats
from core.config import EMBED_BATCH, EMBED_MODEL
from core.deepinfra import is_deepinfra, model_id
from core.deepinfra_embeddings import DeepInfraEmbeddings
from core.limiter import DEEPINFRA_LIMITER, LIMITER
from core.retry import is_api_error, is_transient, status_of, with_retries
from core.store import STORE

REFUSAL_STATUSES = {400, 413, 422}  # the input itself was rejected (content filter, too long, malformed)


def _is_refusal(error: Exception) -> bool:
    """The API rejected this input (e.g. 422 content filter). An outage (429, 5xx, timeout) is not a refusal, and
    neither is a key or account problem (401, 403, 404): those must fail the run, never be remembered as "this text is
    refused" (21 Dec 2026: every text of a run was skipped as refused, nothing written)."""
    if not is_api_error(error) or is_transient(error):
        return False
    status = status_of(error)
    if status is None:
        match = re.match(r"^\[(\d{3})\]", str(error))
        status = int(match[1]) if match else None
    return status in REFUSAL_STATUSES


# FIQH_EMBED_CACHE=off: vectors are not kept on disk (a GitHub runner: about 40 KB each as JSON, so a 394k-passage
# append filled the runner's disk on 21 Dec 2026). Refusals are still remembered; they are small.
CACHE_VECTORS = os.environ.get("FIQH_EMBED_CACHE", "").lower() != "off"


class CachedEmbeddings(Embeddings):
    limiter = LIMITER  # the NVIDIA limiter; a DeepInfra model gets DEEPINFRA_LIMITER in __init__

    def __init__(self, model: str = EMBED_MODEL):
        if is_deepinfra(model):
            # the full string with its format is the cache identity: DeepInfra's vectors never mix with NVIDIA's, nor
            # one format's with another's
            self.model = embed_formats.canonical(model)
            query_format, passage_format = embed_formats.formats(self.model)
            self.client = DeepInfraEmbeddings(model_id(self.model), query_format, passage_format)
            self.limiter = DEEPINFRA_LIMITER
        else:
            self.model = model
            self.client = NVIDIAEmbeddings(model=model, truncate="NONE")  # over-long text must fail, never be cut
            self.limiter = LIMITER
        self.lock = threading.Lock()  # parallel graph branches: the first embeds, the rest hit the cache

    def _embed(self, texts: list[str], input_type: str) -> list[list[float]]:
        with self.lock:
            return self._embed_unlocked(texts, input_type)

    def _embed_unlocked(self, texts: list[str], input_type: str) -> list[list[float]]:
        keys = [STORE.key("embed", self.model, input_type, t) for t in texts]
        found = {k: STORE.get(k) if CACHE_VECTORS else None for k in keys}
        missing = [i for i, k in enumerate(keys) if found[k] is None]
        for start in range(0, len(missing), EMBED_BATCH):
            batch = missing[start : start + EMBED_BATCH]
            self.limiter.acquire()
            if input_type == "query":
                vectors = [with_retries(self.client.embed_query, texts[batch[0]])]
            else:
                vectors = with_retries(self.client.embed_documents, [texts[i] for i in batch])
            for i, vec in zip(batch, vectors):
                found[keys[i]] = json.dumps(vec)
                if CACHE_VECTORS:
                    STORE.put(keys[i], found[keys[i]])
        return [json.loads(found[k]) for k in keys]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self._embed(texts, "passage")

    def embed_documents_or_none(self, texts: list[str]) -> list[list[float] | None]:
        """Like embed_documents, but a text the API refuses (e.g. 422 content filter) becomes None instead of failing
        the whole batch. Refusals are remembered and left out of later batches, so each costs one request, once."""
        refused = [self._is_refused(t) for t in texts]
        todo = [t for t, r in zip(texts, refused) if not r]
        vectors: list[list[float] | None] = []
        for start in range(0, len(todo), EMBED_BATCH):
            batch = todo[start : start + EMBED_BATCH]
            try:
                vectors += self.embed_documents(batch)
            except Exception as error:
                if not _is_refusal(error):
                    raise
                vectors += self._split_or_none(batch)  # find the refused text(s)
        found = iter(vectors)
        return [None if r else next(found) for r in refused]

    def _split_or_none(self, batch: list[str]) -> list[list[float] | None]:
        """A refused batch is split in halves until each refused text stands alone (general practice for isolating a
        failing input, as in delta debugging). The texts are never changed: each still gets its own vector, and only
        the grouping into requests changes. A batch refused as a whole while every half passes costs 3 requests
        instead of one per text; one refused text among 50 costs at most 13 (1 + 2 per halving)."""
        if len(batch) == 1:
            return [self._one_or_none(batch[0])]
        mid, vectors = len(batch) // 2, []
        for half in (batch[:mid], batch[mid:]):
            if len(half) == 1:  # sent once, alone, and remembered if refused (never sent twice)
                vectors.append(self._one_or_none(half[0]))
                continue
            try:
                vectors += self.embed_documents(half)
            except Exception as error:
                if not _is_refusal(error):
                    raise
                vectors += self._split_or_none(half)
        return vectors

    def _is_refused(self, text: str) -> bool:
        return bool(STORE.get(STORE.key("refused", self.model, text)))

    def _one_or_none(self, text: str) -> list[float] | None:
        if self._is_refused(text):
            return None
        refused = STORE.key("refused", self.model, text)
        try:
            return self.embed_documents([text])[0]
        except Exception as error:
            if not _is_refusal(error):
                raise
            STORE.put(refused, str(error)[:200])
            # the API's own reason, never the text: one line per refused passage, so a run that refuses everything shows
            print(f"embedding API refused one text: {str(error)[:160]!r}", flush=True)
            return None

    def embed_query(self, text: str) -> list[float]:
        return self._embed([text], "query")[0]
