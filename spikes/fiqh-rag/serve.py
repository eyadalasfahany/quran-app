"""The fiqh agent as an HTTP service for the Laravel API (ADR 0106). Local: 127.0.0.1. Railway: PORT on `::`.

Usage:
  uv run python serve.py     needs FIQH_AGENT_KEY; FIQH_SERVE_PORT default 8765. QDRANT_URL selects the hosted index.

Each run prints its API requests and seconds, as ask.py does. Nothing else is printed: no question, no key.
"""

import os
import sys

import nv

# core.config loads .env (python-dotenv) on import, like every other spike script
from core.config import (
    CONTEXT_SENTENCES,
    DALIL_STEP,
    USE_DALIL,
    USE_FOCUS,
    USE_GRADER,
    USE_REWRITE,
    USE_SCOPE_CHECK,
    USE_SUMMARY,
)
from core.fiqh_http_server import FiqhHttpServer
from core.graph_factory import GraphFactory
from core.limits_config import LimitsConfig
from core.limits_gate import LimitsGate
from core.limits_store import LimitsStore
from core.question_runner import QuestionRunner
from core.timed_embedder import TimedEmbedder

DEFAULT_PORT = 8765


def bind_address() -> tuple[str, int]:
    """Local preview stays on 127.0.0.1. Railway sets PORT and needs IPv6 (`::`) on the private network."""
    if os.environ.get("PORT"):
        return os.environ.get("FIQH_SERVE_HOST") or "::", int(os.environ["PORT"])
    return os.environ.get("FIQH_SERVE_HOST") or "127.0.0.1", int(os.environ.get("FIQH_SERVE_PORT") or DEFAULT_PORT)


def main() -> int:
    key = os.environ.get("FIQH_AGENT_KEY", "")
    if not key:
        print("FIQH_AGENT_KEY is not set in .env: refusing to start", file=sys.stderr)
        return 1
    host, port = bind_address()
    timed = TimedEmbedder(nv.EMBEDDER)
    timed.install()
    factory = GraphFactory(
        library=True,  # the whole library (developer, 5 Dec 2026: "all the library, all books")
        mode="rerank",
        grader=USE_GRADER,
        extract=False,
        trim=False,
        rewrite=USE_REWRITE,
        context=CONTEXT_SENTENCES,
        summary=USE_SUMMARY,
        scope=USE_SCOPE_CHECK,
        dalil=USE_DALIL,
        dalil_step=DALIL_STEP,
    )
    search = factory.open()
    runner = QuestionRunner(
        factory.build(search),
        report=lambda line: print(line, flush=True),
        summary_expected=USE_SUMMARY,
        focus_expected=USE_FOCUS,
        limits=LimitsGate(LimitsConfig.from_env(), LimitsStore()),
        embed_calls=timed.calls,
    )
    server = FiqhHttpServer((host, port), runner, key, search.passage_count)
    print(f"fiqh service on http://{host}:{port}, {search.passage_count} passages", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        search.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
