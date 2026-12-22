"""Spike settings in one place: models, limits, paths. Importing this loads `.env`.

FIQH_EMBED_MODEL (environment or `.env`; name only here, value in `.env`): the embedding model `nv.EMBEDDER` uses.
Unset = EMBED_MODEL (NVIDIA, today's index). A DeepInfra model is written `deepinfra:<model id>|<format>` (see
core/deepinfra.py and core/embed_formats.py). Any other model gets its own vector folders (index_paths); the passages and
the BM25 index are shared.
"""

import hashlib
import os
import re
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
# The picker: the model that picks the windows (BranchGraph.generate). Moved to DeepSeek V4 Flash 0731 on DeepInfra
# (developer, 5 Dec 2026: «no, we can go with deepseek for this as well..», thinking off). Dev library, same grader:
# DeepSeek answered 20/20 sections, 56 quotes, 0 removed by the grader; Lightning (CHAT_MODEL, the picker until today)
# 19/20, 45 quotes, 8 removed. Switching back is one line: PICKER_MODEL = CHAT_MODEL.
PICKER_MODEL = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"
# Asked only when DeepSeek gives no answer: failed after its tries, refused, or no valid tool call (developer, 5 Dec
# 2026; the same mechanism as the grader's fallback). Lightning is the picker measured until today. None = no fallback.
PICKER_FALLBACK_MODEL = CHAT_MODEL
# Seconds per DeepSeek picker try. Thinking is off and the picker step took about 8 s for all five branches together in
# the dev run; the default 180 s would keep a reader waiting minutes before the fallback.
PICKER_TIMEOUT = 30
PICKER_ATTEMPTS = 2  # DeepSeek picker tries before the fallback
CONDENSE_MODEL = PICKER_MODEL  # DeepSeek V4 Flash, thinking off (developer, 6 Dec 2026)
MAX_HISTORY = 3  # earlier questions sent to the condenser (ADR 0109)
MAX_CONDENSED = 1500  # longest standalone question the condenser may return
SCOPE_MODEL = PICKER_MODEL  # the scope check: DeepSeek V4 Flash, thinking off (developer, 6 Dec 2026)
MAX_SCOPE_REPLY = 300  # longest reply the tab gives to a question that is not fiqh
USE_SCOPE_CHECK = os.environ.get("FIQH_SCOPE_CHECK", "").lower() in (
    "1",
    "true",
    "yes",
)  # off until the scope evaluation passes and the developer agrees (ADR 0109)
INTENT_MODEL = PICKER_MODEL  # the intent call (ADR 0114): DeepSeek V4 Flash, thinking off, in place of scope + condense
# Off until the intent evaluation (plan docs/plans/fiqh-answer-modes.md step 2) passes and the developer agrees. Also
# needs the contract step (step 7): Laravel takes exactly five sections, so a narrowed run still lists the others as empty.
USE_INTENT = os.environ.get("FIQH_INTENT", "").lower() in ("1", "true", "yes")
USE_FAST = os.environ.get("FIQH_FAST", "").lower() in ("1", "true", "yes")  # ADR 0114: fast mode, off until measured
EMBED_MODEL = "nvidia/nemotron-3.5-embed-1b"  # the NVIDIA embedder: today's index, vectors and cache keys
ACTIVE_EMBED_MODEL = os.environ.get("FIQH_EMBED_MODEL") or EMBED_MODEL  # the embedder in use (see the docstring)
REQUEST_TIMEOUT = 180  # seconds; the free tier sometimes queues a request for over a minute
RETRIES = int(os.environ.get("FIQH_RETRIES") or 3)  # attempts per call on a timeout, dropped connection, 429 or 5xx
# (the pause grows 5 s per attempt; long GitHub runs set FIQH_RETRIES=12, about 6.5 min of patience per call)
REQUESTS_PER_MINUTE = 35  # free tier allows 40; keep headroom
# DeepInfra's documented limit was not read (developer, 5 Dec 2026); 120 is a cautious start
DEEPINFRA_REQUESTS_PER_MINUTE = 120
# Reasoning depth when a DeepInfra model runs with thinking on (developer, 5 Dec 2026: «if we can make reasoning effort
# less than high then please do»). DeepInfra's values: none, low, medium, high (its default when nothing is sent).
# FIQH_REASONING_EFFORT overrides it for one run; a setting chosen on dev labels is re-checked on held-out labels.
# "default" sends no level (the model's own default): the 550B on DeepInfra reasons then, as on NVIDIA (182 reasoning
# tokens on a forced tool call, the same as with its card's enable_thinking switch); DeepSeek V4 Flash did not (5 Dec 2026).
REASONING_EFFORTS = ("low", "medium", "high", "default")
DEEPINFRA_REASONING_EFFORT = os.environ.get("FIQH_REASONING_EFFORT") or "low"
# Sampling temperature of a numbered sample (`sample >= 1`, core/deepinfra_chat.py): self-consistency samples at 0.5-0.7
# (Wang et al. 2022, arXiv 2203.11171); 0.6 is the middle of that range.
SAMPLE_TEMPERATURE = 0.6
EMBED_BATCH = 50
# passages per branch, before the window ranker keeps TOP_WINDOWS. 10 since 21 Dec 2026 (was 5): dev 20/20 sections on a
# confirmed page at both, held-out 48/48 vs 47/48, same requests (build log «Wider search pool»). FIQH_K overrides.
K = int(os.environ.get("FIQH_K", "10"))
SHOWN = 5  # passages shown to the model in quote and pointer modes
WINDOW_CHARS = int(
    os.environ.get("FIQH_WINDOW_CHARS", "400")
)  # rerank mode: windows of whole sentences up to this length (set up front, not tuned); FIQH_WINDOW_CHARS overrides it for an experiment (200 tried 6 Dec 2026)
TOP_WINDOWS = 8  # rerank mode: best windows shown to the model (set up front, not tuned)
PRIORITY_AUTHORS: tuple[str, ...] = ("عبد العزيز بن باز", "محمد بن صالح العثيمين")  # developer's request (5 Dec 2026).
# Applies only to the fatwas branch. It only REORDERS the excerpts the model already chose as answering the question,
# before the per-branch limit, so a scholar's fatwa never replaces a relevant one by being irrelevant. () turns it off.
MAX_CLAIMS = 4  # the prompt asks for 1–4; code enforces it, since models sometimes return dozens
OTHER_FATWA_PLACES = 1  # places within MAX_CLAIMS kept for the best chosen fatwas by other scholars when the priority authors would fill the section (developer, 6 Dec 2026); 0 = priority authors may fill it
USE_TRIM = False  # sentence trimmer after context (core/sentence_trimmer.py or core/model_trimmer.py); off until measured and approved by the developer
# which trimmer runs when trim is on: "model" (core/model_trimmer.py) or "embed" (core/sentence_trimmer.py: failed the
# answer-kept bar, 6 Dec 2026)
TRIM_METHOD = "model"
# The cross-encoder reranker that scores each sentence of a quote against the question (core/reranker.py, trim method
# "rerank"). "nvidia:<id>" or "deepinfra:<id>". Candidate on NVIDIA, not chosen: nvidia:nvidia/nemotron-3.5-rerank-8b
RERANK_MODEL = "deepinfra:Qwen/Qwen3-Reranker-8B"
# The reranker's own yes/no boundary on its probability (a relevant sentence is one at or above it). Not tuned.
RELEVANT_PROBABILITY = 0.5  # the reranker's own yes/no boundary, not tuned
RERANK_RULE = "relative"  # "relative": relevant = log-odds at or above the quote's own mean (no tuned number; reranker scores are not calibrated across questions, 7 Dec 2026); "absolute": probability >= RELEVANT_PROBABILITY (measured 7 Dec 2026: Qwen 64/74, Nemotron trims nothing)
CONTEXT_SENTENCES = 1  # sentences shown on each side of a kept quote; 0 = off. TENTATIVE: from one blind reading of 11 dev quotes; re-check on held-out
# longest neighbouring sentence added to a quote, in characters: the 99th percentile of all sentence units with a
# letter across the whole library (measure_units.py, 5 Dec 2026: 2,202,994 units, 41 books); one rule for every source,
# not set from any question; re-measure when books are added. None = no cap
CONTEXT_MAX_CHARS: int | None = 786
USE_GRADER = True  # on since 3 Dec 2026 (developer); the model is below (5 Dec 2026)
# The grader's model (developer, 5 Dec 2026: «i think we can depend on deepseek.. use it its much cheaper and we can
# switch later» and «i don't want the vote in the pipeline.. asking once is ok»). One call, DeepSeek V4 Flash 0731 on
# DeepInfra, effort low. Held-out labels: right kept 79/81, wrong removed 30/31. Dev labels: right kept 51/56, wrong
# removed 9/9. The previous grader was "nvidia/nemotron-3-ultra-550b-a55b" (held-out 77/81, 31/31): switching back is
# one line here.
GRADER_MODEL = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"
# Used only when DeepSeek gives no verdict (developer, 5 Dec 2026: «yes set deepseek then 550B»): a call that failed after
# its retries, a refused call, or a reply with no valid tool call. A verdict that rejects every quote is not a failure.
# None = no fallback.
GRADER_FALLBACK_MODEL = "nvidia/nemotron-3-ultra-550b-a55b"
GRADER_TIMEOUT = 30  # seconds per DeepSeek grader call; measured max 15 s over 250+ calls on 5 Dec 2026, so a call past
# 30 s is treated as failed, and the default 180 s would make a reader wait minutes before the fallback
GRADER_ATTEMPTS = 2  # DeepSeek tries before the fallback; one retry, then the 550B
USE_SUMMARY = True  # 5e: on (developer, 5 Dec 2026: "answers will have summaries … when the scholar approves or
# disapproves we will adapt"); every sentence cites checked quotes and is judged, any failure drops it; --no-summary
# The summary writer and judge (developer, 5 Dec 2026: «deepseek writes and judges.. isnt it cheaper right?»). Dev
# summaries: DeepSeek V4 Flash at effort medium wrote 70/78 sentences that were supported (one Opus reader), about 30 s a
# question for writer + judge; the 550B writer had 21/57 unsupported and took minutes. DeepSeek costs far less
# ($0.09/$0.18 per M tokens). As judge, neither model meets the 100%-caught bar (DeepSeek caught 6/21 at low and medium;
# the 550B missed 7 of 8 in the 2 summaries it finished): a known gap, see the build log, 5 Dec 2026. Switching back is
# one line: SUMMARY_MODEL = "nvidia/nemotron-3-ultra-550b-a55b" (its thinking is on; SUMMARY_EFFORT then does not apply).
SUMMARY_MODEL = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"
# The reasoning effort of the DeepInfra writer and judge (the effort of the measured writer run; low and medium judged the
# same, see the build log, 5 Dec 2026). Applied only to a DeepInfra summary model (core/graph_factory.py).
SUMMARY_EFFORT = "medium"
SUMMARY_MAX_TOKENS = 16000  # thinking + the summary; at 8000 the writer's thinking used every token on one dev question
SUMMARY_TIMEOUT = 300  # one try per summary call, up to 5 min: long thinking is normal here, but retrying it
# (3 x 180 s for the writer and again for the judge) once kept one answer waiting about 18 minutes
USE_FOCUS = True  # ADR 0110: the model trimmer marks the answer part of each quote (highlight, never cut)
# Tappable verses and hadith in answers (docs/plans/fiqh-quote-links.md, ADR 0113): off until the precision report is
# accepted (step 8). FIQH_QUOTE_LINKS turns it on for a run; QUOTE_LINKS_PATH is where the store lives on the service
# (the boot fetch writes it there, core/link_store_fetch.py).
USE_QUOTE_LINKS = os.environ.get("FIQH_QUOTE_LINKS", "").lower() in ("1", "true", "yes")
QUOTE_LINKS_FILE = Path(os.environ.get("QUOTE_LINKS_PATH") or ROOT / "links" / "passage_links.sqlite")
USE_DALIL = True  # developer, 7 Dec 2026: every shown quote carries evidence; switched on after the measured runs
# Developer, 15 Dec 2026: a quote with no evidence is no longer dropped; quotes with evidence are ranked and shown first.
# True = the 7 Dec rule (every shown quote carries evidence; fast mode searches only flagged passages): FIQH_DALIL_REQUIRED=1
# brings it back for a run or on the service, without a code change.
DALIL_REQUIRED = os.environ.get("FIQH_DALIL_REQUIRED", "").lower() in ("1", "true", "yes")
# Sentences after a quote that the evidence finder reads for a daleel (core/dalil_finder.py). Measured: extending up to
# 4 sentences kept 19/20 dev and 40/42 held-out sections with evidence (build log, 7 Dec 2026).
DALIL_FORWARD_SENTENCES = 4
# A copied evidence sentence counts only if it carries one of these signs of a verse, the Prophet or a Companion (developer,
# 7 Dec 2026, option 1: without «الله», which scholars' own sentences carry too). Matched on normalized letters
# (core/normalize.py), so «نبي» also covers «النبي». Measured on 421 labelled quotes: build log, 7 Dec 2026.
DALIL_SIGNS = (
    "صلى الله عليه وسلم",
    "ﷺ",
    "عليه السلام",
    "رضي الله عن",
    "تعالى",
    "عز وجل",
    "سبحانه",
    "النبي",
    "رسول الله",
    "الرسول",
    "رسول",
    "نبي",
)
# Where the evidence check runs when USE_DALIL is on: "grade" = its own call beside the grader (core/dalil_finder.py);
# "pick" = the picker copies each chosen window's evidence in the same call (core/rerank_dalil_mode.py), no extra call;
# "filter" = code keeps only windows with a sign of evidence (DALIL_SIGNS) in them or the sentences after them before the
# picker sees them, and widens each kept quote to that sentence (core/rerank_filter_mode.py): no model step at all;
# "both" = "filter" before the picker, then "pick" (core/rerank_both_mode.py).
# Developer, 7 Dec 2026: measure both on dev and held-out, keep the better one.
DALIL_STEP = "both"  # developer, 7 Dec 2026: the measured best (build log «Both evidence steps together»)
DALIL_STEPS = ("grade", "pick", "filter", "both")
USE_REWRITE = False  # 5d: off until measured on held-out questions
# Multi-query search (RAG-Fusion, core/query_expander.py): the question plus up to MULTI_QUERIES phrasings in the books'
# words, every one searched and fused with RRF, in both modes. One extra fast call (thinking off) per question.
# On (developer, 21 Dec 2026), after the dev measure (build log «Multi-query search»); FIQH_MULTI_QUERY=0 turns it off.
USE_MULTI_QUERY = os.environ.get("FIQH_MULTI_QUERY", "1").lower() in ("1", "true", "yes")
MULTI_QUERIES = 3
MULTI_QUERY_MAX_CHARS = 200  # a phrasing is a short search line; anything longer is cut
# Closing offers «هل تريد أن تعرف أيضًا…» (developer, 21 Dec 2026; core/follow_up_offers.py): one call after the
# answer, run beside the summary. FIQH_OFFERS=0 turns it off.
USE_OFFERS = os.environ.get("FIQH_OFFERS", "1").lower() in ("1", "true", "yes")
OFFERS = 3
OFFER_MAX_CHARS = 120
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


