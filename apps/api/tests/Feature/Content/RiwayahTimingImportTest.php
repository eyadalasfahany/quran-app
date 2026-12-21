<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Events\ResourceContentChanged;
use App\Domains\Content\Models\ChapterAudioFile;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Models\TaybahRiwayahTiming;
use App\Domains\Content\Models\TaybahTimingSet;
use App\Domains\Content\Repositories\Contracts\TaybahTimingRepository;
use App\Domains\Content\Services\TaybahTimingImporter;
use App\Domains\Content\Timings\TaybahImportReport;
use App\Support\QuranText\RiwayahAyahs;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\File;

require_once __DIR__.'/../../Support/RiwayahTestFixtures.php';

uses(RefreshDatabase::class);

/*
| Riwayah timings (ADR 0124, step 13): format 2 files of Warsh, Qalun and Shu'bah recitations, checked against the riwayah's
| own ayah counts (test fixture numbers, see tests/Support/RiwayahTestFixtures.php). One temporary timing folder per test.
| Numbers and placeholder URLs only.
*/
function riwayahImportRoot(): string
{
    return storage_path('framework/testing/riwayah-timings');
}

function riwayahImportUrl(string $key, int $chapter): string
{
    return 'https://audio.example.test/fixture/itqan/'.$key.'/'.$chapter.'.mp3';
}

