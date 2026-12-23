"""A candidate row: the linked words as printed (code-point offsets), up to eight words of context each side, and the
target text of each piece. Placeholder texts only."""

from core.candidate import Piece
from core.candidate_rows import CONTEXT_WORDS, CandidateRows
from core.corpus_entry import CorpusEntry
from core.corpus_text import CorpusText
from core.linked_run import LinkedRun

TARGET = "FIXTURE ayah one"
CORPUS = CorpusText([CorpusEntry("quran", "1:1", TARGET), CorpusEntry("bukhari", "1 (2)", "FIXTURE hadith")])


def test_the_linked_words_and_their_context_are_exact_slices():
    text = "أ ب ج د هـ و ز ح ط ي ك"  # eleven one-letter words, tashkeel-free
    run = LinkedRun("ayah", 3, 0, 4, 7, (Piece(4, 7, "1:1"),), start_key=1, library_df=1)
    row = CandidateRows(CORPUS, passages_total=100).row("quran_n3", run, "p1", "FIXTURE book", text)
    assert row["linked_text"] == text[row["start"] : row["end"]] == "هـ و ز"
    assert row["context_before"] == "أ ب ج د "
    assert row["context_after"] == " ح ط ي ك"
    assert row["pieces"][0]["target_text"] == TARGET and row["pieces"][0]["verse_key"] == "1:1"


def test_context_stops_at_the_passage_edges():
    text = "أ ب ج"
    run = LinkedRun("ayah", 3, 0, 0, 3, (Piece(0, 3, "1:1"),), start_key=1, library_df=1)
    row = CandidateRows(CORPUS, passages_total=100).row("s", run, "p1", "b", text)
    assert row["context_before"] == "" and row["context_after"] == ""
    assert CONTEXT_WORDS == 8


def test_a_hadith_piece_carries_its_collection_number_and_text():
    text = "أ ب ج د"
    run = LinkedRun("hadith", 3, 0, 1, 4, (Piece(1, 4, ("bukhari", "1 (2)")),), start_key=2, spread=3, library_df=5)
    row = CandidateRows(CORPUS, passages_total=100).row("hadith_n3", run, "p1", "b", text)
    piece = row["pieces"][0]
    assert (piece["collection"], piece["hadith_number"], piece["target_text"]) == ("bukhari", "1 (2)", "FIXTURE hadith")
    assert row["spread_band"] == "2-5"
    assert row["library_band"] == ">1%"  # 5 of 100 passages
