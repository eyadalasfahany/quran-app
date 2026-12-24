<?php

declare(strict_types=1);

/**
 * Tafsirs that Quran Foundation does not have, imported from committed files (ADR 0144). Each file is QUL's text byte for
 * byte, one JSON object per ayah and line (database/data/tafsirs/SOURCE.md), and is checked against its SHA-256.
 *
 * `removed_pattern` takes out marks that are not the author's words (printed page numbers); null removes nothing.
 * `misplaced` lists ayahs whose text in the source belongs to another ayah of the book; they are stored without a passage.
 */
return [
    'source_code' => 'qul',

    /** Raise it when the same files must be imported again (a change in how the rows are made). */
    'importer_version' => 1,

    'books' => [
        // Starts with «qul-»: the app reads the credit from this prefix (ADR 0144 §5).
        'qul-498' => [
            'path' => database_path('data/tafsirs/biqai-nazm-al-durar.jsonl.gz'),
            'sha256' => '3008e43f7aff12bca07949fe12ebc81a2f3399612f25b8873242428e5d6a621f',
            'name' => 'Nazm al-Durar (al-Biqa\'i)',
            'name_ar' => 'نظم الدرر للبقاعي',
            'author_name' => 'Burhan al-Din al-Biqa\'i',
            'removed_pattern' => '/\(p-[٠-٩]+\)/u',
            'misplaced' => [],
        ],
        'qul-491' => [
            'path' => database_path('data/tafsirs/ibn-juzayy-al-tashil.jsonl.gz'),
            'sha256' => 'c71794519c57e997525956bd143fe06b1485a7f6844f7ddb000a3bf8385f9f8e',
            'name' => 'Al-Tashil (Ibn Juzayy)',
            'name_ar' => 'التسهيل لابن جزي',
            'author_name' => 'Ibn Juzayy al-Kalbi',
            'removed_pattern' => null,
            // The passage of 64:11 again; the book has it once, and nothing on 64:18.
            'misplaced' => ['64:18'],
        ],
    ],
];
