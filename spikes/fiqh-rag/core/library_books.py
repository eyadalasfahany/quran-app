"""Library batch 1 (developer, 4 Dec 2026): five standard works per madhhab, whole books, OpenITI pinned to a commit.
The four spike books are listed again as whole books (same copies). One copy per book, chosen for punctuation and
printed-page markers (data/openiti_meta/batch1_chosen.json). Source conventions, including whether «:» ends a sentence
(more than three times as many colons as full stops), are measured per source at build time by core/source_profile.py,
not set here.

Library batch 2 (5 Dec 2026, developer: "add more books too"): five more standard works per madhhab, chosen the same way
(Shamela-based OpenITI copies with punctuation, headings and printed pages; authors who died before 1350 H; one copy per
book; data/openiti_meta/batch2_chosen.json). تحفة الفقهاء was replaced by الفتاوى الهندية (its only punctuated copy is
from a Shia library). Where a Shamela copy is split (BK1, BK2), the file that holds the book itself is taken. Sparsely
punctuated copies (الكافي لابن عبد البر, الشرح الكبير, تبيين الحقائق, تحفة المحتاج, أسنى المطالب) rely on the model's
sentence breaks (core/segmenter.py).

Library batch 3 (5 Dec 2026): 25 books per madhhab, chosen by one rule in code by select_library_batch.py (OpenITI metadata:
a madhhab tag, no usul or non-Sunni marker, death before 1350 AH, not in the library, a copy that is not Shia or uncorrected,
then the Shamela copy with the most characters and full stops that passes the copy measures); written to
library_batch3.json at the spike root. Read here without core.config (no langchain), so this module runs under python3 -I.

Fatwa books (5 Dec 2026, developer: "I want to prioritize ibn othaimen and ibn baz"): the fatwa books of Ibn Baz and Ibn
Uthaymeen from OpenITI (pinned to 1425AH at 6d71d2af1be5a49f1db3b52cdda15ea11da569de), the primary Shamela copies, whole
books. They are searched in the fatwas branch (source_type "fatwa", madhhab "none"), and FATWA_BOOKS stays apart from
LIBRARY, which feeds the madhhab label batches. Ibn Uthaymeen's فتاوى نور على الدرب is left out: its page numbers are
Shamela's own («مرقم آليا»), not the printed pages, so its citations would be wrong. These are modern works whose rights
belong to the scholars' foundations; they are to be cleared before any release.

Library batch 4 (5 Dec 2026, developer: "complete all books on open iti … author died is not a rule, remove that rule, we
already have ibn baz and ibn uthaimen, treat new books like we treat them"): every OpenITI book the batch rule accepts
except the death-year limit, with no cap per madhhab, chosen by select_library_batch.py with --per-madhhab all
--no-death-limit and written to library_batch4.json. Modern authors are included, like the fatwa books above; their
rights must be cleared before any release. BATCH4 is appended after the fatwas (APPENDED_BATCHES), so build order and
every existing row stay as they were."""

import json
import re
from pathlib import Path

from core.book import BOOKS, Book

SPIKE_WHOLE = tuple(Book(b.key, b.title, b.author, b.madhhab, b.repo, b.sha, b.path, (), "") for b in BOOKS)

