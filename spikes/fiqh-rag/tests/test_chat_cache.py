"""The chat cache must never answer one model's prompt with another model's (or another setting's) stored reply."""

from core.disk_chat_cache import DiskChatCache


def test_each_model_setup_has_its_own_key():
    keys = {
        DiskChatCache(ns)._key("prompt", "llm")
        for ns in ("", "model-a|thinking=False", "model-b|thinking=False", "model-a|thinking=True")
    }
    assert len(keys) == 4


def test_the_default_setup_keeps_the_old_key():
    from core.store import STORE

    assert DiskChatCache("")._key("prompt", "llm") == STORE.key("chat", "llm", "prompt")
