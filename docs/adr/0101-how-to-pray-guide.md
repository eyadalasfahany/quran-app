# 0101 — How to pray: a wudu and salah guide with line sketches

Date: 2026-11-29 · Status: **accepted** (developer, 29 Nov 2026; frames `PrayerGuide*` approved up front). Amends ADR 0099 §2 (a card added to العبادة). Amended by ADR 0154 (the «النوافل» tab).

## Context

The developer asked for a «كيفية الصلاة» screen on the menu: a visual, step-by-step guide to how a Muslim prays, showing what to say in each position. It is for everyone (new Muslims included), Arabic first with English. The app is 69 MB on the stores and must not grow, and no package may be added. The developer shared a reference guide they like ("My Prayer: Setting the Foundation", Iman Projects / New Muslim Care, hosted by salamcenter.org). It is copyrighted, so it guides the form and the order only. Its art and its wording are not used.

The developer's choices in the 29 Nov conversation:

1. **For everyone, Arabic first with English.**
2. **Quran parts show the surah name only.** No Quran text, transliteration or translation (ADR 0014 stays as it is). The name opens the surah in the reader.
3. **The form follows the reference guide, not a madhhab.** An early choice of the Shafi'i school was withdrawn: «it doesn't have to be shafe3y.. it should be like what I sent you».
4. **Wudu is included.**
5. **The pictures are sketches, not a full 3D person.** They are drawn with free tools. The developer first proposed hosting them as images on our CDN.

## Decision

1. **Where it lives.** A «كيفية الصلاة» card in the menu's العبادة section, after المسبحة (ADR 0099 §2). The route is `/prayer-guide` (`taybah://prayer-guide`). The feature is `src/features/prayer-guide`.
2. **Two parts, one step per page.** A segmented control switches between «الوضوء» (10 steps) and «الصلاة» (17 steps), with previous and next controls. The last wudu step leads «إلى الصلاة».
3. **The prayer is one prayer of two rak'ahs, then «ماذا بعد؟».** As in the reference guide, the steps run:
   - the takbir and standing
   - al-Fatiha and a surah
   - ruku and rising from it
   - two prostrations with the sitting between them
   - the second rak'ah, then the tashahhud
   - «ماذا بعد؟»: a table of rak'ahs for the five prayers, and how a three- or four-rak'ah prayer continues
   - the salawat and the taslim to each side
   - the dhikr after the prayer
   - «سنن القراءة» (§9)
4. **The form follows the reference guide:**
   - the right hand over the left on the chest
   - the hands raised at the takbir, at ruku and when rising
   - the hands at the sides after ruku
   - sitting on the flat left foot with the right foot upright, between the prostrations and in the tashahhud, with the right index finger raised in the tashahhud
   - the taslim to the right, then the left

   There is no opening dua, no qunut and no madhhab label.
5. **The words come from Hisn al-Muslim, byte for byte.** They are copied from the pinned OpenDua catalogue v0.0.4 (ADR 0031, 0038) by `tools/prayer-guide/build_texts.py` into `data/texts.ts`. Each card shows the source's Arabic and its count (for example «٣ مرات»), and «حصن المسلم · N» under it. The English interface adds OpenDua's transliteration and English under the Arabic, as Azkar does (ADR 0031). The Arabic interface shows the Arabic only.
   - **Takbir** uses OpenDua `dua-000120`. Its words are the same, but that entry sits in the sleep chapter, so its number and its count of 34 are not shown.
   - **The isti'adha** uses `dua-000149` without its count of 3, which belongs to its own chapter.
   - **«ربنا ولك الحمد»** is the source's full entry («...حمدًا كثيرًا طيبًا مباركًا فيه»). The reference guide's shorter form is not used, because the source is never trimmed.
   - **The dhikr after the prayer** is the source's entry: 33 subhan Allah, 33 al-hamdu lillah and 33 Allahu akbar, then the tahlil. The reference guide has 33/33/34.
   - **The taslim is not in the catalogue.** It is transcribed from the reference guide (p. 30) and marked `source: 'guide'`, with no source line: «السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ», *Assalaamu ʿalaykum wa raḥmatullah*, "May Allah's peace and mercy be upon you." **This is the only text not from Hisn al-Muslim. The developer should review it.**
6. **Instructions are interface copy** (`prayerGuide.steps.*` in `ar.json` and `en.json`), written for Taybah in plain words, not taken from the reference guide. They describe positions; they add no religious content (non-negotiable 6).
7. **Illustrations: the developer's own drawings (29 Nov 2026).** The developer drew the set himself, after rejecting generated figures (a jointed mannequin, then a posed 3D body) as not «like the pdf». One man in a white thobe and kufi, in grey line art, for every position and wudu step.
   - **Mapping:** `tools/prayer-guide/prepare_images.py` maps each drawing to its step. The taslim drawing turns to the left; mirrored, it serves for the right. «seated» is shared by the salawat and the dhikr after the prayer.
   - **Format:** each drawing is turned into a 720 × 720 WebP in which darkness is opacity, so the app tints it `brand`. In dark mode the drawing keeps a warm paper card (sepia `surface`) with light-mode ink, because tinting it light on a dark card would make it a negative.
   - **Size:** 19 files, 1.7 MB in all, in `design-assets/prayer-guide/`, which the frames use too.
