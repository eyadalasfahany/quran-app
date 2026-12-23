"""Opening letters (muqatta'at) for the aligner: which tokens are spelled out as letter names (plan step 12).

`HAFS` is the table the Tanzil and Hafs text has always used, keyed (surah, ayah) for the first token. For a
riwayah text the tokens sit elsewhere (Warsh and Qalun merge or split ayahs), so `derive` finds them in that
riwayah's own text and returns keys (surah, ayah, position) where position is the file's position_in_ayah.
Keys are alignment keys only: the output word stays the source token.
"""

from .text import basmala_key, norm

HAFS = {
    (2, 1): "الف لام ميم", (3, 1): "الف لام ميم", (7, 1): "الف لام ميم صاد",
    (10, 1): "الف لام را", (11, 1): "الف لام را", (12, 1): "الف لام را", (13, 1): "الف لام ميم را",
    (14, 1): "الف لام را", (15, 1): "الف لام را", (19, 1): "كاف ها يا عين صاد", (20, 1): "طا ها",
    (26, 1): "طا سين ميم", (27, 1): "طا سين", (28, 1): "طا سين ميم", (29, 1): "الف لام ميم",
    (30, 1): "الف لام ميم", (31, 1): "الف لام ميم", (32, 1): "الف لام ميم", (36, 1): "يا سين",
    (38, 1): "صاد", (40, 1): "حا ميم", (41, 1): "حا ميم", (42, 1): "حا ميم", (43, 1): "حا ميم",
    (44, 1): "حا ميم", (45, 1): "حا ميم", (46, 1): "حا ميم", (42, 2): "عين سين قاف",
    (50, 1): "قاف", (68, 1): "نون",
}

# surah -> its letter-name groups in recited order, derived from HAFS so the two cannot drift
GROUPS: dict[int, list[str]] = {}
for _s, _a in sorted(HAFS):
    GROUPS.setdefault(_s, []).append(HAFS[(_s, _a)])


class MuqattaatMismatch(ValueError):
    pass


# Alef forms that `norm` would drop: the superscript alef (U+0670) and Warsh's alef (U+0870) in the opening letters
ALEFS = str.maketrans({"\u0670": "\u0627", "\u0870": "\u0627"})


def letters(word: str) -> str:
    """Matching letters of a token: `norm`, with the alef forms of Warsh's text kept as alef. A matching key only."""
    return norm(word.translate(ALEFS)).replace(" ", "")


def _initials(names: str) -> str:
    return norm(" ".join(part[0] for part in names.split(" "))).replace(" ", "")


def derive(ayahs, *, groups=GROUPS) -> dict[tuple[int, int, int], str]:
    """Find each surah's letter groups in the riwayah text, in order, on its first tokens.

    A group matches the next token when the token's normalised letters equal the initials of the group's names.
    Raises MuqattaatMismatch naming the surah when a group has no matching token (never skipped silently).
    """
    out: dict[tuple[int, int, int], str] = {}
    for surah, names_list in groups.items():
        if (surah, 1) not in ayahs:
            raise MuqattaatMismatch(f"muqatta'at check failed for surah {surah}: the surah is not in the text")
        basmala = ayahs[basmala_key(ayahs)]
        prefix = len(basmala.split(" ")) if surah not in (1, 9) and ayahs[(surah, 1)].startswith(basmala) else 0
        tokens = []  # (ayah, position_in_ayah of the file, normalised token); the basmala prefix is skipped
        for (s, a), text in sorted(ayahs.items()):
            if s != surah:
                continue
            for pos, word in enumerate(text.split(" ")[prefix if a == 1 else 0:], 1):
                if letters(word):
                    tokens.append((a, pos, letters(word)))
        if len(tokens) < len(names_list):
            raise MuqattaatMismatch(f"muqatta'at check failed for surah {surah}: too few tokens")
        for k, names in enumerate(names_list):
            a, pos, token = tokens[k]
            if token.replace(" ", "") != _initials(names):
                raise MuqattaatMismatch(f"muqatta'at check failed for surah {surah}: letters do not match the names")
            out[(surah, a, pos)] = names
    return out


def for_ayahs(ayahs) -> dict[tuple[int, int, int], str]:
    """The opening-letter table for this text. A plain (Tanzil) dict is Hafs; a riwayah text is derived."""
    if getattr(ayahs, "riwayah_key", None) is None:
        return {(s, a, 1): names for (s, a), names in HAFS.items()}
    return derive(ayahs)
