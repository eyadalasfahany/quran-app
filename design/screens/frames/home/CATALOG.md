# home

Home additions, misbaha, daily goals

24 frames · review page: `design/home/<Screen>/index.html` (ADR 0087)

| id | size | theme | status | caption |
|---|---|---|---|---|
| `HomeAzkar` | compact | ar-light | awaiting-approval | Home · top: reading, next prayer with Qibla, today's progress (ADR 0089, بانتظار الموافقة) |
| `HomeAzkarLower` | compact | ar-light | awaiting-approval | Home · scrolled: continue azkar, tiles by daily use, picks (ADR 0089, بانتظار الموافقة) |
| `HomeAzkarRecent` | compact | ar-light | source | Home · scrolled: recent azkar and listens |
| `HomeAzkarDark` | compact | dark | awaiting-approval | Home · top · Dark (ADR 0089, بانتظار الموافقة) |
| `HomeAzkarLowerDark` | compact | dark | awaiting-approval | Home · scrolled · Dark (ADR 0089, بانتظار الموافقة) |
| `HomeAzkarEnglish` | compact | en | awaiting-approval | Home · top · English (LTR) (ADR 0089, بانتظار الموافقة) |
| `Sibha` | compact | ar-light | source | Misbaha · counter |
| `SibhaLandscape` | compact-short | ar-light | awaiting-approval | Misbaha · أفقي، ٨٤٤ × ٣٩٠ (بانتظار الموافقة) |
| `SibhaDark` | compact | dark | source | Misbaha · counter · Dark |
| `SibhaResetDialog` | compact | ar-light | source | Misbaha · reset confirmation |
| `SibhaResetDialogDark` | compact | dark | source | Misbaha · reset confirmation, dark |
| `DailyGoalsSheet` | compact | ar-light | source | Daily goals · sheet · with «أتممته اليوم» under the misbaha goal, ADR 0156 (موافَق 25 ديسمبر 2026) |
| `MuhasabaFriday` | watch | ar-light | source | المحاسبة اليومية · اليوم · الجمعة: قسم «أعمال الجمعة» أولًا، والظهر بلا سنة قبلية، ولا صيام؛ القسم التالي مفتوح والباقي مطوي |
| `Muhasaba` | watch | ar-light | source | المحاسبة اليومية · اليوم · الاثنين: يظهر «صيام الاثنين» ولا تظهر أعمال الجمعة؛ ما أتممته في التطبيق يُعلَّم تلقائيًا ويمكن تغييره |
| `MuhasabaWeek` | watch | ar-light | source | المحاسبة اليومية · حصاد الأسبوع · السبت إلى الجمعة كما في جدوله، وعمود الجمعة مميّز، و«–» لما ليس لذلك اليوم |
| `MuhasabaSetup` | watch | ar-light | source | المحاسبة اليومية · تعديل · جدول النساء كما في موقعه: «صلاة الفجر» بدل «الجماعة الأولى»، وبلا أعمال المسجد، ومعه «العذر الشرعي»؛ واختيار الأقسام والأعمال، ومصدر الجدول |
| `MuhasabaSetupOpen` | watch | ar-light | awaiting-approval | المحاسبة اليومية · تعديل · قسم مفتوح: كل صلاة في لوحة بإطارها، ولكل عمل علامته (بانتظار الموافقة) |
| `MuhasabaAbout` | watch | ar-light | source | المحاسبة اليومية · معنى العمل · زر «i» في آخر كل صف يفتح ورقة باسم العمل وقسمه ومعناه |
| `MuhasabaFridayDark` | watch | dark | source | المحاسبة اليومية · الجمعة · داكن |
| `HomeDailyProgressEmpty` | compact | ar-light | source | Home · daily progress · empty state |
| `HomeNextPrayerNoLocation` | compact | ar-light | source | Home · next prayer · no location |
| `WhatsNew` | compact | ar-light | source | «ما الجديد» · a release: image with fade, title, intro, item rows (icon from the destination), «حسنًا» (ADR 0103, Revision 1) · Approved by the developer, 30 Nov 2026 |
| `WhatsNewNoImage` | compact | ar-light | source | «ما الجديد» · no image: the sparkles badge, then the same list and «حسنًا» (ADR 0103, Revision 1) · Approved by the developer, 30 Nov 2026 |
| `WhatsNewEnglish` | compact | en | source | What's new · English (LTR): the list and "OK" (ADR 0103, Revision 1) · Approved by the developer, 30 Nov 2026 |

## Model rule
Read this file only. Open `frames/home/<id>.html` only for visual/HTML review of one frame.
