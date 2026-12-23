import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const chapters = sqliteTable('chapters', {
  id: integer('id').primaryKey(),
  nameArabic: text('name_arabic').notNull(),
  nameSimple: text('name_simple').notNull(),
  nameEn: text('name_en').notNull(),
  revelationPlace: text('revelation_place', { enum: ['makkah', 'madinah'] }).notNull(),
  revelationOrder: integer('revelation_order').notNull(),
  versesCount: integer('verses_count').notNull(),
  bismillahPre: integer('bismillah_pre').notNull(),
  bismillahText: text('bismillah_text'),
  bismillahImlaei: text('bismillah_imlaei'),
  pageStart: integer('page_start').notNull(),
  pageEnd: integer('page_end').notNull(),
});

export const words = sqliteTable(
  'words',
  {
    verseId: integer('verse_id').notNull(),
    position: integer('position').notNull(),
    charType: text('char_type', { enum: ['word', 'end'] }).notNull(),
    textUthmani: text('text_uthmani').notNull(),
    textImlaei: text('text_imlaei').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.verseId, table.position] }),
    index('words_verse_id_idx').on(table.verseId),
  ],
);

export const verses = sqliteTable(
  'verses',
  {
    id: integer('id').primaryKey(),
    verseKey: text('verse_key').notNull().unique(),
    chapterId: integer('chapter_id').notNull(),
    verseNumber: integer('verse_number').notNull(),
    juz: integer('juz').notNull(),
    hizb: integer('hizb').notNull(),
    rubElHizb: integer('rub_el_hizb').notNull(),
    page: integer('page').notNull(),
    sajdah: text('sajdah', { enum: ['none', 'recommended', 'obligatory'] }).notNull(),
    textUthmani: text('text_uthmani').notNull(),
    textUthmaniTajweed: text('text_uthmani_tajweed'),
    textIndopak: text('text_indopak'),
    textImlaei: text('text_imlaei'),
    textSearch: text('text_search').notNull(),
  },
  (table) => [
    index('verses_page_idx').on(table.page),
    index('verses_chapter_verse_idx').on(table.chapterId, table.verseNumber),
  ],
);

export const installedResources = sqliteTable('installed_resources', {
  resourceId: integer('resource_id').primaryKey(),
  group: text('group').notNull(),
  version: integer('version').notNull(),
  sha256: text('sha256').notNull(),
  lastCheckedAt: integer('last_checked_at').notNull(),
  changeCursor: text('change_cursor'),
  name: text('name'),
  nameAr: text('name_ar'),
  authorName: text('author_name'),
  languageCode: text('language_code'),
  direction: text('direction', { enum: ['rtl', 'ltr'] }),
  authorAr: text('author_ar'),
});

export const catalogResources = sqliteTable('catalog_resources', {
  resourceId: integer('resource_id').primaryKey(),
  group: text('group').notNull(),
  name: text('name'),
  nameAr: text('name_ar'),
  authorName: text('author_name'),
  languageCode: text('language_code'),
  direction: text('direction', { enum: ['rtl', 'ltr'] }),
  version: integer('version').notNull(),
  packSizeBytes: integer('pack_size_bytes').notNull(),
  authorAr: text('author_ar'),
  isDefault: integer('is_default').notNull().default(0),
  style: text('style'),
  sourceKey: text('source_key'),
  riwayahKey: text('riwayah_key'),
});

export const tafsirEntries = sqliteTable(
  'tafsir_entries',
  {
    resourceId: integer('resource_id').notNull(),
    groupTafsirId: integer('group_tafsir_id').notNull(),
    firstVerseId: integer('first_verse_id').notNull(),
    lastVerseId: integer('last_verse_id').notNull(),
    html: text('html').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.groupTafsirId] }),
    index('tafsir_entries_resource_first_verse_idx').on(table.resourceId, table.firstVerseId),
  ],
);

export const mushafs = sqliteTable('mushafs', {
  id: integer('id').primaryKey(),
  resourceId: integer('resource_id').notNull(),
  name: text('name').notNull(),
  pagesCount: integer('pages_count').notNull(),
  linesPerPage: integer('lines_per_page').notNull(),
  defaultFontName: text('default_font_name'),
});

