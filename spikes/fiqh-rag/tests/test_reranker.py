"""The reranker client: NVIDIA's rankings are put back at their own index and turned into probabilities with the sigmoid;
DeepInfra's scores pass through; the cache sends only texts it has not seen; 400 is raised at once, 429 and timeouts are
retried; a request carries at most 64 texts. httpx.post is replaced by a fake; no network. Placeholder text only."""

import httpx
import pytest

from core import deepinfra, reranker, retry
from core.limiter import DEEPINFRA_LIMITER, LIMITER
from core.reranker import CHUNK, Reranker, sigmoid
from core.store import Store

NVIDIA_MODEL = "nvidia:nvidia/nemotron-3.5-rerank-8b"
DEEPINFRA_MODEL = "deepinfra:Qwen/Qwen3-Reranker-8B"
PLACEHOLDER_KEY = "test-placeholder-key-not-real"
QUERY = "سؤال تجريبي"


class Reply:
    def __init__(self, status_code=200, body=None, text=""):
        self.status_code, self.body, self.text = status_code, body, text

    def json(self):
        return self.body


def sentence(n: int) -> str:
    return f"نص تجريبي {n} — ليس حكمًا."


@pytest.fixture
def store(tmp_path, monkeypatch):
    s = Store(tmp_path / "cache.sqlite")
    monkeypatch.setattr(reranker, "STORE", s)
    return s


@pytest.fixture
def env(monkeypatch):
    monkeypatch.setenv("NVIDIA_API_KEY", PLACEHOLDER_KEY)
    monkeypatch.setenv(deepinfra.KEY_VAR, PLACEHOLDER_KEY)
    monkeypatch.setattr(retry, "PAUSE", 0)  # no pauses in tests


@pytest.fixture
def sent(monkeypatch, env):
    """Each request is recorded; the replies come from respond(url, json) (default: a valid reply). Each limiter turn
    is counted."""
    calls, turns = [], []
    replies = {"respond": None}

    def fake_post(url, **kwargs):
        calls.append({"url": url, "json": kwargs["json"], "headers": kwargs["headers"], "timeout": kwargs["timeout"]})
        if replies["respond"] is not None:
            return replies["respond"](url, kwargs["json"])
        return default_reply(url, kwargs["json"])

    monkeypatch.setattr(reranker.httpx, "post", fake_post)
    monkeypatch.setattr(LIMITER, "acquire", lambda *a, **k: turns.append("nvidia") or True)
    monkeypatch.setattr(DEEPINFRA_LIMITER, "acquire", lambda *a, **k: turns.append("deepinfra") or True)
    return calls, turns, replies


def default_reply(url: str, body: dict) -> Reply:
    """NVIDIA: rankings listed by score (here the reverse of the index order), logit = the index.
    DeepInfra: scores in order, 0.1 more for each place."""
    if "rankings" in url or "reranking" in url:
        n = len(body["passages"])
        return Reply(body={"rankings": [{"index": i, "logit": float(i)} for i in reversed(range(n))]})
    return Reply(body={"scores": [min(1.0, 0.1 * (i + 1)) for i in range(len(body["documents"]))]})


def test_sigmoid_is_the_logistic_function_and_does_not_overflow():
    assert sigmoid(0) == 0.5
    assert sigmoid(2.0) == pytest.approx(0.8807970779778823)
    assert sigmoid(-2.0) == pytest.approx(1 - 0.8807970779778823)
    assert sigmoid(-1000) == 0.0 and sigmoid(1000) == 1.0


def test_a_nvidia_model_string_is_split_and_the_key_is_not_in_the_request_body(store, sent):
    calls, _, _ = sent
    r = Reranker(NVIDIA_MODEL)
    assert (r.provider, r.model_id, r.limiter) == ("nvidia", "nvidia/nemotron-3.5-rerank-8b", LIMITER)
    r.scores(QUERY, [sentence(0), sentence(1)])
    assert calls[0]["url"] == "https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-8b/reranking"
    assert calls[0]["json"] == {
        "model": "nvidia/nemotron-3.5-rerank-8b",
        "query": {"text": QUERY},
        "passages": [{"text": sentence(0)}, {"text": sentence(1)}],
    }
    assert calls[0]["headers"] == {"Authorization": f"Bearer {PLACEHOLDER_KEY}", "Accept": "application/json"}
    assert "Authorization" not in calls[0]["json"]


def test_nvidia_rankings_out_of_order_go_back_to_their_index_with_the_sigmoid(store, sent):
    calls, _, replies = sent
    replies["respond"] = lambda url, body: Reply(
        body={"rankings": [{"index": 2, "logit": 3.0}, {"index": 0, "logit": -1.5}, {"index": 1, "logit": 0.0}]}
    )
    probabilities = Reranker(NVIDIA_MODEL).scores(QUERY, ["a", "b", "c"])
    assert probabilities == pytest.approx([sigmoid(-1.5), sigmoid(0.0), sigmoid(3.0)])
    assert len(calls) == 1


