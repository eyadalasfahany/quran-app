<?php

declare(strict_types=1);

use App\Domains\Content\Models\PrayerFiqhItem;
use App\Domains\Content\Models\PrayerFiqhReference;
use App\Domains\Content\Models\PrayerFiqhTopic;
use App\Domains\Content\Models\Resource;
use App\Domains\PrayerFiqh\Data\ImportReport;
use App\Domains\PrayerFiqh\Services\PrayerFiqhImporter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;

uses(RefreshDatabase::class);

function prayerFiqhFixturePath(): string
{
    return base_path('tests/Fixtures/prayer-fiqh/catalogue-fixture.json');
}

it('imports the fixture without a permission gate', function (): void {
    Bus::fake();

    $path = prayerFiqhFixturePath();
    $report = app(PrayerFiqhImporter::class)->run($path, deferPack: true);

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['topics'] ?? null)->toBe(2)
        ->and($report->content['items'] ?? null)->toBe(3)
        ->and($report->content['references'] ?? null)->toBe(1);

    $resourceId = $report->content['resource_id'] ?? null;
    expect($resourceId)->toBeInt();

    expect(PrayerFiqhTopic::query()->where('resource_id', $resourceId)->count())->toBe(2)
        ->and(PrayerFiqhItem::query()->where('resource_id', $resourceId)->count())->toBe(3)
        ->and(PrayerFiqhReference::query()->where('resource_id', $resourceId)->count())->toBe(1);
});

it('accepts dry-run without writing rows', function (): void {
    $path = prayerFiqhFixturePath();

    $report = app(PrayerFiqhImporter::class)->run($path, dryRun: true);

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['dry_run'] ?? null)->toBeTrue()
        ->and(PrayerFiqhTopic::query()->count())->toBe(0);
});

it('rejects invalid json', function (): void {
    $directory = storage_path('framework/testing/prayer-fiqh-import');
    if (! is_dir($directory)) {
        mkdir($directory, 0777, true);
    }

    $path = $directory.DIRECTORY_SEPARATOR.'invalid.json';
    file_put_contents($path, '{not json');

    $report = app(PrayerFiqhImporter::class)->run($path);

    expect($report->status)->toBe(ImportReport::STATUS_INVALID);
});

it('keeps the resource version when the fingerprint is unchanged', function (): void {
    Bus::fake();

    $path = prayerFiqhFixturePath();
    $first = app(PrayerFiqhImporter::class)->run($path, deferPack: true);
    $resource = Resource::query()->findOrFail($first->content['resource_id']);
    $version = $resource->version;

    $second = app(PrayerFiqhImporter::class)->run($path, deferPack: true);

    expect($first->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($second->status)->toBe(ImportReport::STATUS_UNCHANGED)
        ->and($resource->fresh()->version)->toBe($version);
});

it('runs the artisan command successfully on the fixture', function (): void {
    Bus::fake();

    $this->artisan('prayer-fiqh:import', [
        'path' => prayerFiqhFixturePath(),
        '--defer-pack' => true,
    ])->assertSuccessful();
});

it('quotes Quran references byte for byte from the Tanzil text', function (): void {
    $catalogue = json_decode((string) file_get_contents(database_path('data/prayer-fiqh/catalogue.json')), true, 512, JSON_THROW_ON_ERROR);
    $tanzil = (string) file_get_contents(database_path('data/quran/tanzil-quran-simple-1.1.txt'));
    $verses = array_map(
        static fn (string $line): string => explode('|', $line, 3)[2] ?? '',
        preg_split('/\R/u', trim($tanzil)) ?: [],
    );

    $quotes = [];
    foreach ($catalogue['topics'] as $topic) {
        foreach ($topic['items'] as $item) {
            foreach ($item['references'] as $reference) {
                $quotes[] = $reference['quote_ar'];
            }
        }
    }

    expect($quotes)->not->toBeEmpty();
    foreach ($quotes as $quote) {
        expect($verses)->toContain($quote);
    }
});

it('imports the committed catalogue with nine topics', function (): void {
    Bus::fake();

    $path = database_path('data/prayer-fiqh/catalogue.json');

    if (! is_file($path)) {
        $this->markTestSkipped('catalogue.json is not committed yet.');
    }

    $report = app(PrayerFiqhImporter::class)->run($path, deferPack: true);

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['topics'] ?? null)->toBe(9);
});