export const mushafPages = sqliteTable(
  'mushaf_pages',
  {
    mushafId: integer('mushaf_id').notNull(),
    pageNumber: integer('page_number').notNull(),
    firstVerseId: integer('first_verse_id').notNull(),
    lastVerseId: integer('last_verse_id').notNull(),
    firstWordId: integer('first_word_id').notNull(),
    lastWordId: integer('last_word_id').notNull(),
    verseMapping: text('verse_mapping').notNull(),
  },
  (table) => [primaryKey({ columns: [table.mushafId, table.pageNumber] })],
);

export const wordLayouts = sqliteTable(
  'word_layouts',
  {
    mushafId: integer('mushaf_id').notNull(),
    wordId: integer('word_id').notNull(),
    verseId: integer('verse_id').notNull(),
    positionInVerse: integer('position_in_verse').notNull(),
    charType: text('char_type').notNull(),
    glyph: text('glyph').notNull(),
    page: integer('page').notNull(),
    line: integer('line').notNull(),
    positionInLine: integer('position_in_line').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.mushafId, table.wordId] }),
    index('word_layouts_mushaf_page_line_idx').on(table.mushafId, table.page, table.line),
  ],
);

export const recitations = sqliteTable('recitations', {
  id: integer('id').primaryKey(),
  resourceId: integer('resource_id').notNull(),
  reciterName: text('reciter_name'),
  reciterNameAr: text('reciter_name_ar'),
  style: text('style'),
  qirat: text('qirat'),
  hasWordSegments: integer('has_word_segments').notNull(),
  // The riwayah of a non-Hafs recitation (step 13). Null for Hafs and for packs built before step 13.
  riwayahKey: text('riwayah_key'),
});

export const chapterAudioFiles = sqliteTable('chapter_audio_files', {
  id: integer('id').primaryKey(),
  recitationId: integer('recitation_id').notNull(),
  chapterId: integer('chapter_id').notNull(),
  audioUrl: text('audio_url').notNull(),
  sizeBytes: integer('size_bytes'),
  durationMs: integer('duration_ms').notNull(),
  format: text('format').notNull(),
  // The recorded ayah range of a partial surah (ADR 0077 amendment). Null is the whole surah.
  firstAyah: integer('first_ayah'),
  lastAyah: integer('last_ayah'),
});

export const recitationTimings = sqliteTable(
  'recitation_timings',
  {
    audioFileId: integer('audio_file_id').notNull(),
    verseId: integer('verse_id').notNull(),
    startMs: integer('start_ms').notNull(),
    endMs: integer('end_ms').notNull(),
    segments: text('segments'),
  },
  (table) => [primaryKey({ columns: [table.audioFileId, table.verseId] })],
);

// A non-Hafs recitation's timings, keyed by ayah number (0 is the unnumbered basmala). Step 14.
export const riwayahTimings = sqliteTable(
  'riwayah_timings',
  {
    audioFileId: integer('audio_file_id').notNull(),
    ayah: integer('ayah').notNull(),
    startMs: integer('start_ms').notNull(),
    endMs: integer('end_ms').notNull(),
    segments: text('segments'),
  },
  (table) => [primaryKey({ columns: [table.audioFileId, table.ayah] })],
);

// Azkar (ADR 0031 §9). Canonical content, delivered as the `azkar` pack group. Column order and keys match
// the API's canonical tables and the pack. Allowed values are enforced by the TS enums below, not by SQL checks.
export const azkarEntryTypes = ['invocation', 'instruction', 'narration'] as const;
// Where a Hisn dua shows (ADR 0091). Null means Azkar. Added in migration 0017; older packs lack the column.
export const azkarEntryHomes = ['duas'] as const;
export const azkarItemKinds = ['recitation', 'instruction', 'narration'] as const;
export const azkarSegmentKinds = ['text', 'quran'] as const;
export const azkarReviewStatuses = ['sourced', 'reviewed'] as const;
export const azkarTimingTypes = ['time_period', 'prayer_based', 'event_based', 'anytime'] as const;
export const azkarTimingPrayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export const azkarCategoryKinds = ['session', 'browse'] as const;
export const azkarProgressPeriods = ['daily', 'nightly', 'per_prayer', 'session'] as const;
export const azkarNoteKinds = ['explanation', 'context', 'virtue', 'reference', 'grade'] as const;
export const azkarOccasions = [
  'morning',
  'evening',
  'after_prayer',
  'before_sleep',
  'after_waking',
  'entering_home',
  'leaving_home',
  'entering_mosque',
  'leaving_mosque',
  'travel',
  'general',
] as const;

