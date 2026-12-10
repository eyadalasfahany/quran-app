"""Progress messages while an answer is being prepared (developer, 3 Dec 2026: people wait while the model works).

Nodes send a stage key through LangGraph's custom stream (get_stream_writer); the reader (ask.py now, the app later)
turns it into fixed wording. The wording is ours and fixed, never the model's own reasoning: that is unverified
generated text (non-negotiable #6), mostly English, and not meant for readers. In the app the wording lives in the
i18n files."""

from langgraph.config import get_stream_writer

from core.branches import FAST
from core.numbered_quotes import LABELS

BOOKS = {**{b: f"كتب {name}" for b, name in LABELS.items() if b != "fatwas"}, "fatwas": "الفتاوى"}

MESSAGES = {
    "intent": "نفهم سؤالك…",
    "condense": "نفهم سؤالك مع ما سبق في المحادثة…",
    "retrieve": "نبحث في {books}…",
    "rank": "نرتّب المقاطع الأقرب إلى السؤال في {books}…",
    "generate": "نختار النصوص التي تجيب عن السؤال من {books}…",
    "verify": "نتحقق من كل نص من {books} حرفًا بحرف…",
    "grade": "نتأكد أن نصوص {books} تجيب عن السؤال نفسه…",
    "rewrite": "لم نجد نصًا صريحًا في {books}، نعيد البحث بألفاظ أخرى…",
    "fallback": "لم نجد نصًا صريحًا في {books}، نجمع أقرب المواضع…",
    "summarize": "نكتب ملخصًا لما وجدناه…",
    "judge": "نراجع كل جملة من الملخص مع نصوصها…",
}


def progress(stage: str, branch: str | None = None) -> None:
    """Send one progress event; a no-op outside a running graph (e.g. a node called directly in a test)."""
    if branch == FAST:  # the fast run spans every selected source (ADR 0114): its stages name no branch
        branch = None
    try:
        get_stream_writer()({"stage": stage, "branch": branch})
    except RuntimeError:
        pass


def message(event: dict) -> str | None:
    """The fixed Arabic wording for one event, or None for a stage the reader need not see."""
    text = MESSAGES.get(event.get("stage", ""))
    return text and text.format(books=BOOKS.get(event.get("branch") or "", ""))
