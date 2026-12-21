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
use App\Domains\Content\Timings\TaybahImportReport;
use App\Support\QuranText\ChapterVerseCounts;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\File;

uses(RefreshDatabase::class);

/**
 * Itqan published timings (ADR 0124 decision 13, plan step 5): the same importer as TaybahTimingImportTest, with the
 * itqan kind and the itqan_published source. One temporary timing folder per test. Numbers and placeholder paths only.
 */
function itqanTimingRoot(): string
{
    return storage_path('framework/testing/itqan-timings');
}

function itqanTimingUrl(string $kind, string $key): string
{
    return 'https://audio.example.test/fixture/'.$kind.'/'.$key.'/108.mp3';
}

function itqanTimingRecitation(string $sourceCode, string $key): Recitation
{
    $source = ContentSource::query()->firstOrCreate(['code' => $sourceCode], [
        'name' => $sourceCode,
        'licence_url' => 'https://example.test/licence',
        'attribution_ar' => 'إسناد',
        'attribution_en' => 'Attribution',
        'permission_status' => PermissionStatus::Granted,
    ]);

    $resource = Resource::factory()->create([
        'source_id' => $source->id,
        'group' => ResourceGroup::ChapterRecitations,
        'source_key' => $key,
        'version' => 3,
        'changes_floor_version' => 1,
        'is_active' => true,
    ]);

    return Recitation::factory()->create(['resource_id' => $resource->id]);
}

/**
 * Chapter 108 has three ayahs of two words each. Word rows only; the importer checks their count, not their text.
 */
function itqanTimingWordLayouts(): void
{
    if (! Mushaf::query()->whereKey(1)->exists()) {
        Mushaf::factory()->create(['id' => 1]);
    }

    foreach ([2, 2, 2] as $index => $words) {
        for ($position = 1; $position <= $words; $position++) {
            WordLayout::factory()->create([
                'mushaf_id' => 1,
                'verse_id' => ChapterVerseCounts::firstVerseId(108) + $index,
                'position_in_verse' => $position,
                'char_type' => 'word',
            ]);
        }
    }
}

/**
 * A valid itqan_published file for chapter 108: three contiguous ayahs of one second, ayah 1 starting at 0, no segments.
 *
 * @return array<string, mixed>
 */
function itqanTimingDocument(string $kind = 'itqan', string $key = '11'): array
{
    $ayahs = [];

    foreach ([0, 1, 2] as $index) {
        $ayahs[] = [
            'verse_key' => '108:'.($index + 1),
            'verse_id' => ChapterVerseCounts::firstVerseId(108) + $index,
            'start_ms' => $index * 1000,
            'end_ms' => ($index + 1) * 1000,
            'segments' => null,
        ];
    }

    return [
        'format' => 1,
        'kind' => $kind,
        'recitation_key' => $key,
        'chapter_id' => 108,
        'audio' => [
            'url' => itqanTimingUrl($kind, $key),
            'bytes' => 1024,
            'sha256' => str_repeat('a', 64),
            'measured_duration_ms' => 3000,
        ],
        'source' => 'itqan_published',
        'tool_version' => 'itqan-published/1',
        'models' => null,
        'original_first_start_ms' => 0,
        'ayahs' => $ayahs,
    ];
}

/**
 * @param  array<string, mixed>  $document
 */