8. **Hosted on R2, cached on the device (developer, 29 Nov 2026: «we should upload them to R2»).**
   - **Serving:** the images are served from `https://audio.taybah-app.com/guide/v1/<id>.webp` and are not in the app binary.
   - **Upload:** the manual workflow **Upload prayer-guide images** syncs them to bucket `quran`, `guide/v1/`, with the same `production` environment keys as the reciter uploads.
   - **On the device:** the app downloads every image in the background when the guide first opens, writing to a `.part` file and moving it into place when complete, then keeps them in `Documents/prayer-guide/v1`, so the guide works offline after that. Until an image is there the card shows a spinner, or offline a short note. The words never depend on it.
   - **Changing an image:** files are cached as immutable, so a changed set goes to `guide/v2/`.
9. **«سنن القراءة»: what is reported from the Prophet ﷺ about recitation in particular prayers (developer, 29 Nov 2026: «add sunnah.. like which surah to read at which salah»).** The last salah step lists seven prayers. Each shows the surahs as chips that open the reader, and its hadith as a link that opens it in the app's own collection (`SUNNAH_RECITATIONS` in `data/steps.ts`). Every hadith was checked against its text in the app's hadith data on 29 Nov 2026. The label shows the number people quote (Muslim by Fuad Abd al-Baqi's numbering); the link uses the app's number.

   | Prayer | Surahs | Hadith (quoted number → app number) |
   |---|---|---|
   | فجر يوم الجمعة | السجدة، الإنسان | Bukhari 891; Muslim 880 → 2034 |
   | صلاة الجمعة | الجمعة، المنافقون · or · الأعلى، الغاشية | Muslim 877 → 2026 · Muslim 878 → 2028 |
   | صلاة العيدين | الأعلى، الغاشية · or · ق، القمر | Muslim 878 → 2028 · Muslim 891 → 2059 |
   | سنة الفجر | الكافرون، الإخلاص | Muslim 726 → 1690 |
   | الوتر بثلاث | الأعلى، الكافرون، الإخلاص | Nasa'i 1699 |
   | العشاء | الشمس، الأعلى، العلق، الليل | Muslim 465 → 1041 (the Prophet's ﷺ instruction to Mu'adh when leading 'Isha; Bukhari 705 has the same story without naming the prayer) |
   | المغرب | الطور | Bukhari 765 |

   Only the surah names are shown (ADR 0014). The occasion titles and the one-line intro are interface copy. Grades are not shown, as everywhere in the app (ADR 0042).

10. **Every step can be opened directly (developer, 29 Nov 2026: «I don't have to walk the full salah journey to see whats on step 17.. add step titles»).** A strip of numbered step titles under the part switch replaces the progress bar. It shows where the reader is and opens any step in one tap; the selected chip stays in the middle of the strip in both directions.
11. **A citation whose collection is not installed offers the download (developer, 29 Nov 2026).** Under such a citation in «سنن القراءة», a «حمّل المجموعة لقراءة الحديث» button opens the app's download sheet for that collection (`hadithHref.downloads(resourceId)`, from the hadith catalogue, which knows a collection's slug before install). It shows once per collection per card. With no catalogue (offline before the first sync), the citation still opens the reader's own «غير متوفر» state.

12. **«المسح على الخفين» inside the washing-the-feet step (developer, 29 Nov 2026: «we should mention this», then «it should be added in the washing feet step»).** Under the washing instructions, a heading and one line: «أو امسح على الخفين بدل غسل القدمين، بيدك المبلولة، بهذه الشروط:». A row per condition, each in plain interface copy that restates its hadith, with the hadith opening in the app's collection (and the download button when not installed). Checked against the text on 29 Nov 2026:

    | Condition | Hadith (quoted number → app number) |
    |---|---|
    | put on after a complete wudu | Bukhari 206 («دعهما فإني أدخلتهما طاهرتين») |
    | a day and night resident, three days traveller | Muslim 276 → 639 |
    | the top is wiped, not the sole | Abu Dawud 162 (ʿAli) |
    | not for janabah | Tirmidhi 96 (Safwan ibn ʿAssal) |
    | cloth socks: scholars differ | Tirmidhi 99 (hasan sahih, with the scholars who held it) and Abu Dawud 159 (Ibn Mahdi's reservation) |

    The last row only records the difference and cites both; the guide gives no ruling of its own (non-negotiable 6). **The developer should review the five lines' wording.**

## Consequences

- No new dependency and no native change: the feature ships as an OTA update. The illustrations ship separately, on R2.
- New strings: `menu.prayerGuide.*` and `prayerGuide.*`. New frames: `PrayerGuide`, `PrayerGuideDark`, `PrayerGuideEnglish`, `PrayerGuideWudu`, `PrayerGuideSurah`, `PrayerGuideWhatNext`, `PrayerGuideSunnah` and `PrayerGuideWuduFeet` (section `prayer-guide`), plus the card in `MenuSections`, `MenuSectionsDark` and `MenuSectionsEnglish`.
- **Changing an illustration:** `tools/prayer-guide/README.md`. **Changing a text:** run `build_texts.py` against the pinned catalogue.
- **Open for the developer:**
  - the taslim transcription (§5)
  - every drawing's pose, especially the wudu close-ups, which are simple sketches of hand positions
  - whether the Arabic interface should also show the English
  - the «سنن القراءة» list (§9): which prayers and hadith to include
  - the five «المسح على الخفين» lines (§12)
