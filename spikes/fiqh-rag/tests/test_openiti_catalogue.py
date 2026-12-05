"""The batch rule on tiny in-memory metadata rows (no network): madhhab tags, exclusions, copies, death year, order."""

from core.openiti_catalogue import (
    candidates,
    death_reason,
    excluded_reason,
    first_clean,
    madhhab_of,
    print_number,
    shamela_based,
    shia_copy,
    version_id,
)


def row(book, version, tags="", date="0500", ocr="False", title="كتاب تجريبي ١", author="مؤلف تجريبي ١"):
    return {
        "versionUri": f"{book}.{version}",
        "book": book,
        "date": date,
        "uncorrected_OCR": ocr,
        "title_ar": title,
        "author_ar": author,
        "tags": tags,
        "url": f"https://raw.githubusercontent.com/OpenITI/0500AH/master/data/{book}/{book}.{version}",
    }


def test_madhhab_by_suffix_and_by_latin_tag():
    assert madhhab_of(["Shamela@فقه حنفي"]) == "hanafi"
    assert madhhab_of(["JK@الفقه الحنفي"]) == "hanafi"
    assert madhhab_of(["GAL@shafiis", "Shamela@فقه شافعي"]) == "shafii"
    assert madhhab_of(["_HANAFI"]) == "hanafi"
    assert madhhab_of(["_SHAFICI"]) == "shafii"
    assert madhhab_of(["Shamela@فقه مالكي"]) == "maliki"
    assert madhhab_of(["Shamela@فقه غير معروف"]) is None


def test_two_madhhabs_is_none():
    assert madhhab_of(["Shamela@فقه حنفي", "JK@فقه شافعي"]) is None


def test_usul_and_every_non_sunni_marker_is_excluded():
    assert excluded_reason(["Shamela@أصول الفقه والقواعد الفقهية"]) == "usul"
    assert excluded_reason(["JK@كتب أصول الفقه الإسلامي"]) == "usul"
    assert excluded_reason(["GAL@shia"]) == "non-sunni"
    assert excluded_reason(["GAL@Shia"]) == "non-sunni"
    assert excluded_reason(["Zaydiyya@مجاميع أئمة أهل البيت"]) == "non-sunni"
    for marker in ("شيعي", "إمامي", "امامي", "زيدي", "إباضي", "اباضي"):
        assert excluded_reason([f"Shamela@فقه {marker}"]) == "non-sunni", marker
    for marker in ("IBADI", "zaydi", "IMAMI", "shii"):
        assert excluded_reason([f"JK@{marker}"]) == "non-sunni", marker
    assert excluded_reason(["Shamela@فقه حنفي"]) is None


def test_a_shia_tag_on_one_copy_drops_only_that_copy():
    rows = [
        row("0500A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي"),
        row("0500A.Kitab", "Shia000123-ara1", tags="Shia@مصادر الحديث الشيعية :: Shamela@فقه حنفي"),
    ]
    by_madhhab, left_out = candidates(rows, have=set())
    assert left_out == []
    [cand] = by_madhhab["hanafi"]
    assert [version_id(r) for r in cand.copies] == ["Shamela0001-ara1"]


def test_a_book_whose_only_copy_is_shia_is_not_a_candidate():
    rows = [row("0500A.Kitab", "Shia000123-ara1", tags="Shia@x :: Shamela@فقه حنفي")]
    by_madhhab, left_out = candidates(rows, have=set())
    assert by_madhhab["hanafi"] == []
    assert left_out == [
        {"book": "0500A.Kitab", "title": "كتاب تجريبي ١", "reason": "no usable copy (Shia or uncorrected only)"}
    ]


def test_a_shia_library_version_id_counts_as_a_shia_copy():
    assert shia_copy(row("0500A.Kitab", "Shia000123-ara1", tags="Shamela@فقه حنفي"))
    assert not shia_copy(row("0500A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي"))


