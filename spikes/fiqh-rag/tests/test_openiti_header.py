"""Header fields of an OpenITI copy: read, never edited (no network)."""

from core.openiti_header import author_without_death, header_death_year, header_value

TEXT = """\
######OpenITI#

#META# 010.AuthorNAME\t:: مؤلف تجريبي ١ :: ثانٍ
#META# 020.BookTITLE\t:: عنوان تجريبي ١
#META# 020.BookTITLESUB\t:: NODATA
#META# 001.AuthorNAME    ::  مؤلف تجريبي ٢
#META#Header#End#
#META# 020.BookTITLE\t:: هذا السطر بعد النهاية
نص تجريبي ١
"""


def test_a_header_field_is_read_up_to_the_header_end():
    assert header_value(TEXT, "020.BookTITLE") == "عنوان تجريبي ١"
    assert header_value(TEXT, "010.AuthorNAME") == "مؤلف تجريبي ١ :: ثانٍ"


def test_a_field_with_extra_spaces_is_stripped():
    assert header_value(TEXT, "001.AuthorNAME") == "مؤلف تجريبي ٢"


def test_nodata_and_missing_fields_are_empty():
    assert header_value(TEXT, "020.BookTITLESUB") == ""
    assert header_value(TEXT, "999.Missing") == ""


def test_a_line_after_the_header_end_is_not_a_header_field():
    assert header_value(TEXT, "020.BookTITLE") != "هذا السطر بعد النهاية"


DIED_FIELD = """\
#META# 010.AuthorNAME\t:: مؤلف تجريبي ١
#META# 011.AuthorDIED\t:: 794
#META#Header#End#
"""
DIED_IN_NAME = """\
#META# 010.AuthorNAME\t:: مؤلف تجريبي ٢ (المتوفى: 794هـ)
#META# 011.AuthorDIED\t:: NOTGIVEN
#META#Header#End#
"""
DIED_IN_NAME_NO_SPACE = """\
#META# 010.AuthorNAME\t:: مؤلف تجريبي ٣ (ت 977هـ)
#META#Header#End#
"""
NO_YEAR = """\
#META# 010.AuthorNAME\t:: مؤلف تجريبي ٤ (المتوفى : NODATA)
#META# 011.AuthorDIED\t:: NODATA
#META#Header#End#
"""


def test_the_death_year_comes_from_the_died_field_or_the_name():
    assert header_death_year(DIED_FIELD) == 794
    assert header_death_year(DIED_IN_NAME) == 794
    assert header_death_year(DIED_IN_NAME_NO_SPACE) == 977  # «(ت 977 هـ)» with the space before هـ removed too


def test_a_header_with_no_year_gives_none():
    assert header_death_year(NO_YEAR) is None
    assert header_death_year("#META#Header#End#\nنص تجريبي ٥") is None


def test_the_display_author_drops_the_death_parenthetical():
    assert author_without_death("مؤلف تجريبي ٢ (المتوفى: 794هـ)") == "مؤلف تجريبي ٢"
    assert author_without_death("  مؤلف تجريبي ٣  ") == "مؤلف تجريبي ٣"


def test_the_died_field_of_another_export_and_the_unknown_placeholder():
    sham19y = "#META# 006.AuthorDIED    ::  189\n#META#Header#End#\nنص تجريبي ٦"
    unknown = "#META# 011.AuthorDIED\t:: 9999\n#META#Header#End#\nنص تجريبي ٧"
    assert header_death_year(sham19y) == 189
    assert header_death_year(unknown) is None  # OpenITI's placeholder, not a year
