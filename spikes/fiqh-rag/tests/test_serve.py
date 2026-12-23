"""The HTTP service end to end on 127.0.0.1 with a fake runner (no API, no index): routes, keys, validation, queue,
failure codes. serve.py itself is only run to check that it refuses to start without its key."""

import http.client
import json
import os
import re
import subprocess
import sys
import threading
import time
from contextlib import contextmanager
from pathlib import Path

import pytest

from core.fiqh_http_server import FiqhHttpServer
from core.push_target import PushTarget
from core.question_runner import QuestionRunner
from tests.fake_graph import PLACEHOLDER, FakeGraph, custom, final, sample_state, summary
from tests.fake_push import SpyPush

KEY = "test-key-not-real"
ROOT = Path(__file__).resolve().parent.parent
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
DEVICE = "a" * 64


@contextmanager
def serving(graph):
    with serving_runner(graph) as server:
        yield server


@contextmanager
def serving_runner(graph, **runner_kwargs):
    runner = QuestionRunner(graph, report=lambda line: None, **runner_kwargs)
    server = FiqhHttpServer(("127.0.0.1", 0), runner, KEY, passages=1234)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield server
    finally:
        server.shutdown()
        server.server_close()


def call(
    server,
    method: str,
    path: str,
    body=None,
    key=KEY,
    raw: bytes | None = None,
    length: int | None = None,
    device: str | bool = True,
):
    conn = http.client.HTTPConnection("127.0.0.1", server.server_address[1], timeout=10)
    headers = {}
    if key is not None:
        headers["X-Fiqh-Key"] = key
    if device is True and method == "POST" and path == "/ask":
        headers["X-Fiqh-Device"] = DEVICE
    elif isinstance(device, str):
        headers["X-Fiqh-Device"] = device
    data = raw
    if data is None and body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
        headers["Content-Length"] = str(len(data) if length is None else length)
    conn.request(method, path, body=data, headers=headers)
    resp = conn.getresponse()
    text = resp.read().decode("utf-8")
    conn.close()
    return resp.status, text


def wait_done(server, run_id: str) -> dict:
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        _status, text = call(server, "GET", f"/ask/{run_id}")
        run = json.loads(text)
        if run["status"] in ("done", "failed"):
            return run
        time.sleep(0.01)
    raise AssertionError("run did not finish")


def test_health_needs_no_key_and_reports_the_passage_count_and_no_links_when_off():
    with serving(FakeGraph([])) as server:
        status, text = call(server, "GET", "/health", key=None)
    assert status == 200
    assert json.loads(text) == {"ok": True, "passages": 1234, "links": 0}


def test_health_reports_the_link_count_the_store_gave():
    runner = QuestionRunner(FakeGraph([]), report=lambda line: None)
    server = FiqhHttpServer(("127.0.0.1", 0), runner, KEY, passages=1234, links=56)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        status, text = call(server, "GET", "/health", key=None)
    finally:
        server.shutdown()
        server.server_close()
    assert status == 200
    assert json.loads(text)["links"] == 56


def test_wrong_or_missing_key_is_401_on_every_route():
    with serving(FakeGraph([])) as server:
        assert call(server, "POST", "/ask", {"question": "سؤال تجريبي"}, key="wrong")[0] == 401
        assert call(server, "POST", "/ask", {"question": "سؤال تجريبي"}, key=None)[0] == 401
        assert call(server, "GET", "/ask/00000000-0000-0000-0000-000000000000", key="wrong")[0] == 401


def test_post_ask_without_device_header_is_422():
    with serving(FakeGraph([])) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي"}, device=False)
    assert status == 422
    assert json.loads(text) == {"error": "invalid_device"}


@pytest.mark.parametrize(
    "body",
    [{"question": "ab"}, {"question": "   "}, {"question": "س" * 501}, {}, [], {"question": 12}],
)
def test_bad_questions_are_422(body):
    with serving(FakeGraph([])) as server:
        status, text = call(server, "POST", "/ask", body)
    assert status == 422
    assert json.loads(text) == {"error": "invalid_question"}


