"""Matches a passage's words against the Quran (Tanzil's simple text) as one word stream with an ayah per word.

A run that lies in one ayah gives one piece; a run that crosses ayat gives one piece per ayah. A run is unique when
all its occurrences cover the same ayah span (one place). Its verse keys come from the first occurrence."""

from array import array
from collections.abc import Iterable

from core.candidate import Candidate, Piece
from core.corpus_entry import CorpusEntry
from core.diagonal_runs import DiagonalRunFinder
from core.link_thresholds import AYAH_MIN_WORDS
from core.match_run import MatchRun
from core.ngram_index import NgramIndex
from core.word_spans import word_spans
from core.word_stream import WordStream
from core.word_vocabulary import WordVocabulary


class QuranMatcher:
    def __init__(self, vocab: WordVocabulary, entries: Iterable[CorpusEntry], min_words: int = AYAH_MIN_WORDS) -> None:
        self.stream = WordStream()
        self.ayah_of = array("I")
        self.verse_keys: list[str] = []
        for entry in entries:
            ids = [vocab.id_of(w.word, add=True) for w in word_spans(entry.text)]
            if not ids:
                continue
            self.verse_keys.append(entry.number)
            self.stream.extend(ids, doc=0)  # one document: runs may cross ayat
            self.ayah_of.extend([len(self.verse_keys) - 1] * len(ids))
        self.index = NgramIndex(self.stream, min_words)
        self.finder = DiagonalRunFinder(self.index, self._place)

    def _place(self, p: int, length: int) -> tuple[int, int]:
        return (self.ayah_of[p], self.ayah_of[p + length - 1])

    def keys_of_length(self, n: int) -> frozenset[int]:
        """Hashes of every n-gram of the Quran, for a corpus that leaves the Quran's n-grams to this side."""
        ids = self.stream.ids
        return frozenset(hash(tuple(ids[p : p + n])) for p in range(len(ids) - n + 1))

    def candidates(self, ids: list[int]) -> list[Candidate]:
        return [self._candidate(run) for run in self.finder.runs(ids)]

    def _candidate(self, run: MatchRun) -> Candidate:
        pieces: list[Piece] = []
        if run.first is not None:
            first, ayah = run.first, self.ayah_of
            word = run.start
            while word < run.end:
                current = ayah[first + word - run.start]
                stop = word
                while stop < run.end and ayah[first + stop - run.start] == current:
                    stop += 1
                pieces.append(Piece(word, stop, self.verse_keys[current]))
                word = stop
        return Candidate("ayah", run.start, run.end, run.places, tuple(pieces))
