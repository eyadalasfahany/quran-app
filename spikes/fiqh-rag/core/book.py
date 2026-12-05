"""The spike's four books: one per madhhab, OpenITI texts pinned to a commit."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Book:
    key: str
    title: str
    author: str
    madhhab: str
    repo: str
    sha: str
    path: str
    chapters: tuple[str, ...]  # كتاب headings to include, in order; empty = the whole book
    stop: str  # the كتاب heading where inclusion ends ("" for a whole book)
    source_type: str = "book"  # "book" or "fatwa": a fatwa book is searched in the fatwas branch, with madhhab "none"

    @property
    def raw_name(self) -> str:
        """Its file under data/raw/: named by commit and version, so a book whose chosen copy or pin changes is
        downloaded afresh, never read from an older copy's file (5 Dec 2026: a key kept across a copy change read
        the old copy)."""
        return f"openiti/{self.sha[:10]}/{self.path.rsplit('/', 1)[-1]}.txt"

    @property
    def url(self) -> str:
        return f"https://raw.githubusercontent.com/OpenITI/{self.repo}/{self.sha}/data/{self.path}"


BOOKS = (
    Book(
        "badai",
        "بدائع الصنائع في ترتيب الشرائع",
        "الكاساني",
        "hanafi",
        "0600AH",
        "ea4bdc6517a49d07106f223aa0869aa7c21b9589",
        "0587IbnMascudCalaDinKasani/0587IbnMascudCalaDinKasani.BadaicSanaic/0587IbnMascudCalaDinKasani.BadaicSanaic.Shamela0008183-ara1",
        ("كتاب الطهارة", "كتاب الصلاة"),
        "كتاب الزكاة",
    ),
    Book(
        "mudawwana",
        "المدونة",
        "سحنون عن ابن القاسم عن مالك",
        "maliki",
        "0250AH",
        "0cc00c0646c81988c75a3815fe6d9a5fa65ce592",
        "0240SahnunIbnSacid/0240SahnunIbnSacid.MudawwanaKubra/0240SahnunIbnSacid.MudawwanaKubra.Shamela0000587-ara1",
        ("كتاب الوضوء", "كتاب الصلاة الأول"),
        "كتاب الصلاة الثاني",
    ),
    Book(
        "majmu",
        "المجموع شرح المهذب",
        "النووي",
        "shafii",
        "0700AH",
        "be0d457b3830bdef87b286d7e619726a36ac5fc9",
        "0676Nawawi/0676Nawawi.Majmuc/0676Nawawi.Majmuc.Shamela0002186-ara1",
        ("كتاب الطهارة", "كتاب الحيض"),
        "كتاب الصلاة",
    ),
    Book(
        "mughni",
        "المغني",
        "ابن قدامة",
        "hanbali",
        "0625AH",
        "f1e38210b32fd0d043949ff6471e869d658c3b16",
        "0620IbnQudamaMaqdisi/0620IbnQudamaMaqdisi.Mughni/0620IbnQudamaMaqdisi.Mughni.Shamela0008463-ara1",
        ("كتاب الطهارة", "كتاب الصلاة"),
        "كتاب صلاة الجمعة",
    ),
)