export const azkarChapters = sqliteTable(
  'azkar_chapters',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    sourceChapterId: text('source_chapter_id').notNull(),
    number: integer('number').notNull(),
    titleAr: text('title_ar'),
    titleEn: text('title_en'),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const azkarEntries = sqliteTable(
  'azkar_entries',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    entryKey: text('entry_key').notNull().unique(),
    chapterId: integer('chapter_id').notNull(),
    position: integer('position').notNull(),
    sourceReference: text('source_reference').notNull(),
    entryType: text('entry_type', { enum: azkarEntryTypes }).notNull(),
    occasion: text('occasion', { enum: azkarOccasions }),
    timingType: text('timing_type', { enum: azkarTimingTypes }),
    timingPrayer: text('timing_prayer', { enum: azkarTimingPrayers }),
    timingPolicyId: text('timing_policy_id'),
    reviewStatus: text('review_status', { enum: azkarReviewStatuses }).notNull(),
    sourceVersion: text('source_version').notNull(),
    importedAt: integer('imported_at').notNull(),
    home: text('home', { enum: azkarEntryHomes }),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('azkar_entries_resource_chapter_position_idx').on(table.resourceId, table.chapterId, table.position),
  ],
);

export const azkarItems = sqliteTable(
  'azkar_items',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    entryId: integer('entry_id').notNull(),
    itemKey: text('item_key').notNull().unique(),
    variationKey: text('variation_key').notNull(),
    position: integer('position').notNull(),
    kind: text('kind', { enum: azkarItemKinds }).notNull(),
    requiredCount: integer('required_count'),
    speaker: text('speaker'),
    sourceDuaId: text('source_dua_id'),
    textEn: text('text_en'),
    transliteration: text('transliteration'),
    sourceTextSha256: text('source_text_sha256'),
    // A run of steps the source says to repeat as a group (OpenDua `repeat` step); null outside one (phase-6 step 3).
    repeatGroup: integer('repeat_group'),
    repeatTimes: integer('repeat_times'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('azkar_items_resource_entry_variation_position_idx').on(
      table.resourceId,
      table.entryId,
      table.variationKey,
      table.position,
    ),
  ],
);

export const azkarSegments = sqliteTable(
  'azkar_segments',
  {
    resourceId: integer('resource_id').notNull(),
    itemId: integer('item_id').notNull(),
    position: integer('position').notNull(),
    kind: text('kind', { enum: azkarSegmentKinds }).notNull(),
    textAr: text('text_ar'),
    quranSurah: integer('quran_surah'),
    quranVerseFrom: integer('quran_verse_from'),
    quranVerseTo: integer('quran_verse_to'),
    textSearch: text('text_search'),
    // ADR 0093: word positions of a partial-verse quran segment (null = whole verses). Added by 0019, so after text_search.
    wordFrom: integer('word_from'),
    wordTo: integer('word_to'),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.itemId, table.position] })],
);

export const azkarCategories = sqliteTable(
  'azkar_categories',
  {
    resourceId: integer('resource_id').notNull(),
    id: text('id').notNull(),
    kind: text('kind', { enum: azkarCategoryKinds }).notNull(),
    position: integer('position').notNull(),
    occasion: text('occasion', { enum: azkarOccasions }),
    progressPeriod: text('progress_period', { enum: azkarProgressPeriods }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const azkarEntryCategories = sqliteTable(
  'azkar_entry_categories',
  {
    resourceId: integer('resource_id').notNull(),
    categoryId: text('category_id').notNull(),
    entryId: integer('entry_id').notNull(),
    variationKey: text('variation_key').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.categoryId, table.entryId, table.variationKey] }),
  ],
);

