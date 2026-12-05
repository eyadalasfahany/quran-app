"""Spike settings in one place: models, limits, paths. Importing this loads `.env`."""

import warnings
from pathlib import Path

from dotenv import load_dotenv
from langchain_core._api import LangChainBetaWarning

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
warnings.filterwarnings("ignore", category=LangChainBetaWarning)  # langchain_core.load is marked beta
warnings.filterwarnings(
    "ignore", message=".*type is unknown.*"
)  # embed-1b is newer than the package's catalogue; it works

CHAT_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b"
EMBED_MODEL = "nvidia/nemotron-3.5-embed-1b"
REQUEST_TIMEOUT = 180  # seconds; the free tier sometimes queues a request for over a minute
RETRIES = 3  # attempts per call on a timeout or dropped connection
REQUESTS_PER_MINUTE = 35  # free tier allows 40; keep headroom
EMBED_BATCH = 50
K = 5  # passages per branch. TENTATIVE: chosen on the 5 evaluation questions; re-check on held-out questions
SHOWN = 5  # passages shown to the model in quote and pointer modes
WINDOW_CHARS = 400  # rerank mode: windows of whole sentences up to this length (set up front, not tuned)
TOP_WINDOWS = 8  # rerank mode: best windows shown to the model (set up front, not tuned)
CONTEXT_SENTENCES = 1  # sentences shown on each side of a kept quote; 0 = off. TENTATIVE: from one blind reading of 11 dev quotes; re-check on held-out
# longest neighbouring sentence added to a quote, in characters: the 99th percentile of all sentence units with a
# letter across the whole library (measure_units.py, 5 Dec 2026: 2,202,994 units, 41 books); one rule for every source,
# not set from any question; re-measure when books are added. None = no cap
CONTEXT_MAX_CHARS: int | None = 786
USE_GRADER = True  # on since 3 Dec 2026 (developer): 550B, thinking on, removes every wrong quote on dev and held-out
GRADER_MODEL = "nvidia/nemotron-3-ultra-550b-a55b"  # dev 52/55 right kept, 9/9 wrong removed; held-out 77/77, 35/35
USE_SUMMARY = True  # 5e: on (developer, 5 Dec 2026: "answers will have summaries … when the scholar approves or
# disapproves we will adapt"); every sentence cites checked quotes and is judged, any failure drops it; --no-summary
SUMMARY_MODEL = GRADER_MODEL  # writer and judge, thinking on (not yet compared with other models: step 6)
SUMMARY_MAX_TOKENS = 16000  # thinking + the summary; at 8000 the writer's thinking used every token on one dev question
SUMMARY_TIMEOUT = 300  # one try per summary call, up to 5 min: long thinking is normal here, but retrying it
# (3 x 180 s for the writer and again for the judge) once kept one answer waiting about 18 minutes
USE_REWRITE = False  # 5d: off until measured on held-out questions
MAX_RETRIES = 1  # 5d: with USE_REWRITE, an empty madhhab section is searched once more with a rewritten query
NO_RETRY = frozenset({"fatwas"})  # no fatwa on the topic is normal: no retry, no fallback links
FALLBACK_LINKS = 3  # 5d: nearest passages offered (as links, never as an answer) when a section stays empty
CACHE_FILE = ROOT / ".cache" / "nv.sqlite"
PASSAGES_FILE = ROOT / "data" / "passages.jsonl"
KEYWORD_PATH = ROOT / "data" / "bm25"
VECTOR_PATH = ROOT / "vectors"
# Library batch 1 (build_library.py, then build_index.py --library): its own files, so the spike index stays as it is
LIBRARY_PASSAGES_FILE = ROOT / "data" / "library" / "passages.jsonl"
LIBRARY_KEYWORD_PATH = ROOT / "data" / "library" / "bm25"
LIBRARY_VECTOR_PATH = ROOT / "data" / "library" / "vectors"


def index_paths(library: bool = False) -> tuple[Path, Path, Path]:
    """(passages file, keyword index, vector index): the library batch's or the spike's. One place, so building and
    searching can never point at different builds."""
    if library:
        return LIBRARY_PASSAGES_FILE, LIBRARY_KEYWORD_PATH, LIBRARY_VECTOR_PATH
    return PASSAGES_FILE, KEYWORD_PATH, VECTOR_PATH
