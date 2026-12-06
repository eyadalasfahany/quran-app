"""The fiqh agent as a local service for the Laravel API (dev preview, plan Step 3). Listens on 127.0.0.1 only.

Usage:
  uv run python serve.py     needs FIQH_AGENT_KEY in .env (refuses to start without it); FIQH_SERVE_PORT, default 8765

Each run prints its API requests and seconds, as ask.py does. Nothing else is printed: no question, no key.
Stop ask.py and the evaluation scripts while this runs (one API-using process, one Qdrant owner).
"""

import os
import sys

# core.config loads .env (python-dotenv) on import, like every other spike script
from core.config import CONTEXT_SENTENCES, USE_GRADER, USE_REWRITE, USE_SUMMARY
from core.fiqh_http_server import FiqhHttpServer
from core.graph_factory import GraphFactory
from core.question_runner import QuestionRunner

HOST = "127.0.0.1"
DEFAULT_PORT = 8765


def main() -> int:
    key = os.environ.get("FIQH_AGENT_KEY", "")
    if not key:
        print("FIQH_AGENT_KEY is not set in .env: refusing to start", file=sys.stderr)
        return 1
    port = int(os.environ.get("FIQH_SERVE_PORT") or DEFAULT_PORT)
    factory = GraphFactory(
        library=True,  # the whole library (developer, 5 Dec 2026: "all the library, all books")
        mode="rerank",
        grader=USE_GRADER,
        extract=False,
        rewrite=USE_REWRITE,
        context=CONTEXT_SENTENCES,
        summary=USE_SUMMARY,
    )
    search = factory.open()
    runner = QuestionRunner(
        factory.build(search),
        report=lambda line: print(line, flush=True),
        summary_expected=USE_SUMMARY,
    )
    server = FiqhHttpServer((HOST, port), runner, key, len(search.passages))
    print(f"fiqh service on http://{HOST}:{port}, {len(search.passages)} passages", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        search.vector.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
