"""Source conventions measured from the source's own text (core/source_profile.py)."""

from core.chunker import Chunker
from core.section import Section
from core.source_profile import MIN_LINES, SourceProfile


def star_text(lines: int = 300, marked: int = 60) -> str:
    return "\n".join(("* كلام تام" if i < marked else "كلام تام") for i in range(lines))


def test_a_mark_starting_many_lines_and_only_at_line_starts_is_the_statement_mark():
    assert SourceProfile.measure([star_text()]).statement_mark == "*"


def test_a_punctuation_mark_also_used_inside_lines_is_not_a_statement_mark():
    lines = [("( كلام تام" if i < 60 else "كلام (تام)" if i < 160 else "كلام تام") for i in range(300)]  # 100 inside
    assert SourceProfile.measure(["\n".join(lines)]).statement_mark == ""


def test_a_source_under_min_lines_has_no_statement_mark():
    assert len(star_text(lines=100).split("\n")) < MIN_LINES
    assert SourceProfile.measure([star_text(lines=100)]).statement_mark == ""


def colons(n_colons: int, n_stops: int) -> str:
    return ":" * n_colons + "." * n_stops


def test_colons_four_times_the_full_stops_make_colon_a_full_stop():
    assert SourceProfile.measure([colons(80, 20)]).colon_ends is True


def test_colons_twice_the_full_stops_do_not_make_colon_a_full_stop():
    assert SourceProfile.measure([colons(40, 20)]).colon_ends is False


def test_too_few_colons_and_stops_do_not_make_colon_a_full_stop():
    assert SourceProfile.measure([colons(20, 5)]).colon_ends is False


def test_source_passages_sets_the_measured_profile_on_every_section_and_passage():
    def section(key: str) -> Section:
        return Section(
            key=key, source_type="book", madhhab="hanafi", source="test", book="كتاب", author="مؤلف",
            chapter="كتاب", text=star_text(lines=150, marked=30), raw_file="f", url="u",
        )  # fmt: skip

    sections = [section("a"), section("b")]
    passages = Chunker().source_passages(sections)
    assert passages and all(s.statement_mark == "*" for s in sections)
    assert all(p.statement_mark == "*" and p.colon_ends is False for p in passages)
