# Zakat calculator: rulings table (Task 0, step 1)

Date: 21 Dec 2026 · Status: **draft for the developer's review** (plan Task 0, step 4). Task 4 copies the values and citations from here into `rules.ts`.

## Sources and pagination

1. **Main:** وهبة الزحيلي، *الفقه الإسلامي وأدلته*، دار الفكر، دمشق، «الرابعة المنقحة المعدلة بالنسبة لما سبقها (وهي الطبعة الثانية عشرة لما تقدمها من طبعات مصورة)». The zakat chapter («البَابُ الرَّابع: الزَّكاةُ وأنْواعِها») is in **volume 3, pp. 1785 ff.** The volumes are numbered continuously, so a page number alone identifies the place. Volume 11 is the index, so the text runs to 10 volumes.
   - **Copy used:** al-Maktaba al-Shamela online, book 384 (`https://shamela.ws/book/384`). Its card names the same publisher and edition, with this note: «عدد الأجزاء: ١١ (متسلسلة الترقيم، عدا جـ ١١ الفهارس)» and «[ترقيم الكتاب موافق للمطبوع وهو مقابل على المطبوع]». Each Shamela page shows the print's volume and page (for example "ج3 - ص1820"), and those are the numbers cited here.
   - **Not done:** I did not check against a scan of the print. The match rests on Shamela's own statement above, and the page runs are continuous and consistent (the chapter opens at ج3 ص1785).
   - **Read:** every page from ص1785 to about ص2030 was read as Shamela's page text (Shamela pages 1720–1960).
2. **Fallback (classical):** عبد الرحمن الجزيري، *الفقه على المذاهب الأربعة*، دار الكتب العلمية، بيروت، الطبعة الثانية ١٤٢٤ هـ / ٢٠٠٣ م، 5 volumes. Shamela book 9849, «[ترقيم الكتاب موافق للمطبوع]». Used only to back up two rows and for the Hanbali paper-money note.
3. **Fallback (modern assets):** يوسف القرضاوي، *فقه الزكاة*. **Not needed:** al-Zuhayli settles shares himself, and he cites and discusses al-Qaradawi's view (ج3 ص1844–1851).

**How to read the quotes:**
- Each quote is copied letter for letter from the cited page of the Shamela text.
- Footnote numbers such as «(١)» are dropped, and «…» marks a cut.
- Digits are kept as Shamela shows them, even where Shamela's OCR reverses them (for example «٩٧٥،٢» for 2.975).
- A script in my session checked every quote below against the saved page text (whitespace normalised, footnote numbers removed). All passed. Nothing is marked `unverified`.

Abbreviation: **Z** = al-Zuhayli (vol. 3 throughout). **J** = al-Jaziri (vol. 1).

## Hanafi (`hanafi`)