function riwayahImportRecitation(string $riwayah, string $key = '21'): Recitation
{
    $source = ContentSource::query()->firstOrCreate(['code' => 'itqan'], [
        'name' => 'Itqan',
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

    return Recitation::factory()->create([
        'resource_id' => $resource->id,
        'riwayah_key' => $riwayah,
    ]);
}

function riwayahImportAudio(Recitation $recitation, int $chapter, int $bytes = 1024): ChapterAudioFile
{
    return ChapterAudioFile::factory()->create([
        'recitation_id' => $recitation->id,
        'chapter_id' => $chapter,
        'audio_url' => riwayahImportUrl((string) $recitation->riwayah_key, $chapter),
        'size_bytes' => $bytes,
    ]);
}

/**
 * A valid format 2 file: the riwayah's own ayahs, one second each, no segments unless $segments is given per ayah.
 *
 * @param  array<int, list<array{int, int, int}>|null>  $segments  ayah number => segments
 * @return array<string, mixed>
 */
function riwayahImportDocument(Recitation $recitation, int $chapter, array $segments = [], ?string $riwayah = null): array
{
    $key = (string) $recitation->resource->source_key;
    $riwayah ??= (string) $recitation->riwayah_key;
    $ayahs = [];

    foreach (RiwayahAyahs::ayahsFor($riwayah, $chapter) as $index => $ayah) {
        $ayahs[] = [
            'ayah' => $ayah,
            'start_ms' => $index * 1000,
            'end_ms' => ($index + 1) * 1000,
            'segments' => $segments[$ayah] ?? null,
        ];
    }

    return [
        'format' => 2,
        'kind' => 'itqan',
        'recitation_key' => $key,
        'riwayah_key' => $riwayah,
        'chapter_id' => $chapter,
        'audio' => [
            'url' => riwayahImportUrl((string) $recitation->riwayah_key, $chapter),
            'bytes' => 1024,
            'sha256' => str_repeat('a', 64),
            'measured_duration_ms' => count($ayahs) * 1000,
        ],
        'source' => 'aligner',
        'tool_version' => 'riwayah-test/1',
        'models' => null,
        'original_first_start_ms' => null,
        'ayahs' => $ayahs,
    ];
}

/**
 * @param  array<string, mixed>  $document
 */
function riwayahImportWrite(string $kind, string $key, int $chapter, array $document): void
{
    $folder = riwayahImportRoot().'/'.$kind.'/'.$key;

    File::ensureDirectoryExists($folder);
    file_put_contents(
        $folder.'/'.str_pad((string) $chapter, 3, '0', STR_PAD_LEFT).'.json',
        json_encode($document, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
    );
}

function riwayahImportRun(): TaybahImportReport
{
    return app(TaybahTimingImporter::class)->import();
}

function riwayahImportReason(TaybahImportReport $report, string $path): ?string
{
    foreach ($report->skipped as $skipped) {
        if ($skipped['path'] === $path) {
            return $skipped['reason'];
        }
    }

    return null;
}

beforeEach(function (): void {
    riwayahTestStandardNumbers();
    config(['quran.recitation_timings.path' => riwayahImportRoot()]);
    Event::fake([ResourceContentChanged::class]);
});

afterEach(function (): void {
    File::deleteDirectory(riwayahImportRoot());
    riwayahTestCleanup();
});

it('imports a valid format 2 file with segments, the set row and one version bump', function (): void {
    $recitation = riwayahImportRecitation('warsh');
    riwayahImportAudio($recitation, 108);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108, [1 => [[1, 0, 500], [2, 500, 1000]]]));

    $report = riwayahImportRun();

    $set = TaybahTimingSet::query()->sole();
    $rows = TaybahRiwayahTiming::query()->orderBy('ayah')->get();

    expect($report->imported)->toBe(1)
        ->and($report->hasProblems())->toBeFalse()
        ->and($set->source->value)->toBe('aligner')
        ->and($set->tool_version)->toBe('riwayah-test/1')
        ->and($set->original_first_start_ms)->toBeNull()
        ->and($rows->pluck('ayah')->all())->toBe([1, 2, 3])
        ->and($rows[0]->segments)->toBe([[1, 0, 500], [2, 500, 1000]])
        ->and($rows[1]->segments)->toBeNull()
        ->and(TaybahRiwayahTiming::query()->count())->toBe(3)
        ->and($recitation->fresh()->has_word_segments)->toBeTrue()
        ->and(Resource::query()->find($recitation->resource_id)->version)->toBe(4);

    Event::assertDispatchedTimes(ResourceContentChanged::class, 1);
});

it('stores ayah 0 first for Warsh and Qalun chapter 1 (the unnumbered basmala)', function (string $riwayah): void {
    $recitation = riwayahImportRecitation($riwayah);
    riwayahImportAudio($recitation, 1);
    riwayahImportWrite('itqan', '21', 1, riwayahImportDocument($recitation, 1));

    $report = riwayahImportRun();
    $rows = TaybahRiwayahTiming::query()->orderBy('ayah')->get();

    expect($report->hasProblems())->toBeFalse()
        ->and($rows)->toHaveCount(8)
        ->and($rows[0]->ayah)->toBe(0)
        ->and($rows[0]->start_ms)->toBe(0);
})->with(['warsh', 'qalun']);

it('refuses ayah rows that do not match the riwayah surah', function (string $riwayah, int $chapter, bool $dropAyahZero): void {
    $recitation = riwayahImportRecitation($riwayah);
    riwayahImportAudio($recitation, $chapter);
    $document = riwayahImportDocument($recitation, $chapter);

    if ($dropAyahZero) {
        array_shift($document['ayahs']);
    } else {
        array_unshift($document['ayahs'], ['ayah' => 0, 'start_ms' => 0, 'end_ms' => 1000, 'segments' => null]);
    }

    riwayahImportWrite('itqan', '21', $chapter, $document);

    expect(riwayahImportReason(riwayahImportRun(), 'itqan/21/'.str_pad((string) $chapter, 3, '0', STR_PAD_LEFT).'.json'))
        ->toBe('ayah rows do not match the surah');
})->with([
    'shubah chapter 1 with ayah 0' => ['shubah', 1, false],
    'warsh chapter 2 with ayah 0' => ['warsh', 2, false],
    'warsh chapter 1 without ayah 0' => ['warsh', 1, true],
]);

it('refuses a file with one ayah fewer or one more than the riwayah count', function (int $change): void {
    $recitation = riwayahImportRecitation('qalun');
    riwayahImportAudio($recitation, 112);
    $document = riwayahImportDocument($recitation, 112);

    if ($change < 0) {
        array_pop($document['ayahs']);
    } else {
        $document['ayahs'][] = ['ayah' => 5, 'start_ms' => 4000, 'end_ms' => 5000, 'segments' => null];
    }

    riwayahImportWrite('itqan', '21', 112, $document);

    expect(riwayahImportReason(riwayahImportRun(), 'itqan/21/112.json'))->toBe('ayah rows do not match the surah');
})->with(['one fewer' => [-1], 'one more' => [1]]);

it('refuses a gap, an overlap, a first start not at 0 or a start not before its end', function (string $case): void {
    $recitation = riwayahImportRecitation('shubah');
    riwayahImportAudio($recitation, 108);
    $document = riwayahImportDocument($recitation, 108);

    match ($case) {
        'gap' => $document['ayahs'][1]['start_ms'] = 1100,
        'overlap' => $document['ayahs'][1]['start_ms'] = 900,
        'first start' => $document['ayahs'][0]['start_ms'] = 100,
        'empty ayah' => $document['ayahs'][2]['start_ms'] = $document['ayahs'][2]['end_ms'],
    };

    riwayahImportWrite('itqan', '21', 108, $document);

    expect(riwayahImportReason(riwayahImportRun(), 'itqan/21/108.json'))->toBe('bad ayah range');
})->with(['gap', 'overlap', 'first start', 'empty ayah']);

it('refuses timings that do not fit the audio', function (int $measured): void {
    $recitation = riwayahImportRecitation('warsh');
    riwayahImportAudio($recitation, 108);
    $document = riwayahImportDocument($recitation, 108);
    $document['audio']['measured_duration_ms'] = $measured;
    riwayahImportWrite('itqan', '21', 108, $document);

    expect(riwayahImportReason(riwayahImportRun(), 'itqan/21/108.json'))->toBe('timings do not fit the audio');
})->with([
    'last end 2.5 s past the audio' => [500],
    'tail longer than 15 s' => [100000],
]);

it('keeps the ayah timing and nulls the segments of a row with bad segments', function (array $segments): void {
    $recitation = riwayahImportRecitation('warsh');
    riwayahImportAudio($recitation, 108);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108, [2 => $segments]));

    $report = riwayahImportRun();
    $row = TaybahRiwayahTiming::query()->where('ayah', 2)->sole();

    expect($report->hasProblems())->toBeFalse()
        ->and($report->segmentsNulled)->toBe(1)
        ->and($row->segments)->toBeNull()
        ->and($row->start_ms)->toBe(1000)
        ->and($row->end_ms)->toBe(2000);
})->with([
    'position beyond the word count' => [[[1, 0, 500], [3, 500, 1000]]],
    'position 0' => [[[0, 0, 500], [1, 500, 1000]]],
    'a non-int entry' => [[[1, '0', 500]]],
    'start not before end' => [[[1, 600, 600], [2, 600, 1000]]],
]);

