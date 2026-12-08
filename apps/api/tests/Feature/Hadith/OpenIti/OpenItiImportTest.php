<?php

declare(strict_types=1);

use App\Domains\Content\Models\ContentSource;
use App\Domains\Hadith\Models\HadithCollection;
use App\Domains\Hadith\Models\HadithEntry;
use App\Domains\Hadith\Overlay\HadithDataFiles;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

require_once __DIR__.'/OpenItiCollectionPlannerTest.php';

uses(RefreshDatabase::class);

/*
| hadith:import of an OpenITI collection (plan hadith-musnad-ahmad §4, §7): no download, the committed data file read through
| its pin, the rows written under the openiti source. The fixture is the planner's placeholder file, registered under the real
| slug «ahmad» with its pin overridden. Placeholder text only.
*/

function openitiImportDirectory(): string
{
    return storage_path('framework/testing/openiti-import-'.getmypid());
}

function openitiImportReportPath(): string
{
    return storage_path('framework/testing/openiti-import-report-'.getmypid().'.json');
}

/**
 * The placeholder data file, written as «ahmad» and pinned in config.
 */
function openitiImportUse(): void
{
    $data = openitiPlannerData();
    $data['slug'] = 'ahmad';
    $bytes = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);

    File::ensureDirectoryExists(openitiImportDirectory().'/openiti');
    File::put(openitiImportDirectory().'/openiti/ahmad.json', $bytes);

    config([
        'hadith.openiti_collections.ahmad' => [
            'path' => OPENITI_PLANNER_SOURCE_PATH,
            'sha256' => OPENITI_PLANNER_SOURCE_SHA,
            'title_ar' => 'FIXTURE title — not a book',
            'title_en' => 'FIXTURE title (en)',
            'author_ar' => 'FIXTURE author',
            'author_en' => 'FIXTURE author (en)',
            'edition' => 'FIXTURE edition',
            'unit' => 'FIXTURE unit',
        ],
    ]);
    openitiImportPin(hash('sha256', $bytes));

    app()->instance(HadithDataFiles::class, new HadithDataFiles(openitiImportDirectory()));
}

function openitiImportPin(string $pin): void
{
    $pins = (array) config('hadith.data_files', []);
    $pins['openiti/ahmad.json'] = $pin;
    config(['hadith.data_files' => $pins]);
}

function openitiImportCommand(array $arguments = []): int
{
    return Artisan::call('hadith:import', ['--collection' => ['ahmad'], '--report' => openitiImportReportPath()] + $arguments);
}

/**
 * @return array<string, mixed>
 */
function openitiImportReport(): array
{
    return json_decode((string) File::get(openitiImportReportPath()), true, 512, JSON_THROW_ON_ERROR);
}

beforeEach(function (): void {
    Http::preventStrayRequests();
    Storage::fake('local');
    openitiImportUse();
});

afterEach(function (): void {
    File::deleteDirectory(openitiImportDirectory());
    File::delete(openitiImportReportPath());
});

it('imports the OpenITI collection with its pack, under the openiti source, and reports counts only', function (): void {
    expect(openitiImportCommand(['--build-packs' => true]))->toBe(0);

    $report = openitiImportReport();
    $collection = HadithCollection::query()->where('slug', 'ahmad')->firstOrFail();
    $openitiId = (int) ContentSource::query()->where('code', 'openiti')->value('id');

    expect($report['collections'][0]['slug'])->toBe('ahmad')
        ->and($report['collections'][0]['status'])->toBe('imported')
        ->and($report['collections'][0]['resource']['pack']['built'])->toBeTrue()
        ->and($collection->total_hadith)->toBe(7)
        ->and($collection->books_count)->toBe(2)
        ->and($collection->unavailable_count)->toBe(3)
        ->and($collection->is_complete)->toBeTrue()
        ->and($collection->source_code)->toBe('openiti')
        ->and(HadithEntry::query()->where('resource_id', $collection->resource_id)->where('source_id', $openitiId)->count())->toBe(7)
        ->and(json_encode($report, JSON_THROW_ON_ERROR))->not->toContain('FIXTURE text');
});

it('writes nothing when the unchanged file is imported again', function (): void {
    expect(openitiImportCommand())->toBe(0);
    $version = (int) DB::table('resources')->where('source_key', 'ahmad')->value('version');

    expect(openitiImportCommand())->toBe(0)
        ->and(openitiImportReport()['collections'][0]['status'])->toBe('unchanged')
        ->and((int) DB::table('resources')->where('source_key', 'ahmad')->value('version'))->toBe($version);
});

it('refuses a data file that differs from its pin, and leaves the stored rows as they were', function (): void {
    expect(openitiImportCommand())->toBe(0);
    $version = (int) DB::table('resources')->where('source_key', 'ahmad')->value('version');

    openitiImportPin(str_repeat('0', 64));

    expect(openitiImportCommand())->toBe(1);

    $result = openitiImportReport()['collections'][0];

    expect($result['status'])->toBe('failed')
        ->and($result['failure'])->toContain('sha_mismatch')
        ->and((int) DB::table('resources')->where('source_key', 'ahmad')->value('version'))->toBe($version)
        ->and(HadithEntry::query()->count())->toBe(7);
});

it('refuses an OpenITI collection that has no pin', function (): void {
    openitiImportPin('');
    config(['hadith.data_files' => array_diff_key((array) config('hadith.data_files'), ['openiti/ahmad.json' => true])]);

    expect(openitiImportCommand())->toBe(1)
        ->and(openitiImportReport()['collections'][0]['failure'])->toContain('openiti_pin_missing');
});

it('lists the imported collection on the collections endpoint once its pack exists', function (): void {
    expect(openitiImportCommand(['--build-packs' => true]))->toBe(0);

    $this->getJson('/api/v1/hadith/collections')
        ->assertOk()
        ->assertJsonPath('data.0.slug', 'ahmad')
        ->assertJsonCount(1, 'data');

    $this->getJson('/api/v1/hadith/collections/ahmad/books')
        ->assertOk()
        ->assertJsonCount(2, 'data');
});
