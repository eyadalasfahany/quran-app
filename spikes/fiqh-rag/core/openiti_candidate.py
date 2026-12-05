"""One OpenITI book that passed the batch rule (core/openiti_catalogue.py): its usable copies are still to be measured."""

from dataclasses import dataclass, field


@dataclass
class Candidate:
    book: str  # OpenITI book URI, e.g. 0483IbnAhmadSarakhsi.Mabsut
    madhhab: str  # hanafi | maliki | shafii | hanbali
    death: int  # author's death year AH
    title: str  # title_ar, first part before " :: "
    author: str  # author_ar, first part before " :: "
    copies: list[dict] = field(
        default_factory=list
    )  # metadata rows of the versions that are not Shia and not uncorrected
