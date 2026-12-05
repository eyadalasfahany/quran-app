"""Embeddings on DeepInfra's OpenAI-compatible /embeddings route: one requests.post per call, no retries here.

An HTTP error is raised with its status first in the text, `[429] ...` / `[422] ...`, the wording langchain-nvidia uses.
So core/retry.py retries 429 and 5xx and fails other errors at once, and CachedEmbeddings remembers a 4xx as a refusal.
"""

import requests
from langchain_core.embeddings import Embeddings

from core.config import REQUEST_TIMEOUT
from core.deepinfra import BASE_URL, api_key

ERROR_BODY_CHARS = 300  # the start of the reply body, enough to read the reason


class DeepInfraEmbeddings(Embeddings):
    def __init__(self, model_id: str, query_format: str, passage_format: str):
        self.model_id = model_id
        self.query_format = query_format  # text put before a query, e.g. "query: " (the text itself is not changed)
        self.passage_format = passage_format

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self._post([self.passage_format + t for t in texts]) if texts else []

    def embed_query(self, text: str) -> list[float]:
        return self._post([self.query_format + text])[0]

    def _post(self, inputs: list[str]) -> list[list[float]]:
        response = requests.post(
            f"{BASE_URL}/embeddings",
            json={"model": self.model_id, "input": inputs, "encoding_format": "float"},
            headers={"Authorization": f"Bearer {api_key()}"},
            timeout=REQUEST_TIMEOUT,
        )
        if response.status_code >= 400:
            raise RuntimeError(f"[{response.status_code}] {response.text[:ERROR_BODY_CHARS]}")
        data = response.json()["data"]
        # the order the texts were sent in; a reply without `index` keeps its own order
        ordered = sorted(enumerate(data), key=lambda pair: pair[1].get("index", pair[0]))
        if len(ordered) != len(inputs):
            raise ValueError(f"DeepInfra returned {len(ordered)} vectors for {len(inputs)} texts")
        return [row["embedding"] for _, row in ordered]
