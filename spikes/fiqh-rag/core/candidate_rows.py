"""One candidate record for Opus sampling: the linked words exactly as printed (code-point offsets into the passage
text), about eight words of context each side, and each piece's target with its own text from our corpus.

The record holds real text: it is a data file, never printed."""

from fractions import Fraction

from core.candidate import Piece
from core.corpus_text import CorpusText
from core.linked_run import LinkedRun
from core.measure_bands import SHARE_BAND, SPREAD_BAND
from core.word_spans import word_spans

CONTEXT_WORDS = 8


class CandidateRows:
    def __init__(self, corpus: CorpusText, passages_total: int) -> None:
        self.corpus = corpus
        self.passages_total = passages_total

    def row(self, stratum: str, run: LinkedRun, passage_id: str, book: str, text: str) -> dict:
        spans = word_spans(text)
        start_cp, end_cp = spans[run.start].start, spans[run.end - 1].end
        first = max(0, run.start - CONTEXT_WORDS)
        before = text[spans[first].start : start_cp]
        if run.end < len(spans):
            last = min(len(spans) - 1, run.end + CONTEXT_WORDS - 1)
            after = text[end_cp : spans[last].end]
        else:
            after = ""
        return {
            "stratum": stratum,
            "kind": run.kind,
            "n": run.n,
            "passage_id": passage_id,
            "book": book,
            "start": start_cp,
            "end": end_cp,
            "linked_text": text[start_cp:end_cp],
            "context_before": before,
            "context_after": after,
            "pieces": [self._piece(run, piece, spans, text) for piece in run.pieces],
            "spread": run.spread,
            "spread_band": SPREAD_BAND.label_of(run.spread) if run.spread else None,
            "library_df": run.library_df,
            "library_share": round(run.library_df / self.passages_total, 8),
            "library_band": SHARE_BAND.label_of(Fraction(run.library_df, self.passages_total)),
        }

    def _piece(self, run: LinkedRun, piece: Piece, spans: list, text: str) -> dict:
        start, end = spans[piece.start].start, spans[piece.end - 1].end
        out = {"start": start, "end": end, "text": text[start:end]}
        if run.kind == "ayah":
            out["verse_key"] = piece.label
            out["target_text"] = self.corpus.text_of("quran", piece.label)
        else:
            collection, number = piece.label
            out["collection"] = collection
            out["hadith_number"] = number
            out["target_text"] = self.corpus.text_of(collection, number)
        return out
