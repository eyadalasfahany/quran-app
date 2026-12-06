"""Timed embedder: delegates unchanged, records each call, and replaces the embedder in every module holding it.

Placeholder text only («نص تجريبي — ليس حكمًا»); the inner embedder is a fake."""

import sys
import types

from core.timed_embedder import TimedEmbedder

PLACEHOLDER = "نص تجريبي — ليس حكمًا"


class FakeInner:
    def __init__(self):
        self.result = [[0.1, 0.2]]

    def embed_query(self, text):
        self.result = [0.5]
        return self.result

    def embed_documents(self, texts):
        return self.result

    def embed_documents_or_none(self, texts):
        return [None, [0.3]]


def test_delegates_and_returns_the_inner_result_unchanged():
    inner = FakeInner()
    timed = TimedEmbedder(inner)
    assert timed.embed_query(PLACEHOLDER) is inner.result
    documents = timed.embed_documents([PLACEHOLDER])
    assert documents is inner.result
    assert timed.embed_documents_or_none([PLACEHOLDER, PLACEHOLDER]) == [None, [0.3]]


def test_records_method_texts_and_characters():
    timed = TimedEmbedder(FakeInner())
    timed.embed_query(PLACEHOLDER)
    timed.embed_documents([PLACEHOLDER, "ab"])
    timed.embed_documents_or_none([PLACEHOLDER])
    calls = timed.calls()
    assert [c.method for c in calls] == ["embed_query", "embed_documents", "embed_documents_or_none"]
    assert [(c.texts, c.chars) for c in calls] == [
        (1, len(PLACEHOLDER)),
        (2, len(PLACEHOLDER) + 2),
        (1, len(PLACEHOLDER)),
    ]
    assert all(c.seconds >= 0 for c in calls)


def test_a_failing_call_is_still_recorded_and_raised():
    class Broken(FakeInner):
        def embed_query(self, text):
            raise RuntimeError("[503] down")

    timed = TimedEmbedder(Broken())
    try:
        timed.embed_query(PLACEHOLDER)
    except RuntimeError:
        pass
    else:
        raise AssertionError("the error must reach the caller")
    assert [c.method for c in timed.calls()] == ["embed_query"]


def test_install_replaces_the_embedder_in_every_module_that_holds_it(monkeypatch):
    inner, other = FakeInner(), FakeInner()
    holder_a = types.ModuleType("fake_holder_a")
    holder_a.EMBEDDER = inner
    holder_b = types.ModuleType("fake_holder_b")
    holder_b.EMBEDDER = inner
    untouched = types.ModuleType("fake_holder_c")
    untouched.EMBEDDER = other
    for module in (holder_a, holder_b, untouched):
        monkeypatch.setitem(sys.modules, module.__name__, module)

    timed = TimedEmbedder(inner)
    timed.install()
    assert holder_a.EMBEDDER is timed and holder_b.EMBEDDER is timed
    assert untouched.EMBEDDER is other
