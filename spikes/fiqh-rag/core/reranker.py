"""A cross-encoder reranker: each text is scored against the query by a model that reads the two together, and the score is a
probability that the text answers the query. Used by the rerank trimmer (core/rerank_trimmer.py).

A model string is `nvidia:<model id>` (NVIDIA's retrieval reranking route) or `deepinfra:<model id>` (DeepInfra's inference
route). DeepInfra returns probabilities; NVIDIA returns logits, turned into probabilities here with the sigmoid.

Scores are cached one entry per (model, query, text), so a rerun with the same inputs costs nothing and a partly seen
set sends only the new texts. Every HTTP attempt takes a turn at the provider's limiter (so retries count too). An HTTP
error is raised with its status first in the text, `[429] ...`, so core/retry.py retries 429 and 5xx and fails 400/422 at
once. The API keys are read from the environment and never printed.
"""

import json
import math
import os
import threading

import httpx

from core.deepinfra import api_key, is_deepinfra, model_id
from core.limiter import DEEPINFRA_LIMITER, LIMITER
from core.retry import with_retries
from core.store import STORE

NVIDIA_PREFIX = "nvidia:"
NVIDIA_URL = "https://ai.api.nvidia.com/v1/retrieval/{model}/reranking"
DEEPINFRA_URL = "https://api.deepinfra.com/v1/inference/{model}"
NVIDIA_KEY_VAR = "NVIDIA_API_KEY"
TIMEOUT = 60  # seconds per request
CHUNK = 64  # most texts sent in one request
ERROR_BODY_CHARS = 300  # the start of the reply body, enough to read the reason


def sigmoid(x: float) -> float:
    """The logistic function, computed without overflow for large negative logits."""
    if x >= 0:
        return 1 / (1 + math.exp(-x))
    e = math.exp(x)
    return e / (1 + e)


def _nvidia_key() -> str:
    key = os.environ.get(NVIDIA_KEY_VAR, "").strip()
    if not key:
        raise RuntimeError(f"{NVIDIA_KEY_VAR} is not set: add it to spikes/fiqh-rag/.env (git-ignored)")
    return key


class Reranker:
    def __init__(self, model: str):
        self.model = model  # the whole string is the cache identity
        if model.startswith(NVIDIA_PREFIX):
            self.provider, self.model_id, self.limiter = "nvidia", model[len(NVIDIA_PREFIX) :], LIMITER
        elif is_deepinfra(model):
            self.provider, self.model_id, self.limiter = "deepinfra", model_id(model), DEEPINFRA_LIMITER
        else:
            raise ValueError(f"reranker model must start with 'nvidia:' or 'deepinfra:', not {model!r}")
        self.lock = threading.Lock()  # parallel trimmer threads: the first asks, the rest hit the cache

    def scores(self, query: str, texts: list[str]) -> list[float]:
        """One probability in [0, 1] per text, in the order of texts."""
        if not texts:
            return []
        with self.lock:
            return self._scores_unlocked(query, texts)

    def _scores_unlocked(self, query: str, texts: list[str]) -> list[float]:
        keys = [STORE.key("rerank", self.model, query, t) for t in texts]
        found = {k: STORE.get(k) for k in keys}
        todo = list(dict.fromkeys((k, t) for k, t in zip(keys, texts) if found[k] is None))
        for start in range(0, len(todo), CHUNK):
            chunk = todo[start : start + CHUNK]
            probabilities = with_retries(self._post, query, [t for _, t in chunk])
            for (k, _), p in zip(chunk, probabilities):
                found[k] = json.dumps(p)
                STORE.put(k, found[k])
        return [json.loads(found[k]) for k in keys]

    def _post(self, query: str, texts: list[str]) -> list[float]:
        """One request for the texts (at most CHUNK), one turn at the limiter. Returns one probability per text."""
        self.limiter.acquire()
        if self.provider == "nvidia":
            response = httpx.post(
                NVIDIA_URL.format(model=self.model_id),
                json={"model": self.model_id, "query": {"text": query}, "passages": [{"text": t} for t in texts]},
                headers={"Authorization": f"Bearer {_nvidia_key()}", "Accept": "application/json"},
                timeout=TIMEOUT,
            )
        else:
            response = httpx.post(
                DEEPINFRA_URL.format(model=self.model_id),
                json={"queries": [query] * len(texts), "documents": texts},
                headers={"Authorization": f"Bearer {api_key()}"},
                timeout=TIMEOUT,
            )
        if response.status_code >= 400:
            raise RuntimeError(f"[{response.status_code}] {response.text[:ERROR_BODY_CHARS]}")
        data = response.json()
        return (
            self._nvidia_probabilities(data, len(texts))
            if self.provider == "nvidia"
            else self._deepinfra_probabilities(data, len(texts))
        )

    @staticmethod
    def _nvidia_probabilities(data: dict, count: int) -> list[float]:
        """NVIDIA lists the rankings by score, not by index: each logit goes back to its own text's place."""
        rankings = data.get("rankings", [])
        if len(rankings) != count:
            raise ValueError(f"NVIDIA returned {len(rankings)} rankings for {count} texts")
        out: list[float | None] = [None] * count
        for row in rankings:
            index = int(row["index"])
            if not 0 <= index < count or out[index] is not None:
                raise ValueError(f"NVIDIA returned a bad or repeated index {index}")
            out[index] = sigmoid(float(row["logit"]))
        return out  # type: ignore[return-value]  (every slot was filled: count rankings, all indexes distinct)

    @staticmethod
    def _deepinfra_probabilities(data: dict, count: int) -> list[float]:
        scores = data.get("scores", [])
        if len(scores) != count:
            raise ValueError(f"DeepInfra returned {len(scores)} scores for {count} texts")
        probabilities = [float(s) for s in scores]
        if not all(0 <= p <= 1 for p in probabilities):
            raise ValueError("DeepInfra returned a score outside [0, 1]")
        return probabilities
