"""A text the API refused once is never sent again, not even inside a batch."""

import pytest

from core import cached_embeddings
from core.cached_embeddings import CachedEmbeddings
from core.store import Store


class ApiError(Exception):
    """langchain-nvidia raises a plain Exception whose message starts with the HTTP status."""


class FakeClient:
    """Refuses any batch that contains «ممنوع»; counts the texts it is sent."""

    def __init__(self):
        self.sent = []

    def embed_documents(self, texts):
        self.sent.append(list(texts))
        if any("ممنوع" in t for t in texts):
            raise ApiError("[422] input rejected by content safety screening")
        return [[1.0, float(len(t))] for t in texts]


@pytest.fixture
def embedder(tmp_path, monkeypatch):
    monkeypatch.setattr(cached_embeddings, "STORE", Store(tmp_path / "cache.sqlite"))
    monkeypatch.setattr(cached_embeddings.LIMITER, "acquire", lambda *a, **k: True)
    e = CachedEmbeddings.__new__(CachedEmbeddings)
    e.model, e.client = "fake", FakeClient()
    e.lock = __import__("threading").Lock()
    return e


def test_a_refused_text_costs_one_request_once(embedder):
    texts = ["نص أول", "نص ممنوع", "نص ثالث"]
    first = embedder.embed_documents_or_none(texts)
    assert first[1] is None and first[0] and first[2]
    embedder.client.sent.clear()
    second = embedder.embed_documents_or_none(texts + ["نص جديد"])
    assert second[1] is None
    assert all("نص ممنوع" not in batch for batch in embedder.client.sent)  # not resent, not even in a batch
    assert embedder.client.sent == [["نص جديد"]]  # only the new text goes out


def test_an_outage_is_never_remembered_as_a_refusal(embedder, monkeypatch):
    class Down(FakeClient):
        def embed_documents(self, texts):
            raise ApiError("[503] Service temporarily unavailable")

    embedder.client = Down()
    monkeypatch.setattr(cached_embeddings, "with_retries", lambda call, *a, **k: call(*a, **k))  # no waiting
    with pytest.raises(ApiError):
        embedder.embed_documents_or_none(["نص أول"])
    embedder.client = FakeClient()
    assert embedder.embed_documents_or_none(["نص أول"])[0]  # embedded normally once the API is back
