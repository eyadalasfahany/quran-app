"""Turns a passage's matched runs into links.

- Uniqueness: a run links only when it occurs in exactly one place (one ayah span, or one hadith across all
  collections). A run found in two places is dropped and counted, never guessed.
- Overlap: candidates are taken in priority order (ayah before hadith, longer run first, earlier start first, then the
  app's collection order, then the verse key or hadith number); a candidate that shares a word with an accepted one
  is dropped. So links in one passage never overlap.
- Spans: a link covers the first letter of its first word to the last letter of its last word, marks included."""

from core.candidate import Candidate
from core.hadith_matcher import HadithMatcher
from core.hadith_order import HadithOrder
from core.link_span import LinkSpan
from core.quran_matcher import QuranMatcher
from core.resolution import Resolution
from core.word_spans import word_spans
from core.word_vocabulary import WordVocabulary

KIND_RANK = {"ayah": 0, "hadith": 1}


class LinkResolver:
    def __init__(
        self,
        vocab: WordVocabulary,
        quran: QuranMatcher,
        hadith: HadithMatcher,
        order: HadithOrder,
    ) -> None:
        self.vocab = vocab
        self.quran = quran
        self.hadith = hadith
        self.order = order

    def resolve(self, text: str) -> Resolution:
        spans = word_spans(text)
        ids = [self.vocab.id_of(s.word) for s in spans]
        candidates = self.quran.candidates(ids) + self.hadith.candidates(ids)
        unique = [c for c in candidates if len(c.places) == 1]
        ambiguous = len(candidates) - len(unique)
        taken = [False] * len(spans)
        links: list[LinkSpan] = []
        for c in sorted(unique, key=self._priority):
            if any(taken[c.start : c.end]):
                continue
            taken[c.start : c.end] = [True] * (c.end - c.start)
            links.extend(self._links(c, spans))
        return Resolution(sorted(links, key=lambda link: link.start), ambiguous)

    def _priority(self, c: Candidate) -> tuple:
        rank = self.order.rank(next(iter(c.places))[0]) if c.kind == "hadith" else 0
        return (KIND_RANK[c.kind], -(c.end - c.start), c.start, rank, str(next(iter(c.places))))

    def _links(self, c: Candidate, spans: list) -> list[LinkSpan]:
        out = []
        for piece in c.pieces:
            start = spans[piece.start].start
            end = spans[piece.end - 1].end
            if c.kind == "ayah":
                out.append(LinkSpan("ayah", start, end, verse_key=piece.label))
            else:
                collection, number = piece.label
                out.append(LinkSpan("hadith", start, end, collection=collection, hadith_number=number))
        return out
