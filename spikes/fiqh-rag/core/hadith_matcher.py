"""Matches a passage's words against the app's hadith collections, one document per hadith (its text, isnad included).

A run links only inside one hadith. The Quran's n-grams of the same length are skipped (they belong to the Quran
side). An n-gram found in more than `max_spread` hadith is not indexed (formula, isnad piece)."""

from collections.abc import Iterable

from core.candidate import Candidate, Piece
from core.corpus_entry import CorpusEntry
from core.diagonal_runs import DiagonalRunFinder
from core.link_thresholds import HADITH_MIN_WORDS, MAX_HADITH_SPREAD
from core.match_run import MatchRun
from core.ngram_index import NgramIndex
from core.word_spans import word_spans
from core.word_stream import WordStream
from core.word_vocabulary import WordVocabulary


class HadithMatcher:
    def __init__(
        self,
        vocab: WordVocabulary,
        entries: Iterable[CorpusEntry],
        skip_keys: frozenset[int] = frozenset(),
        min_words: int = HADITH_MIN_WORDS,
        max_spread: int = MAX_HADITH_SPREAD,
    ) -> None:
        self.stream = WordStream()
        self.places: list[tuple[str, str]] = []  # hadith document id -> (collection, number)
        for entry in entries:
            ids = [vocab.id_of(w.word, add=True) for w in word_spans(entry.text)]
            if not ids:
                continue
            self.places.append((entry.collection, entry.number))
            self.stream.extend(ids, doc=len(self.places) - 1)
        self.index = NgramIndex(self.stream, min_words, skip_keys=skip_keys, max_spread=max_spread)
        self.finder = DiagonalRunFinder(self.index, self._place)

    def _place(self, p: int, length: int) -> tuple[str, str]:
        return self.places[self.stream.doc_of[p]]

    def candidates(self, ids: list[int]) -> list[Candidate]:
        return [self._candidate(run) for run in self.finder.runs(ids)]

    def _candidate(self, run: MatchRun) -> Candidate:
        pieces: tuple[Piece, ...] = ()
        if run.first is not None:
            pieces = (Piece(run.start, run.end, self._place(run.first, run.end - run.start)),)
        return Candidate("hadith", run.start, run.end, run.places, pieces)