export const azkarNotes = sqliteTable(
  'azkar_notes',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    entryId: integer('entry_id').notNull(),
    itemId: integer('item_id'),
    kind: text('kind', { enum: azkarNoteKinds }).notNull(),
    textAr: text('text_ar'),
    textEn: text('text_en'),
    grader: text('grader'),
    sourceType: text('source_type').notNull(),
    sourceName: text('source_name').notNull(),
    sourceReference: text('source_reference'),
    sourceUrl: text('source_url'),
    reviewStatus: text('review_status', { enum: azkarReviewStatuses }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('azkar_notes_resource_entry_idx').on(table.resourceId, table.entryId),
  ],
);

export const azkarRecordings = sqliteTable(
  'azkar_recordings',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    recordingKey: text('recording_key').notNull().unique(),
    itemId: integer('item_id').notNull(),
    reciterName: text('reciter_name').notNull(),
    reciterNameAr: text('reciter_name_ar'),
    source: text('source').notNull(),
    remoteUrl: text('remote_url').notNull(),
    durationMs: integer('duration_ms').notNull(),
    sizeBytes: integer('size_bytes'),
    streamAllowed: integer('stream_allowed').notNull(),
    downloadAllowed: integer('download_allowed').notNull(),
    redistributionAllowed: integer('redistribution_allowed').notNull(),
    attributionAr: text('attribution_ar'),
    attributionEn: text('attribution_en'),
    licence: text('licence').notNull(),
    licenceUrl: text('licence_url'),
    rightsVerifiedAt: integer('rights_verified_at'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('azkar_recordings_resource_item_idx').on(table.resourceId, table.itemId),
  ],
);

export const duaItems = sqliteTable(
  'dua_items',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    duaKey: text('dua_key').notNull().unique(),
    kind: text('kind').notNull(),
    groupId: integer('group_id'),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('dua_items_kind_position_idx').on(table.resourceId, table.kind, table.position),
    index('dua_items_group_position_idx').on(table.resourceId, table.groupId, table.position),
  ],
);

export const duaQuranSpans = sqliteTable(
  'dua_quran_spans',
  {
    resourceId: integer('resource_id').notNull(),
    itemId: integer('item_id').notNull(),
    surah: integer('surah').notNull(),
    verseFrom: integer('verse_from').notNull(),
    verseTo: integer('verse_to'),
    // ADR 0105: word positions of a partial-verse span (null = whole verses).
    wordFrom: integer('word_from'),
    wordTo: integer('word_to'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.itemId] }),
    index('dua_quran_spans_surah_idx').on(table.resourceId, table.surah, table.verseFrom),
  ],
);

export const duaHadith = sqliteTable(
  'dua_hadith',
  {
    resourceId: integer('resource_id').notNull(),
    itemId: integer('item_id').notNull(),
    hadeethId: integer('hadeeth_id').notNull(),
    title: text('title').notNull(),
    hadeeth: text('hadeeth').notNull(),
    attribution: text('attribution').notNull(),
    grade: text('grade'),
    explanation: text('explanation'),
    reference: text('reference'),
    hints: text('hints'),
    textSearch: text('text_search').notNull(),
    sourceUrl: text('source_url').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.itemId] }),
    index('dua_hadith_hadeeth_idx').on(table.resourceId, table.hadeethId),
  ],
);

export const duaGroups = sqliteTable(
  'dua_groups',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    sourceCategoryId: integer('source_category_id').notNull(),
    title: text('title').notNull(),
    position: integer('position').notNull(),
    // ADR 0105: null origin = HadeethEnc category; parentId links a Masnun sub-category to its category.
    origin: text('origin'),
    parentId: integer('parent_id'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('dua_groups_position_idx').on(table.resourceId, table.position),
  ],
);

export const duaLinks = sqliteTable(
  'dua_links',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    itemId: integer('item_id').notNull(),
    hadeethId: integer('hadeeth_id').notNull(),
    entryKey: text('entry_key').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('dua_links_item_idx').on(table.resourceId, table.itemId),
  ],
);

export const duaCollectionRefs = sqliteTable(
  'dua_collection_refs',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    itemId: integer('item_id').notNull(),
    collectionSlug: text('collection_slug').notNull(),
    hadithNumber: text('hadith_number').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('dua_collection_refs_item_idx').on(table.resourceId, table.itemId),
  ],
);

