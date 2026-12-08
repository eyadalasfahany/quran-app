"""Placeholder fixtures for the link tests: invented words («سعفص» and the like), never Quran or hadith text."""

from pathlib import Path

from core.link_span import LinkSpan
from core.link_store_writer import LinkStoreWriter
from core.passage import Passage

ORDER_NAMES = ("bukhari", "muslim", "ahmad")  # stands in for config('hadith.collections')

A = ["سعفص", "قرشت", "ثخذض", "ظغبد", "هوزح", "طيكل"]  # ayah 1:1
B = ["منسف", "ضظغب", "جحخد", "ذرزس", "شصضط", "عغفق"]  # ayah 1:2
H = ["ابجد", "هوز", "حطي", "كلم", "نسع", "فصق"]  # hadith 1 of bukhari and of muslim 7 (the same words)


class FakeCollections:
    def collections(self) -> list[str]:
        return list(ORDER_NAMES)


def passage(pid: str, text: str, madhhab: str = "hanafi", book: str = "كتاب تجريبي") -> Passage:
    return Passage(
        id=pid,
        source_type="book",
        madhhab=madhhab,
        source="OpenITI",
        book=book,
        author="مؤلف تجريبي",
        chapter="فصل تجريبي",
        title="عنوان تجريبي",
        text=text,
        raw_file="fixture",
        url="",
    )


def ayah(start: int, end: int, verse_key: str = "1:1") -> LinkSpan:
    return LinkSpan("ayah", start, end, verse_key=verse_key)


def hadith(start: int, end: int, collection: str = "bukhari", number: str = "1") -> LinkSpan:
    return LinkSpan("hadith", start, end, collection=collection, hadith_number=number)


def store_with(folder: Path, rows: list[tuple[Passage, list[LinkSpan]]]) -> Path:
    """A links store holding the given passages' links, built with the writer the build uses."""
    path = folder / "passage_links.sqlite"
    writer = LinkStoreWriter(path)
    for passage_, links in rows:
        writer.add(passage_, links)
    writer.close()
    return path
