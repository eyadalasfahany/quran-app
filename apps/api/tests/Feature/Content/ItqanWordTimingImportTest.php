<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TaybahTimingSource;
use App\Domains\Content\Events\ResourceContentChanged;
use App\Domains\Content\Models\ChapterAudioFile;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Mushaf;
use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Models\TaybahRecitationTiming;
use App\Domains\Content\Models\TaybahTimingSet;
use App\Domains\Content\Models\WordLayout;
use App\Domains\Content\Services\TaybahTimingImporter;
use App\Support\QuranText\ChapterVerseCounts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\File;

uses(RefreshDatabase::class);

/**
 * Itqan word-level timings (ADR 0124 decision 13, plan step 6): an aligner file replaces the ayah-level itqan_published
 * file of the same surah at the same path. The importer needs no change: a different file gives a different digest,
 * so the set is rewritten in one transaction and the resource version is bumped once. Chapter 108, placeholder
 * word layout (two words per ayah), numbers and placeholder paths only.
 */
function itqanWordRoot(): string
{
    return storage_path('framework/testing/itqan-word-timings');
}

function itqanWordUrl(): string
{
    return 'https://audio.example.test/fixture/itqan/11/108.mp3';
}

function itqanWordRecitation(): Recitation
{
    $source = ContentSource::query()->firstOrCreate(['code' => 'itqan'], [
        'name' => 'itqan',
        'licence_url' => 'https://example.test/licence',
        'attribution_ar' => 'إسناد',
        'attribution_en' => 'Attribution',
        'permission_status' => PermissionStatus::Granted,
    ]);

    $resource = Resource::factory()->create([
        'source_id' => $source->id,
        'group' => ResourceGroup::ChapterRecitations,
        'source_key' => '11',
        'version' => 3,
        'changes_floor_version' => 1,
        'is_active' => true,
    ]);

    $recitation = Recitation::factory()->create(['resource_id' => $resource->id]);

    ChapterAudioFile::factory()->create([
        'recitation_id' => $recitation->id,
        'chapter_id' => 108,
        'audio_url' => itqanWordUrl(),
        'size_bytes' => 1024,
    ]);

    if (! Mushaf::query()->whereKey(1)->exists()) {
        Mushaf::factory()->create(['id' => 1]);
    }

    foreach ([0, 1, 2] as $index) {
        for ($position = 1; $position <= 2; $position++) {
            WordLayout::factory()->create([
                'mushaf_id' => 1,
                'verse_id' => ChapterVerseCounts::firstVerseId(108) + $index,
                'position_in_verse' => $position,
                'char_type' => 'word',
            ]);
        }
    }

    return $recitation;
}

/**
 * The shared envelope of both files: three contiguous ayahs of one second, ayah 1 at 0.
 *
 * @return array<string, mixed>
 */
function itqanWordDocument(string $source): array
{
    $ayahs = [];

    foreach ([0, 1, 2] as $index) {
        $start = $index * 1000;
        $ayahs[] = [
            'verse_key' => '108:'.($index + 1),
            'verse_id' => ChapterVerseCounts::firstVerseId(108) + $index,
            'start_ms' => $start,
            'end_ms' => $start + 1000,
            // Word-level: two words of half a second each, positions 1 and 2 (the placeholder layout).
            'segments' => $source === 'aligner'
                ? [[1, $start, $start + 500], [2, $start + 500, $start + 1000]]
                : null,
        ];
    }

    return [
        'format' => 1,
        'kind' => 'itqan',
        'recitation_key' => '11',
        'chapter_id' => 108,
        'audio' => [
            'url' => itqanWordUrl(),
            'bytes' => 1024,
            'sha256' => str_repeat('a', 64),
            'measured_duration_ms' => 3000,
        ],
        'source' => $source,
        'tool_version' => $source === 'aligner' ? 'recitation-align/test' : 'itqan-published/1',
        'models' => $source === 'aligner' ? ['align' => 'placeholder'] : null,
        'original_first_start_ms' => 0,
        'ayahs' => $ayahs,
    ];
}

/**
 * @param  array<string, mixed>  $document
 */
function itqanWordWrite(array $document): void
{
    $folder = itqanWordRoot().'/itqan/11';

    File::ensureDirectoryExists($folder);
    file_put_contents(
        $folder.'/108.json',
        json_encode($document, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
    );
}

beforeEach(function (): void {
    config(['quran.recitation_timings.path' => itqanWordRoot()]);
    Event::fake([ResourceContentChanged::class]);
});

afterEach(function (): void {
    File::deleteDirectory(itqanWordRoot());
});

it('replaces an ayah-level itqan file with word-level aligner timings for the same surah and audio', function (): void {
    $recitation = itqanWordRecitation();
    itqanWordWrite(itqanWordDocument('itqan_published'));
    $importer = app(TaybahTimingImporter::class);

    $first = $importer->import();

    expect($first->imported)->toBe(1)
        ->and(TaybahTimingSet::query()->sole()->source)->toBe(TaybahTimingSource::ItqanPublished)
        ->and(TaybahRecitationTiming::query()->whereNotNull('segments')->count())->toBe(0);

    itqanWordWrite(itqanWordDocument('aligner'));

    $report = $importer->import();

    $set = TaybahTimingSet::query()->sole();
    $rows = TaybahRecitationTiming::query()->orderBy('verse_id')->get();

    expect($report->imported)->toBe(1)
        ->and($report->hasProblems())->toBeFalse()
        ->and($set->source)->toBe(TaybahTimingSource::Aligner)
        ->and($set->tool_version)->toBe('recitation-align/test')
        ->and($rows)->toHaveCount(3)
        ->and($rows->every(fn (TaybahRecitationTiming $row): bool => $row->segments !== null))->toBeTrue()
        ->and($rows[0]->segments)->toBe([[1, 0, 500], [2, 500, 1000]])
        ->and(Resource::query()->find($recitation->resource_id)->version)->toBe(5);

    Event::assertDispatchedTimes(ResourceContentChanged::class, 2);
});

it('writes nothing on a third import of the same word-level file', function (): void {
    $recitation = itqanWordRecitation();
    itqanWordWrite(itqanWordDocument('itqan_published'));
    itqanWordWrite(itqanWordDocument('aligner'));
    $importer = app(TaybahTimingImporter::class);
    $importer->import();

    $report = $importer->import();

    expect($report->imported)->toBe(0)
        ->and($report->unchanged)->toBe(1)
        ->and($report->versionBumps)->toBe(0)
        ->and(TaybahRecitationTiming::query()->count())->toBe(3)
        ->and(Resource::query()->find($recitation->resource_id)->version)->toBe(4);
});