export const duaCollectionBooks = sqliteTable(
  'dua_collection_books',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    collectionSlug: text('collection_slug').notNull(),
    bookNumber: text('book_number').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('dua_collection_books_position_idx').on(table.resourceId, table.position),
  ],
);

/** ADR 0092 decision 10 (step 2b): reviewed Duas topic links, one row per Quranic dua or hadith dua-book chapter. */
export const duaTopicLinks = sqliteTable(
  'dua_topic_links',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    topicId: text('topic_id').notNull(),
    targetKind: text('target_kind').notNull(),
    targetKey: text('target_key').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('dua_topic_links_target_idx').on(table.resourceId, table.targetKind, table.targetKey),
    index('dua_topic_links_topic_idx').on(table.resourceId, table.topicId, table.position),
  ],
);

/** ADR 0105 (step 6): a dua text taken from a source. text_ar is the display text. */
export const duaSourcedTexts = sqliteTable(
  'dua_sourced_texts',
  {
    resourceId: integer('resource_id').notNull(),
    itemId: integer('item_id').notNull(),
    origin: text('origin').notNull(),
    textAr: text('text_ar').notNull(),
    instructionAr: text('instruction_ar'),
    textEn: text('text_en'),
    reference: text('reference'),
    textSearch: text('text_search').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.itemId] }),
    index('dua_sourced_texts_origin_idx').on(table.resourceId, table.origin),
  ],
);

/** ADR 0105 (step 6): an old favourite key that points at its new dua_key. */
export const duaKeyAliases = sqliteTable(
  'dua_key_aliases',
  {
    resourceId: integer('resource_id').notNull(),
    oldKey: text('old_key').notNull(),
    newKey: text('new_key').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.oldKey] }),
    index('dua_key_aliases_new_key_idx').on(table.resourceId, table.newKey),
  ],
);

/** ADR 0105 addendum: ordered segments of a sourced dua (text, or a Quran quote with its word range). */
export const duaSourcedSegments = sqliteTable(
  'dua_sourced_segments',
  {
    resourceId: integer('resource_id').notNull(),
    itemId: integer('item_id').notNull(),
    position: integer('position').notNull(),
    kind: text('kind').notNull(),
    textAr: text('text_ar'),
    quranSurah: integer('quran_surah'),
    quranVerseFrom: integer('quran_verse_from'),
    quranVerseTo: integer('quran_verse_to'),
    wordFrom: integer('word_from'),
    wordTo: integer('word_to'),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.itemId, table.position] })],
);

export const namesLists = sqliteTable(
  'names_lists',
  {
    resourceId: integer('resource_id').notNull(),
    listSlug: text('list_slug').notNull(),
    titleAr: text('title_ar').notNull(),
    sourceLabelAr: text('source_label_ar').notNull(),
    attributionAr: text('attribution_ar'),
    attributionEn: text('attribution_en'),
    editionReference: text('edition_reference'),
    sourceVersion: text('source_version').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.listSlug] })],
);

export const names = sqliteTable(
  'names',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    nameSlug: text('name_slug').notNull().unique(),
    position: integer('position').notNull(),
    nameAr: text('name_ar').notNull(),
    textSearch: text('text_search').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('names_resource_position_idx').on(table.resourceId, table.position),
  ],
);

export const namesVerses = sqliteTable(
  'names_verses',
  {
    resourceId: integer('resource_id').notNull(),
    nameSlug: text('name_slug').notNull(),
    verseKey: text('verse_key').notNull(),
    reviewStatus: text('review_status').notNull(),
    evidence: text('evidence'),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.nameSlug, table.verseKey] })],
);

export const namesNotes = sqliteTable(
  'names_notes',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    nameSlug: text('name_slug').notNull(),
    kind: text('kind').notNull(),
    textAr: text('text_ar'),
    sourceType: text('source_type').notNull(),
    sourceName: text('source_name').notNull(),
    sourceReference: text('source_reference'),
    sourceUrl: text('source_url'),
    reviewStatus: text('review_status').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('names_notes_name_idx').on(table.resourceId, table.nameSlug),
  ],
);

