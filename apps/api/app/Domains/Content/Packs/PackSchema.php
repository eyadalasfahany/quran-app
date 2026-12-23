<?php

declare(strict_types=1);

namespace App\Domains\Content\Packs;

use App\Domains\Content\Enums\ResourceGroup;

/**
 * Pack tables and columns from the phase-1 shared contract.
 */
final class PackSchema
{
    public const int VERSION = 1;

    /** SVG mushaf packs: TQP1 pages, raw deflate (ADR 0090 amendment of 26 Nov 2026). */
    public const int SVG_MUSHAF_VERSION = 2;

    /** SVG mushaf tajweed overlay packs (ADR 0121). */
    public const int SVG_MUSHAF_TAJWEED_VERSION = 1;

    /** Riwayah text packs: verses and one font, stored uncompressed (ADR 0100). */
    public const int RIWAYAH_TEXT_VERSION = 1;

    public const int CHUNK = 1000;

    /**
     * The tables of one resource's pack. A non-Hafs recitation (ADR 0124) adds riwayah_timings and the riwayah_key column;
     * a Hafs or other resource gets tablesFor() unchanged.
     *
     * @return list<PackTable>
     */
    public static function tablesForResource(ResourceGroup $group, ?string $riwayahKey): array
    {
        if ($group === ResourceGroup::ChapterRecitations && $riwayahKey !== null && $riwayahKey !== 'hafs') {
            return [self::recitations(withRiwayah: true), self::chapterAudioFiles(), self::recitationTimings(), self::riwayahTimings()];
        }

        return self::tablesFor($group);
    }

    /**
     * @return list<PackTable>
     */
    public static function tablesFor(ResourceGroup $group): array
    {
        return match ($group) {
            ResourceGroup::Translations, ResourceGroup::WordByWordTranslations, ResourceGroup::WordByWordTransliterations => [],
            ResourceGroup::Tafsirs => [self::tafsirEntries()],
            ResourceGroup::Mushafs => [self::mushafs(), self::mushafPages(), self::wordLayouts()],
            ResourceGroup::ChapterRecitations => [self::recitations(), self::chapterAudioFiles(), self::recitationTimings()],
            ResourceGroup::Azkar => [
                self::azkarChapters(),
                self::azkarEntries(),
                self::azkarItems(),
                self::azkarSegments(),
                self::azkarCategories(),
                self::azkarEntryCategories(),
                self::azkarNotes(),
                self::azkarRecordings(),
            ],
            ResourceGroup::Duas => [
                self::duaItems(),
                self::duaQuranSpans(),
                self::duaHadith(),
                self::duaGroups(),
                self::duaLinks(),
                self::duaCollectionRefs(),
                self::duaCollectionBooks(),
                self::duaTopicLinks(),
                self::duaSourcedTexts(),
                self::duaKeyAliases(),
                self::duaSourcedSegments(),
            ],
            ResourceGroup::Names => [
                self::namesLists(),
                self::names(),
                self::namesVerses(),
                self::namesNotes(),
            ],
            ResourceGroup::PrayerFiqh => [
                self::prayerFiqhTopics(),
                self::prayerFiqhItems(),
                self::prayerFiqhReferences(),
            ],
            ResourceGroup::WordMeanings => [self::wordMeanings()],
            ResourceGroup::Quiz => [
                self::quizCategories(),
                self::quizQuestions(),
                self::quizOptions(),
            ],
            ResourceGroup::HadithCollections => [
                self::hadithCollections(),
                self::hadithBooks(),
                self::hadithChapters(),
                self::hadithEntries(),
                self::hadithGrades(),
                self::hadithRefAliases(),
            ],
            ResourceGroup::HadithExplanations => [
                self::hadithExplanations(),
                self::hadithExplanationLinks(),
            ],
            ResourceGroup::Seerah => [
                self::seerahBooks(),
                self::seerahSections(),
                self::seerahParagraphs(),
                self::seerahPlaces(),
                self::seerahMapLevels(),
                self::seerahMapPositions(),
                self::seerahRoutes(),
                self::seerahRouteStops(),
                self::seerahMapRoutePaths(),
                self::seerahEvents(),
                self::seerahEventEvidence(),
                self::seerahMilestones(),
            ],
            default => throw new PackBuildException('Resource group ['.$group->value.'] has no pack schema.'),
        };
    }