BATCH1 = SPIKE_WHOLE + (
    Book(
        "mabsut",
        "المبسوط",
        "السرخسي",
        "hanafi",
        "0500AH",
        "fff9e21790e2e54f14826322ae49ab7671f12744",
        "0483IbnAhmadSarakhsi/0483IbnAhmadSarakhsi.Mabsut/0483IbnAhmadSarakhsi.Mabsut.Shamela0005423-ara1",
        (),
        "",
    ),  # measured: 21,403 full stops, 21,503 colons
    Book(
        "hidaya",
        "الهداية في شرح بداية المبتدي",
        "المرغيناني",
        "hanafi",
        "0600AH",
        "ea4bdc6517a49d07106f223aa0869aa7c21b9589",
        "0593BurhanDinFarghaniMarghinani/0593BurhanDinFarghaniMarghinani.HidayaFiSharhBidaya/0593BurhanDinFarghaniMarghinani.HidayaFiSharhBidaya.Shamela0011820-ara1",
        (),
        "",
    ),  # measured: 6,327 full stops, 4,522 colons
    Book(
        "bahr",
        "البحر الرائق شرح كنز الدقائق",
        "ابن نجيم",
        "hanafi",
        "0975AH",
        "4c58b0234e38b009a9a61b1f4f1f74c87c26f503",
        "0970IbnIbrahimIbnNujaymMisri/0970IbnIbrahimIbnNujaymMisri.BahrRaiq/0970IbnIbrahimIbnNujaymMisri.BahrRaiq.Shamela0012227BK1-ara1",
        (),
        "",
    ),  # measured: 14,230 full stops, 5,980 colons
    Book(
        "radd",
        "رد المحتار على الدر المختار (حاشية ابن عابدين)",
        "ابن عابدين",
        "hanafi",
        "1275AH",
        "d6d3091d7477cc4d2f4cdcd71e5873e90f5d28e8",
        "1252IbnCabidinDimashqi/1252IbnCabidinDimashqi.RaddMukhtar/1252IbnCabidinDimashqi.RaddMukhtar.Shamela0021613-ara1",
        (),
        "",
    ),  # measured: 55,128 full stops, 44,822 colons
    Book(
        "nawadir",
        "النوادر والزيادات",
        "ابن أبي زيد القيرواني",
        "maliki",
        "0400AH",
        "5bb6966d8df2ed22b1bff5cdbe29bb9c24f3ca29",
        "0386IbnAbiZaydQayrawani/0386IbnAbiZaydQayrawani.NawadirWaZiyadat/0386IbnAbiZaydQayrawani.NawadirWaZiyadat.Shamela0096257-ara1",
        (),
        "",
    ),  # measured: 61,149 full stops, 50,899 colons
    Book(
        "dhakhira",
        "الذخيرة",
        "القرافي",
        "maliki",
        "0700AH",
        "be0d457b3830bdef87b286d7e619726a36ac5fc9",
        "0684ShihabDinQarafi/0684ShihabDinQarafi.Dhakhira/0684ShihabDinQarafi.Dhakhira.Shamela0001717-ara1.completed",
        (),
        "",
    ),
    Book(
        "mawahib",
        "مواهب الجليل لشرح مختصر خليل",
        "الحطاب",
        "maliki",
        "0975AH",
        "4c58b0234e38b009a9a61b1f4f1f74c87c26f503",
        "0954HattabRucayniMaghribi/0954HattabRucayniMaghribi.MawahibJalil/0954HattabRucayniMaghribi.MawahibJalil.Shamela0000569-ara1",
        (),
        "",
    ),  # measured: 24,907 full stops, 36,685 colons
    Book(
        "dasuqi",
        "حاشية الدسوقي على الشرح الكبير",
        "الدسوقي (على شرح الدردير)",
        "maliki",
        "1250AH",
        "3a00e7f208446a7d10db06b476497aae8befa20d",
        "1230IbnAhmadDasuqi/1230IbnAhmadDasuqi.HashiyatCalaSharhKabir/1230IbnAhmadDasuqi.HashiyatCalaSharhKabir.Shamela0021604-ara1",
        (),
        "",
    ),  # measured: 16,370 full stops, 21,584 colons
    Book(
        "umm",
        "الأم",
        "الشافعي",
        "shafii",
        "0225AH",
        "2cfdc8cf1b89abfd15463d1c429fbb822aa5d9a5",
        "0204Shafici/0204Shafici.Umm/0204Shafici.Umm.Shamela0001655-ara1",
        (),
        "",
    ),  # measured: 10,618 full stops, 21,486 colons
    Book(
        "rawda",
        "روضة الطالبين",
        "النووي",
        "shafii",
        "0700AH",
        "be0d457b3830bdef87b286d7e619726a36ac5fc9",
        "0676Nawawi/0676Nawawi.RawdatTalibin/0676Nawawi.RawdatTalibin.Shamela0000499-ara1",
        (),
        "",
    ),  # measured: 55,470 full stops, 41,966 colons
    Book(
        "mughnimuhtaj",
        "مغني المحتاج إلى معرفة معاني ألفاظ المنهاج",
        "الخطيب الشربيني",
        "shafii",
        "1000AH",
        "55a280982e225ff8652737b70d99a337cb939546",
        "0977KhatibShirbini/0977KhatibShirbini.MughniMuhtaj/0977KhatibShirbini.MughniMuhtaj.Shamela0011444BK2-ara1",
        (),
        "",
    ),  # measured: 23,749 full stops, 24,701 colons
    Book(
        "nihaya",
        "نهاية المحتاج إلى شرح المنهاج",
        "الرملي",
        "shafii",
        "1025AH",
        "f2aa39a71069f4a9a7b863332e0a8d9f6ea93dd2",
        "1004ShamsDinRamli/1004ShamsDinRamli.NihayatMuhtaj/1004ShamsDinRamli.NihayatMuhtaj.Shamela0003565-ara1",
        (),
        "",
    ),  # measured: 37,731 full stops, 62,966 colons
    Book(
        "kafi",
        "الكافي في فقه الإمام أحمد",
        "ابن قدامة",
        "hanbali",
        "0625AH",
        "f1e38210b32fd0d043949ff6471e869d658c3b16",
        "0620IbnQudamaMaqdisi/0620IbnQudamaMaqdisi.KafiFiFiqh/0620IbnQudamaMaqdisi.KafiFiFiqh.Shamela0021731-ara1",
        (),
        "",
    ),  # measured: 14,977 full stops, 16,052 colons
    Book(
        "insaf",
        "الإنصاف في معرفة الراجح من الخلاف",
        "المرداوي",
        "hanbali",
        "0900AH",
        "85f43c6114694bf3631d31b24263aba13a150a3a",
        "0885CalaDinMardawi/0885CalaDinMardawi.Insaf/0885CalaDinMardawi.Insaf.Shamela0021609-ara1",
        (),
        "",
    ),  # measured: 106,850 full stops, 72,071 colons
    Book(
        "kashshaf",
        "كشاف القناع عن متن الإقناع",
        "البهوتي",
        "hanbali",
        "1075AH",
        "f2c1134cf9bea94a325ff37dafd91671d204ec69",
        "1051IbnYunusBuhutiHanbali/1051IbnYunusBuhutiHanbali.KashshafQinac/1051IbnYunusBuhutiHanbali.KashshafQinac.Shamela0021642-ara1",
        (),
        "",
    ),  # measured: 19,512 full stops, 17,538 colons
    Book(
        "muntaha",
        "شرح منتهى الإرادات",
        "البهوتي",
        "hanbali",
        "1075AH",
        "f2c1134cf9bea94a325ff37dafd91671d204ec69",
        "1051IbnYunusBuhutiHanbali/1051IbnYunusBuhutiHanbali.SharhMuntahaIradat/1051IbnYunusBuhutiHanbali.SharhMuntahaIradat.Shamela0021693-ara1",
        (),
        "",
    ),  # measured: 13,378 full stops, 11,970 colons
)

