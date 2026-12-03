"""Search copy only: makes spelling variants match. The stored passage text is never normalised."""

import re

TASHKEEL = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")  # harakat, Quranic marks, tatweel
FOLD = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"})


def normalize_ar(text: str) -> str:
    return TASHKEEL.sub("", text).translate(FOLD)