    public static function tafsirEntries(): PackTable
    {
        return new PackTable(
            name: 'tafsir_entries',
            columns: [
                self::integer('resource_id'),
                self::integer('group_tafsir_id'),
                self::integer('first_verse_id'),
                self::integer('last_verse_id'),
                self::text('html'),
            ],
            primaryKey: ['resource_id', 'group_tafsir_id'],
            orderBy: ['group_tafsir_id'],
        );
    }

    public static function mushafs(): PackTable
    {
        return new PackTable(
            name: 'mushafs',
            columns: [
                self::integer('id'),
                self::integer('resource_id'),
                self::text('name'),
                self::integer('pages_count'),
                self::integer('lines_per_page'),
                self::text('default_font_name', nullable: true),
            ],
            primaryKey: ['id'],
            orderBy: ['id'],
        );
    }

    public static function mushafPages(): PackTable
    {
        return new PackTable(
            name: 'mushaf_pages',
            columns: [
                self::integer('mushaf_id'),
                self::integer('page_number'),
                self::integer('first_verse_id'),
                self::integer('last_verse_id'),
                self::integer('first_word_id'),
                self::integer('last_word_id'),
                self::text('verse_mapping'),
            ],
            primaryKey: ['mushaf_id', 'page_number'],
            orderBy: ['mushaf_id', 'page_number'],
        );
    }

    public static function wordLayouts(): PackTable
    {
        return new PackTable(
            name: 'word_layouts',
            columns: [
                self::integer('mushaf_id'),
                self::integer('word_id'),
                self::integer('verse_id'),
                self::integer('position_in_verse'),
                self::text('char_type'),
                self::text('glyph'),
                self::integer('page'),
                self::integer('line'),
                self::integer('position_in_line'),
            ],
            primaryKey: ['mushaf_id', 'word_id'],
            orderBy: ['mushaf_id', 'word_id'],
        );
    }

    /**
     * ADR 0124: riwayah_key is added only to a non-Hafs recitation's pack, as its last column (no pack version bump).
     */
    public static function recitations(bool $withRiwayah = false): PackTable
    {
        $columns = [
            self::integer('id'),
            self::integer('resource_id'),
            self::text('reciter_name', nullable: true),
            self::text('reciter_name_ar', nullable: true),
            self::text('style', nullable: true),
            self::text('qirat', nullable: true),
            self::integer('has_word_segments'),
        ];

        if ($withRiwayah) {
            $columns[] = self::text('riwayah_key');
        }

        return new PackTable(
            name: 'recitations',
            columns: $columns,
            primaryKey: ['id'],
            orderBy: ['id'],
        );
    }

    public static function chapterAudioFiles(): PackTable
    {
        return new PackTable(
            name: 'chapter_audio_files',
            columns: [
                self::integer('id'),
                self::integer('recitation_id'),
                self::integer('chapter_id'),
                self::text('audio_url'),
                self::integer('size_bytes', nullable: true),
                self::integer('duration_ms'),
                self::text('format'),
                self::integer('first_ayah', nullable: true),
                self::integer('last_ayah', nullable: true),
            ],
            primaryKey: ['id'],
            orderBy: ['id'],
        );
    }

    public static function recitationTimings(): PackTable
    {
        return new PackTable(
            name: 'recitation_timings',
            columns: [
                self::integer('audio_file_id'),
                self::integer('verse_id'),
                self::integer('start_ms'),
                self::integer('end_ms'),
                self::text('segments', nullable: true),
            ],
            primaryKey: ['audio_file_id', 'verse_id'],
            orderBy: ['audio_file_id', 'verse_id'],
        );
    }

