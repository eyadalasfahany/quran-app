# fiqh

Dev preview: ask, progress, answer, empty and error states (ADR 0106)

11 frames · review page: `design/fiqh/<Screen>/index.html` (ADR 0087)

| id | size | theme | status | caption |
|---|---|---|---|---|
| `MainFiqhTab` | compact | ar-light | awaiting-approval | الفقه · تبويب منفصل في شريط التنقل: دائرة زجاجية مستقلة في طرف الشريط (iOS 27: تبويب بارز prominent يبقى ظاهرًا حين يصغر الشريط؛ Android: دائرة بجانب الشريط العائم)، يظهر في نسخ التطوير فقط (بانتظار الموافقة) |
| `FiqhAsk` | compact | ar-light | awaiting-approval | اسأل في الفقه · إدخال السؤال (بانتظار الموافقة) |
| `FiqhProgress` | compact | ar-light | awaiting-approval | اسأل في الفقه · خطوات البحث (بانتظار الموافقة) |
| `FiqhAnswer` | compact | ar-light | awaiting-approval | الإجابة · خمسة أقسام وتنبيه ثابت (بانتظار الموافقة) |
| `FiqhAnswerPartial` | compact | ar-light | source | الإجابة · الملخص قيد المراجعة والنصوص جاهزة |
| `FiqhAnswerSummaryDropped` | compact | ar-light | source | الإجابة · الملخص لم يجتز التحقق فلم يُعرض |
| `FiqhAnswerEmpty` | compact | ar-light | awaiting-approval | الإجابة · لم نجد نصًا في بعض الأقسام (بانتظار الموافقة) |
| `FiqhError` | compact | ar-light | awaiting-approval | اسأل في الفقه · حالات الخطأ (بانتظار الموافقة) |
| `FiqhChatAnswer` | compact | ar-light | awaiting-approval | الإجابة كمحادثة · مكتملة (بانتظار الموافقة) |
| `FiqhChatStreaming` | compact | ar-light | awaiting-approval | الإجابة كمحادثة · أثناء العرض والملخص قيد المراجعة (بانتظار الموافقة) |
| `FiqhCitationSheet` | compact | ar-light | awaiting-approval | مصدر الاقتباس · ورقة سفلية (بانتظار الموافقة) |

## Model rule
Read this file only. Open `frames/fiqh/<id>.html` only for visual/HTML review of one frame.