BATCH2 = (
    Book(
        "tabyin",
        "تبيين الحقائق شرح كنز الدقائق",
        "الزيلعي",
        "hanafi",
        "0750AH",
        "3a235a291ba442ce3795048254675dc0a2361f52",
        "0743FakhrDinZaylaci/0743FakhrDinZaylaci.TabyinHaqaiq/0743FakhrDinZaylaci.TabyinHaqaiq.Shamela0023023BK1-ara1",
        (),
        "",
    ),  # measured: 4,361 full stops, 3,179 colons
    Book(
        "binaya",
        "البناية شرح الهداية",
        "العيني",
        "hanafi",
        "0875AH",
        "60c4742b5d77bee2058148bf0f22125727a338a6",
        "0855BadrDinCayni/0855BadrDinCayni.BinayaSharhHidaya/0855BadrDinCayni.BinayaSharhHidaya.Shamela0000427BK2-ara1",
        (),
        "",
    ),  # measured: 62,813 full stops, 181,959 colons
    Book(
        "ikhtiyar",
        "الاختيار لتعليل المختار",
        "الموصلي",
        "hanafi",
        "0700AH",
        "be0d457b3830bdef87b286d7e619726a36ac5fc9",
        "0683IbnMahmudMajdDinMawsili/0683IbnMahmudMajdDinMawsili.IkhtiyarLiTaclil/0683IbnMahmudMajdDinMawsili.IkhtiyarLiTaclil.Shamela0001066-ara1",
        (),
        "",
    ),  # measured: 10,182 full stops, 8,495 colons
    Book(
        "muhit",
        "المحيط البرهاني في الفقه النعماني",
        "برهان الدين ابن مازة البخاري",
        "hanafi",
        "0625AH",
        "f1e38210b32fd0d043949ff6471e869d658c3b16",
        "0616BurhanDinBukhari/0616BurhanDinBukhari.MuhitBurhani/0616BurhanDinBukhari.MuhitBurhani.Shamela0010875-ara1",
        (),
        "",
    ),  # measured: 38,588 full stops, 39,800 colons
    Book(
        "hindiyya",
        "الفتاوى الهندية (العالمكيرية)",
        "نظام الدين البلخي وجماعة من علماء الهند",
        "hanafi",
        "1100AH",
        "aef851961abf65f7cc4986a0fb420179d60f81c4",
        "1090NizamDinBalkhi/1090NizamDinBalkhi.FatawaHindiyya/1090NizamDinBalkhi.FatawaHindiyya.Shamela0021640-ara1",
        (),
        "",
    ),  # measured: 31,868 full stops, 14,865 colons
    Book(
        "bayantahsil",
        "البيان والتحصيل",
        "ابن رشد الجد",
        "maliki",
        "0525AH",
        "6290621b58e063ed1aa47ffd0a6fc1630191e7cb",
        "0520IbnRushdJadd/0520IbnRushdJadd.BayanWaTahsil/0520IbnRushdJadd.BayanWaTahsil.Shamela0021751-ara1",
        (),
        "",
    ),  # measured: 37,408 full stops, 69,190 colons
    Book(
        "taj",
        "التاج والإكليل لمختصر خليل",
        "المواق",
        "maliki",
        "0900AH",
        "85f43c6114694bf3631d31b24263aba13a150a3a",
        "0897IbnYusufCabdariGharnati/0897IbnYusufCabdariGharnati.TajWaIklilLiMukhtasarKhalil/0897IbnYusufCabdariGharnati.TajWaIklilLiMukhtasarKhalil.Shamela0021611-ara1",
        (),
        "",
    ),  # measured: 25,606 full stops, 27,953 colons
    Book(
        "kharashi",
        "شرح مختصر خليل للخرشي (مع حاشية العدوي)",
        "الخرشي (مع حاشية العدوي)",
        "maliki",
        "1125AH",
        "fd85c92138663f09924b9a0323f674614394e4c1",
        "1101IbnCabdAllahKharshi/1101IbnCabdAllahKharshi.SharhMukhtasarSayyidiKhalil/1101IbnCabdAllahKharshi.SharhMukhtasarSayyidiKhalil.Shamela0000091-ara1",
        (),
        "",
    ),  # measured: 22,220 full stops, 27,256 colons
    Book(
        "kafibarr",
        "الكافي في فقه أهل المدينة",
        "ابن عبد البر",
        "maliki",
        "0475AH",
        "cc9beb0d9645e8cdce892556423b9926a127054f",
        "0463IbnCabdBarr/0463IbnCabdBarr.KafiFiFiqh/0463IbnCabdBarr.KafiFiFiqh.Shamela0007367-ara1",
        (),
        "",
    ),  # measured: 1,092 full stops, 795 colons
    Book(
        "minah",
        "منح الجليل شرح مختصر خليل",
        "عليش",
        "maliki",
        "1300AH",
        "62cf0e5c8f5db601ee369c58db6426be7123212a",
        "1299MuhammadCulayshMaliki/1299MuhammadCulayshMaliki.MinahJalil/1299MuhammadCulayshMaliki.MinahJalil.Shamela0021614-ara1",
        (),
        "",
    ),  # measured: 54,589 full stops, 8,008 colons
    Book(
        "hawi",
        "الحاوي الكبير",
        "الماوردي",
        "shafii",
        "0450AH",
        "c0a6aeefa19904bf6048fccdb5d9ae3270973484",
        "0450AbuHasanMawardi/0450AbuHasanMawardi.HawiKabir/0450AbuHasanMawardi.HawiKabir.Shamela0006157-ara1",
        (),
        "",
    ),  # measured: 68,425 full stops, 96,203 colons
    Book(
        "nihayatmatlab",
        "نهاية المطلب في دراية المذهب",
        "الجويني (إمام الحرمين)",
        "shafii",
        "0500AH",
        "fff9e21790e2e54f14826322ae49ab7671f12744",
        "0478ImamHaramaynJuwayni/0478ImamHaramaynJuwayni.NihayatMatlab/0478ImamHaramaynJuwayni.NihayatMatlab.Shamela0009851-ara1",
        (),
        "",
    ),  # measured: 80,028 full stops, 44,088 colons
    Book(
        "tuhfa",
        "تحفة المحتاج في شرح المنهاج",
        "ابن حجر الهيتمي",
        "shafii",
        "0975AH",
        "4c58b0234e38b009a9a61b1f4f1f74c87c26f503",
        "0974IbnHajarHaytami/0974IbnHajarHaytami.TuhfatMuhtaj/0974IbnHajarHaytami.TuhfatMuhtaj.Shamela0009059BK1-ara1",
        (),
        "",
    ),  # measured: 5,928 full stops, 3,672 colons
    Book(
        "asna",
        "أسنى المطالب في شرح روض الطالب",
        "زكريا الأنصاري",
        "shafii",
        "0950AH",
        "d57b81e495eae739920ba3b7869fe1133890c23d",
        "0926ZakariyyaAnsari/0926ZakariyyaAnsari.AsnaMatalib/0926ZakariyyaAnsari.AsnaMatalib.Shamela0011468BK1-ara1",
        (),
        "",
    ),  # measured: 7,138 full stops, 3,957 colons
    Book(
        "bayanimrani",
        "البيان في مذهب الإمام الشافعي",
        "العمراني",
        "shafii",
        "0575AH",
        "298735a175459386cc899ce0b8c3154d81dd9530",
        "0558IbnAbiKhayrCimraniYamani/0558IbnAbiKhayrCimraniYamani.BayanFiMadhhabShafici/0558IbnAbiKhayrCimraniYamani.BayanFiMadhhabShafici.Shamela0021721-ara1",
        (),
        "",
    ),  # measured: 134,540 full stops, 81,516 colons
    Book(
        "sharhkabir",
        "الشرح الكبير على المقنع",
        "ابن أبي عمر المقدسي",
        "hanbali",
        "0700AH",
        "be0d457b3830bdef87b286d7e619726a36ac5fc9",
        "0682CabdRahmanIbnQudama/0682CabdRahmanIbnQudama.SharhKabir/0682CabdRahmanIbnQudama.SharhKabir.Shamela0001153-ara1",
        (),
        "",
    ),  # measured: 7,525 full stops, 3,576 colons
    Book(
        "furu",
        "الفروع (مع تصحيح الفروع)",
        "ابن مفلح",
        "hanbali",
        "0775AH",
        "61b0c7891699554aeff8dffdb8b1a2a59d2d22ab",
        "0763IbnMuflihMaqdisi/0763IbnMuflihMaqdisi.FurucWaTashihFuruc/0763IbnMuflihMaqdisi.FurucWaTashihFuruc.Shamela0012052-ara1",
        (),
        "",
    ),  # measured: 115,513 full stops, 38,604 colons
    Book(
        "mubdi",
        "المبدع في شرح المقنع",
        "برهان الدين ابن مفلح",
        "hanbali",
        "0900AH",
        "85f43c6114694bf3631d31b24263aba13a150a3a",
        "0884AbuIshaqIbnMuflih/0884AbuIshaqIbnMuflih.MubdicFiSharhMuqnic/0884AbuIshaqIbnMuflih.MubdicFiSharhMuqnic.Shamela0021619BK2-ara1",
        (),
        "",
    ),  # measured: 16,508 full stops, 33,514 colons
    Book(
        "matalib",
        "مطالب أولي النهى في شرح غاية المنتهى",
        "الرحيباني",
        "hanbali",
        "1250AH",
        "3a00e7f208446a7d10db06b476497aae8befa20d",
        "1243IbnSacdRahyabaniSuyuti/1243IbnSacdRahyabaniSuyuti.MatalibUliNuha/1243IbnSacdRahyabaniSuyuti.MatalibUliNuha.Shamela0021677-ara1",
        (),
        "",
    ),  # measured: 23,672 full stops, 33,177 colons
    Book(
        "zarkashi",
        "شرح الزركشي على مختصر الخرقي",
        "الزركشي",
        "hanbali",
        "0775AH",
        "61b0c7891699554aeff8dffdb8b1a2a59d2d22ab",
        "0772ShamsDinHanbaliZarqashi/0772ShamsDinHanbaliZarqashi.SharhCalaMukhtasarKhiraqi/0772ShamsDinHanbaliZarqashi.SharhCalaMukhtasarKhiraqi.Shamela0021743-ara1",
        (),
        "",
    ),  # measured: 17,876 full stops, 22,022 colons
)

