<?php

declare(strict_types=1);

require_once __DIR__.'/../../Support/ItqanTestManifest.php';
require_once __DIR__.'/../../Support/Mp3QuranTestManifest.php';

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Events\ResourceContentChanged;
use App\Domains\Content\Models\ChapterAudioFile;
use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\Resource;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

/*
| The itqan:import command (ADR 0124). Every assertion on the import goes through the command, so a passing run proves the
| command builds the importer and the manifest with the itqan profile. Fixtures are placeholders.
*/

beforeEach(function (): void {
    Http::preventStrayRequests();
    Event::fake([ResourceContentChanged::class]);
    config([
        'quran.itqan_released_recitations' => [],
        'quran.itqan_duplicates' => [],
        'quran.mp3quran_held_moshafs' => [],
        'quran.mp3quran_duplicates' => [],
    ]);
});

function itqanResource(int $recitationId): ?Resource
{
    return Resource::query()
        ->where('source_id', ContentSource::query()->where('code', 'itqan')->value('id'))
        ->where('group', ResourceGroup::ChapterRecitations)
        ->where('source_key', (string) $recitationId)
        ->first();
}

/**
 * Runs the command and returns its exit code and output.
 *
 * @param  array<string, mixed>  $options
 * @return array{0: int, 1: string}
 */
function itqanRun(array $options = []): array
{
    $code = Artisan::call('itqan:import', $options);

    return [$code, Artisan::output()];
}

/**
 * The number in the command's table row with this label (the report's metric). -1 when the row is missing.
 */
function itqanCount(string $output, string $label): int
{
    return preg_match('/\|\s*'.preg_quote($label, '/').'\s*\|\s*(\d+)\s*\|/', $output, $matches) === 1
        ? (int) $matches[1]
        : -1;
}

it('imports a recitation hidden with reason held, its files kept, and not served by the manifest endpoint', function (): void {
    itqanTestManifest([itqanTestRecitation(1, [1, 2])]);

    [$code, $output] = itqanRun();
    $this->artisan('content:ensure-packs')->assertSuccessful();

    $resource = itqanResource(1);
    $ids = collect($this->getJson('/api/v1/content/manifest')->json('resources'))->pluck('id')->all();

    expect($code)->toBe(0)
        ->and(itqanCount($output, 'hidden (not released)'))->toBe(1)
        ->and($resource)->not->toBeNull()
        ->and($resource->is_active)->toBeFalse()
        ->and($resource->unavailable_reason)->toBe('held')
        ->and($resource->name)->toBe('Fixture Itqan Recitation 1')
        ->and(ChapterAudioFile::query()->where('recitation_id', $resource->recitation->id)->count())->toBe(2)
        ->and($ids)->not->toContain($resource->id);
    Event::assertNotDispatched(ResourceContentChanged::class);
});

it('imports a released recitation active, with a version bump, one event and a pack served by the manifest endpoint', function (): void {
    config(['quran.itqan_released_recitations' => [1]]);
    itqanTestManifest([itqanTestRecitation(1, [1, 2])]);

    [$code] = itqanRun();
    $this->artisan('content:ensure-packs')->assertSuccessful();

    $resource = itqanResource(1);
    $ids = collect($this->getJson('/api/v1/content/manifest')->json('resources'))->pluck('id')->all();

    expect($code)->toBe(0)
        ->and($resource->is_active)->toBeTrue()
        ->and($resource->unavailable_reason)->toBeNull()
        ->and($resource->version)->toBe(1)
        ->and(ContentPack::query()->where('resource_id', $resource->id)->exists())->toBeTrue()
        ->and($ids)->toContain($resource->id);
    Event::assertDispatchedTimes(ResourceContentChanged::class, 1);
});

it('hides a recitation listed in the duplicates list as duplicate_of_qf, and the duplicate wins over the released list', function (): void {
    config([
        'quran.itqan_released_recitations' => [1],
        'quran.itqan_duplicates' => [1 => '7'],
    ]);
    itqanTestManifest([itqanTestRecitation(1, [1])]);

    [$code] = itqanRun();

    expect($code)->toBe(0)
        ->and(itqanResource(1)->is_active)->toBeFalse()
        ->and(itqanResource(1)->unavailable_reason)->toBe('duplicate_of_qf:7');
});

it('is idempotent: a second run writes nothing and bumps nothing', function (): void {
    config(['quran.itqan_released_recitations' => [1]]);
    itqanTestManifest([itqanTestRecitation(1, [1, 2])]);
    itqanRun();
    $before = itqanResource(1);

    [$code, $output] = itqanRun();
    $after = itqanResource(1);

    expect($code)->toBe(0)
        ->and(itqanCount($output, 'unchanged'))->toBe(1)
        ->and(itqanCount($output, 'created'))->toBe(0)
        ->and(itqanCount($output, 'updated'))->toBe(0)
        ->and($after->version)->toBe($before->version)
        ->and($after->changes_floor_version)->toBe($before->changes_floor_version)
        ->and($after->synced_at?->toIso8601String())->toBe($before->synced_at?->toIso8601String());
    Event::assertDispatchedTimes(ResourceContentChanged::class, 1);
});

