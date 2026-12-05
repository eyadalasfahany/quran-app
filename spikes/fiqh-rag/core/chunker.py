"""The one chunker for every source. Passages are at least one page long (the source's typical page) and at most
two, and they end where a sentence ends. Preferred cuts, best first: a heading, a paragraph break after a finished
sentence, any finished sentence, a bare paragraph break, a model sentence break inside a long unpunctuated stretch
(core/segmenter.py). Only a run of text with none of these within two pages is cut at a space; those passages are
recorded in `hard_cuts`.

Ids come from the citation, not a counter: "majmu-2.24-1" is the first passage starting on vol 2, page 24, so
re-chunking one page never renumbers the rest."""

import bisect
import itertools
from collections import Counter

from core.passage import Passage
from core.section import Section
from core.sentences import ends, long_stretches, sentence_spans
from core.source_profile import SourceProfile


class Chunker:
    def __init__(self, segmenter=None):
        self.seen: Counter = Counter()  # passages per id base, for the -n suffix
        self.hard_cuts: list[str] = []  # ids of passages cut at a space (no sentence end within two pages)
        self.segmenter = segmenter  # core/segmenter.py; created only when a source has a long unpunctuated stretch

    def _cuts(self, section: Section) -> list[tuple[int, int, int]]:
        """(end of this passage, start of the next, preference) between every pair of sentences; 1 is best."""
        heads = {a for a, _ in section.headings}
        text = section.text
        spans = sentence_spans(text, section.colon_ends, section.statement_mark, section.breaks)
        cuts = []
        finish = ends(section.colon_ends)
        for (_, end), (nxt, _) in itertools.pairwise(spans):
            finished, newline = text[end - 1] in finish, "\n" in text[end:nxt]
            rank = 1 if nxt in heads else 2 if finished and newline else 3 if finished else 4 if newline else 5
            if rank:
                cuts.append((end, nxt, rank))
        return cuts

    def _spans(self, section: Section) -> list[tuple[int, int, bool]]:
        """(start, end, hard cut?) of every passage."""
        text, low, high = section.text, section.page_chars, 2 * section.page_chars
        cuts, spans, pos = self._cuts(section), [], len(section.text) - len(section.text.lstrip())
        while pos < len(text):
            if len(text) - pos <= high:  # the rest fits in one passage
                spans.append((pos, len(text), False))
                break
            fits = [c for c in cuts if low <= c[0] - pos <= high]
            if fits:
                end, nxt, _ = min(fits, key=lambda c: (c[2], c[0]))  # best preference, then earliest
                spans.append((pos, end, False))
            else:  # no sentence end within two pages: cut at the last space
                end = text.rfind(" ", pos, pos + high)
                end = end if end > pos else pos + high
                nxt = end + 1 if text[end : end + 1] == " " else end
                spans.append((pos, end, True))
            pos = nxt
        return spans

    @staticmethod
    def _page_at(section: Section, offset: int) -> tuple[int | None, int | None]:
        if not section.pages:
            return None, None
        i = bisect.bisect_right([a for a, _, _ in section.pages], offset)
        _, volume, page = section.pages[min(i, len(section.pages) - 1)]
        return volume, page

    def _title_at(self, section: Section, offset: int) -> str:
        i = bisect.bisect_right([a for a, _ in section.headings], offset)
        return section.headings[i - 1][1] if i else section.title or section.chapter

    def source_passages(self, sections: list[Section]) -> list[Passage]:
        """Every passage of one source. The source's conventions are measured from its own text first."""
        profile = SourceProfile.measure([s.text for s in sections])
        for s in sections:
            s.statement_mark, s.colon_ends = profile.statement_mark, profile.colon_ends
        self._segment(sections)
        return [p for s in sections for p in self.passages(s)]

    def _segment(self, sections: list[Section]) -> None:
        """Model breaks for every long unpunctuated stretch of the source, in one call to the segmenter."""
        found = [long_stretches(s.text, s.colon_ends, s.statement_mark) for s in sections]
        texts = [s.text[start:end] for spans, s in zip(found, sections) for start, end in spans]
        if not texts:  # nothing to segment: the segmenter (and torch) is never loaded
            for s in sections:
                s.breaks = []
            return
        if self.segmenter is None:
            from core.segmenter import Segmenter  # imported here: importing the chunker never loads the model

            self.segmenter = Segmenter()
        results = iter(self.segmenter.breaks(texts))
        for s, spans in zip(sections, found):
            s.breaks = []
            for start, _ in spans:
                s.breaks += [start + b for b in next(results)]
            s.breaks.sort()

    def passages(self, section: Section) -> list[Passage]:
        out = []
        spans = self._spans(section)
        section_id = f"{section.key}@{section.raw_start}" if section.raw_start is not None else section.key
        for start, end, hard in spans:
            volume, page_start = self._page_at(section, start)
            volume_end, page_end = self._page_at(section, end - 1)
            base = f"{section.key}-{volume}.{page_start}" if volume is not None else section.key
            self.seen[base] += 1
            pid = f"{base}-{self.seen[base]}"
            if hard:
                self.hard_cuts.append(pid)
            out.append(
                Passage(
                    id=pid, source_type=section.source_type, madhhab=section.madhhab, source=section.source,
                    book=section.book, author=section.author, chapter=section.chapter,
                    title=self._title_at(section, start), text=section.text[start:end], raw_file=section.raw_file,
                    raw_start=section.raw_start, raw_end=section.raw_end, offset=start, volume=volume,
                    page_start=page_start, volume_end=volume_end, page_end=page_end, url=section.url,
                    cut_mid_sentence=hard, colon_ends=section.colon_ends, statement_mark=section.statement_mark,
                    breaks=[b - start for b in section.breaks if start < b <= end] if section.breaks is not None else None,
                    section_id=section_id,
                )
            )  # fmt: skip
        # Second pass: each passage's neighbour in the same section, and the exact text between them.
        for i, p in enumerate(out[:-1]):
            p.next_id = out[i + 1].id
            p.gap_after = section.text[spans[i][1] : spans[i + 1][0]]
        return out
