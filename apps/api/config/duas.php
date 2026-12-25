<?php

declare(strict_types=1);

/*
|--------------------------------------------------------------------------
| Duas ingestion (ADR 0044-duas)
|--------------------------------------------------------------------------
|
| Prophetic duas use a separate HadeethEnc snapshot pin from Azkar (decision 5). Quranic spans are reviewed in
| config/duas_quran_map.php. Collection book rows stay empty until decision 18 is wired into the import.
*/

return [

    'hadeethenc' => [
        'api_base' => 'https://hadeethenc.com/api/v1',
        'site_url' => 'https://hadeethenc.com/ar/browse/hadith/',
        'language' => 'ar',
        // Decision 5: textual dua categories only (103 distinct hadiths in the pinned snapshot).
        'category_ids' => [301, 302, 303, 305, 306, 307, 308, 313],
        // ADR 0090 (15 Nov 2026) hid categories 301, 302, 303, 305, 306 and 308 because they repeat azkar already in Hisn
        // al-Muslim. ADR 0092 decision 4 (15 Nov 2026) shows them again: the list is empty. Group ids are still assigned
        // for every category in the snapshot, so the ids of the groups stay stable.
        'hidden_category_ids' => [],
        // ADR 0090: hadiths left out of Duas, keyed by HadeethEnc id; the value is the reason.
        'excluded_hadith_ids' => [
            3598 => 'duplicate_of:3056',
            3596 => 'duplicate_of:3057',
            66012 => 'duplicate_of:5883',
        ],
        // ADR 0092 decision 4 and open point 1: a reviewed list of HadeethEnc id => Hisn entry_key, for hadiths that repeat
        // a Hisn al-Muslim entry. Such a hadith is left out of Duas like an excluded one. Taybah does not match the texts;
        // the developer fills this list by review. It starts empty.
        'duplicate_of_hisn' => [],
        'per_page' => 100,
        'gap_ms' => 300,
        'retry_delay_ms' => 1000,
        // Set by `php artisan duas:snapshot hadeethenc` after the first successful run.
        'snapshot_date' => '2026-12-01', // re-pinned by the developer 1 Dec 2026 (ADR 0105): HadeethEnc data changed after 2026-11-03
        'snapshot_sha256' => '5002b827438f47b2bc2397fd33c5cdec7a4dfef7fe605506098dc7c25421d0fd',
    ],

    // Decision 18: five books of supplication (slug => book number). Filled by the import from this list.
    // The developer asked for them as Duas categories on 15 Nov 2026 (ADR 0091). Navigation only: the hadiths are read
    // from the Phase 7 hadith packs on the device; nothing is copied into the Duas pack.
    'masnun' => [
        'repo' => 'islamicapi/masnun-dua',
        'commit' => '5b615c53c271f348432cc8913b81f7a220aea114',
        'base_url' => 'https://raw.githubusercontent.com',
        'dua_count' => 1001,
        'storage_root' => storage_path('app/private/sources/duas/masnun'), // on the Railway volume, like the HadeethEnc snapshot
        'manifest_sha256' => 'badb33e8d604898984d33637d84da23bf80ad13521847b0f59551bb0d1a3a726', // pinned 1 Dec 2026 (developer OK)
        'gap_ms' => 150,
        'tries' => 3,
        'retry_delay_ms' => 1000,
        'timeout_seconds' => 30,
    ],

    'sunnah_hisn' => [
        'output' => base_path('database/data/duas-v2/sunnah-hisn.json'),
        'sha256' => '2fcf1f27bb63d096307adb4a520bb215707f5035506b442338b981e1a3598726', // pinned 1 Dec 2026 (developer OK)
    ],

    // Reviewed hadith excerpts for Duas (ADR 0154), pinned 25 Dec 2026.
    'hadith_duas' => [
        'output' => base_path('database/data/duas-v2/hadith.json'),
        'sha256' => '7d53ae956573d243c5a7f3c654a6d48b02459521cd74b19529f703c71f55edf4',
    ],

    // English for the hisn whole items, from the same dump (ADR 0105). Not pinned yet: the importer warns when it is missing.
    'sunnah_hisn_en' => [
        'output' => base_path('database/data/duas-v2/sunnah-hisn-en.json'),
        'sha256' => '0a37acb87e4c7f20fb283d9727cac9b033b293f61e1eadefa001764f1f26ed1d', // pinned 1 Dec 2026
    ],

    'allow_list' => [
        'path' => base_path('database/data/duas-v2/allow-list.json'),
        // SHA-256 of the committed file (ADR 0105). Re-pinned by the developer 25 Dec 2026 (ADR 0154). Production fails on a mismatch.
        'sha256' => '2bfac1de8d969eab75b5c01ecaa162e8fc94408b10fe57f23331e5ab67c872f4',
        // On since the developer pinned the file (1 Dec 2026): the importer reads only the allow-list.
        'enabled' => true,
    ],

    'collection_books' => [
        'bukhari' => 80,
        'muslim' => 48,
        'tirmidhi' => 48,
        'ibnmajah' => 34,
        'nasai' => 50,
    ],

    // Closed grade rule for Masnun references (ADR 0105, decision 3, approved by the developer 1 Dec 2026). A sentence
    // that matches is removed from the display text; inline tails stay as received.
    'reference' => [
        // Widened 1 Dec 2026 within the developer's decision (remove grades, keep book titles): any grade form + any bracketed grader.
        'grade_pattern' => '/^(\[[\d٠-٩]+\]\s*)?(?:(?:صحيح|حسن|ضعيف|موقوف)(?:\s+(?:صحيح|حسن|لغيره|موقوف|مقطوع|الإسناد))*|(?:سنده|إسناده)\s+(?:صحيح|حسن|ضعيف))\s*(?:\([^()]{2,40}\)|(?:من قبل\s+)?[^\d٠-٩:()،.]{2,30})?\s*\.?$/u',
    ],

    // Stable group ids per origin, so ids never collide with HadeethEnc group ids (the builder numbers them from 1).
    // Hisn chapters whose Azkar topic row cannot be used in Duas (developer, 1 Dec 2026). Chapter => topic ids; each dua of
    // the chapter is linked to every listed topic (27: morning-and-evening adhkar under both «الصباح» and «المساء»).
    'hisn_topic_overrides' => [
        27 => ['morning-topic', 'evening-topic'],
    ],

    // Single duas that take topics by key, winning over the chapter and sub-category maps (developer, 25 Dec 2026, ADR 0154).
    'dua_topic_overrides' => [
        'sunnah-hisn:74' => ['istikhara', 'prayer'],
        'masnun:283' => ['istikhara', 'prayer'],
        'hadith:ibnmajah:1385' => ['hajah', 'prayer'],
    ],

    // IslamicAPI (masnun) duas under the home topics (developer, 1 Dec 2026: «fold islamicapi duas into the topics»).
    // Masnun sub-category id => topic ids, drafted by the orchestrator from each sub-category title; ids only.
    'masnun_topic_map' => [
        1 => ['dhikr'],
        2 => ['comprehensive'],
        3 => ['hereafter'],
        4 => ['steadfastness'],
        5 => ['good-ending'],
        6 => ['comprehensive'],
        7 => ['protection'],
        8 => ['dhikr'],
        9 => ['virtue-of-dua'],
        10 => ['virtue-of-dua'],
        12 => ['morning-topic', 'evening-topic'],
        13 => ['dhikr'],
        14 => ['sleep-topic'],
        15 => ['waking-topic'],
        16 => ['clothing'],
        17 => ['home'],
        18 => ['home'],
        19 => ['purification'],
        20 => ['prayer'],
        21 => ['prayer'],
        23 => ['prayer'],
        25 => ['purification'],
        26 => ['masjid'],
        27 => ['masjid'],
        28 => ['masjid'],
        29 => ['masjid'],
        30 => ['masjid'],
        31 => ['prayer'],
        33 => ['prayer'],
        34 => ['prayer'],
        35 => ['prayer'],
        36 => ['prayer'],
        37 => ['prayer'],
        38 => ['prayer'],
        39 => ['prayer'],
        40 => ['prayer'],
        41 => ['prayer'],
        43 => ['prayer'],
        44 => ['prayer'],
        45 => ['prayer'],
        48 => ['night-prayer'],
        49 => ['night-prayer'],
        50 => ['night-prayer'],
        51 => ['night-prayer'],
        53 => ['prayer'],
        54 => ['funerals'],
        56 => ['funerals'],
        57 => ['funerals'],
        58 => ['funerals'],
        59 => ['fasting'],
        60 => ['travel'],
        61 => ['hajj'],
        62 => ['eid'],
        64 => ['children'],
        65 => ['protection'],
        67 => ['protection'],
        69 => ['forgiveness'],
        70 => ['forgiveness'],
        73 => ['marriage'],
        74 => ['marriage'],
        75 => ['children'],
        76 => ['children'],
        77 => ['debt'],
        78 => ['distress'],
        80 => ['fear'],
        81 => ['fear'],
        82 => ['nasr'],
        84 => ['comprehensive'],
        86 => ['sneezing'],
        90 => ['greeting'],
        91 => ['manners'],
        97 => ['food'],
        100 => ['weather'],
        101 => ['illness'],
        103 => ['protection'],
        110 => ['virtue-of-dua'],
        112 => ['comprehensive'],
        113 => ['comprehensive'],
        114 => ['comprehensive'],
        115 => ['comprehensive'],
        116 => ['dhikr'],
        117 => ['eid'],
    ],

    'group_id_base' => [
        'masnun_category' => 1000,
        'masnun_sub_category' => 2000,
        'sunnah_hisn' => 3000,
    ],
];
