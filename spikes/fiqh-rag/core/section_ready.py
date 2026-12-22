"""A section's checked result, sent the moment its branch finishes (ADR 0131).

The branches run in parallel inside one graph step, so the graph's shared state holds no branch until every branch has
finished. Each branch therefore sends its own result through LangGraph's custom stream (get_stream_writer), the stream
that already carries the progress events, and the question runner publishes the finished sections early. The result is
the branch's own state after its quote check and grader: nothing is sent before it is checked."""

from langgraph.config import get_stream_writer

KEY = "section_ready"  # the key that marks this event apart from a progress event


def section_ready(branch: str, result: dict) -> None:
    """Send one finished branch; a no-op outside a running graph (e.g. a node called directly in a test)."""
    try:
        get_stream_writer()({KEY: branch, "result": result})
    except RuntimeError:
        pass
