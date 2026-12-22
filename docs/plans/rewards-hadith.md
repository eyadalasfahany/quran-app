# Rewards — hadith list for approval (step R1)

Date: 2026-12-22 · Plan: `docs/plans/rewards.md` §3 · ADR 0133. **Only Sahih al-Bukhari and Sahih Muslim** (developer,
22 Dec 2026).

Every quote below was cut by code from the app's own hadith source (fawazahmed0/hadith-api, the commit the API pins,
`df57907b…`; the copies used were checked byte for byte against that commit) and is an exact substring of the stored
text. Muslim is matched by its standard (Abd al-Baqi) number through the edition's `arabicnumber`. Each shown quote
links to the hadith in the app. **Approved by the developer as suggested, 22 Dec 2026.** Any change to a quote or its place needs the developer again.

**Dropped (not al-Bukhari or Muslim):** Abu Dawud 1501 and al-Tirmidhi 3583 (counting dhikr on the fingers), Abu Dawud
1398 (10, 100 and 1,000 ayahs), al-Tirmidhi 2891 (al-Mulk), and al-Kahf on Friday (al-Hakim and al-Bayhaqi, not in the
app). Those badges show no hadith. Muslim 1159 is also dropped: Bukhari 5052 carries the same khatma-in-a-month
wording more directly.

## 1. صحيح البخاري 1

> إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا، فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ

- **Where:** Top of the rewards screen: the intention reminder («أخلص النية لله»), as the hadith behind it.
- **Decision:** **Show** (developer, 22 Dec 2026).

## 2. صحيح مسلم 783 (in the app: Muslim 1830, `783.02`)

> أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ تَعَالَى أَدْوَمُهَا وَإِنْ قَلَّ

- **Where:** Reading-streak card and the reading-streak badges: one page a day is enough.
- **Decision:** **Show** (developer, 22 Dec 2026).

## 3. صحيح البخاري 6464

> سَدِّدُوا وَقَارِبُوا، وَاعْلَمُوا أَنْ لَنْ يُدْخِلَ أَحَدَكُمْ عَمَلُهُ الْجَنَّةَ، وَأَنَّ أَحَبَّ الأَعْمَالِ أَدْوَمُهَا إِلَى اللَّهِ، وَإِنْ قَلَّ

- **Where:** Same idea, longer wording. Suggest showing Muslim 783 instead (shorter); this one only as the reference in the detail sheet.
- **Decision:** **Reference only** (developer, 22 Dec 2026): cited with Muslim 783 in the detail sheet; its text is not shown.

## 4. صحيح مسلم 747 (in the app: Muslim 1745, `747`)

> مَنْ نَامَ عَنْ حِزْبِهِ أَوْ عَنْ شَىْءٍ مِنْهُ فَقَرَأَهُ فِيمَا بَيْنَ صَلاَةِ الْفَجْرِ وَصَلاَةِ الظُّهْرِ كُتِبَ لَهُ كَأَنَّمَا قَرَأَهُ مِنَ اللَّيْلِ

- **Where:** The streak help and the calendar: why reading before Dhuhr keeps yesterday.
- **Decision:** **Show** (developer, 22 Dec 2026).

## 5. صحيح البخاري 2996

> إِذَا مَرِضَ الْعَبْدُ أَوْ سَافَرَ، كُتِبَ لَهُ مِثْلُ مَا كَانَ يَعْمَلُ مُقِيمًا صَحِيحًا

- **Where:** The «عذر» pause sheet: the streak is kept when ill or travelling.
- **Decision:** **Show** (developer, 22 Dec 2026).

## 6. صحيح البخاري 6499

> مَنْ سَمَّعَ سَمَّعَ اللَّهُ بِهِ، وَمَنْ يُرَائِي يُرَائِي اللَّهُ بِهِ

- **Not shown in the app.** It is the reason for a design rule only (see plan §3).
- **Decision:** **Not shown** (developer, 22 Dec 2026).

## 7. صحيح مسلم 2987 (in the app: Muslim 7477, `2987.01`)

> مَنْ يُسَمِّعْ يُسَمِّعِ اللَّهُ بِهِ وَمَنْ يُرَائِي يُرَائِي اللَّهُ بِهِ

- **Not shown in the app.** It is the reason for a design rule only (see plan §3).
- **Decision:** **Not shown** (developer, 22 Dec 2026).

## 8. صحيح مسلم 1893 (in the app: Muslim 4899, `1893.01`)

> مَنْ دَلَّ عَلَى خَيْرٍ فَلَهُ مِثْلُ أَجْرِ فَاعِلِهِ

- **Where:** The share sheet, as the reason to invite a friend (not inside the shared text).
- **Decision:** **Show** (developer, 22 Dec 2026).

## 9. صحيح البخاري 6405

> مَنْ قَالَ سُبْحَانَ اللَّهِ وَبِحَمْدِهِ‏.‏ فِي يَوْمٍ مِائَةَ مَرَّةٍ حُطَّتْ خَطَايَاهُ، وَإِنْ كَانَتْ مِثْلَ زَبَدِ الْبَحْرِ

- **Where:** The 100 «سبحان الله وبحمده» misbaha badges.
- **Decision:** **Show** (developer, 22 Dec 2026).

## 10. صحيح مسلم 597 (in the app: Muslim 1352, `597.01`)

> مَنْ سَبَّحَ اللَّهَ فِي دُبُرِ كُلِّ صَلاَةٍ ثَلاَثًا وَثَلاَثِينَ وَحَمِدَ اللَّهَ ثَلاَثًا وَثَلاَثِينَ وَكَبَّرَ اللَّهَ ثَلاَثًا وَثَلاَثِينَ فَتِلْكَ تِسْعَةٌ وَتِسْعُونَ وَقَالَ تَمَامَ الْمِائَةِ لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَىْءٍ قَدِيرٌ غُفِرَتْ خَطَايَاهُ وَإِنْ كَانَتْ مِثْلَ زَبَدِ الْبَحْرِ

- **Where:** The after-prayer Azkar badges (33/33/33 and the 100th).
- **Decision:** **Show** (developer, 22 Dec 2026).

## 11. صحيح البخاري 5052

> صُمْ فِي كُلِّ شَهْرٍ ثَلاَثَةً وَاقْرَإِ الْقُرْآنَ فِي كُلِّ شَهْرٍ

- **Where:** The «ختمة في شهر» badge.
- **Decision:** **Show** (developer, 22 Dec 2026).

## 12. صحيح مسلم 2114 (in the app: Muslim 5548, `2114`)

> الْجَرَسُ مَزَامِيرُ الشَّيْطَانِ

- **Not shown in the app.** It is the reason for a design rule only (see plan §3).
- **Decision:** **Not shown** (developer, 22 Dec 2026).
