<?php

declare(strict_types=1);

use Illuminate\Support\Facades\File;

/*
| hadith:build-openiti (plan hadith-musnad-ahmad §4, §5; ADR 0112). A placeholder fixture under a fixture slug; the pin is
| overridden per test. Output goes to temp folders (--data-dir for the data file, the testing storage path for the report).
*/

const OPENITI_FIXTURE_SLUG = 'fixturebook';
const OPENITI_FIXTURE_PATH = 'FIXTURE/FIXTURE.Book.mARkdown';

function openitiBuildDirectory(): string
{
    return storage_path('framework/testing/openiti-build-'.getmypid());
}

function openitiBuildFixtureBytes(): string
{
    return implode("\n", [
        '### | FIXTURE book 1',
        '# 1 - FIXTURE text 1 (1) — not a hadith',
        '# 3 - FIXTURE text 3 — not a hadith',
        '# 3 - FIXTURE text 3 again — not a hadith',
    ])."\n";
}

/**
 * Writes the placeholder file and registers a fixture slug whose pin is the file's SHA-256.
 */
function openitiBuildPin(string $bytes): void
{
    File::put(openitiBuildDirectory().'/'.OPENITI_FIXTURE_PATH, $bytes);
    config([
        'hadith.openiti_collections.'.OPENITI_FIXTURE_SLUG => [
            'path' => OPENITI_FIXTURE_PATH,
            'sha256' => hash('sha256', $bytes),
            'title_ar' => 'FIXTURE title — not a book',
            'author_ar' => 'FIXTURE author',
            'edition' => 'FIXTURE edition',
            'unit' => '/^# (?<mark>(?:(?:\(•\)|[*•°]) ?)*)(?:(?<dots>\. \. \/) ?)?(?<n>[0-9]+)(?:، (?<n2>[0-9]+))?(?: ?\/ ?(?<sub>[0-9]+))?(?: ms[0-9]+)? ?-/u',
            'book' => '/^### \| (?<t>.+)$/u',
            'chapter' => '/^### \|\| (?<t>.+)$/u',
            'chapter_fold' => '/^### \|\|\|+ (?<t>.+)$/u',
            'transparent' => '/^# (?:PageV[0-9]+P[0-9]+\s*)+$/u',
            'excluded' => null,
        ],
    ]);
}

function openitiBuildDataDirectory(): string
{
    return openitiBuildDirectory().'/data';
}

beforeEach(function (): void {
    app()->useStoragePath(storage_path('framework/testing/openiti-storage-'.getmypid()));
    File::ensureDirectoryExists(dirname(openitiBuildDirectory().'/'.OPENITI_FIXTURE_PATH));
});

afterEach(function (): void {
    File::deleteDirectory(openitiBuildDirectory());
    File::deleteDirectory(storage_path('framework/testing/openiti-storage-'.getmypid()));
});

it('refuses to run in production before any file is read', function (): void {
    app()['env'] = 'production';

    $this->artisan('hadith:build-openiti', ['slug' => [OPENITI_FIXTURE_SLUG], '--openiti-dir' => openitiBuildDirectory(), '--data-dir' => openitiBuildDataDirectory()])
        ->expectsOutputToContain('disabled in production')
        ->assertFailed();

    expect(File::exists(openitiBuildDataDirectory().'/'.OPENITI_FIXTURE_SLUG.'.json'))->toBeFalse();
});

it('fails for a slug that is not configured', function (): void {
    $this->artisan('hadith:build-openiti', ['slug' => ['nosuchslug'], '--openiti-dir' => openitiBuildDirectory(), '--data-dir' => openitiBuildDataDirectory()])
        ->expectsOutputToContain('openiti_collection_unknown')
        ->assertFailed();
});

it('refuses a config without a unit pattern', function (): void {
    openitiBuildPin(openitiBuildFixtureBytes());
    config(['hadith.openiti_collections.'.OPENITI_FIXTURE_SLUG.'.unit' => null]);

    $this->artisan('hadith:build-openiti', ['slug' => [OPENITI_FIXTURE_SLUG], '--openiti-dir' => openitiBuildDirectory(), '--data-dir' => openitiBuildDataDirectory()])
        ->expectsOutputToContain('openiti_unit_missing')
        ->assertFailed();
});