ROOT = Path(__file__).resolve().parent.parent  # the spike root, as core/library_batches.py


def load_batch(path: Path) -> tuple[Book, ...]:
    """A batch file's books (written by select_library_batch.py); () when the file is absent."""
    rows = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    return tuple(
        Book(b["key"], b["title"], b["author"], b["madhhab"], b["repo"], b["sha"], b["path"], (), "") for b in rows
    )


BATCH3_FILE = ROOT / "library_batch3.json"
BATCH3 = load_batch(BATCH3_FILE)

BATCH4_FILE = ROOT / "library_batch4.json"
BATCH4 = load_batch(
    BATCH4_FILE
)  # batch 4 (5 Dec 2026): every OpenITI book the batch rule accepts, no death-year limit;
# modern authors included, like the Ibn Baz and Ibn Uthaymeen fatwa books. Their rights must be cleared before any release.


def _later_batch_files() -> list[Path]:
    """library_batch<N>.json for N of 5 and up, in batch order: a batch 5, 6… is read with no code change."""
    found = []
    for path in ROOT.glob("library_batch*.json"):
        number = re.fullmatch(r"library_batch(\d+)\.json", path.name)
        if number and int(number[1]) >= 5:
            found.append((int(number[1]), path))
    return [path for _, path in sorted(found)]