export const prayerFiqhTopics = sqliteTable(
  'prayer_fiqh_topics',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    slug: text('slug').notNull(),
    position: integer('position').notNull(),
    titleAr: text('title_ar').notNull(),
    titleEn: text('title_en').notNull(),
    summaryAr: text('summary_ar'),
    summaryEn: text('summary_en'),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const prayerFiqhItems = sqliteTable(
  'prayer_fiqh_items',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    topicId: integer('topic_id').notNull(),
    slug: text('slug').notNull(),
    position: integer('position').notNull(),
    kind: text('kind').notNull(),
    parentItemId: integer('parent_item_id'),
    titleAr: text('title_ar'),
    titleEn: text('title_en'),
    bodyAr: text('body_ar').notNull(),
    bodyEn: text('body_en').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('prayer_fiqh_items_topic_index').on(table.resourceId, table.topicId),
  ],
);

export const prayerFiqhReferences = sqliteTable(
  'prayer_fiqh_references',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    itemId: integer('item_id').notNull(),
    position: integer('position').notNull(),
    labelAr: text('label_ar').notNull(),
    labelEn: text('label_en').notNull(),
    quoteAr: text('quote_ar'),
    quoteEn: text('quote_en'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('prayer_fiqh_references_item_index').on(table.resourceId, table.itemId),
  ],
);

// ADR 0123: word meanings (الميسر في غريب القرآن الكريم), one row per entry, in source order.
export const wordMeanings = sqliteTable(
  'word_meanings',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    verseId: integer('verse_id').notNull(),
    ordinal: integer('ordinal').notNull(),
    firstVerseId: integer('first_verse_id').notNull(),
    firstPosition: integer('first_position').notNull(),
    lastVerseId: integer('last_verse_id').notNull(),
    lastPosition: integer('last_position').notNull(),
    word: text('word').notNull(),
    meaning: text('meaning').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('word_meanings_verse_index').on(table.resourceId, table.verseId),
  ],
);

export const hadithCollections = sqliteTable(
  'hadith_collections',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    slug: text('slug').notNull().unique(),
    sourceCode: text('source_code').notNull(),
    titleAr: text('title_ar'),
    titleEn: text('title_en'),
    authorAr: text('author_ar'),
    authorEn: text('author_en'),
    attributionAr: text('attribution_ar').notNull(),
    attributionEn: text('attribution_en').notNull(),
    sourceUrl: text('source_url'),
    totalHadith: integer('total_hadith').notNull(),
    booksCount: integer('books_count').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const hadithBooks = sqliteTable(
  'hadith_books',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    bookNumber: text('book_number').notNull(),
    titleAr: text('title_ar'),
    titleEn: text('title_en'),
    position: integer('position').notNull(),
    hadithCount: integer('hadith_count').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('hadith_books_position_idx').on(table.resourceId, table.position),
  ],
);

export const hadithChapters = sqliteTable(
  'hadith_chapters',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    bookId: integer('book_id').notNull(),
    chapterNumber: integer('chapter_number').notNull(),
    sourceChapterKey: text('source_chapter_key'),
    titleAr: text('title_ar'),
    titleEn: text('title_en'),
    position: integer('position').notNull(),
    hadithCount: integer('hadith_count').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('hadith_chapters_book_position_idx').on(table.resourceId, table.bookId, table.position),
  ],
);

export const hadithEntries = sqliteTable(
  'hadith_entries',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    bookId: integer('book_id').notNull(),
    chapterId: integer('chapter_id'),
    hadithNumber: text('hadith_number').notNull(),
    arabicNumber: text('arabic_number'),
    position: integer('position').notNull(),
    textAr: text('text_ar').notNull(),
    textEn: text('text_en'),
    narratorEn: text('narrator_en'),
    textSearch: text('text_search').notNull(),
    sourceUrl: text('source_url'),
    numberFirst: text('number_first'),
    numberLast: text('number_last'),
    sourceCode: text('source_code'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('hadith_entries_number_idx').on(table.resourceId, table.hadithNumber),
    index('hadith_entries_book_position_idx').on(table.resourceId, table.bookId, table.chapterId, table.position),
  ],
);

