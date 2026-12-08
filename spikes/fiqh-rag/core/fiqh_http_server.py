"""The HTTP server for the fiqh service: threads per request, the runner and the key shared through the server object."""

import socket
from http.server import ThreadingHTTPServer

from core.fiqh_handler import FiqhHandler
from core.question_runner import QuestionRunner


class FiqhHttpServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(
        self,
        address: tuple[str, int],
        runner: QuestionRunner,
        key: str,
        passages: int,
        links: int = 0,
        sources: dict | None = None,
    ):
        self.runner, self.key, self.passages, self.links = runner, key, passages, links
        self.sources = sources  # GET /sources (core/source_list.py); None when it could not be read
        if address[0] in ("::", ""):
            # Railway's private network is IPv6. The default AF_INET cannot bind `::`
            # (`socket.gaierror: Address family for hostname not supported`, 6 Dec 2026).
            self.address_family = socket.AF_INET6
        super().__init__(address, FiqhHandler)

    def server_bind(self) -> None:
        if self.address_family == socket.AF_INET6:
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        super().server_bind()