# Appended after the fatwas (build_library.py): batch 4, then any later batch. Their books come after every row the
# madhhab books and the fatwas already have, so those rows keep their numbers and their cached embeddings.
APPENDED_BATCHES: tuple[tuple[Book, ...], ...] = (BATCH4,) + tuple(load_batch(p) for p in _later_batch_files())
APPENDED_BOOKS = tuple(b for batch in APPENDED_BATCHES for b in batch)

MADHHAB_BEFORE_FATWAS = BATCH1 + BATCH2 + BATCH3  # read by build_library.py before the IslamHouse fatwas
LIBRARY = (
    MADHHAB_BEFORE_FATWAS + APPENDED_BOOKS
)  # every madhhab book, in build order (the label tools and the selector)


def build_order() -> tuple[tuple[Book, ...], tuple[Book, ...]]:
    """(before, after): the madhhab books read before the IslamHouse fatwas, then the books read after them, which are
    the FATWA_BOOKS and then every appended batch. build_library.py reads them in this order."""
    return MADHHAB_BEFORE_FATWAS, FATWA_BOOKS + APPENDED_BOOKS


FATWA_BOOKS = (
    Book(
        "binbaz_majmu",
        "مجموع فتاوى ابن باز",
        "عبد العزيز بن باز",
        "none",
        "1425AH",
        "6d71d2af1be5a49f1db3b52cdda15ea11da569de",
        "1420IbnBaz/1420IbnBaz.MajmucFatawa/1420IbnBaz.MajmucFatawa.Shamela0021537-ara1",
        (),
        "",
        "fatwa",
    ),
    Book(
        "binbaz_nur",
        "فتاوى نور على الدرب لابن باز",
        "عبد العزيز بن باز",
        "none",
        "1425AH",
        "6d71d2af1be5a49f1db3b52cdda15ea11da569de",
        "1420IbnBaz/1420IbnBaz.FatawaNurCalaDarb/1420IbnBaz.FatawaNurCalaDarb.Shamela0000107-ara1",
        (),
        "",
        "fatwa",
    ),
    Book(
        "uthaymin_majmu",
        "مجموع فتاوى ورسائل ابن عثيمين",
        "محمد بن صالح العثيمين",
        "none",
        "1425AH",
        "6d71d2af1be5a49f1db3b52cdda15ea11da569de",
        "1421MuhammadCuthaymin/1421MuhammadCuthaymin.MajmucFatawa/1421MuhammadCuthaymin.MajmucFatawa.Shamela0012293-ara1",
        (),
        "",
        "fatwa",
    ),
    Book(
        "uthaymin_arkan",
        "فتاوى أركان الإسلام لابن عثيمين",
        "محمد بن صالح العثيمين",
        "none",
        "1425AH",
        "6d71d2af1be5a49f1db3b52cdda15ea11da569de",
        "1421MuhammadCuthaymin/1421MuhammadCuthaymin.FatawaArkanIslam/1421MuhammadCuthaymin.FatawaArkanIslam.Shamela0009924-ara1",
        (),
        "",
        "fatwa",
    ),
)
