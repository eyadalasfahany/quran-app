"""Cut a passage into windows of whole sentences, each up to WINDOW_CHARS (a longer single sentence stays whole)."""

from core.config import WINDOW_CHARS
from core.passage import Passage
from core.sentences import sentence_spans
from core.window import Window


def make_windows(passage: Passage, max_chars: int = WINDOW_CHARS) -> list[Window]:
    windows, start, end = [], None, None
    for s, e in sentence_spans(passage.text, passage.colon_ends, passage.statement_mark, passage.breaks):
        if start is not None and e - start > max_chars:
            windows.append(Window(passage, start, end))
            start = None
        if start is None:
            start = s
        end = e
    if start is not None:
        windows.append(Window(passage, start, end))
    return windows