it('lists a partial recitation\'s missing surahs and imports the rest', function (): void {
    itqanTestManifest([itqanTestRecitation(1, [1, 2], ['surah_list' => [1, 2, 3]])]);

    [$code, $output] = itqanRun();

    expect($code)->toBe(0)
        ->and(itqanCount($output, 'surahs listed without a file'))->toBe(1)
        ->and(ChapterAudioFile::query()->where('chapter_id', 3)->exists())->toBeFalse()
        ->and(ChapterAudioFile::query()->count())->toBe(2);
});

it('gives itqan file ids as 1500000000 + recitation * 1000 + surah, with the manifest size', function (): void {
    itqanTestManifest([itqanTestRecitation(198, [1, 114])]);

    [$code] = itqanRun();

    $files = ChapterAudioFile::query()->orderBy('id')->get();

    expect($code)->toBe(0)
        ->and($files->pluck('id')->all())->toBe([1_500_198_001, 1_500_198_114])
        ->and($files->pluck('size_bytes')->all())->toBe([3001, 3114]);
});

it('writes qirat Hafs and riwayah_key hafs for a Hafs recitation', function (): void {
    config(['quran.itqan_released_recitations' => [1]]);
    itqanTestManifest([itqanTestRecitation(1, [1])]);

    itqanRun();

    $recitation = Recitation::query()->where('resource_id', itqanResource(1)->id)->sole();

    expect($recitation->qirat)->toBe('Hafs')
        ->and($recitation->riwayah_key)->toBe('hafs');
});

it('writes the qirat and riwayah_key of a shipped non-Hafs riwayah', function (): void {
    config([
        'quran.itqan_released_recitations' => [1],
        'quran.itqan_riwayat' => [
            'حفص عن عاصم' => ['key' => 'hafs', 'qirat' => 'Hafs'],
            'ورش عن نافع' => ['key' => 'warsh', 'qirat' => 'Warsh'],
        ],
    ]);
    itqanTestManifest([itqanTestRecitation(1, [1], ['riwayah' => 'ورش عن نافع', 'moshaf_name' => 'ورش عن نافع'])]);

    [$code] = itqanRun();

    $recitation = Recitation::query()->where('resource_id', itqanResource(1)->id)->sole();

    expect($code)->toBe(0)
        ->and($recitation->qirat)->toBe('Warsh')
        ->and($recitation->riwayah_key)->toBe('warsh');
});

it('skips a recitation of a riwayah that is not shipped, and writes nothing for it', function (): void {
    // al-Duri is held (ADR 0124 plan N2): not in quran.itqan_riwayat. Warsh and Qalun are shipped since step 13.
    itqanTestManifest([itqanTestRecitation(1, [1], ['riwayah' => 'الدوري عن أبي عمرو', 'moshaf_name' => 'الدوري'])]);

    [$code, $output] = itqanRun();

    expect($code)->toBe(1)
        ->and($output)->toContain('recitation 1: riwayah is not a shipped riwayah')
        ->and(itqanResource(1))->toBeNull()
        ->and(ChapterAudioFile::query()->count())->toBe(0);
});

it('refuses a manifest whose source is mp3quran and writes nothing', function (): void {
    config(['quran.itqan_released_recitations' => [1]]);
    itqanTestManifest([itqanTestRecitation(1, [1])], 'mp3quran');

    [$code, $output] = itqanRun();

    expect($code)->toBe(1)
        ->and($output)->toContain('wrong schema or source')
        ->and(itqanResource(1))->toBeNull()
        ->and(ChapterAudioFile::query()->count())->toBe(0);
});

it('refuses a missing manifest and names the Itqan path', function (): void {
    config(['quran.itqan_manifest_path' => base_path('storage/framework/testing/no-such-itqan-manifest.json')]);

    [$code, $output] = itqanRun();

    expect($code)->toBe(1)
        ->and($output)->toContain('The Itqan manifest is missing');
});

it('keeps an mp3quran recitation with the same source key active and unchanged, and an itqan removal touches only itqan rows', function (): void {
    config(['quran.itqan_released_recitations' => [7, 8]]);
    mp3QuranTestManifest([mp3QuranTestMoshaf(7, [1])]);
    Artisan::call('mp3quran:import');
    $mp3Before = Resource::query()->where('source_key', '7')->firstOrFail();

    itqanTestManifest([itqanTestRecitation(7, [1]), itqanTestRecitation(8, [1])]);
    itqanRun();
    expect(itqanResource(7)->is_active)->toBeTrue();

    itqanTestManifest([itqanTestRecitation(7, [1])]);
    [$code, $output] = itqanRun();

    $mp3After = Resource::query()->find($mp3Before->id);

    expect($code)->toBe(0)
        ->and(itqanCount($output, 'deactivated'))->toBe(1)
        ->and(itqanResource(8)->unavailable_reason)->toBe('removed_from_manifest')
        ->and($mp3After->is_active)->toBeTrue()
        ->and($mp3After->version)->toBe($mp3Before->version);
});

it('gives an mp3quran import qirat Hafs and riwayah_key hafs', function (): void {
    mp3QuranTestManifest([mp3QuranTestMoshaf(7, [1])]);

    Artisan::call('mp3quran:import');

    $recitation = Recitation::query()->where('resource_id', Resource::query()->where('source_key', '7')->sole()->id)->sole();

    expect($recitation->qirat)->toBe('Hafs')
        ->and($recitation->riwayah_key)->toBe('hafs');
});
