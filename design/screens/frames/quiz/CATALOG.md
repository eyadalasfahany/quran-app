# quiz



51 frames · review page: `design/quiz/<Screen>/index.html` (ADR 0087)

| id | size | theme | status | caption |
|---|---|---|---|---|
| `QuizHome` | watch | ar-light | source | اختبر معلوماتك · المستوى والأوسمة، المحاولة الحالية، إجاباتي السابقة، كل الأسئلة |
| `QuizHomeDark` | watch | dark | source | اختبر معلوماتك · داكن |
| `QuizHomeEnglish` | watch | en | source | Test your knowledge · English |
| `QuizQuestion` | watch | ar-light | source | السؤال · اختيار ثم تأكيد؛ الصعوبة تزداد مع رقم السؤال |
| `QuizQuestionDark` | watch | dark | source | السؤال · داكن |
| `QuizAnswerRight` | watch | ar-light | source | إجابة صحيحة · لماذا هذه الإجابة؛ التوضيح والآية والرابط يظهر كلٌّ منها عند وجوده فقط |
| `QuizAnswerWrong` | watch | ar-light | source | إجابة خاطئة · تنتهي المحاولة وتبدأ التالية من السؤال الأول |
| `QuizAnswerWrongDark` | watch | dark | source | إجابة خاطئة · داكن |
| `QuizAnswers` | watch | ar-light | source | إجاباتي السابقة · كل سؤال أجاب عنه المستخدم، بالبحث والتصفية |
| `QuizAnswersEmpty` | watch | ar-light | source | إجاباتي السابقة · لا إجابات بعد |
| `QuizAnswerDetail` | watch | ar-light | source | السؤال وإجابته · ورقة تفتح إلى النصف (ModalSheet) |
| `QuizAnswerDetailFull` | watch | ar-light | source | السؤال وإجابته · الورقة كاملة |
| `QuizUnavailable` | watch | ar-light | source | قبل تحميل الأسئلة |
| `MyQuranV2Quiz` | watch | ar-light | source | مصحفي · مستوى المعرفة أول بطاقة في لوحتي |
| `QuizSources` | compact | ar-light | source | المصادر · مع الدرر السنية |
| `QuizHomeExpanded` | expanded | ar-light | source | اختبر معلوماتك · آيباد ١١٩٤ × ٨٣٤ |
| `QuizQuestionExpanded` | expanded | ar-light | source | السؤال · آيباد |
| `QuizAnswerWrongExpanded` | expanded | ar-light | source | إجابة خاطئة · آيباد |
| `QuizAnswerDetailExpanded` | expanded | ar-light | source | السؤال وإجابته · ورقة في الوسط · آيباد |
| `MyQuranV2QuizExpanded` | expanded | ar-light | source | مصحفي · آيباد، عمود واحد بالتمرير |
| `QuizHomeLandscape` | compact-short | ar-light | source | اختبر معلوماتك · هاتف أفقي ٨٤٤ × ٣٩٠ |
| `QuizQuestionLandscape` | compact-short | ar-light | source | السؤال · هاتف أفقي |
| `QuizAnswerWrongLandscape` | compact-short | ar-light | source | إجابة خاطئة · هاتف أفقي |
| `MyQuranV2QuizLandscape` | compact-short | ar-light | source | مصحفي · هاتف أفقي |
| `QuizHomeRooms` | watch | ar-light | awaiting-approval | اختبر معلوماتك · بطاقة «العب مع الآخرين» تحت المحاولة الحالية (بانتظار الموافقة) |
| `QuizRoomCreate` | watch | ar-light | awaiting-approval | إنشاء غرفة · خيارات المنشئ، وكلها قابلة للتغيير في الغرفة قبل البدء (بانتظار الموافقة) |
| `QuizRoomFind` | watch | ar-light | awaiting-approval | ادخل غرفة · الرمز للخاصة، والعامة في قائمة لا تعرض إلا ما يمكن دخوله (بانتظار الموافقة) |
| `QuizRoomFindEmpty` | compact | ar-light | awaiting-approval | ادخل غرفة · لا توجد غرف عامة الآن (بانتظار الموافقة) |
| `QuizRoomJoinPublic` | watch | ar-light | awaiting-approval | الدخول إلى غرفة عامة · أيقونة فقط، بلا اسم مكتوب (بانتظار الموافقة) |
| `QuizRoomJoin` | watch | ar-light | awaiting-approval | الدخول برمز · بعد الرمز يختار أيقونته، والمحجوزة باهتة، والاسم اختياري (بانتظار الموافقة) |
| `QuizRoomLobby` | watch | ar-light | awaiting-approval | الغرفة عند المنشئ · زر البدء معطّل حتى يجهز الجميع، والضغط على لاعب يُخرجه (بانتظار الموافقة) |
| `QuizRoomLobbyDark` | watch | dark | awaiting-approval | الغرفة · داكن (بانتظار الموافقة) |
| `QuizRoomLobbyEnglish` | watch | en | awaiting-approval | الغرفة · إنجليزي (بانتظار الموافقة) |
| `QuizRoomLobbyReady` | watch | ar-light | awaiting-approval | الغرفة عند المنشئ · الجميع جاهزون، فيعمل زر البدء (بانتظار الموافقة) |
| `QuizRoomLobbyPublic` | watch | ar-light | awaiting-approval | غرفة عامة عند المنشئ · بلا رمز، وبأسماء الأيقونات فقط (بانتظار الموافقة) |
| `QuizRoomRemove` | watch | ar-light | awaiting-approval | إخراج لاعب · تأكيد قبل الإخراج (بانتظار الموافقة) |
| `QuizRoomLobbyMember` | watch | ar-light | awaiting-approval | الغرفة عند اللاعب · فريقان، وزر «أنا جاهز» (بانتظار الموافقة) |
| `QuizRoomLobbyMemberReady` | watch | ar-light | awaiting-approval | الغرفة عند اللاعب · بعد «أنا جاهز»، ويمكنه التراجع (بانتظار الموافقة) |
| `QuizRoomCountdown` | watch | ar-light | awaiting-approval | العد التنازلي · ٣، ٢، ١ في اللحظة نفسها عند الجميع (بانتظار الموافقة) |
| `QuizRoomQuestion` | watch | ar-light | awaiting-approval | سؤال في «ضد الوقت» · الضغطة هي الإجابة، بلا زر تأكيد (بانتظار الموافقة) |
| `QuizRoomQuestionDark` | watch | dark | awaiting-approval | سؤال في الغرفة · داكن (بانتظار الموافقة) |
| `QuizRoomFastest` | watch | ar-light | awaiting-approval | سؤال في «الأسرع» · إجابة خاطئة تُخرجك من هذا السؤال وحده (بانتظار الموافقة) |
| `QuizRoomReveal` | watch | ar-light | awaiting-approval | بعد كل سؤال · الإجابة الصحيحة ومن أصابها، ثم السؤال التالي وحده بعد ٤ ثوانٍ (بانتظار الموافقة) |
| `QuizRoomResults` | watch | ar-light | awaiting-approval | النتيجة عند المنشئ · جولة أخرى بالرمز نفسه، أو إغلاق الغرفة وحذفها (بانتظار الموافقة) |
| `QuizRoomResultsTeams` | watch | ar-light | awaiting-approval | نتيجة الفريقين عند لاعب · نسبة الصحيح، فلا يُظلم فريق أقل عددًا (بانتظار الموافقة) |
| `QuizChallenge` | watch | ar-light | awaiting-approval | تحدَّ صديقك · بعد أن يلعب المتحدي أسئلته، يشارك الرمز ويرى من لعب (بانتظار الموافقة) |
| `QuizRoomClosed` | watch | ar-light | awaiting-approval | انتهت الغرفة · أغلقها المنشئ، أو انتهى وقتها (بانتظار الموافقة) |
| `QuizRoomLobbyExpanded` | expanded | ar-light | awaiting-approval | الغرفة · آيباد، عمود واحد والمشهد بعرض النافذة (بانتظار الموافقة) |
| `QuizRoomQuestionExpanded` | expanded | ar-light | awaiting-approval | سؤال في الغرفة · آيباد، عمود واحد (بانتظار الموافقة) |
| `QuizRoomQuestionLandscape` | compact-short | ar-light | awaiting-approval | سؤال في الغرفة · هاتف أفقي (بانتظار الموافقة) |
| `QuizRoomLobbyLandscape` | compact-short | ar-light | awaiting-approval | الغرفة · هاتف أفقي، والقوس مدمج إلى بطاقة (بانتظار الموافقة) |

## Model rule
Read this file only. Open `frames/quiz/<id>.html` only for visual/HTML review of one frame.
