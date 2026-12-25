<?php

declare(strict_types=1);

/*
|--------------------------------------------------------------------------
| Quiz «اختبر معلوماتك» (ADR 0140, plan docs/plans/quiz.md)
|--------------------------------------------------------------------------
|
| Every value here is a reviewed pin. The first bank is the rn0x/IslamicQuizAPI copy of Dorar's «المعلمة»
| bank, pinned to one full commit and to the SHA-256 of its database.json. The file is never committed (the repository
| is public); it is downloaded into the source cache and verified before use. The importer picks the questions by code
| (App\Domains\Quiz\Services\QuestionPicker), so no list of keys lives in the repository.
|
| The picker's total is the sum of `total` below (1,000 in production). Tests shrink the totals, never the rules.
*/

return [

    'source_code' => 'dorar-maalama',

    'source_key' => 'maalama',

    // Bumped when the picker, the verse linker or the row shape changes, so the next import rewrites the rows.
    'parser_version' => 1,

    // The full 40-character commit SHA of the copy, and the file inside it.
    'commit' => '79444fec75af518e4d531b6b9ebd371d8057b776',

    'url' => 'https://raw.githubusercontent.com/rn0x/IslamicQuizAPI/79444fec75af518e4d531b6b9ebd371d8057b776/database/database.json',

    // SHA-256 of database/database.json at the commit above (checked on every read).
    'sha256' => '3e0318c8ae9fcb53dcdb841325457a97ebe6dd72a87fc7fe63df0ce4d3ddd335',

    // Relative to the source cache root (storage/app/private/sources): quiz/<commit>/database.json.
    'cache_dir' => 'quiz',

    'bank_file' => 'database.json',

    'download' => [
        'timeout_seconds' => 120,
        'tries' => 3,
        'max_bytes' => 20 * 1024 * 1024,
    ],

    /*
    | The category map, in the order the ids are assigned (1 to 10). `bank` and `sections` select the bank rows: with
    | sections null the row's bank must equal `bank`; otherwise the row's topic slug must be one of `sections`.
    */
    'categories' => [
        ['slug' => 'tafsir', 'name_ar' => 'التفسير', 'total' => 250, 'bank' => 'tafseer', 'sections' => null],
        ['slug' => 'hadith', 'name_ar' => 'الحديث', 'total' => 130, 'bank' => null, 'sections' => ['hadith01', 'hadith02', 'hadith03', 'hadith04', 'hadith05', 'hadith06', 'hadith07']],
        ['slug' => 'iman', 'name_ar' => 'أركان الإيمان', 'total' => 110, 'bank' => null, 'sections' => ['eman', 'e-mlaeka', 'e-book', 'e-anbya', 'akhir', 'e-kader']],
        ['slug' => 'tawhid', 'name_ar' => 'التوحيد والسنة', 'total' => 90, 'bank' => null, 'sections' => ['t-rab', 't-olhia', 't-name', 'shirk', 'e-nawagid', 'sonah', 'bida']],
        ['slug' => 'purity-prayer', 'name_ar' => 'الطهارة والصلاة', 'total' => 70, 'bank' => null, 'sections' => ['tahara', 'salah']],
        ['slug' => 'zakat-fasting-hajj', 'name_ar' => 'الزكاة والصيام والحج', 'total' => 100, 'bank' => null, 'sections' => ['zakah', 'siam', 'hajj']],
        ['slug' => 'family', 'name_ar' => 'فقه الأسرة', 'total' => 50, 'bank' => null, 'sections' => ['figh-nikah', 'figh-talag', 'figh-iela', 'ridaa', 'idah']],
        ['slug' => 'dealings', 'name_ar' => 'المعاملات والآداب', 'total' => 50, 'bank' => null, 'sections' => ['figh-zina', 'figh-atema', 'figh-said', 'e-nozor', 'wagf', 'wasaya', 'hibat']],
        ['slug' => 'seerah', 'name_ar' => 'السيرة والخلفاء الراشدون', 'total' => 70, 'bank' => null, 'sections' => ['sirah', 'kholfa']],
        ['slug' => 'history', 'name_ar' => 'التاريخ الإسلامي', 'total' => 80, 'bank' => null, 'sections' => ['amwi', 'abasi', 'mamalik', 'osmany', 'moasir']],
    ],

    // The Quran text the verse linker reads (Tanzil format). Null = the Tanzil file the API keeps (TanzilReader); tests point it at a small file.
    'verses_file' => null,

    // Percent of a category's total per difficulty: 1 easy, 2 medium, 3 hard.
    'level_shares' => [1 => 40, 2 => 40, 3 => 20],

    /*
    | The second bank, «تحدي الإيمان» (ADR 0155): one commit of ramyelshabory/islamic-quiz-game, pinned by SHA-256 and never
    | committed here. Every question is taken except the ids in `excluded_file` and exact repeats. `banks` are the file's own
    | categories. A slug Dorar has too joins that category in the app and the rooms (so its name is the same); `sort_order`
    | places the new ones after Dorar's ten.
    */
    'iman' => [
        'source_code' => 'tahaddi-iman',
        'source_key' => 'tahaddi-iman',
        'parser_version' => 1,
        'commit' => '9ab3cfc1deba3a44fc3cc36e7e604f3b03a66a58',
        'url' => 'https://raw.githubusercontent.com/ramyelshabory/islamic-quiz-game/9ab3cfc1deba3a44fc3cc36e7e604f3b03a66a58/questions.json',
        'sha256' => '247fad1c92bee13b468b80c516496c8801ae6200048eb8af8f01fab519aaf329',
        'bank_file' => 'questions.json',
        'excluded_file' => database_path('data/quiz/iman-excluded.json'),
        'levels' => ['basic' => 1, 'intermediate' => 2, 'advanced' => 3, 'hard' => 3],
        'categories' => [
            ['slug' => 'hadith', 'name_ar' => 'الحديث', 'sort_order' => 2, 'banks' => ['hadith']],
            ['slug' => 'iman', 'name_ar' => 'أركان الإيمان', 'sort_order' => 3, 'banks' => ['aqeedah']],
            ['slug' => 'family', 'name_ar' => 'فقه الأسرة', 'sort_order' => 7, 'banks' => ['usra']],
            ['slug' => 'dealings', 'name_ar' => 'المعاملات والآداب', 'sort_order' => 8, 'banks' => ['muamalat']],
            ['slug' => 'seerah', 'name_ar' => 'السيرة والخلفاء الراشدون', 'sort_order' => 9, 'banks' => ['seerah']],
            ['slug' => 'history', 'name_ar' => 'التاريخ الإسلامي', 'sort_order' => 10, 'banks' => ['history']],
            ['slug' => 'quran', 'name_ar' => 'القرآن وعلومه', 'sort_order' => 11, 'banks' => ['quran']],
            ['slug' => 'prophets', 'name_ar' => 'قصص الأنبياء', 'sort_order' => 12, 'banks' => ['prophets']],
            ['slug' => 'worship', 'name_ar' => 'فقه العبادات', 'sort_order' => 13, 'banks' => ['fiqh']],
            ['slug' => 'figures', 'name_ar' => 'أعلام المسلمين', 'sort_order' => 14, 'banks' => ['aalam']],
            ['slug' => 'manners', 'name_ar' => 'الآداب والأخلاق', 'sort_order' => 15, 'banks' => ['adab', 'akhlaq']],
        ],
    ],

];
