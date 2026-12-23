<?php

declare(strict_types=1);

use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Content\Packs\RawPackStore;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

require_once __DIR__.'/../../Support/RiwayahTextFixtures.php';

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Storage::fake('local');
});

function rawPackStoreTempFile(string $bytes): string
{
    $path = storage_path('app/tmp/raw-pack-store-'.bin2hex(random_bytes(6)).'.sqlite');
    @mkdir(dirname($path), 0775, true);
    file_put_contents($path, $bytes);

    return $path;
}

it('returns no pack and writes nothing when no row exists', function (): void {
    $resource = riwayahTextResource('shubah');

    expect(app(RawPackStore::class)->existing($resource))->toBeNull();
});

it('deletes a row whose file is missing, so the pack can be recorded again', function (): void {
    $resource = riwayahTextResource('shubah');
    ContentPack::query()->create([
        'resource_id' => $resource->id,
        'version' => $resource->version,
        'path' => 'packs/'.$resource->id.'/1.sqlite',
        'size_bytes' => 1,
        'sha256' => str_repeat('a', 64),
        'row_count' => 1,
        'schema_version' => 1,
        'built_at' => now(),
        'has_word_boxes' => false,
    ]);

    expect(app(RawPackStore::class)->existing($resource))->toBeNull()
        ->and(ContentPack::query()->count())->toBe(0);
});

it('returns the recorded pack when its file is on disk', function (): void {
    $resource = riwayahTextResource('shubah');
    $temp = rawPackStoreTempFile('pack bytes');
    $store = app(RawPackStore::class);
    $data = $store->publish($resource, $store->path($resource), $temp, 'riwayah text', 3, CarbonImmutable::now('UTC'), 1, false);

    expect($store->existing($resource)?->sha256)->toBe($data->sha256)
        ->and($data->path)->toBe('packs/'.$resource->id.'/1.sqlite')
        ->and($data->rowCount)->toBe(3);
});

it('stores the file and records the row with the given schema version and word boxes flag', function (): void {
    $resource = riwayahTextResource('warsh');
    $temp = rawPackStoreTempFile('pack bytes');
    $store = app(RawPackStore::class);

    $store->publish($resource, $store->path($resource), $temp, 'tajweed', 2, CarbonImmutable::now('UTC'), 7, true);
    $pack = ContentPack::query()->where('resource_id', $resource->id)->firstOrFail();

    expect(Storage::disk('local')->get($pack->path))->toBe('pack bytes')
        ->and($pack->schema_version)->toBe(7)
        ->and($pack->has_word_boxes)->toBeTrue()
        ->and($pack->sha256)->toBe(hash('sha256', 'pack bytes'));
});

it('names the pack kind when the temporary file cannot be read, and records nothing', function (): void {
    $resource = riwayahTextResource('warsh');
    $store = app(RawPackStore::class);

    expect(fn () => $store->publish($resource, $store->path($resource), storage_path('app/tmp/missing-'.bin2hex(random_bytes(4)).'.sqlite'), 'content', 1, CarbonImmutable::now('UTC'), 1, false))
        ->toThrow(PackBuildException::class, 'Could not read the temporary pack.');
    expect(ContentPack::query()->count())->toBe(0);
});

it('refuses to record a version nobody built, and removes nothing it did not store', function (): void {
    $resource = riwayahTextResource('qalun');

    expect(fn () => app(RawPackStore::class)->recordedByOther($resource, 'packs/'.$resource->id.'/1.sqlite'))
        ->toThrow(PackBuildException::class, 'Could not record the content pack.');
});
