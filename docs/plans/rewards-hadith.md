# Rewards — hadith list for approval (step R1)

Date: 2026-12-22 · Plan: `docs/plans/rewards.md` §3 · ADR 0135. **Only Sahih al-Bukhari and Sahih Muslim** (developer,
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

# Second list: candidates awaiting the developer's approval (22 Dec 2026)

The developer asked that a badge says so when its record is in a hadith. Same rules as above: only al-Bukhari and
Muslim, each quote cut by code and an exact substring of the app's own text. **None of these is in the app until it is
approved.**

- **Record:** the hadith names the badge's number, surah, time or day. Suggested: show, as «ورد في الحديث».
- **Theme:** the hadith is about the subject, not this record. Suggested: do not show, so that a badge never seems to
  carry a promise the hadith does not make.

No hadith from the two books was found for the page totals, the best-day page counts, the other surahs, the juz and
hizb, or the Seerah, Names 1/33/66 and exploring badges. Those stay without one.

## 13. صحيح البخاري 4937: قراءة القرآن

> مَثَلُ الَّذِي يَقْرَأُ الْقُرْآنَ وَهْوَ حَافِظٌ لَهُ مَعَ السَّفَرَةِ الْكِرَامِ الْبَرَرَةِ، وَمَثَلُ الَّذِي يَقْرَأُ الْقُرْآنَ وَهْوَ يَتَعَاهَدُهُ وَهْوَ عَلَيْهِ شَدِيدٌ، فَلَهُ أَجْرَانِ

- **Badges:** `pages.total.* · pages.day.*`
- **Kind:** theme. Reading the Quran.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 14. صحيح مسلم 803 (in the app: Muslim 1873): عدد الآيات

> أَفَلاَ يَغْدُو أَحَدُكُمْ إِلَى الْمَسْجِدِ فَيَعْلَمَ أَوْ يَقْرَأَ آيَتَيْنِ مِنْ كِتَابِ اللَّهِ عَزَّ وَجَلَّ خَيْرٌ لَهُ مِنْ نَاقَتَيْنِ وَثَلاَثٌ خَيْرٌ لَهُ مِنْ ثَلاَثٍ وَأَرْبَعٌ خَيْرٌ لَهُ مِنْ أَرْبَعٍ وَمِنْ أَعْدَادِهِنَّ مِنَ الإِبِلِ

- **Badges:** `ayahs.day.*`
- **Kind:** theme. Counts ayahs one by one (two, three, four and more), but in the mosque and with learning; it does not state 10, 100 or 1,000.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 15. صحيح البخاري 4703: الفاتحة

> أَلاَ أُعَلِّمُكَ أَعْظَمَ سُورَةٍ فِي الْقُرْآنِ

- **Badges:** `surah.1`
- **Kind:** record. Names this surah.
- **Suggested:** show. **Decision:** awaiting the developer.

## 16. صحيح مسلم 804 (in the app: Muslim 1874): البقرة وآل عمران

> اقْرَءُوا الْقُرْآنَ فَإِنَّهُ يَأْتِي يَوْمَ الْقِيَامَةِ شَفِيعًا لأَصْحَابِهِ اقْرَءُوا الزَّهْرَاوَيْنِ الْبَقَرَةَ وَسُورَةَ آلِ عِمْرَانَ فَإِنَّهُمَا تَأْتِيَانِ يَوْمَ الْقِيَامَةِ كَأَنَّهُمَا غَمَامَتَانِ أَوْ كَأَنَّهُمَا غَيَايَتَانِ أَوْ كَأَنَّهُمَا فِرْقَانِ مِنْ طَيْرٍ صَوَافَّ تُحَاجَّانِ عَنْ أَصْحَابِهِمَا اقْرَءُوا سُورَةَ الْبَقَرَةِ فَإِنَّ أَخْذَهَا بَرَكَةٌ وَتَرْكَهَا حَسْرَةٌ وَلاَ تَسْتَطِيعُهَا الْبَطَلَةُ

- **Badges:** `surah.2 · surah.3`
- **Kind:** record. Names both surahs.
- **Suggested:** show. **Decision:** awaiting the developer.

## 17. صحيح البخاري 5012: الفتح

> لَقَدْ أُنْزِلَتْ عَلَىَّ اللَّيْلَةَ سُورَةٌ لَهِيَ أَحَبُّ إِلَىَّ مِمَّا طَلَعَتْ عَلَيْهِ الشَّمْسُ

- **Badges:** `surah.48`
- **Kind:** record. Names this surah.
- **Suggested:** show. **Decision:** awaiting the developer.

## 18. صحيح البخاري 6643: الإخلاص

> وَالَّذِي نَفْسِي بِيَدِهِ إِنَّهَا لَتَعْدِلُ ثُلُثَ الْقُرْآنِ

- **Badges:** `surah.112`
- **Kind:** record. Names this surah (from the context of the hadith).
- **Suggested:** show. **Decision:** awaiting the developer.

## 19. صحيح مسلم 814 (in the app: Muslim 1891): المعوذتان

> أَلَمْ تَرَ آيَاتٍ أُنْزِلَتِ اللَّيْلَةَ لَمْ يُرَ مِثْلُهُنَّ قَطُّ ‏{‏ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ‏}‏ وَ ‏{‏ قُلْ أَعُوذُ بِرَبِّ النَّاسِ‏}‏

- **Badges:** `surah.113 · surah.114`
- **Kind:** record. Names both surahs.
- **Suggested:** show. **Decision:** awaiting the developer.

## 20. صحيح البخاري 5054: الختمة في سبعة أيام

> فَاقْرَأْهُ فِي سَبْعٍ وَلاَ تَزِدْ عَلَى ذَلِكَ

- **Badges:** `khatma.7days`
- **Kind:** record. **The number itself:** seven days.
- **Suggested:** show. **Decision:** awaiting the developer.

## 21. صحيح البخاري 3554: القرآن في رمضان

> كَانَ النَّبِيُّ صلى الله عليه وسلم أَجْوَدَ النَّاسِ، وَأَجْوَدُ مَا يَكُونُ فِي رَمَضَانَ، حِينَ يَلْقَاهُ جِبْرِيلُ، وَكَانَ جِبْرِيلُ ـ عَلَيْهِ السَّلاَمُ ـ يَلْقَاهُ فِي كُلِّ لَيْلَةٍ مِنْ رَمَضَانَ، فَيُدَارِسُهُ الْقُرْآنَ

- **Badges:** `khatma.ramadan · occasions.ramadan.*`
- **Kind:** record. The Quran in every night of Ramadan.
- **Suggested:** show. **Decision:** awaiting the developer.

## 22. صحيح البخاري 5049: الاستماع

> إِنِّي أُحِبُّ أَنْ أَسْمَعَهُ مِنْ غَيْرِي

- **Badges:** `listening.*`
- **Kind:** theme. Listening to the Quran from someone else.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 23. صحيح مسلم 2692 (in the app: Muslim 6843): أذكار الصباح والمساء

> مَنْ قَالَ حِينَ يُصْبِحُ وَحِينَ يُمْسِي سُبْحَانَ اللَّهِ وَبِحَمْدِهِ مِائَةَ مَرَّةٍ ‏.‏ لَمْ يَأْتِ أَحَدٌ يَوْمَ الْقِيَامَةِ بِأَفْضَلَ مِمَّا جَاءَ بِهِ إِلاَّ أَحَدٌ قَالَ مِثْلَ مَا قَالَ أَوْ زَادَ عَلَيْهِ

- **Badges:** `azkar.morning.* · azkar.evening.*`
- **Kind:** record. **The number itself:** a hundred, morning and evening. It is one dhikr of the session, not the whole session.
- **Suggested:** show. **Decision:** awaiting the developer.

## 24. صحيح البخاري 5017: أذكار النوم

> أَنَّ النَّبِيَّ صلى الله عليه وسلم كَانَ إِذَا أَوَى إِلَى فِرَاشِهِ كُلَّ لَيْلَةٍ جَمَعَ كَفَّيْهِ ثُمَّ نَفَثَ فِيهِمَا فَقَرَأَ فِيهِمَا ‏{‏قُلْ هُوَ اللَّهُ أَحَدٌ‏}‏ وَ‏{‏قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ‏}‏ وَ‏{‏قُلْ أَعُوذُ بِرَبِّ النَّاسِ‏}

- **Badges:** `azkar.before_sleep.*`
- **Kind:** record. What the Prophet ﷺ did every night, three times.
- **Suggested:** show. **Decision:** awaiting the developer.

## 25. صحيح البخاري 6312: أذكار الاستيقاظ

> كَانَ النَّبِيُّ صلى الله عليه وسلم إِذَا أَوَى إِلَى فِرَاشِهِ قَالَ ‏"‏ بِاسْمِكَ أَمُوتُ وَأَحْيَا ‏"‏‏.‏ وَإِذَا قَامَ قَالَ ‏"‏ الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ

- **Badges:** `azkar.after_waking.*`
- **Kind:** record. What the Prophet ﷺ said on rising.
- **Suggested:** show. **Decision:** awaiting the developer.

## 26. صحيح البخاري 6403: التهليل مئة مرة

> مَنْ قَالَ لاَ إِلَهَ إِلاَّ اللَّهُ، وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهْوَ عَلَى كُلِّ شَىْءٍ قَدِيرٌ‏.‏ فِي يَوْمٍ مِائَةَ مَرَّةٍ، كَانَتْ لَهُ عَدْلَ عَشْرِ رِقَابٍ، وَكُتِبَ لَهُ مِائَةُ حَسَنَةٍ، وَمُحِيَتْ عَنْهُ مِائَةُ سَيِّئَةٍ، وَكَانَتْ لَهُ حِرْزًا مِنَ الشَّيْطَانِ يَوْمَهُ ذَلِكَ، حَتَّى يُمْسِيَ، وَلَمْ يَأْتِ أَحَدٌ بِأَفْضَلَ مِمَّا جَاءَ بِهِ إِلاَّ رَجُلٌ عَمِلَ أَكْثَرَ مِنْهُ

- **Badges:** `dhikr.<التهليل>.100`
- **Kind:** record. **The number itself:** a hundred in a day. The badge counts a total over all days, so the card would say «في يوم».
- **Suggested:** show. **Decision:** awaiting the developer.

## 27. صحيح مسلم 2698 (in the app: Muslim 6852): مئة تسبيحة

> يُسَبِّحُ مِائَةَ تَسْبِيحَةٍ فَيُكْتَبُ لَهُ أَلْفُ حَسَنَةٍ أَوْ يُحَطُّ عَنْهُ أَلْفُ خَطِيئَةٍ

- **Badges:** `misbaha.taps.100`
- **Kind:** record. **The number itself:** a hundred. Would replace Bukhari 6405 on this badge only.
- **Suggested:** show. **Decision:** awaiting the developer.

## 28. صحيح البخاري 2736: الأسماء الحسنى

> إِنَّ لِلَّهِ تِسْعَةً وَتِسْعِينَ اسْمَا مِائَةً إِلاَّ وَاحِدًا مَنْ أَحْصَاهَا دَخَلَ الْجَنَّةَ

- **Badges:** `names.99`
- **Kind:** record. **The number itself:** ninety-nine. The hadith says «أحصاها», which scholars explain as more than reading; the badge must not promise its reward.
- **Suggested:** show. **Decision:** awaiting the developer.

## 29. صحيح البخاري 6340: الدعاء

> يُسْتَجَابُ لأَحَدِكُمْ مَا لَمْ يَعْجَلْ يَقُولُ دَعَوْتُ فَلَمْ يُسْتَجَبْ لِي

- **Badges:** `duas.*`
- **Kind:** theme. Not hurrying in dua.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 30. صحيح البخاري 527: الصلاة على وقتها

> الصَّلاَةُ عَلَى وَقْتِهَا

- **Badges:** `prayer.notifications`
- **Kind:** theme. Prayer at its time.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 31. صحيح البخاري 3461: الحديث

> بَلِّغُوا عَنِّي وَلَوْ آيَةً، وَحَدِّثُوا عَنْ بَنِي إِسْرَائِيلَ وَلاَ حَرَجَ، وَمَنْ كَذَبَ عَلَىَّ مُتَعَمِّدًا فَلْيَتَبَوَّأْ مَقْعَدَهُ مِنَ النَّارِ

- **Badges:** `hadith.read.*`
- **Kind:** theme. Conveying from the Prophet ﷺ.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 32. صحيح البخاري 1521: الحج

> مَنْ حَجَّ لِلَّهِ فَلَمْ يَرْفُثْ وَلَمْ يَفْسُقْ رَجَعَ كَيَوْمِ وَلَدَتْهُ أُمُّهُ

- **Badges:** `guides.hajj`
- **Kind:** theme. About performing Hajj, not reading a guide.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 33. صحيح البخاري 1773: العمرة

> الْعُمْرَةُ إِلَى الْعُمْرَةِ كَفَّارَةٌ لِمَا بَيْنَهُمَا، وَالْحَجُّ الْمَبْرُورُ لَيْسَ لَهُ جَزَاءٌ إِلاَّ الْجَنَّةُ

- **Badges:** `guides.umrah`
- **Kind:** theme. About performing Umrah, not reading a guide.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 34. صحيح البخاري 38: الصيام

> مَنْ صَامَ رَمَضَانَ إِيمَانًا وَاحْتِسَابًا غُفِرَ لَهُ مَا تَقَدَّمَ مِنْ ذَنْبِهِ

- **Badges:** `guides.siyam`
- **Kind:** theme. About fasting, not reading a guide.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 35. صحيح مسلم 245 (in the app: Muslim 578): الوضوء

> مَنْ تَوَضَّأَ فَأَحْسَنَ الْوُضُوءَ خَرَجَتْ خَطَايَاهُ مِنْ جَسَدِهِ حَتَّى تَخْرُجَ مِنْ تَحْتِ أَظْفَارِهِ

- **Badges:** `guides.prayer.wudu`
- **Kind:** theme. About performing wudu, not reading a guide.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 36. صحيح البخاري 631: الصلاة

> وَصَلُّوا كَمَا رَأَيْتُمُونِي أُصَلِّي

- **Badges:** `guides.prayer.salah`
- **Kind:** theme. The Prophet’s ﷺ prayer as the model.
- **Suggested:** do not show. **Decision:** awaiting the developer.

## 37. صحيح مسلم 1175 (in the app: Muslim 2788): العشر الأواخر

> كَانَ رَسُولُ اللَّهِ صلى الله عليه وسلم يَجْتَهِدُ فِي الْعَشْرِ الأَوَاخِرِ مَا لاَ يَجْتَهِدُ فِي غَيْرِهِ

- **Badges:** `occasions.ramadan.last-ten`
- **Kind:** record. The last ten of Ramadan.
- **Suggested:** show. **Decision:** awaiting the developer.

## 38. صحيح البخاري 969: عشر ذي الحجة

> مَا الْعَمَلُ فِي أَيَّامِ الْعَشْرِ أَفْضَلَ مِنَ الْعَمَلِ فِي هَذِهِ

- **Badges:** `occasions.dhul-hijjah.*`
- **Kind:** record. The ten days.
- **Suggested:** show. **Decision:** awaiting the developer.

## 39. صحيح مسلم 1348 (in the app: Muslim 3288): يوم عرفة

> مَا مِنْ يَوْمٍ أَكْثَرَ مِنْ أَنْ يُعْتِقَ اللَّهُ فِيهِ عَبْدًا مِنَ النَّارِ مِنْ يَوْمِ عَرَفَةَ وَإِنَّهُ لَيَدْنُو ثُمَّ يُبَاهِي بِهِمُ الْمَلاَئِكَةَ فَيَقُولُ مَا أَرَادَ هَؤُلاَءِ

- **Badges:** `occasions.arafah`
- **Kind:** record. The Day of Arafah.
- **Suggested:** show. **Decision:** awaiting the developer.
