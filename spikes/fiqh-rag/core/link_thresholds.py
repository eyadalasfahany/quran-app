"""Thresholds for the link matchers. Starting values from the plan (docs/plans/fiqh-quote-links.md §5, the 7 Dec
probe for hadith): every one is measured in step 5 and written to links/thresholds.json with its data. None is chosen
by looking at an evaluation question.

AYAH_MIN_WORDS / HADITH_MIN_WORDS: the shortest run that links. A run inside a longer ayah or hadith (a partial quote)
links when it reaches this length. The matchers index only n-grams of exactly this length, so a run starts only from
an n-gram of this size and a common single word never starts one.
MAX_HADITH_SPREAD: an n-gram found in more hadith than this is a formula or isnad piece and is not indexed."""

AYAH_MIN_WORDS = 4
HADITH_MIN_WORDS = 8
MAX_HADITH_SPREAD = 100
