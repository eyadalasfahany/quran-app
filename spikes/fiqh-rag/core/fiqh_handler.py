"""HTTP routes of the fiqh service (plan «Python service serve.py»). Every reply is JSON; errors carry a code only.

POST /ask {"question"} → 202 {"id"}; GET /ask/{id} → the FiqhRun; GET /health → {"ok", "passages"} (no key: a count only).
Everything except /health needs the X-Fiqh-Key header, compared in constant time. Questions are never printed."""

import hmac
import json
import re
from http.server import BaseHTTPRequestHandler

RUN_PATH = re.compile(r"/ask/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})")


class FiqhHandler(BaseHTTPRequestHandler):
    MIN_QUESTION, MAX_QUESTION = 3, 500  # characters, after trimming (the same rule as the Laravel request)
    MAX_BODY = 16384  # bytes; a 500-character question with escapes is far below this
    server_version = "fiqh"
    sys_version = ""

    def do_GET(self) -> None:
        if self.path == "/health":
            return self._json(200, {"ok": True, "passages": self.server.passages})
        if not self._authorized():
            return
        match = RUN_PATH.fullmatch(self.path)
        run = self.server.runner.get(match.group(1)) if match else None
        if run is None:
            return self._json(404, {"error": "not_found"})
        self._json(200, run)

    def do_POST(self) -> None:
        if self.path != "/ask":
            return self._json(404, {"error": "not_found"})
        if not self._authorized():
            return
        length = self._length()
        if length is None:
            return self._json(422, {"error": "invalid_question"})
        if length > self.MAX_BODY:
            return self._json(413, {"error": "too_large"})
        question = self._question(length)
        if question is None:
            return self._json(422, {"error": "invalid_question"})
        run_id = self.server.runner.submit(question)
        if run_id is None:
            return self._json(429, {"error": "busy"})
        self._json(202, {"id": run_id})

    def log_message(self, format: str, *args) -> None:  # the request line can hold a question's id: no log lines
        pass

    def _authorized(self) -> bool:
        given = self.headers.get("X-Fiqh-Key", "").encode()
        if hmac.compare_digest(given, self.server.key.encode()):
            return True
        self._json(401, {"error": "unauthorized"})
        return False

    def _length(self) -> int | None:
        """The declared body length, or None when it is not a non-negative number."""
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        return length if length >= 0 else None

    def _question(self, length: int) -> str | None:
        """The question from the JSON body, or None when the body or the question is not valid."""
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None
        question = body.get("question") if isinstance(body, dict) else None
        if not isinstance(question, str) or not self.MIN_QUESTION <= len(question.strip()) <= self.MAX_QUESTION:
            return None
        return question

    def _json(self, status: int, payload: dict) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
