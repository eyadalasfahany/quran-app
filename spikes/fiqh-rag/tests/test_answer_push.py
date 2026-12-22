"""AnswerPush: the payload per language and status, the header, one retry, Expo's refusals, and no token in a report.
The post is a fake; nothing reaches the network."""

import json
import threading
import time

import httpx
import pytest

from core.answer_push import EXPO_URL, LONGEST, PREVIEW, AnswerPush
from core.push_target import PushTarget

TOKEN = "ExponentPushToken[abc-123_XYZ]"


class FakePost:
    """Each call gets the next reply: an httpx.Response, or an exception to raise."""

    def __init__(self, *replies):
        self.replies, self.calls = list(replies), []

    def __call__(self, url, **kwargs):
        self.calls.append((url, kwargs))
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply


def ok() -> httpx.Response:
    return httpx.Response(200, json={"data": {"status": "ok", "id": "t-1"}})


def refused(error: str, message: str = "x") -> httpx.Response:
    return httpx.Response(200, json={"data": {"status": "error", "message": message, "details": {"error": error}}})


def wait_until(done, seconds: float = 5.0) -> None:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if done():
            return
        time.sleep(0.01)
    raise AssertionError("the push did not finish")


def run_send(*replies, token: str | None = None, locale: str = "ar", status: str = "done", answer=None):
    post = FakePost(*replies)
    lines: list[str] = []
    push = AnswerPush(access_token=token, report=lines.append, post=post, pause=0)
    push.send(PushTarget.parse(TOKEN, locale), status, answer)
    wait_until(lambda: lines)
    return post, lines


@pytest.mark.parametrize(
    ("locale", "status", "title", "body"),
    [
        ("ar", "done", "طيبة", "إجابة سؤالك جاهزة"),
        ("en", "done", "Taybah", "Your answer is ready"),
        ("ar", "failed", "طيبة", "تعذّر إكمال الإجابة، اسأل مرة أخرى"),
        ("en", "failed", "Taybah", "We couldn't finish the answer. Please ask again."),
    ],
)
def test_the_payload_is_the_fixed_text_in_the_readers_language(locale, status, title, body):
    post, lines = run_send(ok(), locale=locale, status=status)
    assert post.calls[0][0] == EXPO_URL == "https://exp.host/--/api/v2/push/send"
    assert post.calls[0][1]["json"] == {
        "to": TOKEN,
        "title": title,
        "body": body,
        "sound": "default",
        "channelId": "fiqh",
        "data": {"route": "/fiqh"},
    }
    assert post.calls[0][1]["timeout"] == 10
    assert lines == ["push: sent"]


def answer_with(*texts: str) -> dict:
    return {"summary": {"sentences": [{"text": t, "cites": [1]} for t in texts]}}


def shown(**kwargs) -> tuple[str, str]:
    post, lines = run_send(ok(), **kwargs)
    assert lines == ["push: sent"]
    return post.calls[0][1]["json"]["title"], post.calls[0][1]["json"]["body"]


@pytest.mark.parametrize(("locale", "title"), [("ar", "ملخص آلي، وليس فتوى"), ("en", "Automatic summary, not a fatwa")])
def test_a_finished_answer_shows_its_summary_labelled_as_automatic(locale, title):
    assert shown(locale=locale, answer=answer_with("جملة أولى.", "جملة ثانية.")) == (title, "جملة أولى. جملة ثانية.")


def test_only_whole_sentences_are_shown():
    first, second = "أ" * (PREVIEW - 10), "ب" * 50
    assert shown(answer=answer_with(first, second, "ج"))[1] == first  # stops at the first that does not fit
    long_first = "أ" * (PREVIEW + 100)
    assert shown(answer=answer_with(long_first, "ب"))[1] == long_first  # the first is never cut


@pytest.mark.parametrize(
    "answer", [None, {}, {"summary": None}, answer_with(), answer_with("  "), answer_with("أ" * (LONGEST + 1))]
)
def test_without_a_summary_to_show_the_text_is_fixed(answer):
    assert shown(answer=answer) == ("طيبة", "إجابة سؤالك جاهزة")


def test_a_failed_run_never_shows_a_summary():
    assert shown(status="failed", answer=answer_with("جملة."))[1] == "تعذّر إكمال الإجابة، اسأل مرة أخرى"


