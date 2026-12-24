# 0145 — Zakat al-Fitr in the Menu

Date: 2026-12-24 · Status: **accepted** (developer, 24 Dec 2026; frames `MenuZakatFitrV2`, `ZakatFitrV2`, `ZakatFitrV2Shafii`)

## Context

The Menu has the money zakat calculator (ADR 0125). The developer asked for Zakat al-Fitr beside it (24 Dec 2026). ADR 0144 already added its row on الصلاة and its reminder.

## Decision

1. **Entry.** A gold row «زكاة الفطر» in the Menu's العبادة list, right after «حاسبة الزكاة», opens `/zakat-fitr`. It is shown all year, like the money calculator.
2. **Screen.** The user picks a madhhab or Dar al-Ifta al-Misriyya (the same picker and the same saved choice as ADR 0125), then the number of people. The result is the total weight of food.
3. **Money value.** The value card is shown only for the Hanafi madhhab and Dar al-Ifta, the two options that allow paying the value. The amount per person starts with the announced value, and the user can change it (developer, 24 Dec 2026; the app first shipped no amount). EGP starts at 35, the minimum Dar al-Ifta announced for 1447 AH on the basis of 2.04 kg of wheat (18 Feb 2026, https://www.dar-alifta.org/ar/articles/details/11042). It is wheat's price, so Hanafi with barley, dates or raisins starts empty, and so does every other currency. The figure and its year must be updated each Ramadan, by OTA. The currency chip and sheet are the ones from ADR 0125. The other three show «لا يجزئ إخراج القيمة نقودًا».
4. **Rules** are a fixed table in the app, one citation per line, under the ADR 0125 exception to non-negotiable #6. Nothing is generated at run time.
5. **Reminder.** The screen shows the existing `zakatFitr` bell (ADR 0144). No second reminder.
6. **Storage.** The number of people is not stored, as in ADR 0125. An amount the user typed is kept on the phone, per currency, like the gold and silver prices; clearing the field brings the announced value back on the next visit. No API, schema or native change; it ships as an OTA update.

## Rules and sources

Z = وهبة الزحيلي، *الفقه الإسلامي وأدلته*، دار الفكر، ط٤، ج٣ (Shamela book 384, page numbers as printed). Quotes are copied from the cited page.

| Rule | Hanafi | Maliki | Shafi'i | Hanbali |
|---|---|---|---|---|
| Amount per person | half a sa' of wheat, or a sa' of barley, dates or raisins (Z 2044) | a sa' of the town's main staple, from nine kinds (Z 2045) | a sa' of the town's main staple (Z 2045) | a sa' of wheat, barley, dates, raisins or aqit; another staple only if these are not found (Z 2045) |
| Sa' in grams | 3800 (Z 2035, 2044) | 2751 (Z 2035) | 2751 (Z 2035) | 2751 (Z 2035) |
| Value in money | allowed (Z 2044) | not valid (Z 2046) | not valid (Z 2046) | not valid (Z 2046) |
| Paid for | self and small children; not required for wife or adult children, valid if paid (Z 2038) | self and everyone they must support (Z 2039) | same (Z 2039) | same (Z 2039) |
| Who must pay | owns the nisab beyond basic needs (Z 2037) | owns more than the food of Eid night and day (Z 2039) | same (Z 2039) | same (Z 2039) |
| Due from | dawn of Eid day (Z 2041) | sunset on the eve of Eid (Z 2042) | same (Z 2042) | same (Z 2042) |
| Earliest | the start of Ramadan (Z 2041) | one or two days before Eid (Z 2042) | the first of Ramadan (Z 2042) | one or two days before Eid (Z 2042) |

All four: recommended after dawn on Eid day and before the prayer (Z 2046); delaying past Eid day is forbidden by agreement (Z 2047).

Key quotes:

- Z 2044: «وقدرها نصف صاع من حنطة أو صاع من شعير أو تمر أو زبيب» · «يجوز عند الحنفية أن يعطي عن جميع ذلك القيمة دراهم أو دنانير أو فلوساً أو عروضاً أو ما شاء»
- Z 2046: «لا يجزئ عند الجمهور إخراج القيمة عن هذه الأصناف»
- Z 2035: «ويساوي (٢٧٥١ غم) وعند الحنفية (٣٨٠٠ غم)»
- Z 2041: «لكن المفتى به اشتراط دخول رمضان»
- Z 2042: «ويجوز عند المالكية والحنابلة تقديمها قبل العيد بيوم أو يومين»
- Z 2047: «ويحرم بالاتفاق تأخيرها عن يوم العيد»

**Dar al-Ifta al-Misriyya**, fatwa 8581 (13 Mar 2025, https://www.dar-alifta.org/ar/fatwa/details/21778): the value in money is allowed; a sa' of wheat is about 2.04 kg; due at sunset on the last day of Ramadan; allowed from the start of Ramadan; paid for oneself and the family one must support.

## Sa' weight (developer, 24 Dec 2026)

Sources differ. Z gives 2751 g (majority) and 3800 g (Hanafi), and on p. 2046 also reports about 2176 g for the majority. Dar al-Ifta gives 2.04 kg and, for the Hanafis, 3.25 kg (fatwas 8581 and 394). Decided: the book's 2751 g and 3800 g for the madhhabs (one source, and the larger amounts), and 2040 g for the Dar al-Ifta option.
