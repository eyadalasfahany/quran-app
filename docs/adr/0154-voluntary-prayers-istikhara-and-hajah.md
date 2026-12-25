# 0154 — Voluntary prayers in How to pray: istikhara and the prayer of need, and their duas

Date: 2026-12-25 · Status: **accepted** (developer, 25 Dec 2026; frames `PrayerGuideNafl` and `PrayerGuideNaflHajah` approved the same day). Amends ADR 0101 (How to pray) and ADR 0105 (Duas allow-list).

## Context

The developer asked for how to pray صلاة الاستخارة and صلاة الحاجة in «كيفية الصلاة», and for their duas in Duas.

- Istikhara is established (Bukhari 1166), and its dua already ships in Duas twice (`sunnah-hisn:74`, `masnun:283`), but only inside «الصلاة».
- The well-known hadith of the prayer of need (Tirmidhi 479, Ibn Majah 1384) is graded weak or very weak by every grader in our hadith data. Tirmidhi himself says «وفي إسناده مقال».
- Ibn Majah 1385 (the blind man, from Uthman ibn Hunayf) has the wudu, the two rak'ahs and a dua, and is graded sahih or hasan sahih by every grader in the same data. Its dua addresses the Prophet ﷺ, and scholars differ on using it after his lifetime.
- Ibn Baz says he knows no sahih hadith under the name صلاة الحاجة (binbaz.org.sa, fatwas 17130 and 18257).

## Decision

1. **A fourth tab «النوافل»** (developer) between الصلاة and أحكام, with one page per prayer: صلاة الاستخارة, then صلاة الحاجة. It does not chain from or into the other tabs.
2. **The prayer of need follows Ibn Majah 1385**, chosen by the developer after being shown the facts above. The weak hadith and its dua are not used.
3. **Words.**
   - Istikhara: Hisn al-Muslim 74, from the pinned OpenDua catalogue. Only the catalogue's `{{need}}` slot is removed; it is markup, not text.
   - The prayer of need: the excerpt of Ibn Majah 1385, cut by code at the hadith's own quotation marks. It has no English or transliteration (ADR 0105), so the English interface shows the Arabic-source note.
   - `tools/prayer-guide/build_texts.py` writes both.
4. **Instructions** are interface copy that restates each hadith (ADR 0101 §6). Each step links to its hadith in the app's own collection.
5. **No drawing and no count** (developer, 25 Dec 2026, after first approving both): the two are separate prayers, not steps, so the tab has no illustration, no «١ من ٢», no numbers on the chips and no «الخطوة ١». The bottom button names the next prayer («صلاة الحاجة»), not «الخطوة التالية». The other tabs keep theirs.
6. **Duas gets two topics**, «الاستخارة» and «صلاة الحاجة», right after «الصلاة» (developer: «add them separate»). Their duas also stay under «الصلاة». `config/duas.php` `dua_topic_overrides` maps a dua key to its topics and wins over the chapter and sub-category maps. The Bukhari chapter «باب الدعاء عند الاستخارة» moves to «الاستخارة».
7. **A fifth allow-list group, `hadith`:** a reviewed excerpt of one hadith.
   - The source is the committed file `database/data/duas-v2/hadith.json`, extracted from the pinned fawazahmed0 edition (ADR 0042) and pinned by SHA-256.
   - Item `hd-ibnmajah-1385` has the key `hadith:ibnmajah:1385`, no group, and a `reviewed` reference, so its detail opens the hadith.
8. **The Duas pack gate accepts `not_required`** as well as `granted`. fawazahmed0 is recorded as `not_required` (ADR 0042 §3) and the hadith packs already ship from it. `pending` and `denied` still stop the pack.

## Consequences

- No schema, API contract, package or native change. The app part ships as an OTA update. The Duas part needs no command: `docker/start-web.sh` runs the Duas import on every deploy and publishes the new pack.
- The new topic names enter the Azkar import fingerprint too, so the next Azkar import publishes a new Azkar pack with the same content.
- An app without the update has no name for the two new tiles and shows the raw label key. Ship the OTA update before deploying the API.
- No badge is added for the new tab.