export const hadithGrades = sqliteTable(
  'hadith_grades',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    entryId: integer('entry_id').notNull(),
    grade: text('grade').notNull(),
    gradedBy: text('graded_by'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('hadith_grades_entry_idx').on(table.resourceId, table.entryId),
  ],
);

export const hadithRefAliases = sqliteTable(
  'hadith_ref_aliases',
  {
    resourceId: integer('resource_id').notNull(),
    oldNumber: text('old_number').notNull(),
    newNumber: text('new_number'),
    match: text('match').notNull(),
    sinceVersion: integer('since_version').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.oldNumber, table.sinceVersion] })],
);

export const hadithExplanations = sqliteTable(
  'hadith_explanations',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    titleAr: text('title_ar'),
    attributionAr: text('attribution_ar'),
    referenceAr: text('reference_ar'),
    bodyAr: text('body_ar'),
    benefitsAr: text('benefits_ar'),
    wordsAr: text('words_ar'),
    introAr: text('intro_ar'),
    sourceUrl: text('source_url').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const hadithExplanationLinks = sqliteTable(
  'hadith_explanation_links',
  {
    resourceId: integer('resource_id').notNull(),
    collectionSlug: text('collection_slug').notNull(),
    hadithNumber: text('hadith_number').notNull(),
    explanationId: integer('explanation_id').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.collectionSlug, table.hadithNumber, table.explanationId] }),
    index('hadith_explanation_links_number_idx').on(table.collectionSlug, table.hadithNumber),
  ],
);

// ADR 0091: the Seerah book (map and timeline). Columns and their order are the pack contract (PackSchema::seerah*); the device
// tables are the same tables, written by pack import only.

export const seerahBooks = sqliteTable(
  'seerah_books',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    slug: text('slug').notNull(),
    titleAr: text('title_ar').notNull(),
    authorAr: text('author_ar').notNull(),
    editionAr: text('edition_ar').notNull(),
    attributionAr: text('attribution_ar').notNull(),
    attributionEn: text('attribution_en').notNull(),
    sectionsCount: integer('sections_count').notNull(),
    paragraphsCount: integer('paragraphs_count').notNull(),
    placesCount: integer('places_count').notNull(),
    eventsCount: integer('events_count').notNull(),
    routesCount: integer('routes_count').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const seerahSections = sqliteTable(
  'seerah_sections',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    code: text('code').notNull(),
    level: text('level').notNull(),
    titleAr: text('title_ar').notNull(),
    page: integer('page').notNull(),
    position: integer('position').notNull(),
    paragraphFrom: integer('paragraph_from'),
    paragraphTo: integer('paragraph_to'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('seerah_sections_position_idx').on(table.resourceId, table.position),
  ],
);

export const seerahParagraphs = sqliteTable(
  'seerah_paragraphs',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    sectionId: integer('section_id').notNull(),
    position: integer('position').notNull(),
    page: integer('page').notNull(),
    textAr: text('text_ar').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('seerah_paragraphs_section_idx').on(table.resourceId, table.sectionId, table.position),
  ],
);

export const seerahPlaces = sqliteTable(
  'seerah_places',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    slug: text('slug').notNull(),
    parentId: integer('parent_id'),
    kind: text('kind').notNull(),
    nameAr: text('name_ar').notNull(),
    lat: real('lat'),
    lng: real('lng'),
    geoPrecision: text('geo_precision'),
    flags: text('flags').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const seerahMapLevels = sqliteTable(
  'seerah_map_levels',
  {
    resourceId: integer('resource_id').notNull(),
    level: text('level').notNull(),
    parentPlaceId: integer('parent_place_id').notNull(),
    viewbox: text('viewbox').notNull(),
    art: text('art').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.level] })],
);

export const seerahMapPositions = sqliteTable(
  'seerah_map_positions',
  {
    resourceId: integer('resource_id').notNull(),
    level: text('level').notNull(),
    placeId: integer('place_id').notNull(),
    x: real('x').notNull(),
    y: real('y').notNull(),
    labelPriority: integer('label_priority').notNull(),
    labelSide: text('label_side').notNull(),
    // 1 when the place's own marker is drawn in the level's art (ADR 0091, amendment); NULL from a pack built before it.
    artLandmark: integer('art_landmark'),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.level, table.placeId] })],
);

