"""Rerank mode: windows are exact slices of whole sentences, ranking needs no generation, picks map to exact text."""

from core.passage import Passage
from core.rerank_mode import RerankMode
from core.selection import Selection
from core.window_ranker import WindowRanker
from core.windows import make_windows

TEXT = "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل.\nوهو قول جابر بن سمرة؛ ورُوي عن غيره. فإن قيل: لِمَ؟ قلنا: للخبر."
PASSAGE = Passage(
    id="mughni-1", source_type="book", madhhab="hanbali", source="OpenITI", book="المغني",
    author="ابن قدامة", chapter="كتاب الطهارة", title="مسألة", text=TEXT, raw_file="mughni.txt",
)  # fmt: skip


class FakeEmbedder:
    """Scores a text by whether it mentions الإبل, so ranking is testable without the network; can refuse a word."""

    def __init__(self, refuse: str | None = None):
        self.refuse = refuse

    def embed_query(self, text):
        return [1.0, 0.0]

    def embed_documents_or_none(self, texts):
        return [None if self.refuse and self.refuse in t else [1.0, 0.1] if "الإبل" in t else [0.1, 1.0] for t in texts]


def test_windows_are_exact_slices_of_whole_sentences():
    windows = make_windows(PASSAGE, max_chars=50)
    assert len(windows) > 1
    assert all(w.text == TEXT[w.start : w.end] and w.text == w.text.strip() for w in windows)
    assert all(len(w.text) <= 50 for w in windows if "\n" not in w.text)


def test_a_long_single_sentence_stays_whole():
    assert make_windows(PASSAGE, max_chars=5)[0].text == "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل."


def test_ranker_puts_the_closest_window_first():
    windows = make_windows(PASSAGE, max_chars=50)
    top, refused = WindowRanker(FakeEmbedder(refuse="غيره")).top("سؤال", windows, 2)
    assert "الإبل" in top[0].text
    assert refused == 1 and all("غيره" not in w.text for w in top)  # a refused window is counted, not shown


def test_chosen_numbers_become_exact_quotes_and_bad_numbers_are_dropped():
    mode = RerankMode(WindowRanker(FakeEmbedder()))
    state = {"question": "سؤال", "branch": "hanbali", "passages": [PASSAGE]}
    state |= mode.prepare(state)
    claims, dropped = mode.claims(Selection(found=True, chosen=[1, 1, 99]), state)
    assert len(claims) == 1 and claims[0].quote in TEXT and claims[0].passage_id == "mughni-1"
    assert dropped[0]["reason"].startswith("excerpt 99")
    assert mode.claims(Selection(found=False, chosen=[1]), state) == ([], [])


def test_picks_are_kept_in_rank_order():
    mode = RerankMode(WindowRanker(FakeEmbedder()))
    state = {
        "question": "سؤال",
        "branch": "hanbali",
        "passages": [PASSAGE],
        "windows": make_windows(PASSAGE, max_chars=20),
    }
    claims, _ = mode.claims(Selection(found=True, chosen=[3, 1, 2]), state)
    assert [c.quote for c in claims] == [w.text for w in state["windows"][:3]]
