# core

Home, mushaf, ayah sheet, player, reader settings

23 frames · review page: `design/core/<Screen>/index.html` (ADR 0087)

| id | size | theme | status | caption |
|---|---|---|---|---|
| `Main` | compact | ar-light | source | Home |
| `MainLandscapeRail` | compact-short | ar-light | awaiting-approval | الرئيسية · أفقي، الشريط الرأسي ٨٤٤ × ٣٩٠ (بانتظار الموافقة) |
| `Mushaf` | compact | ar-light | awaiting-approval | Mushaf page · Uthmani Hafs (the app draws the ﴿ ﴾ end-of-ayah marks inline, so the recited one turns brand) · page label with hizb and quarter (بانتظار الموافقة) |
| `MushafRubEnd` | compact | ar-light | awaiting-approval | Mushaf · rub-end margin mark (rosette + الربع / النصف / ثلاث الأرباع / الحزب) at the ayah that ends a rub' (بانتظار الموافقة) |
| `MushafZoom150` | compact | ar-light | source | Mushaf page zoom 150% · Hafs, compact, placeholder words (no Quran text); each line centred, words never broken (ADR 0090 items 14 and 15). Approved by the developer, 27 Nov 2026 |
| `MushafZoom200` | compact | ar-light | source | Mushaf page zoom 200% · the same page, 3 to 4 words a line, each line centred (ADR 0090 items 14 and 15). Approved by the developer, 27 Nov 2026 |
| `MushafZoom300` | compact | ar-light | source | Mushaf page zoom 300% · the largest step, 2 to 3 words a line, each line centred (ADR 0090 items 14 and 15). Approved by the developer, 27 Nov 2026 |
| `MushafPlaybackRiwayah` | compact | ar-light | awaiting-approval | Mushaf · Hafs pages while a Hafs reciter plays for a reader who chose Warsh (ADR 0090 decision 12, step 9b Q6) (بانتظار الموافقة) |
| `MushafImmersive` | compact | ar-light | source | Mushaf · the page fills the height inside the safe area, controls hidden: no toolbar, player or status bar. Glyphs keep the width-fit size; the 15 lines are spread apart. Pages scroll freely with the page divider between them; 8 pt sides. A tap anywhere shows the controls; a long-press on an ayah opens its sheet (ADR 0104). Approved by the developer, 1 Dec 2026 |
| `MushafHorizontal` | compact | ar-light | awaiting-approval | Mushaf horizontal paging · one full-height page, immersive, placeholder lines (بانتظار الموافقة) |
| `MushafImmersiveControls` | compact | ar-light | source | Mushaf · after a tap: toolbar and player float over the same page; the page does not move. A tap or a swipe hides them (ADR 0104). Approved by the developer, 1 Dec 2026 |
| `MushafFullscreenEnter` | compact | ar-light | source | Mushaf · full screen button in the tools pill (ADR 0071) · superseded by ADR 0104 (MushafImmersive) |
| `MushafFullscreen` | compact | ar-light | source | Mushaf · full screen: no toolbar, player, status bar or Android navigation bar; the exit button sits where the full screen button was; audio keeps playing (ADR 0071) · superseded by ADR 0104 (MushafImmersive) |
| `AyahSheet` | compact | ar-light | awaiting-approval | Ayah actions · mid detent (50%) (بانتظار الموافقة) |
| `AyahSheetRiwayah` | compact | ar-light | awaiting-approval | Ayah actions · ayah in Warsh (non-Hafs): reference and riwayah in the header, no text card, highlight row, and only حفظ and ملاحظة (ADR 0090, step 9 Part F) (بانتظار الموافقة) |
| `AyahSheetRiwayahUnavailable` | compact | ar-light | awaiting-approval | Ayah actions · ayah in Warsh (non-Hafs) until its ayah map and marks exist: reference and riwayah in the header, one note, no tabs or actions (play, tafsir and marks would land on the Hafs ayah with the same number). Approved by the developer, 26 Nov 2026 (بانتظار الموافقة) |
| `Player` | compact | ar-light | source | Player |
| `PlayerReciters` | compact | ar-light | source | Player, no artwork (ADR 0062 option b). Reciter name, surah, ayah card, progress, transport and the utility bar (repeat, ayah range, sleep timer; speed removed). Reciters list always visible under the controls: current reciter selected (checkmark); installed row is a button that switches reciter; not-downloaded row has a 44 pt download button; a reciter without the current surah (37) is disabled with «غير متوفرة لهذه السورة». Switching reciter keeps the place: same surah, start of the current ayah, new reciter timings, play or pause state and repeat kept; no timings («بدون تتبع») starts the surah from the beginning (ADR 0062 decision 6). Approved 4 Nov 2026 (ADR 0062) |
| `PlayerReciterDownloading` | compact | ar-light | source | Player, no artwork. After tapping download on «محمود خليل الحصري»: that row shows the progress bar (player colours) and a 44 pt stop button. Caption annotation: «يبدأ التشغيل تلقائيًا عند انتهاء التنزيل» (when the download finishes, the player switches to that reciter and auto-plays from the current ayah). Switching reciter keeps the place: same surah, start of the current ayah, new reciter timings, play or pause state and repeat kept; no timings («بدون تتبع») starts the surah from the beginning (ADR 0062 decision 6). Approved 4 Nov 2026 (ADR 0062) |
| `ReaderSettings` | compact | ar-light | source | Reader settings · mid detent (50%) · al-Duri hidden (ADR 0090 item 12). Approved by the developer, 26 Nov 2026 |
| `ReaderSettingsPageTurn` | compact | ar-light | awaiting-approval | Reader settings · Mushaf mode · page turn vertical/horizontal preview + Apply (بانتظار الموافقة) |
| `ReaderSettingsTajweed` | compact | ar-light | source | Reader settings · Reading mode · «ألوان التجويد» switch (Reading, Focus, the ayah panels and the Hafs Mushaf) with an ⓘ button beside the title that opens the colour legend (replaces the «دليل الألوان» link, developer 17 Dec 2026); standard tajweed colours (docs/plans/tajweed-colours.md). Approved by the developer, 17 Dec 2026 (revised the same day: separate screens, no tab row) |
| `TajweedLegend` | compact | ar-light | source | Tajweed colour legend · the 8 colours, each with its own switch (on by default; «مد واجب ومنفصل» drawn off): a colour switched off is drawn in the text colour, everywhere the colours show (developer 17 Dec 2026), and the source note. Approved by the developer, 17 Dec 2026 (revised the same day: separate screens, no tab row) |

## Model rule
Read this file only. Open `frames/core/<id>.html` only for visual/HTML review of one frame.
