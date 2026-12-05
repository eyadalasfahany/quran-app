"""The HTTP server for the fiqh service: threads per request, the runner and the key shared through the server object."""

from http.server import ThreadingHTTPServer

from core.fiqh_handler import FiqhHandler
from core.question_runner import QuestionRunner


class FiqhHttpServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, address: tuple[str, int], runner: QuestionRunner, key: str, passages: int):
        self.runner, self.key, self.passages = runner, key, passages
        super().__init__(address, FiqhHandler)
