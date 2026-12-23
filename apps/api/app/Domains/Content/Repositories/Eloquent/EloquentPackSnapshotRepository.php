<?php

declare(strict_types=1);

namespace App\Domains\Content\Repositories\Eloquent;

use App\Domains\Content\Models\AzkarCategory;
use App\Domains\Content\Models\AzkarChapter;
use App\Domains\Content\Models\AzkarEntry;
use App\Domains\Content\Models\AzkarEntryCategory;
use App\Domains\Content\Models\AzkarItem;
use App\Domains\Content\Models\AzkarNote;
use App\Domains\Content\Models\AzkarRecording;
use App\Domains\Content\Models\AzkarSegment;
use App\Domains\Content\Models\ChapterAudioFile;
use App\Domains\Content\Models\Mushaf;
use App\Domains\Content\Models\MushafPage;
use App\Domains\Content\Models\Name;
use App\Domains\Content\Models\NamesList;
use App\Domains\Content\Models\NamesNote;
use App\Domains\Content\Models\NamesVerse;
use App\Domains\Content\Models\PrayerFiqhItem;
use App\Domains\Content\Models\PrayerFiqhReference;
use App\Domains\Content\Models\PrayerFiqhTopic;
use App\Domains\Content\Models\QuizCategory;
use App\Domains\Content\Models\QuizOption;
use App\Domains\Content\Models\QuizQuestion;
use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\RecitationTiming;
use App\Domains\Content\Models\TafsirEntry;
use App\Domains\Content\Models\TaybahRecitationTiming;
use App\Domains\Content\Models\TaybahRiwayahTiming;
use App\Domains\Content\Models\WordLayout;
use App\Domains\Content\Models\WordMeaning;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Content\Packs\PackColumn;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Content\Packs\PackTable;
use App\Domains\Content\Repositories\Contracts\PackSnapshotRepository;
use App\Domains\Duas\Models\DuaCollectionBook;
use App\Domains\Duas\Models\DuaCollectionRef;
use App\Domains\Duas\Models\DuaGroup;
use App\Domains\Duas\Models\DuaHadith;
use App\Domains\Duas\Models\DuaItem;
use App\Domains\Duas\Models\DuaKeyAlias;
use App\Domains\Duas\Models\DuaLink;
use App\Domains\Duas\Models\DuaQuranSpan;
use App\Domains\Duas\Models\DuaSourcedSegment;
use App\Domains\Duas\Models\DuaSourcedText;
use App\Domains\Duas\Models\DuaTopicLink;
use App\Domains\Hadith\Models\HadithBook;
use App\Domains\Hadith\Models\HadithChapter;
use App\Domains\Hadith\Models\HadithCollection;
use App\Domains\Hadith\Models\HadithEntry;
use App\Domains\Hadith\Models\HadithExplanation;
use App\Domains\Hadith\Models\HadithExplanationLink;
use App\Domains\Hadith\Models\HadithGrade;
use App\Domains\Hadith\Models\HadithRefAlias;
use App\Domains\Seerah\Models\SeerahBook;
use App\Domains\Seerah\Models\SeerahEvent;
use App\Domains\Seerah\Models\SeerahEventEvidence;
use App\Domains\Seerah\Models\SeerahMapLevel;
use App\Domains\Seerah\Models\SeerahMapPosition;
use App\Domains\Seerah\Models\SeerahMapRoutePath;
use App\Domains\Seerah\Models\SeerahMilestone;
use App\Domains\Seerah\Models\SeerahParagraph;
use App\Domains\Seerah\Models\SeerahPlace;
use App\Domains\Seerah\Models\SeerahRoute;
use App\Domains\Seerah\Models\SeerahRouteStop;
use App\Domains\Seerah\Models\SeerahSection;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Collection;
use stdClass;

final class EloquentPackSnapshotRepository implements PackSnapshotRepository
{
    public function eachChunk(int $resourceId, PackTable $table, callable $consume): void
    {
        $this->query($resourceId, $table)->chunk(PackSchema::CHUNK, function (Collection $rows) use ($table, $consume): void {
            $batch = [];

            foreach ($rows as $row) {
                $batch[] = $this->normalize($table, $row);
            }

            if ($batch !== []) {
                $consume($batch);
            }
        });
    }

