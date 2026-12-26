# Search the whole app («البحث في كل التطبيق»): plan

Status: **approved** (developer, 26 Dec 2026: build it, keep it fast, no new native library). The ask: search anything from Home and see where it is: a surah, a verse, a hadith,
azkar, or the Hajj and Umrah guides). Frame: `SearchAll` (waiting for approval).
Build brief: `global-search-brief.md`; decision: ADR 0159.

## Today

The Home search (`/search`) has four scopes, one at a time, Quran first: القرآن, الحديث, الأذكار, الأدعية. A person must pick the right
one before typing. The worship guides, booklets, Names, Seerah, How to pray and the app's own pages are not searched.

## What it becomes

A first chip «الكل», chosen when the search opens. One query shows every section that has a hit, each with its best three and «عرض
الكل», which opens that section's chip with the same words.

| Section | What is searched | How, today |
|---|---|---|
| القرآن | surah names, «٢:٢٥٥», page and juz numbers, verses | FTS5 index `search_quran` |
| الحديث | every installed collection | FTS5 index `search_hadith` |
| الأذكار، الأدعية | text and category names | the features' own searches |
| الحج والعمرة | step titles and text, the 76 questions and answers, the four text booklets | **new**, in memory |
| الصيام والصلاة | fasting steps, How to pray steps and rulings titles | **new**, in memory |
| أسماء الله الحسنى، السيرة | names and meanings; event titles and text | Names has a search; Seerah is **new** |
| في التطبيق | screens by name and by common words («القبلة», «الزكاة», «الورد») | **new**, a small list |

**Order:** exact places first (a surah name, «٢:٢٥٥», a screen's name), then القرآن, الحديث, الحج والعمرة and the rest in a fixed order.
No score is compared between sections: their numbers mean different things.

**Works offline,** on the device, as now. Nothing typed is sent anywhere.

## Limits to know

- **Related word forms.** Search matches the words as typed, ignoring diacritics and hamza forms. «الطواف» does not find
  «وَلْيَطَّوَّفُوا» (الحج ٢٩). Step 2 adds prefixes (و، ف، ب، ل، ال). Finding every form of a root needs a root for each Quran word
  from a licensed source; it stays a later step, as the spec says (§12).
- **Booklets shown as pages** (three of the seven) have no text to search. They are found by title and author only.
- **Fiqh answers** are not searched: the assistant answers questions and stays separate. The «الكل» results can end with a row that
  opens it with the same words.
- **Tafsir** is large and downloaded per book. Left out of «الكل» at first; it can get its own chip later.

## Steps

- [x] (26 Dec 2026, developer: «okay for the search screen») 1. Approve this plan and the frame `SearchAll`; draw its empty, no-result, English and wide-window states.
- [x] (26 Dec 2026) 2. `SearchProvider`: one small interface (`id`, `available`, `search(query, limit)` → `{ total, hits: { title, snippet, match, href } }`),
  one per section, wrapping the searches that exist. Shared normalising and prefix handling, tested on real text.
- [x] (26 Dec 2026) 3. New providers: worship guides and booklets (opens the exact step, question or chapter), prayer guide, Seerah, app pages.
- [x] (26 Dec 2026) 4. «الكل» and its groups in `SearchScreen`, then the new chips. Existing scopes keep their screens and recent searches.
- [x] (26 Dec 2026) 5. Speed. Measured 26 Dec 2026 on 38,000 hadiths (desktop): a real word 1–7 ms, but one letter or «ال» up to 185 ms, too slow for a phone's main thread. So the hadith query runs on a background connection (expo-sqlite, already installed), one at a time,
  and the booklets (about 34,000 words) are normalised once, in small slices, after the search opens.
- [ ] 6. Review against the frames, then OTA. No package and no native change.

## Decisions for the developer

1. «الكل» first when search opens (recommended), or keep القرآن first?
2. Add the row that hands the words to the fiqh assistant at the end of the results?