it('keeps segments that leave a word without a segment (a word with no segment is allowed)', function (): void {
    $recitation = riwayahImportRecitation('warsh');
    riwayahImportAudio($recitation, 108);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108, [2 => [[1, 1000, 1500]]]));

    riwayahImportRun();

    expect(TaybahRiwayahTiming::query()->where('ayah', 2)->sole()->segments)->toBe([[1, 1000, 1500]]);
});

it('skips a file whose audio url differs and keeps the stored rows', function (): void {
    $recitation = riwayahImportRecitation('warsh');
    $audio = riwayahImportAudio($recitation, 108);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108));
    riwayahImportRun();

    $audio->update(['audio_url' => 'https://audio.example.test/other.mp3']);
    $report = riwayahImportRun();

    expect(riwayahImportReason($report, 'itqan/21/108.json'))->toBe('audio url differs')
        ->and(TaybahRiwayahTiming::query()->count())->toBe(3);
});

it('skips a file whose bytes differ from the audio size and keeps the stored rows', function (): void {
    $recitation = riwayahImportRecitation('warsh');
    $audio = riwayahImportAudio($recitation, 108);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108));
    riwayahImportRun();

    $audio->update(['size_bytes' => 2048]);
    $report = riwayahImportRun();

    expect(riwayahImportReason($report, 'itqan/21/108.json'))->toBe('size differs')
        ->and(TaybahRiwayahTiming::query()->count())->toBe(3);
});

it('refuses a partial surah file for a riwayah', function (): void {
    $recitation = riwayahImportRecitation('warsh');
    $audio = riwayahImportAudio($recitation, 108);
    $audio->update(['first_ayah' => 2, 'last_ayah' => 3]);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108));

    expect(riwayahImportReason(riwayahImportRun(), 'itqan/21/108.json'))
        ->toBe('partial surah files are not supported for riwayah timings');
});