    private function query(int $resourceId, PackTable $table): Builder
    {
        $query = match ($table->name) {
            'tafsir_entries' => TafsirEntry::query()->toBase()
                ->where('tafsir_entries.resource_id', $resourceId),
            'mushafs' => Mushaf::query()->toBase()
                ->where('mushafs.resource_id', $resourceId),
            'mushaf_pages' => MushafPage::query()->toBase()
                ->join('mushafs', 'mushafs.id', '=', 'mushaf_pages.mushaf_id')
                ->where('mushafs.resource_id', $resourceId),
            'word_layouts' => WordLayout::query()->toBase()
                ->join('mushafs', 'mushafs.id', '=', 'word_layouts.mushaf_id')
                ->where('mushafs.resource_id', $resourceId),
            'recitations' => Recitation::query()->toBase()
                ->where('recitations.resource_id', $resourceId),
            'chapter_audio_files' => ChapterAudioFile::query()->toBase()
                ->join('recitations', 'recitations.id', '=', 'chapter_audio_files.recitation_id')
                ->where('recitations.resource_id', $resourceId),
            'recitation_timings' => $this->recitationTimingsSource($resourceId),
            'riwayah_timings' => $this->riwayahTimingsSource($resourceId),
            'azkar_chapters' => AzkarChapter::query()->toBase()
                ->where('azkar_chapters.resource_id', $resourceId),
            'azkar_entries' => AzkarEntry::query()->toBase()
                ->where('azkar_entries.resource_id', $resourceId),
            'azkar_items' => AzkarItem::query()->toBase()
                ->where('azkar_items.resource_id', $resourceId),
            'azkar_segments' => AzkarSegment::query()->toBase()
                ->where('azkar_segments.resource_id', $resourceId),
            'azkar_categories' => AzkarCategory::query()->toBase()
                ->where('azkar_categories.resource_id', $resourceId),
            'azkar_entry_categories' => AzkarEntryCategory::query()->toBase()
                ->where('azkar_entry_categories.resource_id', $resourceId),
            'azkar_notes' => AzkarNote::query()->toBase()
                ->where('azkar_notes.resource_id', $resourceId),
            'azkar_recordings' => AzkarRecording::query()->toBase()
                ->where('azkar_recordings.resource_id', $resourceId),
            'dua_items' => DuaItem::query()->toBase()
                ->where('dua_items.resource_id', $resourceId),
            'dua_quran_spans' => DuaQuranSpan::query()->toBase()
                ->where('dua_quran_spans.resource_id', $resourceId),
            'dua_hadith' => DuaHadith::query()->toBase()
                ->where('dua_hadith.resource_id', $resourceId),
            'dua_groups' => DuaGroup::query()->toBase()
                ->where('dua_groups.resource_id', $resourceId),
            'dua_links' => DuaLink::query()->toBase()
                ->where('dua_links.resource_id', $resourceId)
                ->where('dua_links.review_status', 'reviewed'),
            'dua_collection_refs' => DuaCollectionRef::query()->toBase()
                ->where('dua_collection_refs.resource_id', $resourceId)
                ->where('dua_collection_refs.review_status', 'reviewed'),
            'dua_collection_books' => DuaCollectionBook::query()->toBase()
                ->where('dua_collection_books.resource_id', $resourceId),
            'dua_topic_links' => DuaTopicLink::query()->toBase()
                ->where('dua_topic_links.resource_id', $resourceId),
            'dua_sourced_texts' => DuaSourcedText::query()->toBase()
                ->where('dua_sourced_texts.resource_id', $resourceId),
            'dua_key_aliases' => DuaKeyAlias::query()->toBase()
                ->where('dua_key_aliases.resource_id', $resourceId),
            'dua_sourced_segments' => DuaSourcedSegment::query()->toBase()
                ->where('dua_sourced_segments.resource_id', $resourceId),
            'names_lists' => NamesList::query()->toBase()
                ->where('names_lists.resource_id', $resourceId),
            'names' => Name::query()->toBase()
                ->where('names.resource_id', $resourceId),
            'names_verses' => NamesVerse::query()->toBase()
                ->where('names_verses.resource_id', $resourceId),
            'names_notes' => NamesNote::query()->toBase()
                ->where('names_notes.resource_id', $resourceId),
            'prayer_fiqh_topics' => PrayerFiqhTopic::query()->toBase()
                ->where('prayer_fiqh_topics.resource_id', $resourceId),
            'prayer_fiqh_items' => PrayerFiqhItem::query()->toBase()
                ->where('prayer_fiqh_items.resource_id', $resourceId),
            'prayer_fiqh_references' => PrayerFiqhReference::query()->toBase()
                ->where('prayer_fiqh_references.resource_id', $resourceId),
            'word_meanings' => WordMeaning::query()->toBase()
                ->where('word_meanings.resource_id', $resourceId),
            'quiz_categories' => QuizCategory::query()->toBase()
                ->where('quiz_categories.resource_id', $resourceId),
            'quiz_questions' => QuizQuestion::query()->toBase()
                ->where('quiz_questions.resource_id', $resourceId),
            'quiz_options' => QuizOption::query()->toBase()
                ->where('quiz_options.resource_id', $resourceId),
            'hadith_collections' => HadithCollection::query()->toBase()
                ->where('hadith_collections.resource_id', $resourceId),
            'hadith_books' => HadithBook::query()->toBase()
                ->where('hadith_books.resource_id', $resourceId),
            'hadith_chapters' => HadithChapter::query()->toBase()
                ->where('hadith_chapters.resource_id', $resourceId),
            'hadith_entries' => HadithEntry::query()->toBase()
                ->where('hadith_entries.resource_id', $resourceId),
            'hadith_grades' => $this->visibleHadithGrades(
                HadithGrade::query()->toBase()->where('hadith_grades.resource_id', $resourceId),
            ),
            'hadith_ref_aliases' => HadithRefAlias::query()->toBase()
                ->where('hadith_ref_aliases.resource_id', $resourceId),
            'hadith_explanations' => HadithExplanation::query()->toBase()
                ->where('hadith_explanations.resource_id', $resourceId),
            'hadith_explanation_links' => HadithExplanationLink::query()->toBase()
                ->where('hadith_explanation_links.resource_id', $resourceId),
            'seerah_books' => SeerahBook::query()->toBase()
                ->where('seerah_books.resource_id', $resourceId),
            'seerah_sections' => SeerahSection::query()->toBase()
                ->where('seerah_sections.resource_id', $resourceId),
            'seerah_paragraphs' => SeerahParagraph::query()->toBase()
                ->where('seerah_paragraphs.resource_id', $resourceId),
            'seerah_places' => SeerahPlace::query()->toBase()
                ->where('seerah_places.resource_id', $resourceId),
            'seerah_map_levels' => SeerahMapLevel::query()->toBase()
                ->where('seerah_map_levels.resource_id', $resourceId),
            'seerah_map_positions' => SeerahMapPosition::query()->toBase()
                ->where('seerah_map_positions.resource_id', $resourceId),
            'seerah_routes' => SeerahRoute::query()->toBase()
                ->where('seerah_routes.resource_id', $resourceId),
            'seerah_route_stops' => SeerahRouteStop::query()->toBase()
                ->where('seerah_route_stops.resource_id', $resourceId),
            'seerah_map_route_paths' => SeerahMapRoutePath::query()->toBase()
                ->where('seerah_map_route_paths.resource_id', $resourceId),
            'seerah_events' => SeerahEvent::query()->toBase()
                ->where('seerah_events.resource_id', $resourceId),
            'seerah_event_evidence' => SeerahEventEvidence::query()->toBase()
                ->where('seerah_event_evidence.resource_id', $resourceId),
            'seerah_milestones' => SeerahMilestone::query()->toBase()
                ->where('seerah_milestones.resource_id', $resourceId),
            default => throw new PackBuildException('Unknown pack table ['.$table->name.'].'),
        };

        foreach ($table->orderBy as $column) {
            $query->orderBy($table->name.'.'.$column);
        }

        return $query->select($this->selectList($table));
    }

