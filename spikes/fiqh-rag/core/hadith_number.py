"""The hadith number text the app stores, from each source's rule (apps/api: FawazHadithSource::numberText and
OpenItiCollectionPlanner::fileRow, line 368 «N (k)»)."""

from __future__ import annotations


class HadithNumber:
    @staticmethod
    def from_fawazahmed0(value: float | str) -> str:
        """PHP's (string) cast: an integral float prints without its «.0»; other floats keep their shortest form."""
        if isinstance(value, bool):
            raise TypeError("a hadith number is never a boolean")
        if isinstance(value, float):
            return str(int(value)) if value.is_integer() else repr(value)
        return str(value)

    @staticmethod
    def from_openiti(number: str, occurrence: int) -> str:
        """The planner stores a repeated number as «N (k)» for occurrence k >= 2, else «N»."""
        return f"{number} ({occurrence})" if occurrence > 1 else number