function itqanTimingWrite(string $kind, string $key, array $document): void
{
    $folder = itqanTimingRoot().'/'.$kind.'/'.$key;

    File::ensureDirectoryExists($folder);
    file_put_contents(
        $folder.'/108.json',
        json_encode($document, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
    );
}

/**
 * An Itqan recitation with its audio file (1024 bytes), word layouts and a committed timing file.
 */
function itqanTimingFixture(): Recitation
{
    $recitation = itqanTimingRecitation('itqan', '11');
    ChapterAudioFile::factory()->create([
        'recitation_id' => $recitation->id,
        'chapter_id' => 108,
        'audio_url' => itqanTimingUrl('itqan', '11'),
        'size_bytes' => 1024,
    ]);
    itqanTimingWordLayouts();
    itqanTimingWrite('itqan', '11', itqanTimingDocument());

    return $recitation;
}

function itqanTimingImporter(): TaybahTimingImporter
{
    return app(TaybahTimingImporter::class);
}

function itqanTimingSkipReason(TaybahImportReport $report, string $path): ?string
{
    foreach ($report->skipped as $skipped) {
        if ($skipped['path'] === $path) {
            return $skipped['reason'];
        }
    }

    return null;
}

beforeEach(function (): void {
    config(['quran.recitation_timings.path' => itqanTimingRoot()]);
    Event::fake([ResourceContentChanged::class]);
});

afterEach(function (): void {
    File::deleteDirectory(itqanTimingRoot());
});

it('imports a valid itqan_published file with segments null and keeps the original first start', function (): void {
    $recitation = itqanTimingFixture();

    $report = itqanTimingImporter()->import();

    $set = TaybahTimingSet::query()->sole();
    $rows = TaybahRecitationTiming::query()->orderBy('verse_id')->get();

    expect($report->imported)->toBe(1)
        ->and($report->hasProblems())->toBeFalse()
        ->and($set->source)->toBe(TaybahTimingSource::ItqanPublished)
        ->and($set->tool_version)->toBe('itqan-published/1')
        ->and($set->original_first_start_ms)->toBe(0)
        ->and($rows)->toHaveCount(3)
        ->and($rows->every(fn (TaybahRecitationTiming $row): bool => $row->segments === null))->toBeTrue()
        ->and($rows[2]->end_ms)->toBe(3000)
        ->and(Resource::query()->find($recitation->resource_id)->version)->toBe(4);

    Event::assertDispatchedTimes(ResourceContentChanged::class, 1);
});

it('is idempotent: a second run imports and bumps nothing', function (): void {
    $recitation = itqanTimingFixture();
    itqanTimingImporter()->import();

    $report = itqanTimingImporter()->import();

    expect($report->imported)->toBe(0)
        ->and($report->unchanged)->toBe(1)
        ->and($report->versionBumps)->toBe(0)
        ->and(Resource::query()->find($recitation->resource_id)->version)->toBe(4);
});

it('skips a file whose audio url differs and leaves the stored set untouched', function (): void {
    $recitation = itqanTimingFixture();
    itqanTimingImporter()->import();
    ChapterAudioFile::query()->where('recitation_id', $recitation->id)->update(['audio_url' => 'https://audio.example.test/other.mp3']);

    $report = itqanTimingImporter()->import();

    expect(itqanTimingSkipReason($report, 'itqan/11/108.json'))->toBe('audio url differs')
        ->and(TaybahTimingSet::query()->count())->toBe(1);
});

it('skips a file whose audio bytes differ from the audio file size', function (): void {
    $recitation = itqanTimingRecitation('itqan', '11');
    ChapterAudioFile::factory()->create([
        'recitation_id' => $recitation->id,
        'chapter_id' => 108,
        'audio_url' => itqanTimingUrl('itqan', '11'),
        'size_bytes' => 2048,
    ]);
    itqanTimingWordLayouts();
    itqanTimingWrite('itqan', '11', itqanTimingDocument());

    $report = itqanTimingImporter()->import();

    expect(itqanTimingSkipReason($report, 'itqan/11/108.json'))->toBe('size differs')
        ->and(TaybahTimingSet::query()->count())->toBe(0);
});

it('skips a file with a missing ayah row', function (): void {
    itqanTimingFixture();
    $document = itqanTimingDocument();
    array_pop($document['ayahs']);
    itqanTimingWrite('itqan', '11', $document);

    expect(itqanTimingSkipReason(itqanTimingImporter()->import(), 'itqan/11/108.json'))
        ->toBe('ayah rows do not match the surah');
});

it('skips a file with a gap or an overlap between ayahs', function (int $secondStart): void {
    itqanTimingFixture();
    $document = itqanTimingDocument();
    $document['ayahs'][1]['start_ms'] = $secondStart;
    itqanTimingWrite('itqan', '11', $document);

    expect(itqanTimingSkipReason(itqanTimingImporter()->import(), 'itqan/11/108.json'))->toBe('bad ayah range');
})->with([
    'gap' => [1100],
    'overlap' => [900],
]);

it('skips a file whose first ayah does not start at 0', function (): void {
    itqanTimingFixture();
    $document = itqanTimingDocument();
    $document['ayahs'][0]['start_ms'] = 100;
    itqanTimingWrite('itqan', '11', $document);

    expect(itqanTimingSkipReason(itqanTimingImporter()->import(), 'itqan/11/108.json'))->toBe('bad ayah range');
});

it('skips a last end more than 2 s past the measured duration or a tail longer than max(15 s, 5 %)', function (int $measured): void {
    itqanTimingFixture();
    $document = itqanTimingDocument();
    $document['audio']['measured_duration_ms'] = $measured;
    itqanTimingWrite('itqan', '11', $document);

    expect(itqanTimingSkipReason(itqanTimingImporter()->import(), 'itqan/11/108.json'))
        ->toBe('timings do not fit the audio');
})->with([
    'ends 2.5 s past the audio' => [500],
    'long tail on a long audio' => [100000],
]);

it('skips an itqan file for a recitation whose riwayah is not hafs (wave 2)', function (): void {
    $recitation = itqanTimingFixture();
    $recitation->update(['riwayah_key' => 'warsh']);

    $report = itqanTimingImporter()->import();

    expect(itqanTimingSkipReason($report, 'itqan/11/108.json'))->toBe('format 1 is for hafs recitations')
        ->and(TaybahTimingSet::query()->count())->toBe(0)
        ->and(TaybahRecitationTiming::query()->count())->toBe(0);
});

it('--kind=itqan imports only the itqan folder', function (): void {
    $itqan = itqanTimingFixture();
    $other = itqanTimingRecitation('mp3quran', '253');
    ChapterAudioFile::factory()->create([
        'recitation_id' => $other->id,
        'chapter_id' => 108,
        'audio_url' => itqanTimingUrl('mp3quran', '253'),
        'size_bytes' => 1024,
    ]);
    itqanTimingWrite('mp3quran', '253', itqanTimingDocument('mp3quran', '253'));

    expect(Artisan::call('recitation-timings:import', ['--kind' => 'itqan']))->toBe(0)
        ->and(TaybahTimingSet::query()->where('recitation_id', $itqan->id)->count())->toBe(1)
        ->and(TaybahTimingSet::query()->where('recitation_id', $other->id)->count())->toBe(0);
});

it('names itqan among the kinds an unknown --kind is refused with', function (): void {
    $this->artisan('recitation-timings:import --kind=bogus')
        ->expectsOutputToContain('Itqan recitations use itqan (ADR 0124).')
        ->assertFailed();
});

it('reports no timing files for an empty itqan folder (no committed file for recitation 12)', function (): void {
    expect(Artisan::call('recitation-timings:import', ['--kind' => 'itqan']))->toBe(0)
        ->and(Artisan::output())->toContain('No timing files found.')
        ->and(TaybahTimingSet::query()->count())->toBe(0);
});