export const seerahRoutes = sqliteTable(
  'seerah_routes',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    slug: text('slug').notNull(),
    kind: text('kind').notNull(),
    nameAr: text('name_ar').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const seerahRouteStops = sqliteTable(
  'seerah_route_stops',
  {
    resourceId: integer('resource_id').notNull(),
    routeId: integer('route_id').notNull(),
    position: integer('position').notNull(),
    placeId: integer('place_id').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.routeId, table.position] })],
);

export const seerahMapRoutePaths = sqliteTable(
  'seerah_map_route_paths',
  {
    resourceId: integer('resource_id').notNull(),
    level: text('level').notNull(),
    routeId: integer('route_id').notNull(),
    fromPlaceId: integer('from_place_id').notNull(),
    toPlaceId: integer('to_place_id').notNull(),
    pathD: text('path_d').notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.resourceId, table.level, table.routeId, table.fromPlaceId, table.toPlaceId],
    }),
  ],
);

export const seerahEvents = sqliteTable(
  'seerah_events',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    slug: text('slug').notNull(),
    position: integer('position').notNull(),
    sectionId: integer('section_id').notNull(),
    paragraphFrom: integer('paragraph_from'),
    paragraphTo: integer('paragraph_to'),
    titleAr: text('title_ar').notNull(),
    kind: text('kind').notNull(),
    placeId: integer('place_id'),
    placeBasis: text('place_basis'),
    also: text('also').notNull(),
    ageFrom: integer('age_from'),
    ageTo: integer('age_to'),
    era: text('era'),
    hijriFrom: integer('hijri_from'),
    hijriTo: integer('hijri_to'),
    yearBasis: text('year_basis'),
    certainty: text('certainty'),
    routeId: integer('route_id'),
    flags: text('flags').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('seerah_events_position_idx').on(table.resourceId, table.position),
    index('seerah_events_age_idx').on(table.resourceId, table.ageFrom),
  ],
);

export const seerahEventEvidence = sqliteTable(
  'seerah_event_evidence',
  {
    resourceId: integer('resource_id').notNull(),
    eventId: integer('event_id').notNull(),
    kind: text('kind').notNull(),
    position: integer('position').notNull(),
    paragraphId: integer('paragraph_id').notNull(),
    quoteAr: text('quote_ar').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.eventId, table.kind, table.position] })],
);

export const seerahMilestones = sqliteTable(
  'seerah_milestones',
  {
    resourceId: integer('resource_id').notNull(),
    milestoneKey: text('milestone_key').notNull(),
    labelAr: text('label_ar').notNull(),
    eventId: integer('event_id').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.milestoneKey] })],
);

// ADR 0140: the quiz bank (docs/plans/quiz.md §4). Questions and options come from the pack; the answers live in user.db.
export const quizCategories = sqliteTable(
  'quiz_categories',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    slug: text('slug').notNull(),
    nameAr: text('name_ar').notNull(),
    sortOrder: integer('sort_order').notNull(),
  },
  (table) => [primaryKey({ columns: [table.resourceId, table.id] })],
);

export const quizQuestions = sqliteTable(
  'quiz_questions',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    questionKey: text('question_key').notNull(),
    categoryId: integer('category_id').notNull(),
    difficulty: integer('difficulty').notNull(),
    text: text('text').notNull(),
    textSearch: text('text_search').notNull(),
    verseKey: text('verse_key'),
    explanation: text('explanation'),
    explanationSource: text('explanation_source'),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    uniqueIndex('quiz_questions_key_unique').on(table.resourceId, table.questionKey),
  ],
);

export const quizOptions = sqliteTable(
  'quiz_options',
  {
    resourceId: integer('resource_id').notNull(),
    id: integer('id').notNull(),
    questionId: integer('question_id').notNull(),
    position: integer('position').notNull(),
    text: text('text').notNull(),
    isRight: integer('is_right').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resourceId, table.id] }),
    index('quiz_options_question_index').on(table.resourceId, table.questionId),
  ],
);
