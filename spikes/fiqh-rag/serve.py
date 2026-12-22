"""The fiqh agent as an HTTP service for the Laravel API (ADR 0106). Local: 127.0.0.1. Railway: PORT on `::`.

Usage:
  uv run python serve.py     needs FIQH_AGENT_KEY; FIQH_SERVE_PORT default 8765. QDRANT_URL selects the hosted index.

Each run prints its API requests and seconds, as ask.py does. Nothing else is printed: no question, no key.
"""

import os
import sys

import nv
from core.answer_push import AnswerPush

# core.config loads .env (python-dotenv) on import, like every other spike script
from core.config import (
    CONTEXT_SENTENCES,
    DALIL_STEP,
    QUOTE_LINKS_FILE,
    USE_DALIL,
    USE_FAST,
    USE_FOCUS,
    USE_GRADER,
    USE_INTENT,
    USE_OFFERS,
    USE_QUOTE_LINKS,
    USE_REWRITE,
    USE_SCOPE_CHECK,
    USE_SUMMARY,
)
from core.fiqh_http_server import FiqhHttpServer
from core.graph_factory import GraphFactory
from core.limits_config import LimitsConfig
from core.limits_gate import LimitsGate
from core.limits_store import LimitsStore
from core.link_store_fetch import LinkStoreFetch
from core.passage_links import PassageLinks
from core.question_runner import QuestionRunner
from core.quote_links import QuoteLinks
from core.retention import Retention
from core.source_list import SourceList
from core.store import STORE
from core.timed_embedder import TimedEmbedder

DEFAULT_PORT = 8765


def bind_address() -> tuple[str, int]:
    """Local preview stays on 127.0.0.1. Railway sets PORT and needs IPv6 (`::`) on the private network."""
    if os.environ.get("PORT"):
        return os.environ.get("FIQH_SERVE_HOST") or "::", int(os.environ["PORT"])
    return os.environ.get("FIQH_SERVE_HOST") or "127.0.0.1", int(os.environ.get("FIQH_SERVE_PORT") or DEFAULT_PORT)


def quote_links() -> QuoteLinks | None:
    """The links of the answers (ADR 0113): off unless USE_QUOTE_LINKS; then the store is fetched and verified at boot
    (QUOTE_LINKS_URL, QUOTE_LINKS_SHA256), and a missing or bad store gives no links, never a failed start."""
    if not USE_QUOTE_LINKS:
        return None
    fetch = LinkStoreFetch.from_env(os.environ, QUOTE_LINKS_FILE, report=print)
    return QuoteLinks(PassageLinks(fetch.fetch() if fetch else None))


def source_list(search) -> dict | None:
    """The source sheet's list (ADR 0114), read once from the index. A failure gives no list (GET /sources answers
    503), never a failed start: the questions still work."""
    try:
        return SourceList(search.names).to_json()
    except Exception as error:  # noqa: BLE001 — any index error; only its type is printed
        print(f"source list unavailable: {type(error).__name__}", flush=True)
        return None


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
        intent=USE_INTENT,
        dalil=USE_DALIL,
        dalil_step=DALIL_STEP,
        offers=USE_OFFERS,
    )
    search = factory.open()
    links = quote_links()
    limits_store = LimitsStore()
    runner = QuestionRunner(
        factory.build(search),
        fast_graph=factory.build_fast(search) if USE_FAST else None,  # ADR 0114: off until measured (plan step 6)
        report=lambda line: print(line, flush=True),
        summary_expected=USE_SUMMARY,
        focus_expected=USE_FOCUS,
        limits=LimitsGate(LimitsConfig.from_env(), limits_store),
        embed_calls=timed.calls,
        quote_links=links,
        # EXPO_ACCESS_TOKEN is optional: Expo asks for it only when enhanced push security is on
        push=AnswerPush(
            access_token=os.environ.get("EXPO_ACCESS_TOKEN") or None,
            report=lambda line: print(line, flush=True),
        ),
    )
    link_count = links.store.count() if links is not None else 0
    server = FiqhHttpServer(
        (host, port), runner, key, search.passage_count, links=link_count, sources=source_list(search)
    )
    print(f"fiqh service on http://{host}:{port}, {search.passage_count} passages, {link_count} links", flush=True)
    retention = Retention.from_env(STORE, limits_store, report=lambda line: print(line, flush=True))
    if retention is not None:
        retention.start()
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
