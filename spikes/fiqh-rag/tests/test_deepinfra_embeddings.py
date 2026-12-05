"""DeepInfra embeddings with requests.post mocked: the request, the order, the formats, and the error wording that the
retry rules and the refusal rule read. No network."""

import pytest
import requests

from core import deepinfra, deepinfra_embeddings
from core.cached_embeddings import _is_refusal
from core.config import REQUEST_TIMEOUT
from core.deepinfra import BASE_URL
from core.deepinfra_embeddings import ERROR_BODY_CHARS, DeepInfraEmbeddings
from core.retry import is_transient

PLACEHOLDER_KEY = "test-placeholder-key-not-real"
NEMOTRON = "nvidia/Nemotron-3.5-Embed-1B-BF16"


class Reply:
    def __init__(self, status_code=200, body=None, text=""):
        self.status_code = status_code
        self._body = body
        self.text = text

    def json(self):
        return self._body


@pytest.fixture
def posted(monkeypatch):
    """Records each requests.post call; the reply is set by the test through `reply`."""
    monkeypatch.setenv(deepinfra.KEY_VAR, PLACEHOLDER_KEY)
    calls = []
    state = {"reply": None}

    def fake_post(url, **kwargs):
        calls.append((url, kwargs))
        return state["reply"]

    monkeypatch.setattr(deepinfra_embeddings.requests, "post", fake_post)
    return calls, state


def vectors_reply(n, shuffled=False):
    rows = [{"index": i, "embedding": [float(i), 1.0]} for i in range(n)]
    return Reply(body={"data": list(reversed(rows)) if shuffled else rows})


def test_the_request_goes_to_the_embeddings_route_with_the_model_input_and_float_encoding(posted):
    calls, state = posted
    state["reply"] = vectors_reply(2)
    DeepInfraEmbeddings(NEMOTRON, "query: ", "passage: ").embed_documents(["نص تجريبي ١ — ليس حكمًا", "نص تجريبي ٢"])
    url, kwargs = calls[0]
    assert url == f"{BASE_URL}/embeddings"
    assert kwargs["json"] == {
        "model": NEMOTRON,
        "input": ["passage: نص تجريبي ١ — ليس حكمًا", "passage: نص تجريبي ٢"],
        "encoding_format": "float",
    }
    assert kwargs["timeout"] == REQUEST_TIMEOUT
    assert kwargs["headers"] == {"Authorization": f"Bearer {PLACEHOLDER_KEY}"}


def test_a_query_gets_the_query_format_and_a_passage_the_passage_format(posted):
    calls, state = posted
    state["reply"] = vectors_reply(1)
    DeepInfraEmbeddings(NEMOTRON, "query: ", "passage: ").embed_query("سؤال تجريبي؟")
    assert calls[0][1]["json"]["input"] == ["query: سؤال تجريبي؟"]


def test_the_text_itself_is_sent_unchanged_after_the_format(posted):
    calls, state = posted
    state["reply"] = vectors_reply(1)
    text = "نص تجريبي: مَرْحَبًا ليس حكمًا.  "  # tashkeel, a colon and trailing spaces: byte for byte
    DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents([text])
    assert calls[0][1]["json"]["input"] == [text]


def test_vectors_come_back_in_the_order_the_texts_were_sent(posted):
    _, state = posted
    state["reply"] = vectors_reply(3, shuffled=True)
    out = DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents(["أ", "ب", "ج"])
    assert out == [[0.0, 1.0], [1.0, 1.0], [2.0, 1.0]]


def test_an_empty_list_sends_no_request(posted):
    calls, _ = posted
    assert DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents([]) == []
    assert calls == []


def test_a_429_is_retried_as_transient(posted):
    _, state = posted
    state["reply"] = Reply(429, text='{"error": "rate limit"}')
    with pytest.raises(RuntimeError) as error:
        DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents(["أ"])
    assert str(error.value).startswith("[429] ")
    assert is_transient(error.value)


def test_a_5xx_is_retried_as_transient(posted):
    _, state = posted
    state["reply"] = Reply(503, text="unavailable")
    with pytest.raises(RuntimeError) as error:
        DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents(["أ"])
    assert is_transient(error.value)


def test_a_422_is_a_refusal_that_is_not_retried(posted):
    _, state = posted
    state["reply"] = Reply(422, text='{"detail": "input rejected"}')
    with pytest.raises(RuntimeError) as error:
        DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents(["أ"])
    assert str(error.value).startswith("[422] ")
    assert not is_transient(error.value)
    assert _is_refusal(error.value)


def test_the_reply_body_is_cut_to_the_first_300_characters(posted):
    _, state = posted
    state["reply"] = Reply(400, text="x" * 1000)
    with pytest.raises(RuntimeError) as error:
        DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents(["أ"])
    assert str(error.value) == "[400] " + "x" * ERROR_BODY_CHARS


def test_a_reply_with_too_few_vectors_is_an_error_not_a_silent_gap(posted):
    _, state = posted
    state["reply"] = Reply(body={"data": [{"index": 0, "embedding": [1.0]}]})
    with pytest.raises(ValueError, match="1 vectors for 2 texts"):
        DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents(["أ", "ب"])


def test_a_connection_timeout_is_transient(monkeypatch):
    monkeypatch.setenv(deepinfra.KEY_VAR, PLACEHOLDER_KEY)

    def timeout(*args, **kwargs):
        raise requests.exceptions.Timeout("timed out")

    monkeypatch.setattr(deepinfra_embeddings.requests, "post", timeout)
    with pytest.raises(requests.exceptions.Timeout) as error:
        DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents(["أ"])
    assert is_transient(error.value)


def test_a_reply_without_index_keeps_its_own_order(posted):
    _, state = posted
    state["reply"] = Reply(body={"data": [{"embedding": [0.0]}, {"embedding": [1.0]}]})
    assert DeepInfraEmbeddings(NEMOTRON, "", "").embed_documents(["أ", "ب"]) == [[0.0], [1.0]]
