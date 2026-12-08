"""The two band lists of the link measurement (plan §5): hadith n-gram spread in documents, and library share of passages."""

from fractions import Fraction

from core.band import Band

SPREAD_BAND = Band(
    (
        (Fraction(1), "1"),
        (Fraction(5), "2-5"),
        (Fraction(30), "6-30"),
        (Fraction(100), "31-100"),
        (None, ">100"),
    )
)
SHARE_BAND = Band(
    (
        (Fraction(1, 100000), "<=0.001%"),
        (Fraction(1, 10000), "<=0.01%"),
        (Fraction(1, 1000), "<=0.1%"),
        (Fraction(1, 100), "<=1%"),
        (None, ">1%"),
    )
)