it('refuses a file whose SHA-256 differs from the pin and writes nothing', function (): void {
    openitiBuildPin(openitiBuildFixtureBytes());
    config(['hadith.openiti_collections.'.OPENITI_FIXTURE_SLUG.'.sha256' => str_repeat('0', 64)]);

    $this->artisan('hadith:build-openiti', ['slug' => [OPENITI_FIXTURE_SLUG], '--openiti-dir' => openitiBuildDirectory(), '--data-dir' => openitiBuildDataDirectory()])
        ->expectsOutputToContain('differs from its pin')
        ->assertFailed();

    expect(File::exists(openitiBuildDataDirectory().'/'.OPENITI_FIXTURE_SLUG.'.json'))->toBeFalse()
        ->and(File::exists(storage_path('app/hadith/proposals/openiti/'.OPENITI_FIXTURE_SLUG.'.report.json')))->toBeFalse();
});

it('writes the data file and a counts-only report', function (): void {
    $bytes = openitiBuildFixtureBytes();
    openitiBuildPin($bytes);

    $this->artisan('hadith:build-openiti', ['slug' => [OPENITI_FIXTURE_SLUG], '--openiti-dir' => openitiBuildDirectory(), '--data-dir' => openitiBuildDataDirectory()])
        ->expectsOutputToContain('fixturebook: entries 3')
        ->assertSuccessful();

    $dataPath = openitiBuildDataDirectory().'/'.OPENITI_FIXTURE_SLUG.'.json';
    $dataBytes = (string) File::get($dataPath);
    $data = json_decode($dataBytes, true, 512, JSON_THROW_ON_ERROR);

    expect($data['format'])->toBe(1)
        ->and($data['slug'])->toBe(OPENITI_FIXTURE_SLUG)
        ->and($data['licence'])->toBe('CC BY-NC-SA 4.0')
        ->and($data['source']['sha256'])->toBe(hash('sha256', $bytes))
        ->and($data['books'])->toHaveCount(1)
        ->and($data['entries'])->toHaveCount(3)
        ->and($data['entries'][0]['text_ar'])->toBe('FIXTURE text 1 — not a hadith')
        ->and($data['entries'][0]['footnotes'])->toHaveCount(1)
        ->and($data['entries'][2]['occurrence'])->toBe(2)
        ->and($data['missing'])->toBe([2])
        ->and(substr_count($dataBytes, "\n"))->toBeGreaterThan(3);

    $reportPath = storage_path('app/hadith/proposals/openiti/'.OPENITI_FIXTURE_SLUG.'.report.json');
    $reportBytes = (string) File::get($reportPath);
    $report = json_decode($reportBytes, true, 512, JSON_THROW_ON_ERROR);

    expect($report['entries'])->toBe(3)
        ->and($report['missing'])->toBe(['count' => 1, 'numbers' => [2]])
        ->and($report['duplicates']['count'])->toBe(1)
        ->and($report['duplicates']['first'])->toBe(['3' => 2])
        ->and($report['footnotes_removed'])->toBe(['1' => 1, '2' => 0, '3' => 0, '4' => 0, '5' => 0, '6' => 0, '7' => 0, '8' => 0, '9' => 0, '10' => 0])
        ->and($report['displaced_openings_moved'])->toBe(0)
        ->and($report['displaced_openings_emptied'])->toBe(0)
        ->and($report['data_file_sha256'])->toBe(hash('sha256', $dataBytes))
        ->and($report['data_file_bytes'])->toBe(strlen($dataBytes))
        ->and($reportBytes)->not->toContain('FIXTURE');
});

it('reports the displaced openings it moved as counts and says so in the data file', function (): void {
    $lines = ['### | FIXTURE book 1'];

    for ($number = 1; $number <= 9; $number++) {
        $lines[] = '# '.$number.' - نص. كلمة،';
    }

    $lines[] = '# 10 - نص';
    $bytes = implode("\n", $lines)."\n";
    openitiBuildPin($bytes);

    $this->artisan('hadith:build-openiti', ['slug' => [OPENITI_FIXTURE_SLUG], '--openiti-dir' => openitiBuildDirectory(), '--data-dir' => openitiBuildDataDirectory()])
        ->assertSuccessful();

    $dataBytes = (string) File::get(openitiBuildDataDirectory().'/'.OPENITI_FIXTURE_SLUG.'.json');
    $data = json_decode($dataBytes, true, 512, JSON_THROW_ON_ERROR);
    $reportBytes = (string) File::get(storage_path('app/hadith/proposals/openiti/'.OPENITI_FIXTURE_SLUG.'.report.json'));
    $report = json_decode($reportBytes, true, 512, JSON_THROW_ON_ERROR);

    expect($report['displaced_openings_moved'])->toBe(9)
        ->and($report['displaced_openings_emptied'])->toBe(0)
        ->and($data['changes'])->toEndWith(" A hadith's opening words that the source puts before its number were moved to that hadith.")
        ->and($reportBytes)->not->toContain('كلمة،');
});
