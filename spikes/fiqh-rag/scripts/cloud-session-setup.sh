#!/usr/bin/env bash
# Cloud session setup for the fiqh RAG spike (run by the SessionStart hook in .claude/settings.json).
# No model API calls here: it installs the Python packages, fetches the model-reply cache if a download link is set,
# and rebuilds the git-ignored passages. build_index.py (about 35 embedding requests) is left to the agent, as an
# API run it reports. Safe to run twice: every step is skipped when its output already exists.
set -u
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0  # cloud sessions only
cd "$(dirname "$0")/.." || exit 0
[ "$(git branch --show-current 2>/dev/null)" = "spike/fiqh-rag" ] || exit 0

command -v uv >/dev/null 2>&1 || pip install --quiet --break-system-packages uv || pip install --quiet uv || true
uv sync --quiet || { echo "fiqh setup: uv sync failed"; exit 0; }

if [ ! -f .cache/nv.sqlite ] && [ -n "${FIQH_CACHE_URL:-}" ]; then
  mkdir -p .cache
  curl -fsSL "$FIQH_CACHE_URL" | gunzip > .cache/nv.sqlite.part && mv .cache/nv.sqlite.part .cache/nv.sqlite \
    && echo "fiqh setup: model-reply cache restored" || { rm -f .cache/nv.sqlite.part; echo "fiqh setup: cache download failed"; }
fi

[ -f data/passages.jsonl ] || uv run python build_passages.py >/dev/null 2>&1 || echo "fiqh setup: build_passages failed"
[ -f data/library/passages.jsonl ] || uv run python build_library.py >/dev/null 2>&1 || echo "fiqh setup: build_library failed"
echo "fiqh setup: done (index not built: run 'uv run python build_index.py' once, about 35 embedding requests)"
exit 0