    /**
     * ADR 0042 §9 and D4: no grade is served while hadith.grades_visible is false. When it is true, only a grade with a
     * named grader is served.
     */
    private function visibleHadithGrades(Builder $query): Builder
    {
        if (! config()->boolean('hadith.grades_visible')) {
            return $query->whereRaw('1 = 0');
        }

        return $query->whereNotNull('hadith_grades.graded_by');
    }

    /**
     * The recitation_timings rows of one resource, as a derived table named recitation_timings (ADR 0060). A surah file
     * takes its Taybah rows when a Taybah set matches its recitation, surah and current audio URL, and its own QF or
     * MP3Quran rows otherwise, so a file appears from exactly one source.
     */
    private function recitationTimingsSource(int $resourceId): Builder
    {
        $own = RecitationTiming::query()->toBase()
            ->join('chapter_audio_files', 'chapter_audio_files.id', '=', 'recitation_timings.audio_file_id')
            ->join('recitations', 'recitations.id', '=', 'chapter_audio_files.recitation_id')
            ->where('recitations.resource_id', $resourceId)
            ->whereNotExists(function (Builder $set): void {
                $set->selectRaw('1')
                    ->from('taybah_timing_sets')
                    ->whereColumn('taybah_timing_sets.recitation_id', 'chapter_audio_files.recitation_id')
                    ->whereColumn('taybah_timing_sets.chapter_id', 'chapter_audio_files.chapter_id')
                    ->whereColumn('taybah_timing_sets.audio_url', 'chapter_audio_files.audio_url');
            })
            ->select([
                'recitation_timings.audio_file_id',
                'recitation_timings.verse_id',
                'recitation_timings.start_ms',
                'recitation_timings.end_ms',
                'recitation_timings.segments',
            ]);

        $taybah = TaybahRecitationTiming::query()->toBase()
            ->join('taybah_timing_sets', function (JoinClause $join): void {
                $join->on('taybah_timing_sets.recitation_id', '=', 'taybah_recitation_timings.recitation_id')
                    ->on('taybah_timing_sets.chapter_id', '=', 'taybah_recitation_timings.chapter_id');
            })
            ->join('chapter_audio_files', function (JoinClause $join): void {
                $join->on('chapter_audio_files.recitation_id', '=', 'taybah_timing_sets.recitation_id')
                    ->on('chapter_audio_files.chapter_id', '=', 'taybah_timing_sets.chapter_id')
                    ->on('chapter_audio_files.audio_url', '=', 'taybah_timing_sets.audio_url');
            })
            ->join('recitations', 'recitations.id', '=', 'chapter_audio_files.recitation_id')
            ->where('recitations.resource_id', $resourceId)
            ->select([
                'chapter_audio_files.id as audio_file_id',
                'taybah_recitation_timings.verse_id',
                'taybah_recitation_timings.start_ms',
                'taybah_recitation_timings.end_ms',
                'taybah_recitation_timings.segments',
            ]);

        return RecitationTiming::query()->toBase()->newQuery()
            ->fromSub($own->unionAll($taybah), 'recitation_timings');
    }

