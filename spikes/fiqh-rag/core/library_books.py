"""Library batch 1 (developer, 4 Dec 2026): five standard works per madhhab, whole books, OpenITI pinned to a commit.
The four spike books are listed again as whole books (same copies). One copy per book, chosen for punctuation and
printed-page markers (data/openiti_meta/batch1_chosen.json); «:» ends a sentence only where a copy has more than
three times as many colons as full stops (المجموع measured 1:12, الذخيرة 1:4.6; all others 1:2 or less)."""

from core.book import BOOKS, Book

SPIKE_WHOLE = tuple(
    Book(b.key, b.title, b.author, b.madhhab, b.repo, b.sha, b.path, (), "", b.colon_ends) for b in BOOKS
)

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
        colon_ends=True,
    ),  # measured: 1,290 full stops, 5,892 colons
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