def test_a_body_that_is_not_json_is_422():
    with serving(FakeGraph([])) as server:
        assert call(server, "POST", "/ask", raw=b"{not json")[0] == 422


def test_an_oversized_body_is_413():
    with serving(FakeGraph([])) as server:
        assert call(server, "POST", "/ask", raw=b"{}", length=20000)[0] == 413


def test_a_valid_question_is_accepted_and_runs_to_an_answer():
    graph = FakeGraph([custom("retrieve", "hanafi"), final(sample_state())])
    with serving(graph) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي"})
        assert status == 202
        run_id = json.loads(text)["id"]
        assert UUID.fullmatch(run_id)
        run = wait_done(server, run_id)
    assert set(run) == {"id", "status", "progress", "answer", "error_code", "out_of_scope"}
    assert run["status"] == "done"
    assert run["progress"][0]["stage"] == "retrieve"
    assert len(run["answer"]["sections"]) == 5
    assert run["answer"]["sections"][0]["quotes"][0]["quote"] == PLACEHOLDER
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي"}


def test_unknown_and_malformed_ids_are_404():
    with serving(FakeGraph([])) as server:
        assert call(server, "GET", "/ask/00000000-0000-0000-0000-000000000000")[0] == 404
        assert call(server, "GET", "/ask/not-an-id")[0] == 404


def test_a_full_queue_is_429():
    gate = threading.Event()
    with serving(FakeGraph([final(sample_state())], gate=gate)) as server:
        try:
            status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي"})
            first = json.loads(text)["id"]
            deadline = time.monotonic() + 5
            while json.loads(call(server, "GET", f"/ask/{first}")[1])["status"] != "running":
                assert time.monotonic() < deadline
                time.sleep(0.01)
            for _ in range(3):
                assert call(server, "POST", "/ask", {"question": "سؤال تجريبي"})[0] == 202
            status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي"})
            assert status == 429
            assert json.loads(text) == {"error": "busy"}
        finally:
            gate.set()


def test_a_failed_run_carries_a_code_and_no_traceback():
    graph = FakeGraph([custom("retrieve", "hanafi")], error=RuntimeError("boom"))
    with serving(graph) as server:
        _, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي"})
        run = wait_done(server, json.loads(text)["id"])
        _, raw = call(server, "GET", f"/ask/{run['id']}")
    assert (run["status"], run["error_code"], run["answer"]) == ("failed", "run_failed", None)
    assert "Traceback" not in raw and "boom" not in raw


class HeldGraph:
    """Yields its parts; after the part at index `hold_after` it waits for `release` (the summary still being written)."""

    def __init__(self, parts: list, *, hold_after: int, release: threading.Event):
        self.parts, self.hold_after, self.release = parts, hold_after, release

    def stream(self, inputs: dict, **kwargs):
        for index, part in enumerate(self.parts):
            yield part
            if index == self.hold_after:
                self.release.wait(timeout=10)


def wait_for_status(server, run_id: str, status: str) -> dict:
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        run = json.loads(call(server, "GET", f"/ask/{run_id}")[1])
        if run["status"] == status:
            return run
        time.sleep(0.01)
    raise AssertionError(f"run did not reach {status}")


def test_a_partial_run_is_served_as_partial_then_done_with_the_summary():
    release = threading.Event()
    full = sample_state()
    with_summary = {**full, "summary": summary(("نص تجريبي — ليس حكمًا", [1]))}
    graph = HeldGraph(
        [custom("retrieve", "hanafi"), final(full), custom("summarize"), final(with_summary)],
        hold_after=1,
        release=release,
    )
    with serving(graph) as server:
        try:
            _, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي"})
            run_id = json.loads(text)["id"]
            partial = wait_for_status(server, run_id, "partial")
            assert set(partial) == {"id", "status", "progress", "answer", "error_code", "out_of_scope"}
            assert partial["error_code"] is None
            assert isinstance(partial["progress"], list) and partial["progress"][0]["stage"] == "retrieve"
            answer = partial["answer"]
            assert answer["summary"] is None
            assert answer["summary_pending"] is True
            assert answer["summary_dropped"] is False
            assert len(answer["sections"]) == 5
            assert answer["sections"][0]["quotes"][0]["quote"] == PLACEHOLDER
        finally:
            release.set()
        done = wait_done(server, run_id)
    assert done["status"] == "done"
    assert done["answer"]["summary_pending"] is False
    assert done["answer"]["summary_dropped"] is False
    assert done["answer"]["summary"] == {"sentences": [{"text": "نص تجريبي — ليس حكمًا", "cites": [1]}]}
    assert done["answer"]["sections"] == answer["sections"]


