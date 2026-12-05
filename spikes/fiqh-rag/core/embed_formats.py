"""How a query and a passage are written for each DeepInfra embedding model, from each model's own card.

A fixed table, set from the model cards before any measurement; never tuned on a question. A model has named formats;
a format is (text put before a query, text put before a passage). The first format listed is the default.
- Nemotron 3.5 Embed: "prefixed" (the card's `query: ` / `passage: `) or "plain" (the text as it is).
- Qwen3-Embedding: "instruct": an instruction on the query side only, the passage as it is.
- BGE-M3: "plain" for both.
- EmbeddingGemma: "prompted": the card's retrieval prompts, `task: search result | query: ` and `title: none | text: `
  (ai.google.dev/gemma/docs/embeddinggemma/model_card; the title is the card's default "none" for every source).
"""

from core.deepinfra import PREFIX, is_deepinfra

QWEN_QUERY = "Instruct: Given a question, retrieve passages that answer the question\nQuery: "
FORMATS: dict[str, dict[str, tuple[str, str]]] = {
    "nvidia/Nemotron-3.5-Embed-1B-BF16": {"prefixed": ("query: ", "passage: "), "plain": ("", "")},
    "Qwen/Qwen3-Embedding-8B": {"instruct": (QWEN_QUERY, "")},
    "Qwen/Qwen3-Embedding-4B": {"instruct": (QWEN_QUERY, "")},
    "Qwen/Qwen3-Embedding-0.6B": {"instruct": (QWEN_QUERY, "")},
    "BAAI/bge-m3": {"plain": ("", "")},
    "google/embeddinggemma-300m": {"prompted": ("task: search result | query: ", "title: none | text: ")},
}


def split(model: str) -> tuple[str, str | None]:
    """`deepinfra:<id>[|<format>]` -> (id, format or None)."""
    if not is_deepinfra(model):
        raise ValueError(f"not a DeepInfra embedding model string: {model!r}")
    model_part, _, fmt = model[len(PREFIX) :].partition("|")
    return model_part, fmt or None


def _table(model_id: str) -> dict[str, tuple[str, str]]:
    if model_id not in FORMATS:
        raise ValueError(f"no format table for {model_id!r}: add it to core/embed_formats.py ({sorted(FORMATS)})")
    return FORMATS[model_id]


def canonical(model: str) -> str:
    """The one string for a model and format, the default filled in: `deepinfra:<id>|<format>`. Cache keys and index
    folders use this string, so the same model and format always share them and no other combination does."""
    model_id, fmt = split(model)
    table = _table(model_id)
    fmt = fmt or next(iter(table))
    if fmt not in table:
        raise ValueError(f"no format {fmt!r} for {model_id!r}: {sorted(table)}")
    return f"{PREFIX}{model_id}|{fmt}"


def formats(model: str) -> tuple[str, str]:
    """(query format, passage format) of a model string, the default filled in."""
    model_id_, fmt = split(canonical(model))
    return _table(model_id_)[fmt]


def strings(model: str) -> list[str]:
    """Every canonical model string this model string stands for: one with a format, or all formats of the model."""
    model_id_, fmt = split(model)
    if fmt is not None:
        return [canonical(model)]
    return [canonical(f"{PREFIX}{model_id_}|{name}") for name in _table(model_id_)]
