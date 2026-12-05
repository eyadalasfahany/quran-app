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


def test_a_refused_batch_is_split_in_halves_not_sent_one_by_one(embedder):
    texts = [f"نص {n}" for n in range(16)]
    texts[11] = "نص ممنوع"
    out = embedder.embed_documents_or_none(texts)
    assert [v is None for v in out] == [n == 11 for n in range(16)]  # only the refused text, in its place
    assert [v[1] for v in out if v] == [float(len(t)) for n, t in enumerate(texts) if n != 11]  # order kept
    assert len(embedder.client.sent) <= 9  # 1 + 2 per halving (16 → 8 → 4 → 2 → 1); one by one would be 17


def test_a_batch_refused_only_as_a_whole_costs_three_requests_and_refuses_nothing(embedder):
    class Together(FakeClient):
        """Refuses a batch only when two texts arrive together; each passes on its own."""

        def embed_documents(self, texts):
            self.sent.append(list(texts))
            if "نص أ" in texts and "نص ب" in texts:
                raise ApiError("[422] input rejected by content safety screening")
            return [[1.0, float(len(t))] for t in texts]

    embedder.client = Together()
    texts = ["نص أ", "نص ثان", "نص ثالث", "نص ب"]
    out = embedder.embed_documents_or_none(texts)
    assert all(v is not None for v in out)
    assert len(embedder.client.sent) == 3  # the batch, then its two halves
    assert not any(embedder._is_refused(t) for t in texts)


def test_splitting_sends_every_text_unchanged(embedder):
    texts = ["قال الشافعي: لا ينقض.", "نص ممنوع", "وَقَالَ أَحْمَدُ: يَنْقُضُ", "نص رابع "]  # tashkeel and a trailing space
    embedder.embed_documents_or_none(texts)
    sent = {t for batch in embedder.client.sent for t in batch}
    assert sent == set(texts)  # byte for byte: nothing trimmed, normalized or cut