def test_an_unknown_path_is_404():
    with serving(FakeGraph([])) as server:
        assert call(server, "GET", "/nope")[0] == 404
        assert call(server, "POST", "/nope", {"question": "سؤال تجريبي"})[0] == 404


def test_the_server_listens_on_loopback_only():
    with serving(FakeGraph([])) as server:
        assert server.server_address[0] == "127.0.0.1"


def _ipv6_available() -> bool:
    """Whether this machine can open an IPv6 socket (some containers' kernels have IPv6 off: Errno 97)."""
    import socket

    try:
        socket.socket(socket.AF_INET6, socket.SOCK_STREAM).close()
        return True
    except OSError:
        return False


def test_ipv6_host_chooses_the_ipv6_family_before_any_socket_is_made(monkeypatch):
    # runs everywhere: the family choice is checked without opening a socket
    import socket
    import socketserver

    seen = {}

    def no_socket(self, server_address, handler, bind_and_activate=True):
        seen["family"] = self.address_family

    monkeypatch.setattr(socketserver.TCPServer, "__init__", no_socket)
    runner = QuestionRunner(FakeGraph([]), report=lambda line: None)
    FiqhHttpServer(("::", 0), runner, KEY, passages=1)
    FiqhHttpServer(("127.0.0.1", 0), runner, KEY, passages=1)
    assert seen["family"] == socket.AF_INET  # the last one: an IPv4 host keeps the default
    FiqhHttpServer(("::", 0), runner, KEY, passages=1)
    assert seen["family"] == socket.AF_INET6


@pytest.mark.skipif(not _ipv6_available(), reason="this machine has no IPv6 (the kernel refuses AF_INET6 sockets)")
def test_ipv6_host_uses_the_ipv6_address_family():
    import socket

    runner = QuestionRunner(FakeGraph([]), report=lambda line: None)
    server = FiqhHttpServer(("::", 0), runner, KEY, passages=1)
    try:
        assert server.address_family == socket.AF_INET6
        assert server.server_address[0] in ("::", "::1", "0:0:0:0:0:0:0:0")
    finally:
        server.server_close()


def test_bind_address_is_loopback_locally_and_ipv6_when_railway_sets_port(monkeypatch):
    from serve import bind_address

    monkeypatch.delenv("PORT", raising=False)
    monkeypatch.delenv("FIQH_SERVE_HOST", raising=False)
    monkeypatch.delenv("FIQH_SERVE_PORT", raising=False)
    assert bind_address() == ("127.0.0.1", 8765)
    monkeypatch.setenv("PORT", "8080")
    assert bind_address() == ("::", 8080)


def test_serve_refuses_to_start_without_its_key():
    env = {**os.environ, "FIQH_AGENT_KEY": ""}  # an empty value is set, so .env does not fill it in
    done = subprocess.run(
        [sys.executable, "serve.py"], check=False, cwd=ROOT, env=env, capture_output=True, text=True, timeout=120
    )
    assert done.returncode == 1
    assert "refusing to start" in done.stderr


def test_a_valid_history_is_passed_to_the_run():
    graph = FakeGraph([final(sample_state())])
    with serving(graph) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "history": [{"question": "س1"}]})
        assert status == 202
        wait_done(server, json.loads(text)["id"])
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي", "history": ["س1"]}


@pytest.mark.parametrize("history", [None, []])
def test_an_absent_null_or_empty_history_is_no_history(history):
    graph = FakeGraph([final(sample_state())])
    with serving(graph) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "history": history})
        assert status == 202
        wait_done(server, json.loads(text)["id"])
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي"}