    /**
     * ADR 0124: a non-Hafs recitation's timings by the riwayah's own (chapter, ayah) key, ayah 0 included.
     */
    public static function riwayahTimings(): PackTable
    {
        return new PackTable(
            name: 'riwayah_timings',
            columns: [
                self::integer('audio_file_id'),
                self::integer('ayah'),
                self::integer('start_ms'),
                self::integer('end_ms'),
                self::text('segments', nullable: true),
            ],
            primaryKey: ['audio_file_id', 'ayah'],
            orderBy: ['audio_file_id', 'ayah'],
        );
    }

    public static function azkarChapters(): PackTable
    {
        return new PackTable(
            name: 'azkar_chapters',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('source_chapter_id'),
                self::integer('number'),
                self::text('title_ar', nullable: true),
                self::text('title_en', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function azkarEntries(): PackTable
    {
        return new PackTable(
            name: 'azkar_entries',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('entry_key'),
                self::integer('chapter_id'),
                self::integer('position'),
                self::text('source_reference'),
                self::text('entry_type'),
                self::text('occasion', nullable: true),
                self::text('timing_type', nullable: true),
                self::text('timing_prayer', nullable: true),
                self::text('timing_policy_id', nullable: true),
                self::text('review_status'),
                self::text('source_version'),
                self::integer('imported_at'),
                // Plan step 3: 'duas' moves the entry to Duas. Null everywhere until reviewed types exist. No entry_class here.
                self::text('home', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function azkarItems(): PackTable
    {
        return new PackTable(
            name: 'azkar_items',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('entry_id'),
                self::text('item_key'),
                self::text('variation_key'),
                self::integer('position'),
                self::text('kind'),
                self::integer('required_count', nullable: true),
                self::text('speaker', nullable: true),
                self::text('source_dua_id', nullable: true),
                self::text('text_en', nullable: true),
                self::text('transliteration', nullable: true),
                self::text('source_text_sha256', nullable: true),
                self::integer('repeat_group', nullable: true),
                self::integer('repeat_times', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function azkarSegments(): PackTable
    {
        return new PackTable(
            name: 'azkar_segments',
            columns: [
                self::integer('resource_id'),
                self::integer('item_id'),
                self::integer('position'),
                self::text('kind'),
                self::text('text_ar', nullable: true),
                self::integer('quran_surah', nullable: true),
                self::integer('quran_verse_from', nullable: true),
                self::integer('quran_verse_to', nullable: true),
                // ADR 0093: added without a pack version bump (VERSION stays 1). An older app ignores them.
                self::integer('word_from', nullable: true),
                self::integer('word_to', nullable: true),
                self::text('text_search', nullable: true),
            ],
            primaryKey: ['resource_id', 'item_id', 'position'],
            orderBy: ['resource_id', 'item_id', 'position'],
        );
    }

    public static function azkarCategories(): PackTable
    {
        return new PackTable(
            name: 'azkar_categories',
            columns: [
                self::integer('resource_id'),
                self::text('id'),
                self::text('kind'),
                self::integer('position'),
                self::text('occasion', nullable: true),
                self::text('progress_period'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function azkarEntryCategories(): PackTable
    {
        return new PackTable(
            name: 'azkar_entry_categories',
            columns: [
                self::integer('resource_id'),
                self::text('category_id'),
                self::integer('entry_id'),
                self::text('variation_key'),
                self::integer('position'),
            ],
            primaryKey: ['resource_id', 'category_id', 'entry_id', 'variation_key'],
            orderBy: ['resource_id', 'category_id', 'entry_id', 'variation_key'],
        );
    }

    public static function azkarNotes(): PackTable
    {
        return new PackTable(
            name: 'azkar_notes',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('entry_id'),
                self::integer('item_id', nullable: true),
                self::text('kind'),
                self::text('text_ar', nullable: true),
                self::text('text_en', nullable: true),
                self::text('grader', nullable: true),
                self::text('source_type'),
                self::text('source_name'),
                self::text('source_reference', nullable: true),
                self::text('source_url', nullable: true),
                self::text('review_status'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function namesLists(): PackTable
    {
        return new PackTable(
            name: 'names_lists',
            columns: [
                self::integer('resource_id'),
                self::text('list_slug'),
                self::text('title_ar'),
                self::text('source_label_ar'),
                self::text('attribution_ar', nullable: true),
                self::text('attribution_en', nullable: true),
                self::text('edition_reference', nullable: true),
                self::text('source_version'),
            ],
            primaryKey: ['resource_id', 'list_slug'],
            orderBy: ['resource_id', 'list_slug'],
        );
    }

    public static function names(): PackTable
    {
        return new PackTable(
            name: 'names',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('name_slug'),
                self::integer('position'),
                self::text('name_ar'),
                self::text('text_search'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function namesVerses(): PackTable
    {
        return new PackTable(
            name: 'names_verses',
            columns: [
                self::integer('resource_id'),
                self::text('name_slug'),
                self::text('verse_key'),
                self::text('review_status'),
                self::text('evidence', nullable: true),
            ],
            primaryKey: ['resource_id', 'name_slug', 'verse_key'],
            orderBy: ['resource_id', 'name_slug', 'verse_key'],
        );
    }

    public static function prayerFiqhTopics(): PackTable
    {
        return new PackTable(
            name: 'prayer_fiqh_topics',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('slug'),
                self::integer('position'),
                self::text('title_ar'),
                self::text('title_en'),
                self::text('summary_ar', nullable: true),
                self::text('summary_en', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function prayerFiqhItems(): PackTable
    {
        return new PackTable(
            name: 'prayer_fiqh_items',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('topic_id'),
                self::text('slug'),
                self::integer('position'),
                self::text('kind'),
                self::integer('parent_item_id', nullable: true),
                self::text('title_ar', nullable: true),
                self::text('title_en', nullable: true),
                self::text('body_ar'),
                self::text('body_en'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function prayerFiqhReferences(): PackTable
    {
        return new PackTable(
            name: 'prayer_fiqh_references',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('item_id'),
                self::integer('position'),
                self::text('label_ar'),
                self::text('label_en'),
                self::text('quote_ar', nullable: true),
                self::text('quote_en', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    /**
     * ADR 0123: one row per word-meaning entry, in source order. Positions are the words.position numbers of the ayah.
     */
    /** ADR 0140: quiz categories, the ten of the bank (contract: quiz_categories). */
    public static function quizCategories(): PackTable
    {
        return new PackTable(
            name: 'quiz_categories',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('slug'),
                self::text('name_ar'),
                self::integer('sort_order'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['id'],
        );
    }

    /** ADR 0140: quiz questions (contract: quiz_questions). */
    public static function quizQuestions(): PackTable
    {
        return new PackTable(
            name: 'quiz_questions',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('question_key'),
                self::integer('category_id'),
                self::integer('difficulty'),
                self::text('text'),
                self::text('text_search'),
                self::text('verse_key', nullable: true),
                self::text('explanation', nullable: true),
                self::text('explanation_source', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['id'],
        );
    }

    /** ADR 0140: quiz options, three per question (contract: quiz_options). */
    public static function quizOptions(): PackTable
    {
        return new PackTable(
            name: 'quiz_options',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('question_id'),
                self::integer('position'),
                self::text('text'),
                self::integer('is_right'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['id'],
        );
    }

    public static function wordMeanings(): PackTable
    {
        return new PackTable(
            name: 'word_meanings',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('verse_id'),
                self::integer('ordinal'),
                self::integer('first_verse_id'),
                self::integer('first_position'),
                self::integer('last_verse_id'),
                self::integer('last_position'),
                self::text('word'),
                self::text('meaning'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['id'],
        );
    }

    public static function namesNotes(): PackTable
    {
        return new PackTable(
            name: 'names_notes',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('name_slug'),
                self::text('kind'),
                self::text('text_ar', nullable: true),
                self::text('source_type'),
                self::text('source_name'),
                self::text('source_reference', nullable: true),
                self::text('source_url', nullable: true),
                self::text('review_status'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function azkarRecordings(): PackTable
    {
        return new PackTable(
            name: 'azkar_recordings',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('recording_key'),
                self::integer('item_id'),
                self::text('reciter_name'),
                self::text('reciter_name_ar', nullable: true),
                self::text('source'),
                self::text('remote_url'),
                self::integer('duration_ms'),
                self::integer('size_bytes', nullable: true),
                self::integer('stream_allowed'),
                self::integer('download_allowed'),
                self::integer('redistribution_allowed'),
                self::text('attribution_ar', nullable: true),
                self::text('attribution_en', nullable: true),
                self::text('licence'),
                self::text('licence_url', nullable: true),
                self::integer('rights_verified_at', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function duaItems(): PackTable
    {
        return new PackTable(
            name: 'dua_items',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('dua_key'),
                self::text('kind'),
                self::integer('group_id', nullable: true),
                self::integer('position'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function duaQuranSpans(): PackTable
    {
        return new PackTable(
            name: 'dua_quran_spans',
            columns: [
                self::integer('resource_id'),
                self::integer('item_id'),
                self::integer('surah'),
                self::integer('verse_from'),
                self::integer('verse_to', nullable: true),
                // ADR 0105: added without a pack version bump (VERSION stays 1). An older app ignores them.
                self::integer('word_from', nullable: true),
                self::integer('word_to', nullable: true),
            ],
            primaryKey: ['resource_id', 'item_id'],
            orderBy: ['resource_id', 'item_id'],
        );
    }

    public static function duaHadith(): PackTable
    {
        return new PackTable(
            name: 'dua_hadith',
            columns: [
                self::integer('resource_id'),
                self::integer('item_id'),
                self::integer('hadeeth_id'),
                self::text('title'),
                self::text('hadeeth'),
                self::text('attribution'),
                self::text('grade', nullable: true),
                self::text('explanation', nullable: true),
                self::text('reference', nullable: true),
                self::text('hints', nullable: true),
                self::text('text_search'),
                self::text('source_url'),
            ],
            primaryKey: ['resource_id', 'item_id'],
            orderBy: ['resource_id', 'item_id'],
        );
    }

    public static function duaGroups(): PackTable
    {
        return new PackTable(
            name: 'dua_groups',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('source_category_id'),
                self::text('title'),
                self::integer('position'),
                // ADR 0105: added without a pack version bump (VERSION stays 1). An older app ignores them.
                self::text('origin', nullable: true),
                self::integer('parent_id', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function duaLinks(): PackTable
    {
        return new PackTable(
            name: 'dua_links',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('item_id'),
                self::integer('hadeeth_id'),
                self::text('entry_key'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function duaCollectionRefs(): PackTable
    {
        return new PackTable(
            name: 'dua_collection_refs',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('item_id'),
                self::text('collection_slug'),
                self::text('hadith_number'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    /**
     * ADR 0092 decision 2 (step 2b): one reviewed Duas topic per Quranic dua or hadith dua-book chapter. A hadith_chapter
     * target_key is resolved on the device against the hadith packs; a quran target_key is a key of dua_items.
     */
    public static function duaTopicLinks(): PackTable
    {
        return new PackTable(
            name: 'dua_topic_links',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('topic_id'),
                self::text('target_kind'),
                self::text('target_key'),
                self::integer('position'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    /**
     * ADR 0105 (step 6): a dua text taken from a source. text_ar is the display text (the raw source stays on the server).
     */
    public static function duaSourcedTexts(): PackTable
    {
        return new PackTable(
            name: 'dua_sourced_texts',
            columns: [
                self::integer('resource_id'),
                self::integer('item_id'),
                self::text('origin'),
                self::text('text_ar'),
                self::text('instruction_ar', nullable: true),
                self::text('text_en', nullable: true),
                self::text('reference', nullable: true),
                self::text('text_search'),
            ],
            primaryKey: ['resource_id', 'item_id'],
            orderBy: ['resource_id', 'item_id'],
        );
    }

    /**
     * ADR 0105 (step 6): an old favourite key that points at its new dua_key.
     */
    public static function duaKeyAliases(): PackTable
    {
        return new PackTable(
            name: 'dua_key_aliases',
            columns: [
                self::integer('resource_id'),
                self::text('old_key'),
                self::text('new_key'),
            ],
            primaryKey: ['resource_id', 'old_key'],
            orderBy: ['resource_id', 'old_key'],
        );
    }

    /**
     * ADR 0105 addendum: ordered segments of a sourced dua (text or Quran quote with its word range).
     */
    public static function duaSourcedSegments(): PackTable
    {
        return new PackTable(
            name: 'dua_sourced_segments',
            columns: [
                self::integer('resource_id'),
                self::integer('item_id'),
                self::integer('position'),
                self::text('kind'),
                self::text('text_ar', nullable: true),
                self::integer('quran_surah', nullable: true),
                self::integer('quran_verse_from', nullable: true),
                self::integer('quran_verse_to', nullable: true),
                self::integer('word_from', nullable: true),
                self::integer('word_to', nullable: true),
            ],
            primaryKey: ['resource_id', 'item_id', 'position'],
            orderBy: ['resource_id', 'item_id', 'position'],
        );
    }

    public static function duaCollectionBooks(): PackTable
    {
        return new PackTable(
            name: 'dua_collection_books',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('collection_slug'),
                self::text('book_number'),
                self::integer('position'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function hadithCollections(): PackTable
    {
        return new PackTable(
            name: 'hadith_collections',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('slug'),
                self::text('source_code'),
                self::text('title_ar', nullable: true),
                self::text('title_en', nullable: true),
                self::text('author_ar', nullable: true),
                self::text('author_en', nullable: true),
                self::text('attribution_ar'),
                self::text('attribution_en'),
                self::text('source_url', nullable: true),
                self::integer('total_hadith'),
                self::integer('books_count'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function hadithBooks(): PackTable
    {
        return new PackTable(
            name: 'hadith_books',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('book_number'),
                self::text('title_ar', nullable: true),
                self::text('title_en', nullable: true),
                self::integer('position'),
                self::integer('hadith_count'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function hadithChapters(): PackTable
    {
        return new PackTable(
            name: 'hadith_chapters',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('book_id'),
                self::integer('chapter_number'),
                self::text('source_chapter_key', nullable: true),
                self::text('title_ar', nullable: true),
                self::text('title_en', nullable: true),
                self::integer('position'),
                self::integer('hadith_count'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function hadithEntries(): PackTable
    {
        return new PackTable(
            name: 'hadith_entries',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('book_id'),
                self::integer('chapter_id', nullable: true),
                self::text('hadith_number'),
                self::text('arabic_number', nullable: true),
                self::integer('position'),
                self::text('text_ar'),
                self::text('text_en', nullable: true),
                self::text('narrator_en', nullable: true),
                self::text('text_search'),
                self::text('source_url', nullable: true),
                self::text('number_first', nullable: true),
                self::text('number_last', nullable: true),
                self::text('source_code', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function hadithGrades(): PackTable
    {
        return new PackTable(
            name: 'hadith_grades',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('entry_id'),
                self::text('grade'),
                self::text('graded_by', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function hadithRefAliases(): PackTable
    {
        return new PackTable(
            name: 'hadith_ref_aliases',
            columns: [
                self::integer('resource_id'),
                self::text('old_number'),
                self::text('new_number', nullable: true),
                self::text('match'),
                self::integer('since_version'),
            ],
            primaryKey: ['resource_id', 'old_number', 'since_version'],
            orderBy: ['resource_id', 'old_number', 'since_version'],
        );
    }

    /**
     * ADR 0078: the source's text as received. Grades are not packed (hidden, ADR 0042 D4); status and evidence are server-only.
     */
    public static function hadithExplanations(): PackTable
    {
        return new PackTable(
            name: 'hadith_explanations',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('title_ar', nullable: true),
                self::text('attribution_ar', nullable: true),
                self::text('reference_ar', nullable: true),
                self::text('body_ar', nullable: true),
                self::text('benefits_ar', nullable: true),
                self::text('words_ar', nullable: true),
                self::text('intro_ar', nullable: true),
                self::text('source_url'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function hadithExplanationLinks(): PackTable
    {
        return new PackTable(
            name: 'hadith_explanation_links',
            columns: [
                self::integer('resource_id'),
                self::text('collection_slug'),
                self::text('hadith_number'),
                self::integer('explanation_id'),
            ],
            primaryKey: ['resource_id', 'collection_slug', 'hadith_number', 'explanation_id'],
            orderBy: ['resource_id', 'collection_slug', 'hadith_number', 'explanation_id'],
        );
    }

    /**
     * ADR 0091: the book and its counts. Import provenance and the source hashes stay server-side.
     */
    public static function seerahBooks(): PackTable
    {
        return new PackTable(
            name: 'seerah_books',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('slug'),
                self::text('title_ar'),
                self::text('author_ar'),
                self::text('edition_ar'),
                self::text('attribution_ar'),
                self::text('attribution_en'),
                self::integer('sections_count'),
                self::integer('paragraphs_count'),
                self::integer('places_count'),
                self::integer('events_count'),
                self::integer('routes_count'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    /**
     * The book's headings in book order. `code` is the source id (s003); `id` is its number.
     */
    public static function seerahSections(): PackTable
    {
        return new PackTable(
            name: 'seerah_sections',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('code'),
                self::text('level'),
                self::text('title_ar'),
                self::integer('page'),
                self::integer('position'),
                self::integer('paragraph_from', nullable: true),
                self::integer('paragraph_to', nullable: true),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    /**
     * The canonical paragraphs, byte for byte. `id` is the paragraph number (p00123 is 123).
     */
    public static function seerahParagraphs(): PackTable
    {
        return new PackTable(
            name: 'seerah_paragraphs',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::integer('section_id'),
                self::integer('position'),
                self::integer('page'),
                self::text('text_ar'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    /**
     * The gazetteer. Real-world coordinates are REAL; flags are a JSON list of {code, note}.
     */
    public static function seerahPlaces(): PackTable
    {
        return new PackTable(
            name: 'seerah_places',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('slug'),
                self::integer('parent_id', nullable: true),
                self::text('kind'),
                self::text('name_ar'),
                self::real('lat', nullable: true),
                self::real('lng', nullable: true),
                self::text('geo_precision', nullable: true),
                self::text('flags'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    /**
     * One drawn map: the region, then each city with landmarks. `viewbox` is «x y width height».
     */
    public static function seerahMapLevels(): PackTable
    {
        return new PackTable(
            name: 'seerah_map_levels',
            columns: [
                self::integer('resource_id'),
                self::text('level'),
                self::integer('parent_place_id'),
                self::text('viewbox'),
                self::text('art'),
            ],
            primaryKey: ['resource_id', 'level'],
            orderBy: ['resource_id', 'level'],
        );
    }

    /**
     * Where each place is drawn on one map, with its label priority and side, and whether the art draws its marker.
     */
    public static function seerahMapPositions(): PackTable
    {
        return new PackTable(
            name: 'seerah_map_positions',
            columns: [
                self::integer('resource_id'),
                self::text('level'),
                self::integer('place_id'),
                self::real('x'),
                self::real('y'),
                self::integer('label_priority'),
                self::text('label_side'),
                // 1 when the place's marker is drawn in the art (ADR 0091). Nullable: a pack built before it reads NULL.
                self::integer('art_landmark', nullable: true),
            ],
            primaryKey: ['resource_id', 'level', 'place_id'],
            orderBy: ['resource_id', 'level', 'place_id'],
        );
    }

    public static function seerahRoutes(): PackTable
    {
        return new PackTable(
            name: 'seerah_routes',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('slug'),
                self::text('kind'),
                self::text('name_ar'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    public static function seerahRouteStops(): PackTable
    {
        return new PackTable(
            name: 'seerah_route_stops',
            columns: [
                self::integer('resource_id'),
                self::integer('route_id'),
                self::integer('position'),
                self::integer('place_id'),
            ],
            primaryKey: ['resource_id', 'route_id', 'position'],
            orderBy: ['resource_id', 'route_id', 'position'],
        );
    }

    /**
     * The drawn curve of one route segment on one map.
     */
    public static function seerahMapRoutePaths(): PackTable
    {
        return new PackTable(
            name: 'seerah_map_route_paths',
            columns: [
                self::integer('resource_id'),
                self::text('level'),
                self::integer('route_id'),
                self::integer('from_place_id'),
                self::integer('to_place_id'),
                self::text('path_d'),
            ],
            primaryKey: ['resource_id', 'level', 'route_id', 'from_place_id', 'to_place_id'],
            orderBy: ['resource_id', 'level', 'route_id', 'from_place_id', 'to_place_id'],
        );
    }

    /**
     * One event per heading. `position` is book order; `also` is a JSON list of place ids; `flags` a JSON list of {code, note}.
     * A year bucket «غير محدد» has null ages and era (ADR 0091, 14 Nov 2026).
     */
    public static function seerahEvents(): PackTable
    {
        return new PackTable(
            name: 'seerah_events',
            columns: [
                self::integer('resource_id'),
                self::integer('id'),
                self::text('slug'),
                self::integer('position'),
                self::integer('section_id'),
                self::integer('paragraph_from', nullable: true),
                self::integer('paragraph_to', nullable: true),
                self::text('title_ar'),
                self::text('kind'),
                self::integer('place_id', nullable: true),
                self::text('place_basis', nullable: true),
                self::text('also'),
                self::integer('age_from', nullable: true),
                self::integer('age_to', nullable: true),
                self::text('era', nullable: true),
                self::integer('hijri_from', nullable: true),
                self::integer('hijri_to', nullable: true),
                self::text('year_basis', nullable: true),
                self::text('certainty', nullable: true),
                self::integer('route_id', nullable: true),
                self::text('flags'),
            ],
            primaryKey: ['resource_id', 'id'],
            orderBy: ['resource_id', 'id'],
        );
    }

    /**
     * The quotes that justify an event's place or year: exact substrings of the paragraph they name.
     */
    public static function seerahEventEvidence(): PackTable
    {
        return new PackTable(
            name: 'seerah_event_evidence',
            columns: [
                self::integer('resource_id'),
                self::integer('event_id'),
                self::text('kind'),
                self::integer('position'),
                self::integer('paragraph_id'),
                self::text('quote_ar'),
            ],
            primaryKey: ['resource_id', 'event_id', 'kind', 'position'],
            orderBy: ['resource_id', 'event_id', 'kind', 'position'],
        );
    }

    /**
     * The named markers of the timeline; each points at an event, and its age and year are read from that event.
     */
    public static function seerahMilestones(): PackTable
    {
        return new PackTable(
            name: 'seerah_milestones',
            columns: [
                self::integer('resource_id'),
                self::text('milestone_key'),
                self::text('label_ar'),
                self::integer('event_id'),
                self::integer('position'),
            ],
            primaryKey: ['resource_id', 'milestone_key'],
            orderBy: ['resource_id', 'position'],
        );
    }

    private static function integer(string $name, bool $nullable = false): PackColumn
    {
        return new PackColumn($name, integer: true, nullable: $nullable);
    }

    /**
     * A REAL column (ADR 0091): coordinates and drawn positions.
     */
    private static function real(string $name, bool $nullable = false): PackColumn
    {
        return new PackColumn($name, integer: false, nullable: $nullable, real: true);
    }

    private static function text(string $name, bool $nullable = false): PackColumn
    {
        return new PackColumn($name, integer: false, nullable: $nullable);
    }
}