def test_a_deepinfra_model_sends_one_query_per_document_and_passes_the_scores_through(store, sent):
    calls, turns, _ = sent
    r = Reranker(DEEPINFRA_MODEL)
    assert (r.provider, r.model_id, r.limiter) == ("deepinfra", "Qwen/Qwen3-Reranker-8B", DEEPINFRA_LIMITER)
    probabilities = r.scores(QUERY, [sentence(0), sentence(1), sentence(2)])
    assert probabilities == pytest.approx([0.1, 0.2, 0.3])
    assert calls[0]["url"] == "https://api.deepinfra.com/v1/inference/Qwen/Qwen3-Reranker-8B"
    assert calls[0]["json"] == {"queries": [QUERY] * 3, "documents": [sentence(0), sentence(1), sentence(2)]}
    assert calls[0]["headers"] == {"Authorization": f"Bearer {PLACEHOLDER_KEY}"}
    assert turns == ["deepinfra"]


def test_a_model_string_with_no_known_prefix_is_refused():
    with pytest.raises(ValueError):
        Reranker("nemotron-rerank")


def test_a_cache_hit_sends_no_request(store, sent):
    calls, turns, _ = sent
    r = Reranker(DEEPINFRA_MODEL)
    first = r.scores(QUERY, [sentence(0), sentence(1)])
    second = r.scores(QUERY, [sentence(0), sentence(1)])
    assert second == first
    assert len(calls) == 1 and len(turns) == 1


def test_only_the_texts_not_yet_cached_are_sent(store, sent):
    calls, _, _ = sent
    r = Reranker(DEEPINFRA_MODEL)
    r.scores(QUERY, [sentence(0), sentence(1)])
    out = r.scores(QUERY, [sentence(1), sentence(2)])
    assert calls[1]["json"]["documents"] == [sentence(2)]
    assert len(out) == 2 and out[0] == pytest.approx(0.2)


def test_the_cache_is_per_model_and_per_query(store, sent):
    calls, _, _ = sent
    Reranker(DEEPINFRA_MODEL).scores(QUERY, [sentence(0)])
    Reranker(DEEPINFRA_MODEL).scores("سؤال آخر", [sentence(0)])
    Reranker(NVIDIA_MODEL).scores(QUERY, [sentence(0)])
    assert len(calls) == 3


def test_a_duplicate_text_in_one_call_is_sent_once(store, sent):
    calls, _, _ = sent
    out = Reranker(DEEPINFRA_MODEL).scores(QUERY, [sentence(0), sentence(0)])
    assert len(calls) == 1 and calls[0]["json"]["documents"] == [sentence(0)]
    assert out[0] == out[1]


def test_more_than_64_texts_go_in_chunks(store, sent):
    calls, turns, _ = sent
    texts = [sentence(n) for n in range(CHUNK * 2 + 22)]
    out = Reranker(DEEPINFRA_MODEL).scores(QUERY, texts)
    assert [len(c["json"]["documents"]) for c in calls] == [CHUNK, CHUNK, 22]
    assert len(out) == len(texts) and len(turns) == 3


def test_an_empty_list_sends_nothing(store, sent):
    calls, _, _ = sent
    assert Reranker(DEEPINFRA_MODEL).scores(QUERY, []) == []
    assert calls == []


def test_a_400_is_raised_at_once_and_not_retried(store, sent):
    calls, _, replies = sent
    replies["respond"] = lambda url, body: Reply(status_code=400, text="bad request")
    with pytest.raises(RuntimeError, match=r"^\[400\]"):
        Reranker(DEEPINFRA_MODEL).scores(QUERY, [sentence(0)])
    assert len(calls) == 1


def test_a_429_is_retried_and_then_succeeds(store, sent):
    calls, turns, replies = sent
    answers = iter([Reply(status_code=429, text="slow down")])
    replies["respond"] = lambda url, body: next(answers, None) or default_reply(url, body)
    probabilities = Reranker(DEEPINFRA_MODEL).scores(QUERY, [sentence(0)])
    assert probabilities == pytest.approx([0.1])
    assert len(calls) == 2 and len(turns) == 2  # every attempt takes a turn at the limiter


def test_a_timeout_is_retried(store, sent):
    calls, _, replies = sent
    seen = []

    def first_times_out(url, body):
        seen.append(url)
        if len(seen) == 1:
            raise httpx.ReadTimeout("too slow")
        return default_reply(url, body)

    replies["respond"] = first_times_out
    probabilities = Reranker(DEEPINFRA_MODEL).scores(QUERY, [sentence(0)])
    assert probabilities == pytest.approx([0.1]) and len(calls) == 2


def test_a_failed_request_caches_nothing(store, sent):
    _, _, replies = sent
    replies["respond"] = lambda url, body: Reply(status_code=400, text="bad")
    with pytest.raises(RuntimeError):
        Reranker(DEEPINFRA_MODEL).scores(QUERY, [sentence(0)])
    replies["respond"] = None
    assert Reranker(DEEPINFRA_MODEL).scores(QUERY, [sentence(0)]) == pytest.approx([0.1])


def test_a_reply_with_the_wrong_number_of_rankings_is_an_error(store, sent):
    _, _, replies = sent
    replies["respond"] = lambda url, body: Reply(body={"rankings": [{"index": 0, "logit": 1.0}]})
    with pytest.raises(ValueError):
        Reranker(NVIDIA_MODEL).scores(QUERY, ["a", "b"])


def test_a_missing_key_is_an_error_that_does_not_print_it(store, sent, monkeypatch):
    monkeypatch.delenv(deepinfra.KEY_VAR, raising=False)
    with pytest.raises(RuntimeError) as error:
        Reranker(DEEPINFRA_MODEL).scores(QUERY, [sentence(0)])
    assert deepinfra.KEY_VAR in str(error.value) and PLACEHOLDER_KEY not in str(error.value)