@pytest.mark.parametrize(
    "history",
    [
        [{"question": "س1"}] * 4,
        [{"question": "س" * 501}],
        [{"question": "   "}],
        [{"question": 12}],
        ["س1"],
        {"question": "س1"},
        "س1",
    ],
)
def test_an_invalid_history_is_422(history):
    with serving(FakeGraph([])) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "history": history})
    assert status == 422
    assert json.loads(text) == {"error": "invalid_history"}


def test_all_sections_true_is_passed_to_the_run():
    graph = FakeGraph([final(sample_state())])
    with serving(graph) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "all_sections": True})
        assert status == 202
        wait_done(server, json.loads(text)["id"])
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي", "all_sections": True}


def test_all_sections_false_adds_nothing_to_the_run():
    graph = FakeGraph([final(sample_state())])
    with serving(graph) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "all_sections": False})
        assert status == 202
        wait_done(server, json.loads(text)["id"])
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي"}


@pytest.mark.parametrize("value", ["yes", 1, None, [True]])
def test_an_all_sections_that_is_not_a_boolean_is_422(value):
    with serving(FakeGraph([])) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "all_sections": value})
    assert status == 422
    assert json.loads(text) == {"error": "invalid_all_sections"}


def test_a_source_selection_is_passed_to_the_run():
    graph = FakeGraph([final(sample_state())])
    body = {"question": "سؤال تجريبي", "sources": {"branches": ["maliki"], "excluded_books": ["كتاب"]}}
    with serving(graph) as server:
        status, text = call(server, "POST", "/ask", body)
        assert status == 202
        wait_done(server, json.loads(text)["id"])
    sources = graph.calls[0]["inputs"]["sources"]
    assert sources.branches == ("maliki",) and sources.excluded_books == frozenset({"كتاب"})


def test_a_selection_of_everything_adds_nothing_to_the_run():
    graph = FakeGraph([final(sample_state())])
    with serving(graph) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "sources": {}})
        assert status == 202
        wait_done(server, json.loads(text)["id"])
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي"}


@pytest.mark.parametrize("value", ["hanafi", {"branches": []}, {"branches": ["zahiri"]}, {"excluded_books": "كتاب"}])
def test_a_malformed_source_selection_is_422(value):
    with serving(FakeGraph([])) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "sources": value})
    assert status == 422
    assert json.loads(text) == {"error": "invalid_sources"}


PUSH_TOKEN = "ExponentPushToken[abc-123_XYZ]"


def test_a_valid_push_token_is_passed_to_the_run_and_the_run_pushes_once():
    spy = SpyPush()
    graph = FakeGraph([final(sample_state())])
    body = {"question": "سؤال تجريبي", "push_token": PUSH_TOKEN, "locale": "en"}
    with serving_runner(graph, push=spy) as server:
        status, text = call(server, "POST", "/ask", body)
        assert status == 202
        wait_done(server, json.loads(text)["id"])
        deadline = time.monotonic() + 5
        while not spy.sent and time.monotonic() < deadline:
            time.sleep(0.01)
    assert spy.sent == [(PushTarget.parse(PUSH_TOKEN, "en"), "done")]
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي"}


@pytest.mark.parametrize(
    "extra",
    [
        {"push_token": "ExponentPushToken[]", "locale": "ar"},
        {"push_token": "Expo[abc]", "locale": "ar"},
        {"push_token": PUSH_TOKEN, "locale": "fr"},
        {"push_token": PUSH_TOKEN},
        {"push_token": 12, "locale": "ar"},
    ],
)
def test_an_invalid_push_token_is_422(extra):
    spy = SpyPush()
    with serving_runner(FakeGraph([]), push=spy) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", **extra})
    assert status == 422
    assert json.loads(text) == {"error": "invalid_push_token"}
    assert spy.sent == []


@pytest.mark.parametrize("extra", [{}, {"push_token": None, "locale": "ar"}])
def test_no_push_token_means_no_push_as_before(extra):
    spy = SpyPush()
    graph = FakeGraph([final(sample_state())])
    with serving_runner(graph, push=spy) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", **extra})
        assert status == 202
        wait_done(server, json.loads(text)["id"])
        time.sleep(0.1)
    assert spy.sent == []
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي"}