def test_the_longest_text_stays_under_the_4_kb_limit():
    post, _ = run_send(ok(), answer=answer_with("أ" * LONGEST))
    assert len(json.dumps(post.calls[0][1]["json"], ensure_ascii=False).encode()) < 4096


def test_a_broken_answer_is_reported_by_type_and_never_raised():
    post, lines = run_send(answer={"summary": {"sentences": [{}]}})
    assert post.calls == [] and lines == ["push: failed (KeyError)"]


def test_the_authorization_header_is_sent_only_with_an_access_token():
    post, _ = run_send(ok(), token="secret-access")
    assert post.calls[0][1]["headers"] == {"Authorization": "Bearer secret-access"}
    post, _ = run_send(ok())
    assert post.calls[0][1]["headers"] == {}


def test_a_5xx_is_retried_once_and_then_sent():
    post, lines = run_send(httpx.Response(503), ok())
    assert len(post.calls) == 2
    assert lines == ["push: sent"]


def test_two_5xx_replies_drop_the_push_after_one_retry():
    post, lines = run_send(httpx.Response(503), httpx.Response(502))
    assert len(post.calls) == 2
    assert lines == ["push: failed (502)"]


def test_a_4xx_is_not_retried():
    post, lines = run_send(httpx.Response(400), ok())
    assert len(post.calls) == 1
    assert lines == ["push: failed (400)"]


def test_a_transport_error_is_retried_once_then_reported_by_name():
    post, lines = run_send(httpx.ConnectTimeout("slow"), ok())
    assert len(post.calls) == 2 and lines == ["push: sent"]
    post, lines = run_send(httpx.ConnectTimeout("slow"), httpx.ConnectTimeout("slow"))
    assert len(post.calls) == 2 and lines == ["push: failed (ConnectTimeout)"]


def test_an_expo_refusal_in_a_200_is_reported_with_its_error_name():
    post, lines = run_send(refused("InvalidCredentials"))
    assert len(post.calls) == 1
    assert lines == ["push: refused (InvalidCredentials)"]


def test_a_refusal_given_as_a_one_item_list_is_read_the_same():
    listed = httpx.Response(200, json={"data": [{"status": "error", "details": {"error": "DeviceNotRegistered"}}]})
    _, lines = run_send(listed)
    assert lines == ["push: refused (DeviceNotRegistered)"]


@pytest.mark.parametrize(
    "reply",
    [
        httpx.Response(200, json={"data": "nope"}),
        httpx.Response(200, json={"data": [1, 2]}),
        httpx.Response(200, json={"data": {"status": "error"}}),
        httpx.Response(200, json={"data": {"status": "error", "details": {"error": "bad name!"}}}),
        httpx.Response(200, text="not json"),
    ],
)
def test_an_unexpected_reply_shape_is_refused_as_unknown(reply):
    _, lines = run_send(reply)
    assert lines == ["push: refused (unknown)"]


def test_the_token_never_appears_in_a_report():
    cases = [
        (refused("InvalidCredentials", message=f"bad {TOKEN}"),),
        (httpx.Response(400, text=TOKEN),),
        (httpx.ConnectTimeout(TOKEN), httpx.ConnectTimeout(TOKEN)),
        (ValueError(TOKEN),),
        (ok(),),
    ]
    for replies in cases:
        _, lines = run_send(*replies)
        assert lines and all(TOKEN not in line for line in lines)


def test_an_unexpected_exception_is_reported_by_type_and_never_escapes():
    _, lines = run_send(ValueError("ExponentPushToken[secret]"))
    assert lines == ["push: failed (ValueError)"]


def test_send_returns_at_once_while_the_post_is_still_running():
    release = threading.Event()

    def slow_post(url, **kwargs):
        release.wait(timeout=5)
        return ok()

    lines: list[str] = []
    push = AnswerPush(access_token=None, report=lines.append, post=slow_post, pause=0)
    started = time.monotonic()
    push.send(PushTarget.parse(TOKEN, "en"), "done")
    assert time.monotonic() - started < 1
    assert lines == []
    release.set()
    wait_until(lambda: lines)
    assert lines == ["push: sent"]