| RuleId | Value | Book | Vol | Page | Quote |
|---|---|---|---|---|---|
| nisabBasis | `lower` | Z | 3 | 1872 (trade goods); 1821 (cash) | «وطريقة تقويم العروض: هي عند الجمهور غير الشافعية أن تقوم السلع إذا حال الحول بالأحظ للمساكين من ذهب أو فضة احتياطاً لحق الفقراء» · cash (author's view, all madhhabs): «ويرى كثير من علماء العصر أن النقود تقدر بسعر الفضة احتياطاً لمصلحة الفقراء، ولأن ذلك أنفع لهم. وأرى الأخذ بهذا الرأي؛ لأنه يفتى بما هو أنفع للفقراء.» |
| combineGoldSilver | `true` | Z | 3 | 1820 | «ويضم عند الجمهور (غير الشافعية) أحد النقدين إلى الآخر في تكميل النصاب، فيضم الذهب إلى الفضة وبالعكس بالقيمة» |
| wornJewellery | `counts` | Z | 3 | 1828 | «وقال الحنفية: الزكاة واجبة في الحلي للرجال والنساء تبراً كان أو سبيكة، آنية أو غيرها» |
| debtDeduction | `all` | Z | 3 | 1806–1807 | «٨ - عدم الدين: شرط عند الحنفية في زكاة ماعدا الحرث (الزروع والثمار)» · «قال الحنفية: الدين الذي له مطالب من جهة العباد يمنع وجوب الزكاة» |
| owedExpected | `later` (all past years) | Z | 3 | 1830 | «فالقوي: هو بدل القرض ومال التجارة كثمن العروض التجارية، إذا كان على مقرٍّ به ولو مفلساً، أو على جاحد عليه بينة، تجب فيه الزكاة إذا قبضه، لما مضى من الأعوام» |
| owedDoubtful | `later` (all past years) for an insolvent debtor who admits the debt; `none` for a denied debt with no proof | Z | 3 | 1830; 1795 | (1830, quote above: «ولو مفلساً») · «ولا في دين جحده المديون سنين ولا بينة له عليه» |
| sharesLongTerm | `marketValue` (the book's contemporary view, the same for all four) | Z | 3 | 1847; 1851 | «ولا أرى حاجة لهذا التفصيل، لأن الهدف من شراء الأسهم واحد وهو الاتجار والاسترباح، وأن هذه الأسهم تزكى مثل زكاة عروض التجارة.» |
| tradeGoods | `now` | Z | 3 | 1876 | «وهذا مخالف لرأي الجمهور غير المالكية، فإنهم يقولون: يزكي المحتكر كل عام وإن لم يبع» |
| purity | **predominant metal counts as metal** (not `pure`) | Z | 3 | 1824 | «قال الحنفية: غالب الفضة فضة، وغالب الذهب ذهب، وإذا كان الغالب عليهما الغش، فهي في حكم العروض التجارية» |
| nisabGrams | gold 85 g, silver 595 g (the book's chosen figures; it gives the Hanafi silver as about 700 g) | Z | 3 | 1820; 1834 | «ونصاب الفضة: مئتا درهم تساوي عند الحنفية (٧٠٠) غراماً تقريباً، وعند الجمهور (٦٤٢) غراماً تقريباً، والأدق (٥٩٥ غم).» · «ونختار أن يكون وزنها ذهباً ٨٥ غراماً، ومن الفضة (٥٩٥ غراماً)» |

## Maliki (`maliki`)

| RuleId | Value | Book | Vol | Page | Quote |
|---|---|---|---|---|---|
| nisabBasis | `lower` | Z | 3 | 1872; 1821 | same two quotes as Hanafi («عند الجمهور غير الشافعية … بالأحظ للمساكين») |
| combineGoldSilver | `true` | Z | 3 | 1820 | same quote as Hanafi («عند الجمهور (غير الشافعية)») |
| wornJewellery | `exempt` | Z | 3 | 1826 | «ولا في الحلي المباح للمرأة كالسوار» |
| debtDeduction | `cashOnly` | Z | 3 | 1808; 1809 | «وقال المالكية: الدين يسقط زكاة العين (الذهب والفضة) إذا لم يكن عروض تفي به» · «ولا يسقط الدين زكاة الحرث (الزرع والثمر) والماشية والمعدن» |
| owedExpected | `later` (**one year only**) | Z | 3 | 1832 | «٢ - ما يزكى لعام واحد فقط: وهو دين القرض وديون التجارة» |
| owedDoubtful | `later` (**one year only**) | Z | 3 | 1801; 1877 | «وتجب الزكاة في المغصوب والمسروق والمجحود والمدفون في محل والضال (الضائع)، وإذا قبضه زكاة لحول واحد» · «أما إذا كان الدين على فقير معدم لا يرجى خلاصه منه، فلا تجب عليه زكاته إلا إذا قبضه من المدين، فإذا قبضه زكاه لعام واحد فقط.» |
| sharesLongTerm | `marketValue` (contemporary, all four) | Z | 3 | 1847 | same quote as Hanafi |
| tradeGoods | `byTraderKind` | Z | 3 | 1876–1877 | «أـ أما المحتكر: وهو الذي يشتري السلع، وينتظر بها الغلاء، وحكمه: أنه لا زكاة عليه فيها حتى يبيعها، فإن باعها بعد عام أو أعوام بالنقود، زكى الثمن لسنة واحدة» · «فحكم زكاته: أن يقوم في كل عام ما عنده من عروض، ولو كسد سوقها وبقيت عنده أعواماً، ثم يضم قيمتها إلى ما عنده من النقود، ويزكي الجميع.» |
| purity | `pure` for metal that isn't circulating coin (circulating coin counts at full weight) | Z | 3 | 1825 | «وقال المالكية: المعتبر هو الرواج … فإن لم ترج حُسب الخالص على تقدير التصفية في المغشوشة» |
| nisabGrams | gold 85 g, silver 595 g (the book gives the majority's silver as about 642 g) | Z | 3 | 1820; 1834 | as Hanafi |

## Shafi'i (`shafii`)

| RuleId | Value | Book | Vol | Page | Quote |
|---|---|---|---|---|---|
| nisabBasis | **`gold`** for cash and trade goods (developer, 21 Dec 2026, after the verification below; was: silver, the author's fatwa view) | Z | 3 | 1834–1835; 1872 | «والأصح تقدير النصاب الورقي بالذهب» (1834) · trade goods: «وقال الشافعية: تقوم العروض بما اشتراها التاجر به من ذهب أو فضة» (1872), else the local currency (J 1/549), whose nisab is then gold |
| combineGoldSilver | `false` | Z | 3 | 1820 | «وقال الشافعية: لا يضم أحدهما إلى الآخر كالإبل والبقر» |
| wornJewellery | `exempt` | Z | 3 | 1827 | «ولا زكاة في الأظهر في الحلي المباح للمرأة، كخلخال وسوار ونحوهما» |
| debtDeduction | `none` | Z | 3 | 1802 | «والأصح أن الدين لا يمنع وجوب الزكاة؛ لأن الزكاة تتعلق بعين المال، والدين يتعلق بالذمة» |
| owedExpected | `now` | Z | 3 | 1834; 1832 | «فيجب قطعاً أن تزكى النقود الورقية زكاة الدين الحالّ على مليء، كما هو المقرر لدى الشافعية» · backed by J 1/550: «ومتى كان المدين بهذه الأوصاف وجبت زكاة الدين في الحال» |
| owedDoubtful | `later` (all past years) | Z | 3 | 1832 | «وقال الشافعية: على الدائن زكاة الدين عن الأعوام الماضية عند التمكن من أخذ دينه» · J 1/549: «ولا يجب إخراج زكاة الدين على الدائن إلا عند التمكن من أخذ دينه، فيجب حينئذ إخراجها عن الأعوام الماضية» |
| sharesLongTerm | `marketValue` (contemporary, all four) | Z | 3 | 1847 | same quote as Hanafi |
| tradeGoods | `now` | Z | 3 | 1876 | same quote as Hanafi («الجمهور غير المالكية») |
| purity | `pure` | Z | 3 | 1825 | «وقال الشافعية والحنابلة: لاشيء في المغشوش حتى يبلغ خالصه نصاباً كاملاً» |
| nisabGrams | gold 85 g, silver 595 g | Z | 3 | 1820; 1834 | as Hanafi |

## Hanbali (`hanbali`)

| RuleId | Value | Book | Vol | Page | Quote |
|---|---|---|---|---|---|
| nisabBasis | `lower` | Z | 3 | 1872; 1821 | same two quotes as Hanafi |
| combineGoldSilver | `true` | Z | 3 | 1820 | same quote as Hanafi |
| wornJewellery | `exempt` | Z | 3 | 1828 | «وليس في حلي المرأة زكاة في ظاهر المذهب إذا كان مما تلبسه أو تعيره» |
| debtDeduction | `all` | Z | 3 | 1807 | «وقال الحنابلة: الدين يمنع وجوب الزكاة في الأموال الباطنة وهي الأثمان (النقود) وعروض التجارة» |
| deductDeferredDebts | `unsettled` | Z; J | 3; 1 | 1807–1808; 540–541 | — (neither book says whether a deferred debt is deducted for the Hanbalis; both state the rule only for debt in general: «لا تجب الزكاة على من عليه دين يستغرق النصاب أو ينقصه» J 1/540) |
| owedExpected | `later` (all past years) | Z | 3 | 1832–1833 | «ورأى الحنابلة: أنه تجب زكاة الدين، سواء أكان الدين حالاً أم مؤجلاً، وسواء أكان المدين معترفاً به باذلاً له، أم معسراً أم جاحداً أم مماطلاً به» (1832) · «يجب إخراج زكاته إلا إذا قبضه، فيؤدي لما مضى فوراً» (1833) |
| owedDoubtful | `later` (all past years) | Z | 3 | 1832–1833 | same quotes («أم معسراً أم جاحداً أم مماطلاً به») |
| sharesLongTerm | `marketValue` (contemporary, all four) | Z | 3 | 1847 | same quote as Hanafi |
| tradeGoods | `now` | Z | 3 | 1876 | same quote as Hanafi |
| purity | `pure` | Z | 3 | 1825 | same quote as Shafi'i («وقال الشافعية والحنابلة») |
| nisabGrams | gold 85 g, silver 595 g | Z | 3 | 1820; 1834 | as Hanafi |

## Gaps and fallbacks

- **No row needed al-Qaradawi.** Shares are settled in al-Zuhayli (ص1847, 1851). Al-Jaziri only backs up two Shafi'i debt rows (J 1/549–550) and the Hanbali paper-money note below.
- **`nisabBasis`, cash, all four:** no madhhab rule exists. The classical jurists didn't discuss paper money (Z ص1834: «فلم يتكلم فيه فقهاؤنا القدامى»). The book gives only its author's contemporary view, the same for everyone, and that view is torn two ways:
  - ص1821: by evidence gold is stronger («وتقدر الأوراق النقدية في الأرجح دليلاً بسعر الذهب»), but he adopts silver for fatwas «لأنه يفتى بما هو أنفع للفقراء».
  - ص1834–1835: «والأصح تقدير النصاب الورقي بالذهب».
  - I recorded his stated fatwa choice (silver, because it is more beneficial to the poor). For Hanafi, Maliki and Hanbali this gives the same result as their trade-goods rule `lower`.
- **`nisabBasis`, Shafi'i:** **decided `gold` (developer, 21 Dec 2026)** for cash and trade goods: no Shafi'i rule for paper money exists in the three books; al-Zuhayli calls gold «الأصح» (ص1834), and every Shafi'i-majority body checked uses 85 g gold (see "Shafi'i paper-money nisab: verification"). Earlier note, kept for the record: Shafi'i trade goods were `unsettled` against the allowed set. The rule (value in the metal used to buy, else the local currency, J 1/549 and Z ص1872–1873) is neither gold, silver nor lower.
- **Hanbali cash (paper money) itself:** al-Zuhayli reports, and rejects, a Hanbali view: «ولم ير أتباع المذهب الحنبلي الزكاة فيها حتى يتم صرفها فعلاً بالمعدن النفيس» (ص1834). Al-Jaziri states it as the Hanbali position: «الحنابلة قالوا: لا تجب زكاة الورق النقدي إلا إذا صرف ذهباً أو فضة» (J 1/550). Al-Zuhayli calls it «اجتهاد خطأ». I did **not** apply it: no `RuleId` covers it. **Decided (developer, 21 Dec 2026): ignored, and not mentioned in the app.**

- **Hawl:** Maliki dip under the nisab made up by non-profit money is `unsettled`; al-Jaziri used only to back up the Shafi'i and Hanbali profit rows (J 1/539–540). Details in "Hawl gaps" below.

## Confidence notes

- **nisabBasis (all):** medium for Hanafi, Maliki and Hanbali, because the madhhab rule covers trade goods and only the author's view covers cash. Low for Shafi'i (see Gaps).
- **owedDoubtful, Hanafi:** the book splits this case. An insolvent debtor who admits the debt is a «قوي» debt: zakat for all past years on receipt. A denied debt with no proof is «ضمار»: no zakat. The single "doubtful" input mixes the two. `later` is the closest value; `none` applies to the denied-without-proof part.
- **owedExpected, Hanafi:** the two companions (الصاحبان) hold that zakat is due on all debts before receipt but paid on receipt (ص1831), so the result is the same: `later`.
- **owedExpected and owedDoubtful, Maliki:** `later` means **one year only**, whatever years passed. Exception: a Maliki active trader (مدير) adds his collectable trade debts to his yearly total (ص1877), which is `now`.
- **debtDeduction, Maliki:** a debt reduces only gold, silver and cash, and only if the owner has no other sellable non-zakat goods (عروض) that would cover it (ص1808). A home and the clothes one wears are not counted as such goods. The active trader deducts debt from his trade total too (ص1867, «بعد إسقاط الدين إن كان عليه»). `cashOnly` is the closest value.
- **debtDeduction, Hanafi and Maliki:** deferred debts are also deducted («ولو ديناً مؤجلاً», ص1807 and 1808). The calculator's input only asks for debts falling due within the year.
- **debtDeduction, Hanbali:** the debt is subtracted, and zakat is due on the rest if it still reaches the nisab (ص1808: «فإن كان له ثلاثون مثقالاً وعليه عشرة، فعليه زكاة العشرين»).
- **wornJewellery:** the exemption in Maliki, Shafi'i and Hanbali is for a woman's permissible jewellery. All three still tax jewellery kept as savings, and the Shafi'is tax excessive jewellery («بلغ مئتي مثقال (حوالي ٨٥٠ غم)», ص1827). Men's gold jewellery is impermissible, so it is taxed in every madhhab (ص1825).
- **sharesLongTerm:** this is the author's own view, not a madhhab view. He adds a caveat: shares in a purely industrial company that neither trades nor produces goods for sale are not zakatable, and for a producing company the value of plant and buildings is deducted first (ص1853–1854). The calculator cannot know this, so this row is medium.
- **purity, Hanafi and Maliki:** see the design flags. The Hanafi rule means 21k and 18k gold (mostly gold) count at their full weight. The Maliki «رواج» rule applies to coins in circulation.
- **nisabGrams:** the book chooses 85 g and 595 g for everyone. It also gives other per-madhhab figures: silver about 700 g (Hanafi) and 642 g (majority), and gold about 100 g by the Iraqi mithqal or 96 g by the Persian mithqal (ص1820). I kept 85 g and 595 g, the book's own choice.

## Hawl (follow-up, 21 Dec 2026)

Same sources, order and check as above. Z = al-Zuhayli vol. 3; J = al-Jaziri vol. 1. Common ground stated by Z: «وحول الزكاة قمري لا شمسي بالاتفاق» (ص1803) and «وأن نتاج الماشية وأرباح التجارة تضم إلى أصل النصاب بالاتفاق» (ص1806).

### Hanafi (`hanafi`)

| RuleId | Value | Book | Vol | Page | Quote |
|---|---|---|---|---|---|
| hawlRequired | yes: cash, gold, silver, trade goods (not crops) | Z | 3 | 1804 | «وحولان الحول شرط في غير زكاة الزرع والثمار» |
| hawlStart | year starts when the nisab is owned; **only the two ends count**, a dip mid-year doesn't break it | Z | 3 | 1803 | «يشترط كون النصاب كاملاً في طرفي الحول، سواء بقي في أثنائه كاملاً أم لا» · «فنقصان النصاب في الحول لا يضر إن كمل في طرفيه.» |
| hawlAdditions | **join**: new money of the same kind (even gift or inheritance) joins the existing hawl; trade profit too | Z | 3 | 1806 | «أما المستفاد في أثناء الحول من جنس المال غير النتاج والأرباح فيضم إليه ويزكى معه عند الحنفية» |

### Maliki (`maliki`)

| RuleId | Value | Book | Vol | Page | Quote |
|---|---|---|---|---|---|
| hawlRequired | yes: gold, silver, trade (not minerals, crops); trade goods follow the trader-kind rule above | Z | 3 | 1804 | «حولان الحول شرط في العين (الذهب والفضة) والتجارة، والأنعام» |
| hawlStart | a dip mid-year that is made up by **profit** doesn't break the year; for trade goods of a non-active trader only the two ends count; a dip made up by **other new money**: `unsettled` | Z | 3 | 1804; 1867 | «فإذا نقص النصاب من الذهب أو الفضة في أثناء الحول ثم ربح فيه أو اتجر فربح، وجبت الزكاة» · «والمعتبر في ذلك عند الحنفية، والمالكية (في غير المدير): طرفا الحول لا وسطه» |
| hawlAdditions | **split**: profit takes the hawl of its origin (even if the origin was under the nisab); gift, inheritance, sale proceeds etc. wait for their own year | Z | 3 | 1804 | «فإن كان من هبة أو ميراث، أو من بيع أو غير ذلك، لم تجب عليه زكاة حتى يحول عليه الحول. وإن كان ربح مال أو تجارة، زكاة لحول أصله، سواء أكان الأصل نصاباً، أم دونه إذا أتم نصاباً بربحه» |

### Shafi'i (`shafii`)

| RuleId | Value | Book | Vol | Page | Quote |
|---|---|---|---|---|---|
| hawlRequired | yes: cash, trade goods (not crops, minerals) | Z | 3 | 1805 | «حولان الحول شرط في زكاة الأثمان (النقود) وعروض التجارة والماشية» |
| hawlStart | **cash/gold/silver: the nisab must last the whole year**; any dip, even a moment, restarts the year from when it is complete again. **Trade goods: only the end of the year counts** | Z | 3 | 1805; 1868 | «فلو نقص النصاب في أثناء الحول ولو لحظة لم تجب الزكاة إلا في نتاج الماشية» · «لم تجب الزكاة إلا مضي حول كامل من يوم التمام» · «والمعتبر عند الشافعية: بلوغ النصاب آخر الحول من البدء بالمتاجرة» |
| hawlAdditions | **split**: trade profit joins its origin's hawl; other new money has its own year | Z | 3 | 1805; 1876 | «فله حول جديد مستقل عن الأصل» · «أن الربح وولد العرض … هو مال تجارة يضم لأصل رأس المال، وأن حوله حول الأصل» |

### Hanbali (`hanbali`)

| RuleId | Value | Book | Vol | Page | Quote |
|---|---|---|---|---|---|
| hawlRequired | yes: gold, silver (cash), trade goods (not crops, minerals) | Z | 3 | 1805 | «يشترط حولان الحول في زكاة الأثمان (الذهب والفضة) والمواشي وعروض التجارة» |
| hawlStart | **the nisab must last the whole year** (a tiny shortfall such as half a day is overlooked); a dip restarts the year, except for trade profit | Z | 3 | 1805; 1806 | «والمعتبر وجود النصاب في جميع الحول» · «فلو نقص النصاب في أثناء الحول وجب بدء حول جديد إلا في النتاج وأرباح التجارة» |
| hawlAdditions | **split**: trade profit joins (if the origin was a nisab, J 1/539); other new money has its own year | Z | 3 | 1806 | «فله حول مستقل، لا تجب زكاته إلا بمضي حول تام عليه» |

### Hawl gaps

- Maliki: a mid-year dip under the nisab made up again by money that is not profit (e.g. a new deposit) is not settled by Z or J (J 1/539 only covers profit): `unsettled`.
- Shafi'i profit when the origin was under the nisab: Z ص1876 says it still joins («ولو كان الأصل دون نصاب»), J 1/540 says the year then starts from completion («فإن كان أقل من نصاب ثم كمل النصاب بالربح، فالحول من حين التمام»). Kept Z (main source); flagged.

### Hawl notices (max 2 bullets each)

- **الحنفي:** تجب الزكاة إذا مضى حول قمري وكان النصاب كاملًا في أوله وآخره، ولا يضر نقصه في أثنائه. (ص1803) · ما تكسبه أثناء الحول من جنس مالك يُضمّ إليه ويُزكّى معه. (ص1806)
  - Zakat is due after a Hijri year if you had the nisab at its start and its end; a dip in between doesn't matter. · Money of the same kind gained during the year is added and paid with the rest.
- **المالكي:** يُشترط مضي حول قمري على الذهب والفضة والنقود والتجارة. (ص1804) · ربح المال يُزكّى مع أصله، أما الهبة والميراث ونحوهما فلها حول جديد. (ص1804)
  - A full Hijri year must pass on gold, silver, cash and trade wealth. · Profit is paid with its original money; a gift, inheritance and the like start their own year.
- **الشافعي:** يُشترط بقاء النصاب طوال الحول في النقود، فإن نقص ولو لحظة بدأ حول جديد من يوم اكتماله. (ص1805) · ربح التجارة يتبع أصله، وما تكسبه غير ذلك له حول مستقل. (ص1805، 1876)
  - Cash, gold and silver must stay at or above the nisab for the whole year; any dip restarts the year from when it is reached again. · Trade profit follows its capital; other new money has its own year.
- **الحنبلي:** يُشترط بقاء النصاب طوال الحول، فإن نقص في أثنائه بدأ حول جديد، إلا أرباح التجارة. (ص1805–1806) · ما تكسبه أثناء الحول من غير ربح التجارة له حول مستقل. (ص1806)
  - The nisab must last the whole year; a dip restarts it, except for trade profit. · Other money gained during the year has its own year.

## Draft notices (at most 5 bullets each)

Citation line under each notice: «الزحيلي، الفقه الإسلامي وأدلته، دار الفكر، ط4، ج3» plus the page of each bullet.

### الحنفي · Hanafi

- يُقدَّر النصاب بالأنفع للفقراء من الذهب أو الفضة. (ص1872، 1821)
- يُضمّ الذهب والفضة والنقود وعروض التجارة بعضها إلى بعض لإكمال النصاب. (ص1820)
- تجب الزكاة في الحلي الملبوس أيضًا. (ص1828)
- تُخصَم الديون التي عليك من مالك قبل حساب الزكاة. (ص1806–1807)
- الدين الذي لك على مُقِرٍّ تزكّيه عند قبضه عن كل السنوات الماضية. والدين المجحود بلا بيّنة لا زكاة فيه. (ص1830، 1795)

- The nisab is set by whichever of gold or silver is better for the poor.
- Gold, silver, cash and trade goods are added together to reach the nisab.
- Worn jewellery is zakatable too.
- Debts you owe are deducted before zakat is worked out.
- Money owed to you by someone who admits the debt: pay its zakat for all past years when you receive it. A denied debt with no proof: no zakat.

### المالكي · Maliki

- يُقدَّر النصاب بالأنفع للفقراء من الذهب أو الفضة، ويُضمّ الذهب إلى الفضة لإكمال النصاب. (ص1872، 1820)
- لا زكاة في الحلي المباح الذي تلبسه المرأة. (ص1826)
- الدين الذي عليك يُخصَم من النقود والذهب والفضة فقط، إذا لم يكن عندك من العروض ما يفي به. (ص1808)
- الدين الذي لك يُزكّى عند قبضه لسنة واحدة فقط. (ص1832)
- التاجر المدير يقوّم بضاعته كل عام ويزكّيها، والمحتكر لا يزكّيها حتى يبيعها، فيزكّي الثمن لسنة واحدة. (ص1876–1877)

- The nisab is set by whichever of gold or silver is better for the poor, and gold and silver are added together to reach it.
- A woman's permissible worn jewellery is exempt.
- Debts you owe are deducted from cash, gold and silver only, if you have no other goods that would cover them.
- Money owed to you is zakatable for one year only, when you receive it.
- An active trader values his stock every year and pays on it. A trader holding stock for a better price pays only when he sells, for one year.

### الشافعي · Shafi'i

- لا يُضمّ الذهب إلى الفضة لإكمال النصاب. (ص1820)
- لا زكاة في الحلي المباح الذي تلبسه المرأة، ما لم يكن فيه إسراف. (ص1827)
- الدين الذي عليك لا يُسقط الزكاة ولا يُخصَم. (ص1802)
- الدين الذي لك على مليء مُقِرّ تزكّيه الآن، والدين المتعذّر تزكّيه عن السنوات الماضية متى تمكّنت من أخذه. (ص1834، 1832)
- يُعتبر في نصاب الذهب والفضة الخالص منهما. (ص1825)

- Gold and silver are not added together to reach the nisab.
- A woman's permissible worn jewellery is exempt, unless it is excessive.
- Debts you owe do not reduce your zakat.
- Money owed to you by a solvent debtor who admits it: pay its zakat now. A debt you cannot collect: pay for all past years once you can collect it.
- The gold and silver nisab is counted in pure metal.

### الحنبلي · Hanbali

- يُقدَّر النصاب بالأنفع للفقراء من الذهب أو الفضة، ويُضمّ الذهب إلى الفضة لإكمال النصاب. (ص1872، 1820)
- لا زكاة في حلي المرأة الذي تلبسه أو تُعيره. (ص1828)
- تُخصَم الديون التي عليك من النقود وعروض التجارة قبل حساب الزكاة. (ص1807)
- الدين الذي لك، على مليء أو معسر، لا تُخرج زكاته حتى تقبضه، فتزكّيه عن كل السنوات الماضية. (ص1832–1833)
- يُعتبر في نصاب الذهب والفضة الخالص منهما. (ص1825)

- The nisab is set by whichever of gold or silver is better for the poor, and gold and silver are added together to reach it.
- A woman's jewellery that she wears or lends is exempt.
- Debts you owe are deducted from cash and trade goods before zakat is worked out.
- Money owed to you, by a solvent or an insolvent debtor: pay its zakat when you receive it, for all past years.
- The gold and silver nisab is counted in pure metal.

Shown under every madhhab (contemporary view, the same for all four): «تُزكّى الأسهم بقيمتها السوقية مثل عروض التجارة (ص1847)» / "Shares are zakatable at market value, like trade goods (p. 1847)".

## Shafi'i paper-money nisab: verification (21 Dec 2026)

Question from the developer: do Shafi'i scholars all hold the silver nisab for paper money ("option A")? **Answer: no.** None of the three books gives a Shafi'i rule for paper money. Every Shafi'i-majority official body I checked uses **gold (85 g)**.

### In the three books

- **al-Zuhayli, vol. 3.** He gives no Shafi'i-specific nisab for paper money. His view covers everyone and pulls two ways:
  - ص1821: «وتقدر الأوراق النقدية في الأرجح دليلاً بسعر الذهب» … «ويرى كثير من علماء العصر أن النقود تقدر بسعر الفضة احتياطاً لمصلحة الفقراء، ولأن ذلك أنفع لهم. وأرى الأخذ بهذا الرأي؛ لأنه يفتى بما هو أنفع للفقراء.»
  - ص1834: «والأصح تقدير النصاب الورقي بالذهب». The silver view is attributed only to «كثير من علماء العصر», not to the Shafi'is.
  - His only Shafi'i point on paper money is that it is zakatable as a debt owed by a solvent party (ص1834: «زكاة الدين الحالّ على مليء، كما هو المقرر لدى الشافعية»). That sets when zakat is due, not which metal the nisab follows.
- **al-Jaziri, vol. 1.**
  - ص549 (the majority, in general): «ويمكنهم صرف نصاب الزكاة منها بالفضة».
  - ص550, the Shafi'i note: banknotes are a transfer (حوالة) on the bank, so zakat is due at once. **No nisab basis is given for the Shafi'is.**
- **al-Qaradawi, *Fiqh al-Zakah*.** `unverified`. I could not open a copy with printed page numbers (not on Shamela; archive.org copies didn't load in time).
  - I did not confirm his preference or whom he credits with the silver view. Al-Zuhayli reports al-Qaradawi only on shares.
  - An IslamOnline fatwa page backs gold, but it does not name its author in the text I read, so I have not counted it as al-Qaradawi.

### Shafi'i authorities outside the books (verification only, not app citations)

- **Dar al-Ifta al-Misriyya:** gold.
  - Fatwa 6203 (1991, Tantawi), https://www.dar-alifta.org/ar/fatwa/details/16827: «ونصاب المال قَدّرَهُ الفقهاء بما قيمته 85 جرامًا من الذهب عيار 21».
  - Fatwa 8426 (2024), https://www.dar-alifta.org/ar/fatwa/details/21692/: on measuring by pure gold, «وهو قول الشافعية، والحنابلة».
- **Malaysia, Federal Territory Mufti (Shafi'i), al-Kafi #1733:** gold, and gold is combined with cash. https://www.muftiwp.gov.my/en/artikel/al-kafi-li-al-fatawi/4534-al-kafi-1733-should-a-gold-bar-be-combined-with-cash-money-to-suffice-the-nisab-for-zakat: "If both amounts added altogether makes it reaches the nisab of 85 grams (for example equals to RM15,762) and above, then it is wajib to take out 2.5% of it for zakat after one hawl has passed."
- **Indonesia, Nahdlatul Ulama (Shafi'i):** gold. NU Online, https://nu.or.id/syariah/zakat-uang-simpanan-xBIHM, citing the 8th NU Muktamar (1933) and al-Bajuri and al-Bujayrimi: "(senilai harga 85 gram emas murni)". Search results also say BAZNAS and Ministry of Religious Affairs regulation PMA 31/2019 use 85 g gold; I did not open those pages.
- **Yemen and Hadramawt, and Brunei:** I found no official statement. Not checked.
- A secondary study (https://squ.elsevierpure.com/files/43295352/_.pdf, seen only in a search summary) reports a view among some Shafi'is that today's paper money carries no zakat at all. Unverified.

### Conclusion

- "All Shafi'is say silver" is **not true**.
- The silver choice in this file is al-Zuhayli's own fatwa preference, for everyone and not as a madhhab rule (ص1821). He himself calls gold «الأصح» (ص1834).
- The Shafi'i-majority bodies checked (Egypt's Dar al-Ifta, Malaysia's Federal Territory Mufti, Indonesia's NU) all use 85 g of gold.
- If the developer wants a Shafi'i value that Shafi'i bodies hold, it is **gold**. Silver is only the author's general "better for the poor" view.

## Egypt — Dar al-Ifta al-Misriyya (option «الإفتاء المصرية»)

Developer request (21 Dec 2026): a fifth option, first in the picker. **Source:** only Dar al-Ifta's own published fatwas on dar-alifta.org (Arabic). Each one is cited as fatwa number, date and page id, with the URL `https://www.dar-alifta.org/ar/fatwa/details/<id>`. Every quote below was checked letter for letter against the fetched page (whitespace normalised). A rule that no fatwa I found settles is `unsettled`; I did not fill gaps from the madhhab books.

Fatwas used:

| Page id | Fatwa no. | Date | Mufti | Topic |
|---|---|---|---|---|
| 22484 | 8848 | 28 Dec 2025 | Nazir Ayyad | gold worn as jewellery |
| 21692 | 8426 | 11 Aug 2024 | Shawki Allam | why 21-karat |
| 22181 | 8767 | 2 Oct 2025 | Nazir Ayyad | shares on the stock exchange |
| 17585 | 6851 | 1 Nov 2021 | Shawki Allam | trade goods held for a higher price |
| 19842 | 8115 | 9 Sep 2021 | Shawki Allam | conditions for trade goods |
| 12697 | 3221 | 14 Dec 2015 | Shawki Allam | property bought to resell |
| 14460 | 4399 | 16 Nov 2002 | Ahmad al-Tayyib | zakat on a loan |
| 15124 | 4832 | 20 Jun 2019 | Shawki Allam | debts owed to the owner |
| 17117 | 6231 | 6 Feb 1984 | Abd al-Latif Hamza | nisab and debts |
| 19754 | 8073 | 31 Oct 2023 | Shawki Allam | cash added to trade goods |
| 17880 | 7129 | 12 Jul 2004 | Ali Gomaa | money gained during the year |
| 24319 | 9025 | 27 Jul 2026 | — | end-of-service pay |
| 12328 | 3171 | 3 Dec 1981 | Jad al-Haq | gold kept for saving, like bullion and cash |
| 16529 | 5961 | 10 Sep 1984 | Abd al-Latif Hamza | nisab of gold and silver, cash or bullion |

| RuleId | Value | Fatwa (page id) | Quote |
|---|---|---|---|
| nisabBasis | `gold` (the fatwas name no silver nisab) | 8848 (22484) | «وهو خمسة وثمانون جرامًا من الذهب عيار واحد وعشرين أو ما يساويه من العيارات الأخرى» |
| nisabGrams | gold: **85 g of 21-karat** (= 74.375 g pure, 875/1000); silver: `unsettled` | 8426 (21692) | «جرى العمل والفتوى في الدِّيار المصريَّة باعتبار النصاب على عيار 21» · «عيار 21 قيراطًا، ونسبة الذهب الخالصة فيه تساوي ٨٧٥ سهمًا (جزءًا من الألف)» |
| purity | other karats count by their **21-karat equivalent** («أو ما يساويه من العيارات الأخرى»); 21k itself is not cut down to pure | 8848 (22484); 8426 (21692) | quote above |
| combineGoldSilver | `true`: saved gold and silver are added with cash and trade goods, against the gold nisab (developer, 21 Dec 2026). Worn jewellery stays exempt | 3171 (12328); 5961 (16529); 8073 (19754) | «أما ما اتخذ مادة للادخار واعتبر بمنزلة الدنانير والدراهم المكتنزة فمثل هذا يجب أن يزكى» · «وجبت عليها الزكاة كغيرها من السبائك والنقود» · «نقودًا أو سبائك ما يبلغ هذا الوزن من كل نوع» · cash and trade goods: «يُقَوِّمَ ما عنده مِن عُروضِ التجارة، ويَضُمَّها إلى ما يملكه مِن مال نقدي» |
| wornJewellery | `exempt` (gold kept as savings or investment counts) | 8848 (22484) | «لا زكاة على المرأة في الذهب الذي تملكه بقصد استعماله في التزيُّنِ به والتحلي» |
| debtDeduction | `all` (debts are subtracted from money, shares and trade wealth) | 6231 (17117); 8767 (22181) | «وألا يكون المالك مَدينًا بدين يستغرقُ المال المُدَّخر أو ينقصه عن النصاب» · «وخصم الديون إن كان ثمة ديون» |
| deductDeferredDebts | `unsettled` | — | — |
| owedExpected | `later`, **one year only**, on receipt | 4399 (14460); 4832 (15124) | «أن صاحب الدين يزكي دينه حين قبضه لسنة واحدة فقط» · «المختار للفتوى عندنا في زكاة الديون هو رأى المالكية» |
| owedInsolvent | `later`, one year only, on receipt | 4832 (15124) | «وأن الزكاة فيهما تكون لعام واحد إنما هو في الأقسام الثلاثة الأولى» |
| owedDenied | `unsettled` (no fatwa found on a denied debt) | — | — |
| owedLaterYears | one year only (loan, trade debt, seized money). Rent, inheritance, dower etc. owed: a new year starts after receipt | 4832 (15124) | «لا تجب الزكاة في هذه الأموال المستحقة لمالك العقار قِبَلَ المستأجر إلا بعد استيفائها وقبضها وحولان الحول عليها بعد القبض» |
| sharesLongTerm | **zakat on dividends only, not on the share's value** (shares in non-trading companies bought to hold). None of the allowed values | 8767 (22181) | «فلا زكاة في أصل السهم، وإنما تجب الزكاة في ربحها فقط بنسبة ربع العشر» |
| sharesTrading | `marketValue` at the end of each year (also for shares bought to wait for a higher price). 6851 (2021) said instead: on sale, one year (Maliki); 8767 (2025) is newer | 8767 (22181); 6851 (17585) | «زُكيت حينئذ زكاة عروض التجارة، بحساب قيمتها السوقية في نهاية الحول» · «لا يجب عليك زكاة هذه الأسهم التي اشتريتَها إلَّا بعد بيعها ولو مَكَثت أكثر من حول» |
| tradeGoods | `byTraderKind`: valued at market price yearly; goods or property **held for a higher price** pay once, after sale | 8115 (19842); 3221 (12697) | «فإذا كان المال كذلك قُوِّم بثمن السوق، فإذا كان بالغًا للنصاب وحال عليه الحول أخرجت زكاته» · «لأنَّ العروض ومنها العقارات المعدة للتجارة لا تزكى كل سنة إذا كان صاحبها ينتظر غلاء سعرها» |
| tradeProperty | once, after sale, at the sale price | 3221 (12697) | «العقارات المشتراة للتجارة تزكَّى مرة واحدة بعد بيعها» |
| hawlRequired | yes, one Hijri year | 8848 (22484) | «وحال عليه الحول العربي» |
| hawlStart | starts when the money **first reaches the nisab**. A dip below the nisab mid-year: `unsettled` (no fatwa found) | 7129 (17880) | «مع اعتبار الحول من أول اكتمال نصاب النقود» |
| hawlAdditions | **join**: money gained during the year is added and paid with the rest at the end of the existing year (the Hanafi way) | 7129 (17880); 9025 (24319) | «إذ المال المكتسب مال مستفاد أثناء الحول» · «فإنَّه يضم مبلغ " مكافأة نهاية الخدمة " إلى مجموع ماله المدخر، ويخرج الزكاة على الجميع في نهاية الحول» |

**Hawl question for this option:**
- «هل مرّ عام هجري كامل منذ بلغ مالك النصاب أول مرة؟ (ما يُضاف إليه أثناء العام يُزكّى معه)»
- "Has a full Hijri year passed since your money first reached the nisab? (Money added during the year is paid with it.)"

**Notice bullets (from the cited fatwas only):**
- النصاب قيمة ٨٥ جرامًا من الذهب عيار ٢١ أو ما يساويها من العيارات الأخرى، ويُشترط مرور عام هجري. (8848)
  - The nisab is the value of 85 g of 21-karat gold, or the same in other karats, and a full Hijri year must pass.
- الذهب والفضة المدخران يُزكّيان كالسبائك والنقود، ويُحسبان مع المال. (3171، 5961)
  - Saved gold and silver are zakatable like bullion and cash, and are counted with the money.
- لا زكاة في الذهب الذي تلبسه المرأة للزينة، وتجب فيما تدّخره أو تستثمره. (8848)
  - No zakat on gold a woman wears as adornment; gold kept as savings or investment is zakatable.
- تُخصم الديون التي عليك قبل حساب الزكاة. (6231، 8767)
  - Debts you owe are deducted first.
- الدين الذي لك يُزكّى عند قبضه لسنة واحدة فقط. (4399، 4832)
  - Money owed to you is zakatable for one year only, when you receive it.
- الأسهم التجارية تُزكّى بقيمتها السوقية آخر العام، وأسهم الشركات غير التجارية المقتناة تُزكّى أرباحها فقط. (8767)
  - Trading shares are zakatable at market value at year end; shares held in non-trading companies pay on their dividends only.
- البضاعة تُقوَّم بسعر السوق كل عام، والعقار أو البضاعة المحبوسة انتظارًا لارتفاع السعر تُزكّى مرة واحدة بعد البيع. (8115، 3221)
  - Stock is valued at market price every year; property or stock held for a higher price pays once, after sale.

**Gaps for this option:**
- Silver nisab grams stay `unsettled` as a separate threshold: the combined pool uses the gold nisab. deductDeferredDebts, owedDenied, and a mid-year dip below the nisab stay `unsettled` (no published fatwa found in my searches).
- sharesLongTerm "dividends only" is outside the allowed values.
- On trading shares held for a higher price, fatwa 6851 (2021) and fatwa 8767 (2025) disagree. I used the newer one.
