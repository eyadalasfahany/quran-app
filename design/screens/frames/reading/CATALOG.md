# reading

Index, search, reading/focus modes, tafsir

35 frames · review page: `design/reading/<Screen>/index.html` (ADR 0087)

| id | size | theme | status | caption |
|---|---|---|---|---|
| `ReaderSettingsMushafZoom` | compact | ar-light | awaiting-approval | Reader settings · Mushaf page zoom 150% stepper. Approved by the developer, 26 Nov 2026 (بانتظار الموافقة) |
| `ReaderSettingsMushafZoomUnavailable` | compact | ar-light | awaiting-approval | Reader settings · zoom needs word data (riwayah without it). Approved by the developer, 26 Nov 2026 (بانتظار الموافقة) |
| `SurahIndex` | compact | ar-light | source | Surah index |
| `Search` | compact | ar-light | source | Search |
| `SearchDuas` | compact | ar-light | source | Search · Duas scope (4th chip): categories, then duas. Approved by the developer |
| `SearchDuasDark` | compact | dark | source | Search · Duas scope · Dark. Approved by the developer |
| `SearchDuasEnglish` | compact | en | source | Search · Duas scope · English (LTR). Approved by the developer |
| `SearchNumber` | compact | ar-light | source | البحث · رقم: السورة والجزء والحزب والربع ورقم الآية (موافَق 22 ديسمبر 2026، ثم بُسِّط بطلب المطوّر) |
| `SearchAll` | compact | ar-light | awaiting-approval | البحث في كل التطبيق · «الكل» أولًا: نتائج كل قسم مجمّعة، و«عرض الكل» يفتح القسم (خطة global-search، 26 Dec 2026) (بانتظار الموافقة) |
| `SearchGrouped` | compact | ar-light | source | البحث · كلمة، والنتائج مصنّفة حسب الجزء (موافَق 22 ديسمبر 2026، ثم بُسِّط بطلب المطوّر) |
| `SearchEmpty` | compact | ar-light | source | البحث · القرآن، بلا كلمة بحث |
| `SearchHadithEmpty` | compact | ar-light | source | البحث · الحديث، بلا كلمة بحث |
| `Reading` | compact | ar-light | source | Reading mode |
| `ReadingRubEnd` | compact | ar-light | awaiting-approval | Reading · rub-end margin mark on the start edge of the ayah that ends a rub' (بانتظار الموافقة) |
| `ReadingOtherRiwayah` | compact | ar-light | awaiting-approval | Reading mode · Warsh chosen: the title pill names Hafs, the text shown while Warsh is not downloaded or a Hafs reciter plays (step 9 Part G) (بانتظار الموافقة) |
| `ReadingRiwayah` | compact | ar-light | awaiting-approval | Reading mode · Warsh chosen and downloaded: Warsh's own text, font and ayah numbers; ayahs that Hafs joins or splits share one row (ADR 0100) (بانتظار الموافقة) |
| `ReadingMiniIdle` | compact | ar-light | source | Reading · mini player idle (plays from the top ayah on screen) |
| `ReadingMiniCollapsed` | compact | ar-light | source | Reading · mini player collapsed (drag down to hide, drag up or tap to show) |
| `ReadingMiniCollapsedLandscape` | medium | ar-light | source | Reading · landscape phone: mini player collapsed to the corner capsule (ADR 0090 amendment 26 Nov, item 8) Approved by the developer, 26 Nov 2026 |
| `ReadingMiniUnavailable` | compact | ar-light | source | Reading · mini player, surah unavailable for the reciter (surah 37 الصافات with إسلام صبحي; play was pressed, nothing plays, no progress state). Info glyph and message; «تغيير القارئ» opens the reciter picker (44 pt target). Idle reader rule (ADR 0059) so the bar stays on the reader. Approved 4 Nov 2026 (ADR 0062) |
| `ReadingMiniSkipped` | compact | ar-light | source | Mini player, playing · continuous play skipped surah 37 (moved 36 → 38). Shows surah ص playing normally, plus a secondary line «تخطّي الصافات · غير متوفرة بصوت إسلام صبحي». The notice is transient: it shows for about 4 s, then the line disappears. VoiceOver announces it (role=status, polite). Approved 4 Nov 2026 (ADR 0062) |
| `Focus` | compact | ar-light | source | Focus mode |
| `FocusOtherRiwayah` | compact | ar-light | awaiting-approval | Focus mode · Warsh chosen: the position line names Hafs, the text shown while Warsh is not downloaded or a Hafs reciter plays (step 9 Part G) (بانتظار الموافقة) |
| `FocusRiwayah` | compact | ar-light | awaiting-approval | Focus mode · Warsh chosen and downloaded: Warsh's own text, font and ayah numbers (ADR 0100) (بانتظار الموافقة) |
| `Tafsir` | compact | ar-light | source | Tafsir · mid detent (50%) |
| `TafsirFull` | compact | ar-light | source | Tafsir · full detent |
| `TafsirDownload` | compact | ar-light | source | Tafsir · not downloaded · mid detent (50%) |
| `TafsirEnglish` | compact | en | source | Tafsir · English tafsir selected · mid detent (50%) · Approved by the developer |
| `TafsirEnglishEn` | compact | en | source | Tafsir · English interface · English tafsir selected · mid detent (50%) · Approved by the developer |
| `RecitersByRiwayah` | compact | ar-light | source | Listen · reciters grouped by riwayah, Hafs first, with search, two recitations of one reciter, partial recording and unavailable (ADR 0062, D1) · Approved by the developer |
| `PlayerRecitersSeeAll` | compact | ar-light | source | Full player · reciters list with a «عرض كل القرّاء» row for about 110 reciters (D1) · Approved by the developer |
| `MushafOffer` | compact | ar-light | source | Mushaf offer · non-Hafs recitation selected: riwayah, pack size, «تنزيل وفتح المصحف» (D2) · Approved by the developer |
| `MushafOfferDownloading` | compact | ar-light | source | Mushaf offer · download in progress (D2) · Approved by the developer |
| `MushafOfferDeclined` | compact | ar-light | source | Mushaf offer declined · plays with the Hafs text, no highlight, with a note (N5, D2) · Approved by the developer |
| `MushafReturn` | compact | ar-light | source | Playback stopped · the reader returns to the chosen mushaf (ADR 0090 decision 12, D2) · Approved by the developer |

## Model rule
Read this file only. Open `frames/reading/<id>.html` only for visual/HTML review of one frame.
