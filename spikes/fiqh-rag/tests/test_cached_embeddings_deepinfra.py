"""A DeepInfra embedder: its own limiter, its own cache identity (format included), and the NVIDIA path unchanged.
requests.post and the limiter are mocked; the cache is a temporary file."""

import pytest

from core import cached_embeddings, deepinfra, deepinfra_embeddings
from core.cached_embeddings import CachedEmbeddings
from core.config import EMBED_MODEL
from core.deepinfra_embeddings import DeepInfraEmbeddings
from core.limiter import DEEPINFRA_LIMITER, LIMITER
from core.store import Store

NEMOTRON = "nvidia/Nemotron-3.5-Embed-1B-BF16"
PLACEHOLDER_KEY = "test-placeholder-key-not-real"


class Reply:
    status_code = 200

    def __init__(self, n):
        self.n = n

    def json(self):
        return {"data": [{"index": i, "embedding": [float(i), 0.5]} for i in range(self.n)]}


@pytest.fixture
def store(tmp_path, monkeypatch):
    s = Store(tmp_path / "cache.sqlite")
    monkeypatch.setattr(cached_embeddings, "STORE", s)
    return s


@pytest.fixture
def sent(monkeypatch):
    """Every request to DeepInfra, and every limiter acquire, recorded."""
    monkeypatch.setenv(deepinfra.KEY_VAR, PLACEHOLDER_KEY)
    requests_sent, acquires = [], []

    def fake_post(url, **kwargs):
        requests_sent.append(kwargs["json"]["input"])
        return Reply(len(kwargs["json"]["input"]))

    monkeypatch.setattr(deepinfra_embeddings.requests, "post", fake_post)
    monkeypatch.setattr(DEEPINFRA_LIMITER, "acquire", lambda *a, **k: acquires.append(1) or True)
    return requests_sent, acquires


def test_a_deepinfra_model_gets_its_format_in_the_identity_and_its_own_client():
    e = CachedEmbeddings(f"deepinfra:{NEMOTRON}")
    assert e.model == f"deepinfra:{NEMOTRON}|prefixed"
    assert isinstance(e.client, DeepInfraEmbeddings)
    assert (e.client.model_id, e.client.query_format, e.client.passage_format) == (NEMOTRON, "query: ", "passage: ")
    assert e.limiter is DEEPINFRA_LIMITER


def test_each_format_of_a_model_has_its_own_identity():
    plain = CachedEmbeddings(f"deepinfra:{NEMOTRON}|plain")
    prefixed = CachedEmbeddings(f"deepinfra:{NEMOTRON}")
    assert plain.model != prefixed.model


def test_an_nvidia_model_is_built_as_before(monkeypatch):
    built = {}

    class FakeNvidia:
        def __init__(self, **kwargs):
            built.update(kwargs)

    monkeypatch.setattr(cached_embeddings, "NVIDIAEmbeddings", FakeNvidia)
    e = CachedEmbeddings()
    assert e.model == EMBED_MODEL
    assert built == {"model": EMBED_MODEL, "truncate": "NONE"}
    assert e.limiter is LIMITER


def test_deepinfra_vectors_are_cached_under_their_own_identity_never_the_nvidia_key(store):
    text = "نص تجريبي — ليس حكمًا"
    e = CachedEmbeddings(f"deepinfra:{NEMOTRON}")
    nvidia_key = store.key("embed", EMBED_MODEL, "passage", text)
    deepinfra_key = store.key("embed", e.model, "passage", text)
    assert nvidia_key != deepinfra_key


def test_a_second_embedding_of_the_same_text_costs_no_request(store, sent):
    requests_sent, acquires = sent
    e = CachedEmbeddings(f"deepinfra:{NEMOTRON}")
    first = e.embed_documents(["نص تجريبي ١", "نص تجريبي ٢"])
    assert requests_sent == [["passage: نص تجريبي ١", "passage: نص تجريبي ٢"]] and len(acquires) == 1
    requests_sent.clear()
    acquires.clear()
    assert e.embed_documents(["نص تجريبي ١", "نص تجريبي ٢"]) == first
    assert requests_sent == [] and acquires == []


def test_a_query_is_embedded_with_the_query_format_and_cached_on_the_plain_text(store, sent):
    requests_sent, _ = sent
    e = CachedEmbeddings(f"deepinfra:{NEMOTRON}")
    e.embed_query("سؤال تجريبي؟")
    assert requests_sent == [["query: سؤال تجريبي؟"]]
    requests_sent.clear()
    e.embed_query("سؤال تجريبي؟")
    assert requests_sent == []  # the second call is a cache hit
