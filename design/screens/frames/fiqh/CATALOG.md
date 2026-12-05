# fiqh

Dev preview: ask, progress, answer, empty and error states (ADR 0106)

9 frames · review page: `design/fiqh/<Screen>/index.html` (ADR 0087)

| id | size | theme | status | caption |
|---|---|---|---|---|
| `MainFiqhTab` | compact | ar-light | awaiting-approval | الفقه · تبويب منفصل في شريط التنقل: دائرة زجاجية مستقلة في طرف الشريط (iOS 27: تبويب بارز prominent يبقى ظاهرًا حين يصغر الشريط؛ Android: دائرة بجانب الشريط العائم)، يظهر في نسخ التطوير فقط (بانتظار الموافقة) |
| `FiqhAsk` | compact | ar-light | awaiting-approval | اسأل في الفقه · إدخال السؤال (بانتظار الموافقة) |
| `FiqhProgress` | compact | ar-light | awaiting-approval | اسأل في الفقه · خطوات البحث (بانتظار الموافقة) |
| `FiqhError` | compact | ar-light | awaiting-approval | اسأل في الفقه · حالات الخطأ (بانتظار الموافقة) |
| `FiqhChatAnswer` | compact | ar-light | source | الإجابة كمحادثة · مكتملة |
| `FiqhChatStreaming` | compact | ar-light | source | الإجابة كمحادثة · أثناء العرض والملخص قيد المراجعة |
| `FiqhCitationSheet` | compact | ar-light | source | مصدر الاقتباس · ورقة سفلية |
| `FiqhChatSummaryDropped` | compact | ar-light | awaiting-approval | الإجابة كمحادثة · الملخص لم يجتز التحقق فلم يُعرض (بانتظار الموافقة) |
| `FiqhChatEmpty` | compact | ar-light | awaiting-approval | الإجابة كمحادثة · لم نجد نصًا في بعض الأقسام (بانتظار الموافقة) |

## Model rule
Read this file only. Open `frames/fiqh/<id>.html` only for visual/HTML review of one frame.