it('is idempotent and replaces a changed surah once', function (): void {
    $recitation = riwayahImportRecitation('qalun');
    riwayahImportAudio($recitation, 108);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108));
    riwayahImportRun();

    $again = riwayahImportRun();

    expect($again->imported)->toBe(0)
        ->and($again->unchanged)->toBe(1)
        ->and($again->versionBumps)->toBe(0)
        ->and(Resource::query()->find($recitation->resource_id)->version)->toBe(4);

    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108, [1 => [[1, 0, 900], [2, 900, 1000]]]));
    $changed = riwayahImportRun();

    expect($changed->imported)->toBe(1)
        ->and($changed->versionBumps)->toBe(1)
        ->and(TaybahRiwayahTiming::query()->where('ayah', 1)->sole()->segments)->toBe([[1, 0, 900], [2, 900, 1000]])
        ->and(Resource::query()->find($recitation->resource_id)->version)->toBe(5);
});

it('makes a set stale when its audio url changes, so it is no longer served', function (): void {
    $recitation = riwayahImportRecitation('warsh');
    $audio = riwayahImportAudio($recitation, 108);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($recitation, 108));
    riwayahImportRun();

    $audio->update(['audio_url' => 'https://audio.example.test/other.mp3']);

    expect(app(TaybahTimingRepository::class)->staleSets()->pluck('chapter_id')->all())->toBe([108]);
});

it('routes by format: format 1 is for hafs, format 2 for non-hafs, riwayah must match and be supported', function (
    string $riwayah,
    string $format,
    string $fileRiwayah,
    string $reason,
): void {
    $recitation = riwayahImportRecitation($riwayah);
    riwayahImportAudio($recitation, 108);

    if ($format === '1') {
        $document = [
            'format' => 1,
            'kind' => 'itqan',
            'recitation_key' => '21',
            'chapter_id' => 108,
            'audio' => ['url' => riwayahImportUrl($riwayah, 108), 'bytes' => 1024, 'sha256' => str_repeat('a', 64), 'measured_duration_ms' => 3000],
            'source' => 'itqan_published',
            'tool_version' => 'riwayah-test/1',
            'models' => null,
            'original_first_start_ms' => null,
            'ayahs' => [['verse_key' => '108:1', 'verse_id' => 1, 'start_ms' => 0, 'end_ms' => 1000, 'segments' => null]],
        ];
    } else {
        $document = riwayahImportDocument($recitation, 108, [], $riwayah === 'hafs' ? 'warsh' : null);
        $document['riwayah_key'] = $fileRiwayah;
    }

    riwayahImportWrite('itqan', '21', 108, $document);

    expect(riwayahImportReason(riwayahImportRun(), 'itqan/21/108.json'))->toBe($reason);
})->with([
    'format 1 for a warsh recitation' => ['warsh', '1', '', 'format 1 is for hafs recitations'],
    'format 2 for a hafs recitation' => ['hafs', '2', 'hafs', 'format 2 is for non-hafs recitations'],
    'riwayah differs from the recitation' => ['warsh', '2', 'qalun', 'riwayah differs from the recitation'],
    'al-Duri is not supported' => ['warsh', '2', 'duri', 'riwayah not supported'],
]);

it('refuses an unknown format number', function (): void {
    $recitation = riwayahImportRecitation('warsh');
    riwayahImportAudio($recitation, 108);
    riwayahImportWrite('itqan', '21', 108, ['format' => 3] + riwayahImportDocument($recitation, 108));

    expect(riwayahImportReason(riwayahImportRun(), 'itqan/21/108.json'))->toBe('unsupported format');
});

it('imports only the given folder with --kind and --key, exits 0 when clean and 1 when anything is skipped', function (): void {
    $warsh = riwayahImportRecitation('warsh', '21');
    riwayahImportAudio($warsh, 108);
    riwayahImportWrite('itqan', '21', 108, riwayahImportDocument($warsh, 108));

    $other = riwayahImportRecitation('qalun', '22');
    riwayahImportAudio($other, 108);
    riwayahImportWrite('itqan', '22', 108, riwayahImportDocument($other, 108));

    expect(Artisan::call('recitation-timings:import', ['--kind' => 'itqan', '--key' => '21']))->toBe(0)
        ->and(TaybahTimingSet::query()->where('recitation_id', $warsh->id)->count())->toBe(1)
        ->and(TaybahTimingSet::query()->where('recitation_id', $other->id)->count())->toBe(0);

    riwayahImportWrite('itqan', '22', 108, ['format' => 3]);

    expect(Artisan::call('recitation-timings:import', ['--kind' => 'itqan', '--key' => '22']))->toBe(1);
});
