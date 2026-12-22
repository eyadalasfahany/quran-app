# fiqh

Dev preview: ask, progress, answer, empty and error states (ADR 0106)

23 frames · review page: `design/fiqh/<Screen>/index.html` (ADR 0087)

| id | size | theme | status | caption |
|---|---|---|---|---|
| `MainFiqhTab` | compact | ar-light | source | الفقه · تبويب منفصل: دائرة زجاجية مستقلة بجانب الشريط. iOS 26.1 فأحدث: شريط النظام بأربعة تبويبات والدائرة من النظام، والاستماع يُفتح من القائمة؛ iOS الأقدم وAndroid: الشريط العائم بخمسة تبويبات والدائرة بجانبه. يظهر حين تكون الخدمة مفعّلة من الخادم |
| `FiqhAsk` | compact | ar-light | source | اسأل في الفقه · محادثة فارغة: حقل السؤال في الأسفل فوق الشريط، والتنبيه ثابت فوقه |
| `FiqhProgress` | compact | ar-light | source | اسأل في الفقه · خطوات البحث داخل المحادثة؛ زر الإرسال معطّل حتى تنتهي الإجابة |
| `FiqhError` | compact | ar-light | source | اسأل في الفقه · حالات الخطأ داخل المحادثة تحت السؤال |
| `FiqhLimit` | compact | ar-light | source | اسأل في الفقه · الحد اليومي: للجهاز (البطاقة) وللاستخدام كله (حالة أخرى)، بلا زر إعادة المحاولة، والحقل معطّل حتى الغد |
| `FiqhChatFull` | compact | ar-light | source | اسأل في الفقه · المحادثة بلغت ٢٠ سؤالًا: الحقل معطّل، وزر «محادثة جديدة» في البطاقة · Approved by the developer, 6 Dec 2026 |
| `FiqhOutOfScope` | compact | ar-light | source | اسأل في الفقه · سؤال خارج الفقه: بطاقة «رد آلي» تقول ما يفعله القسم فقط، والحقل متاح لسؤال فقهي · Approved by the developer, 6 Dec 2026 |
| `FiqhChatAnswer` | compact | ar-light | source | اسأل في الفقه · إجابة مكتملة، والحقل في الأسفل لسؤال متابعة |
| `FiqhChatAnswerFocus` | compact | ar-light | source | اسأل في الفقه · موضع الجواب في الاقتباس: النص كله ظاهر، وما ليس من الجواب بلون ثانوي |
| `FiqhChatAnswerLinks` | compact | ar-light | source | اسأل في الفقه · روابط الآيات والأحاديث داخل الجواب: الكلمات المقتبسة مسطّرة، وتحت الاقتباس زرّان بحجم ٤٤ نقطة، ورابط يعبر حدّ الموضع المحدّد. التسميتان «آية» و«حديث» معتمدتان، والحديث الذي لم يُنزَّل يفتح شاشة التنزيل المعتمدة ثم الحديث (اعتمده المطوّر، ٨ ديسمبر ٢٠٢٦) |
| `FiqhFollowUp` | compact | ar-light | source | اسأل في الفقه · سؤال متابعة: يُفهم مع ما سبق في المحادثة، وكل نص يُبحث عنه من جديد ويُتحقق منه |
| `FiqhChatConversational` | compact | ar-light | source | اسأل في الفقه · الإجابة كمحادثة: سطر افتتاح بصوت المساعد يملؤه الكود من الأقسام، ثم الخلاصة والنصوص، ثم «هل تريد أن تعرف أيضًا؟» بأسئلة تُسأل عند الضغط (ADR 0127؛ وافق عليها المطور، 21 ديسمبر 2026) |
| `FiqhNewChat` | compact | ar-light | source | اسأل في الفقه · محادثة جديدة: تأكيد قبل حذف المحادثة المحفوظة على الجهاز |
| `FiqhChatStreaming` | compact | ar-light | source | اسأل في الفقه · أثناء العرض والملخص قيد المراجعة |
| `FiqhChatSectionsArriving` | compact | ar-light | source | اسأل في الفقه · الأقسام تُكتب حين تجهز، والقسم التالي قيد البحث (ADR 0131؛ موافقة المطوّر، ٢٢ ديسمبر ٢٠٢٦) |
| `FiqhCitationSheet` | compact | ar-light | source | مصدر الاقتباس · ورقة سفلية فوق المحادثة |
| `FiqhChatSummaryDropped` | compact | ar-light | source | اسأل في الفقه · الملخص لم يجتز التحقق فلم يُعرض |
| `FiqhChatEmpty` | compact | ar-light | source | اسأل في الفقه · لم نجد نصًا في بعض الأقسام |
| `FiqhModePicker` | compact | ar-light | source | اسأل في الفقه · محادثة جديدة: اختيار طريقة الإجابة (سريع أو مفصّل) من زر في الأعلى، وتُحفظ مع المحادثة · Approved by the developer, 8 Dec 2026 |
| `FiqhSourceFilter` | compact | ar-light | source | اسأل في الفقه · المفصّل: اختيار المصادر، والمذاهب الأربعة مختارة في الأصل · Approved by the developer, 8 Dec 2026 |
| `FiqhFastAnswer` | compact | ar-light | source | اسأل في الفقه · إجابة سريعة: أقرب النصوص التي فيها دليل، وملخص آلي، وزر «عرض الإجابة المفصّلة» · Approved by the developer, 8 Dec 2026 |
| `FiqhFilteredEmpty` | compact | ar-light | source | اسأل في الفقه · المفصّل بمصادر مختارة: لم نجد نصًا، وزر «ابحث في كل المصادر» · Approved by the developer, 8 Dec 2026 |
| `FiqhNarrowedAnswer` | compact | ar-light | source | اسأل في الفقه · سؤال يذكر مذهبًا: البحث في ذلك المذهب وحده لهذا السؤال، وزر «ابحث في كل المذاهب» · Approved by the developer, 8 Dec 2026 |

## Model rule
Read this file only. Open `frames/fiqh/<id>.html` only for visual/HTML review of one frame.