def test_uncorrected_ocr_copy_is_dropped():
    rows = [
        row("0500A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي", ocr="True"),
        row("0500A.Kitab", "Shamela0002-ara1", tags="Shamela@فقه حنفي", ocr="False"),
    ]
    [cand] = candidates(rows, have=set())[0]["hanafi"]
    assert [version_id(r) for r in cand.copies] == ["Shamela0002-ara1"]


def test_death_year_1350_is_excluded_and_1349_is_kept():
    rows = [
        row("1349A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="1349"),
        row("1350A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="1350"),
    ]
    by_madhhab, left_out = candidates(rows, have=set())
    assert [c.book for c in by_madhhab["hanafi"]] == ["1349A.Kitab"]
    assert left_out == [{"book": "1350A.Kitab", "title": "كتاب تجريبي ١", "reason": "died after 1349 AH"}]


def test_a_book_already_in_the_library_is_excluded():
    rows = [row("0500A.Kitab", "Shamela0001-ara1", tags="Shamela@فقه حنفي")]
    by_madhhab, left_out = candidates(rows, have={"0500A.Kitab"})
    assert by_madhhab["hanafi"] == []
    assert left_out[0]["reason"] == "already in library"


def test_order_is_death_year_then_book_uri():
    rows = [
        row("0600B.Later", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="0600"),
        row("0500B.Second", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="0500"),
        row("0500A.First", "Shamela0001-ara1", tags="Shamela@فقه حنفي", date="0500"),
    ]
    by_madhhab, _ = candidates(rows, have=set())
    assert [c.book for c in by_madhhab["hanafi"]] == ["0500A.First", "0500B.Second", "0600B.Later"]


def test_books_without_a_madhhab_tag_are_not_reported_and_usul_is_reported():
    rows = [
        row("0500A.Plain", "Shamela0001-ara1", tags="Shamela@تاريخ"),
        row("0500A.Usul", "Shamela0001-ara1", tags="Shamela@أصول الفقه :: Shamela@فقه حنفي"),
    ]
    by_madhhab, left_out = candidates(rows, have=set())
    assert by_madhhab["hanafi"] == []
    assert left_out == [{"book": "0500A.Usul", "title": "كتاب تجريبي ١", "reason": "usul"}]


def test_shamela_based_is_a_version_id_starting_with_sham():
    """Shamela, Sham19Y and ShamAY copies are Shamela-based; a version id that only contains «Shamela» is not."""
    assert shamela_based(row("0500A.Kitab", "Shamela0001-ara1"))
    assert shamela_based(row("0500A.Kitab", "Sham19Y0014285-ara1"))
    assert shamela_based(row("0500A.Kitab", "ShamAY0034215-ara1"))
    assert not shamela_based(row("0500A.Kitab", "JK000677-ara1"))
    assert not shamela_based(row("0500A.Kitab", "XShamela0001-ara1"))


def test_first_clean_skips_values_with_the_line_wrap_marker():
    assert first_clean(["ال¶    شافعي :: آخر", "كفاية النبيه :: آخر"]) == "كفاية النبيه"
    assert first_clean(["ال¶ شافعي", "عبد¶ الله"]) is None
    assert first_clean(["", "مؤلف تجريبي ١"]) == "مؤلف تجريبي ١"


def test_the_print_number_is_the_seven_digits_after_a_sham_prefix():
    assert print_number("Shamela0011444BK1-ara1") == "0011444"
    assert print_number("Sham19Y0014285-ara1") == "0014285"
    assert print_number("ShamAY0034215-ara1") == "0034215"
    assert print_number("0977KhatibShirbini.MughniMuhtaj.Shamela0011444BK2-ara1") == "0011444"
    assert print_number("JK000677-ara1") is None
    assert print_number("0204Shafici.Umm.ShamsDin") is None


def test_a_header_death_year_within_10_years_is_kept_and_far_off_is_dropped():
    assert death_reason(794, 800) is None
    assert death_reason(790, 800) is None
    assert death_reason(977, 676) == "header author died 977 H, catalogue 676 H"
    assert death_reason(None, 676) is None  # no year in the header: no check
