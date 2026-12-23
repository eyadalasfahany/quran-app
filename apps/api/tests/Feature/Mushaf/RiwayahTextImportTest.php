<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Jobs\BuildContentPackJob;
use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Services\ContentDeliveryService;
use App\Domains\Mushaf\Exceptions\RiwayahTextException;
use App\Domains\Mushaf\Services\RiwayahTextImporter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Storage;

require_once __DIR__.'/../../Support/RiwayahTextFixtures.php';

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Storage::fake('local');
    riwayahTextUse(resource_path('riwayah-text'));
});

afterEach(function (): void {
    riwayahTextCleanup();
});

/**
 * @return list<resource>
 */
function riwayahTextImportedResources(): array
{
    return Resource::query()->where('group', ResourceGroup::RiwayahText->value)->orderBy('source_key')->get()->all();
}

it('creates the granted source the import references', function (): void {
    $source = ContentSource::query()->where('code', 'itqan-riwayah-text')->first();

    expect($source)->not->toBeNull()
        ->and($source->permission_status)->toBe(PermissionStatus::Granted)
        ->and($source->licence_url)->toBe('https://creativecommons.org/licenses/by-nc-nd/4.0/');
});

it('writes one active resource per riwayah with Arabic and English names, at version 1', function (): void {
    $results = app(RiwayahTextImporter::class)->run(deferPack: true);
    $resources = riwayahTextImportedResources();

    expect(array_map(fn ($result) => $result->key, $results))->toBe(['shubah', 'warsh', 'qalun'])
        ->and(array_map(fn ($result) => $result->version, $results))->toBe([1, 1, 1])
        ->and(array_map(fn (Resource $resource) => $resource->source_key, $resources))->toBe(['qalun', 'shubah', 'warsh'])
        ->and($resources[0]->name)->toBe('Qalun')
        ->and($resources[0]->name_ar)->toBe('قالون')
        ->and($resources[1]->name_ar)->toBe('شعبة')
        ->and($resources[2]->name)->toBe('Warsh')
        ->and($resources[2]->is_active)->toBeTrue()
        ->and($resources[2]->version)->toBe(1)
        ->and($resources[2]->changes_floor_version)->toBe(1);
});

it('writes nothing on a second run when the files did not change', function (): void {
    app(RiwayahTextImporter::class)->run(deferPack: true);
    $before = riwayahTextImportedResources();
    $results = app(RiwayahTextImporter::class)->run(deferPack: true);

    expect(array_map(fn ($result) => $result->outcome->value, $results))->toBe(['unchanged', 'unchanged', 'unchanged'])
        ->and(array_map(fn (Resource $resource) => $resource->version, riwayahTextImportedResources()))
        ->toBe(array_map(fn (Resource $resource) => $resource->version, $before))
        ->and(count(riwayahTextImportedResources()))->toBe(3);
});

it('bumps only the version of the riwayah whose font changed', function (): void {
    app(RiwayahTextImporter::class)->run(deferPack: true);

    $directory = riwayahTextCopy();
    riwayahTextUse($directory);
    file_put_contents($directory.'/shubah.ttf', "\0", FILE_APPEND);
    riwayahTextRecordFile($directory, 'shubah', 'font');

    $results = app(RiwayahTextImporter::class)->run(deferPack: true);
    $versions = [];

    foreach (riwayahTextImportedResources() as $resource) {
        $versions[$resource->source_key] = $resource->version;
    }

    expect(array_map(fn ($result) => $result->outcome->value, $results))->toBe(['updated', 'unchanged', 'unchanged'])
        ->and($versions)->toEqualCanonicalizing(['shubah' => 2, 'warsh' => 1, 'qalun' => 1]);
});

it('writes nothing when one file fails its manifest check', function (): void {
    $directory = riwayahTextCopy();
    riwayahTextUse($directory);
    file_put_contents($directory.'/warsh.ttf', "\0", FILE_APPEND);

    expect(fn () => app(RiwayahTextImporter::class)->run(deferPack: true))->toThrow(RiwayahTextException::class);
    expect(riwayahTextImportedResources())->toBe([]);
});

it('queues a pack build without --defer-pack and queues none with it', function (): void {
    Bus::fake();

    $this->artisan('riwayah-text:import', ['--defer-pack' => true])->assertSuccessful();
    Bus::assertNotDispatched(BuildContentPackJob::class);

    $this->artisan('riwayah-text:import')->assertSuccessful()
        ->expectsOutputToContain('shubah');
    Bus::assertDispatchedTimes(BuildContentPackJob::class, 0);
});

it('builds a missing pack with content:ensure-packs and builds it again when its file is gone', function (): void {
    $this->artisan('riwayah-text:import', ['--defer-pack' => true])->assertSuccessful();

    $this->artisan('content:ensure-packs')->assertSuccessful()
        ->expectsOutputToContain('built=3, skipped=0, failed=0')
        ->doesntExpectOutputToContain('SKIP');

    $pack = ContentPack::query()->whereHas('resource', fn ($query) => $query->where('source_key', 'warsh'))->firstOrFail();
    expect(Storage::disk('local')->exists($pack->path))->toBeTrue();

    Storage::disk('local')->delete($pack->path);

    $this->artisan('content:ensure-packs')->assertSuccessful()
        ->expectsOutputToContain('OK '.$pack->resource_id);

    expect(Storage::disk('local')->exists($pack->path))->toBeTrue();
});

it('lists the three riwayat in the content manifest once their packs are built', function (): void {
    $this->artisan('riwayah-text:import', ['--defer-pack' => true])->assertSuccessful();
    $this->artisan('content:ensure-packs')->assertSuccessful();

    $entries = array_values(array_filter(
        app(ContentDeliveryService::class)->manifest()->resources,
        fn ($entry): bool => $entry->group === ResourceGroup::RiwayahText,
    ));
    $keys = array_map(fn ($entry): string => $entry->sourceKey, $entries);
    sort($keys);

    expect($keys)->toBe(['qalun', 'shubah', 'warsh'])
        ->and($entries[0]->packSizeBytes)->toBeGreaterThan(0);
});