    /**
     * The riwayah_timings rows of one resource (ADR 0124): a riwayah set whose audio_url is the current chapter audio URL.
     * Only a non-Hafs recitation has them; a Hafs recitation has no riwayah rows, so its pack gets none.
     */
    private function riwayahTimingsSource(int $resourceId): Builder
    {
        $timings = TaybahRiwayahTiming::query()->toBase()
            ->join('taybah_timing_sets', function (JoinClause $join): void {
                $join->on('taybah_timing_sets.recitation_id', '=', 'taybah_riwayah_timings.recitation_id')
                    ->on('taybah_timing_sets.chapter_id', '=', 'taybah_riwayah_timings.chapter_id');
            })
            ->join('chapter_audio_files', function (JoinClause $join): void {
                $join->on('chapter_audio_files.recitation_id', '=', 'taybah_timing_sets.recitation_id')
                    ->on('chapter_audio_files.chapter_id', '=', 'taybah_timing_sets.chapter_id')
                    ->on('chapter_audio_files.audio_url', '=', 'taybah_timing_sets.audio_url');
            })
            ->join('recitations', 'recitations.id', '=', 'chapter_audio_files.recitation_id')
            ->where('recitations.resource_id', $resourceId)
            ->select([
                'chapter_audio_files.id as audio_file_id',
                'taybah_riwayah_timings.ayah',
                'taybah_riwayah_timings.start_ms',
                'taybah_riwayah_timings.end_ms',
                'taybah_riwayah_timings.segments',
            ]);

        return TaybahRiwayahTiming::query()->toBase()->newQuery()
            ->fromSub($timings, 'riwayah_timings');
    }

    /**
     * @return list<string>
     */
    private function selectList(PackTable $table): array
    {
        return array_map(
            fn (PackColumn $column): string => $table->name.'.'.$column->name.' as '.$column->name,
            $table->columns,
        );
    }

    /**
     * @return array<string, int|float|string|null>
     */
    private function normalize(PackTable $table, stdClass $row): array
    {
        $normalized = [];

        foreach ($table->columns as $column) {
            if (! property_exists($row, $column->name)) {
                throw new PackBuildException('Pack row is missing column ['.$column->name.'].');
            }

            $normalized[$column->name] = $this->cell($column, $row->{$column->name});
        }

        return $normalized;
    }

    private function cell(PackColumn $column, mixed $value): int|float|string|null
    {
        if ($value === null) {
            if ($column->nullable) {
                return null;
            }

            throw new PackBuildException('Pack column ['.$column->name.'] is null.');
        }

        if ($column->integer) {
            if (is_int($value)) {
                return $value;
            }

            if (is_bool($value)) {
                return $value ? 1 : 0;
            }

            if (is_string($value) && preg_match('/^-?[0-9]+$/', $value) === 1) {
                return (int) $value;
            }

            throw new PackBuildException('Pack column ['.$column->name.'] is not an integer.');
        }

        if ($column->real) {
            // MySQL returns DECIMAL columns as strings; a REAL column accepts any number-shaped value.
            if (is_float($value) || is_int($value)) {
                return (float) $value;
            }

            if (is_string($value) && is_numeric($value)) {
                return (float) $value;
            }

            throw new PackBuildException('Pack column ['.$column->name.'] is not a number.');
        }

        if (is_string($value)) {
            return $value;
        }

        throw new PackBuildException('Pack column ['.$column->name.'] is not text.');
    }
}
