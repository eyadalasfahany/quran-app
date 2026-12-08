"""Every position of every n-gram of a WordStream, keeping ALL owners of an n-gram (not one).

An n-gram never crosses a document boundary. Keys are hashes of the id tuples; every hit is verified word by word,
so a hash collision can only add a candidate that verification removes. Optional filters: keys to skip (the
Quran's n-grams for the hadith side) and a spread cap (an n-gram found in more than `max_spread` documents is a
formula or an isnad piece and is dropped entirely)."""

from array import array
from collections.abc import Iterator, Sequence

from core.word_stream import WordStream


class NgramIndex:
    def __init__(
        self,
        stream: WordStream,
        n: int,
        skip_keys: frozenset[int] = frozenset(),
        max_spread: int | None = None,
    ) -> None:
        if n < 1:
            raise ValueError("an n-gram has at least one word")
        self.stream = stream
        self.n = n
        self._postings: dict[int, array] = {}
        ids, docs = stream.ids, stream.doc_of
        for p in range(len(ids) - n + 1):
            if docs[p] != docs[p + n - 1]:
                continue
            key = hash(tuple(ids[p : p + n]))
            if key in skip_keys:
                continue
            bucket = self._postings.get(key)
            if bucket is None:
                self._postings[key] = bucket = array("I")
            bucket.append(p)
        if max_spread is not None:
            self._cap_spread(max_spread)

    def _cap_spread(self, max_spread: int) -> None:
        docs = self.stream.doc_of
        for key in [k for k, bucket in self._postings.items() if len(bucket) > max_spread]:
            if len({docs[p] for p in self._postings[key]}) > max_spread:
                del self._postings[key]

    def cap_spread(self, max_spread: int) -> None:
        """Drops every n-gram found in more than `max_spread` documents (the constructor's rule, applied later)."""
        self._cap_spread(max_spread)

    def buckets(self) -> Iterator[array]:
        """The start positions of every kept n-gram, one bucket each (read-only; for measurement)."""
        return iter(self._postings.values())

    def key_count(self) -> int:
        return len(self._postings)

    def keys(self) -> frozenset[int]:
        return frozenset(self._postings)

    def owners(self, ids: Sequence[int]) -> Iterator[int]:
        """Every start position where the whole sequence `ids` occurs inside one document, lazily (callers may stop)."""
        length = len(ids)
        if length < self.n:
            raise ValueError("the sequence is shorter than the index's n-gram")
        bucket = self._postings.get(hash(tuple(ids[: self.n])))
        if not bucket:
            return
        stream_ids, docs = self.stream.ids, self.stream.doc_of
        want = tuple(ids)
        for p in bucket:
            if tuple(stream_ids[p : p + length]) == want and docs[p] == docs[p + length - 1]:
                yield p

    def positions(self, ids: Sequence[int]) -> list[int]:
        """Every start position where `ids` occurs (all owners)."""
        return list(self.owners(ids))
