# Production image for the fiqh Python service (ADR 0106 serve.py, ADR 0107).
# Build context: spikes/fiqh-rag. No torch (build-time sentence breaks only). No source text in the image.

FROM python:3.13-slim-bookworm

COPY --from=ghcr.io/astral-sh/uv:0.13.7 /uv /usr/local/bin/uv

WORKDIR /app

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_NO_DEV=1 \
    LANGSMITH_TRACING=false

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-package torch --no-install-package transformers

COPY core ./core
COPY nv.py serve.py load_qdrant.py load_sparse.py ./

# Railway sets PORT and reaches the container on IPv6 (private network). Local preview still binds 127.0.0.1.
# Call the venv Python directly: `uv run` at start re-installed torch (6 Dec 2026).
# FIQH_RETENTION_DAYS: the privacy policy promises deletion after 30 days; change both together.
ENV FIQH_SERVE_HOST=:: \
    FIQH_RETENTION_DAYS=30 \
    PATH="/app/.venv/bin:$PATH"

EXPOSE 8765

CMD ["python", "serve.py"]