def embed_slug(model: str) -> str:
    """A folder-safe name for an embedding model string, format included. A short hash of the exact string is added, so
    two different strings never share a folder even when their readable parts are the same (e.g. "a/b" and "a-b")."""
    readable = re.sub(r"[^A-Za-z0-9._-]+", "-", model).strip("-")
    return f"{readable}-{hashlib.sha256(model.encode()).hexdigest()[:8]}"


def index_paths(library: bool = False) -> tuple[Path, Path, Path]:
    """(passages file, keyword index, vector index): the library batch's or the spike's. One place, so building and
    searching can never point at different builds. The vector folder is per embedding model: another ACTIVE_EMBED_MODEL
    gets `vectors.<slug>` beside the default, so its query vectors are never searched against another model's index.
    The passages and the BM25 index do not depend on the embedder and are shared."""
    passages, keyword, vector = (
        (LIBRARY_PASSAGES_FILE, LIBRARY_KEYWORD_PATH, LIBRARY_VECTOR_PATH)
        if library
        else (PASSAGES_FILE, KEYWORD_PATH, VECTOR_PATH)
    )
    if ACTIVE_EMBED_MODEL != EMBED_MODEL:
        vector = vector.with_name(f"{vector.name}.{embed_slug(ACTIVE_EMBED_MODEL)}")
    return passages, keyword, vector


# Fast mode (ADR 0114, plan step 5). Set up front, not tuned; step 6 measures them on dev and re-checks on held-out.
FAST_K = 4  # dalil-flagged passages taken from each selected source before they are merged into one list
FAST_PER_BOOK = 2  # at most this many passages from one book (or one mufti), so one source cannot fill the list
FAST_PASSAGES = 12  # the merged list the one picker call ranks windows from
FAST_CONTEXT = 0  # neighbouring sentences around a fast quote: none (its highlight marks the evidence, not the quote)
BOUNDS_SENTENCES = 3  # sentences shown before and after a fast quote, for the bounds call to pick its start and end
BOUNDS_MAX_CHARS = 1500  # a quote the bounds call would make longer than this keeps its bounds
