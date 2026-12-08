"""The matchers of one link build: the Quran (Tanzil simple text) and the app's hadith collections, one shared word
vocabulary, and the resolver that turns a passage's text into links. Corpora are passed in, so a test uses placeholder
texts and the build script uses the real ones."""

from collections.abc import Iterable

from core.corpus_entry import CorpusEntry
from core.hadith_matcher import HadithMatcher
from core.hadith_order import HadithOrder
from core.link_resolver import LinkResolver
from core.quran_matcher import QuranMatcher
from core.resolution import Resolution
from core.word_vocabulary import WordVocabulary


class LinkBuild:
    def __init__(
        self,
        quran: Iterable[CorpusEntry],
        hadith: Iterable[CorpusEntry],
        thresholds: dict,
        order: HadithOrder,
    ) -> None:
        vocab = WordVocabulary()
        quran_matcher = QuranMatcher(vocab, quran, min_words=thresholds["n_quran"])
        hadith_matcher = HadithMatcher(
            vocab,
            hadith if thresholds.get("hadith_links", True) else [],  # off: no hadith indexed, so no hadith link
            skip_keys=quran_matcher.keys_of_length(
                thresholds["n_hadith"]
            ),  # the Quran's n-grams belong to the Quran side
            min_words=thresholds["n_hadith"],
            max_spread=thresholds["max_hadith_spread"],
        )
        self.resolver = LinkResolver(vocab, quran_matcher, hadith_matcher, order)

    def resolve(self, text: str) -> Resolution:
        return self.resolver.resolve(text)
