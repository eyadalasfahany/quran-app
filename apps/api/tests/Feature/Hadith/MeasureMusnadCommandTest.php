<?php

declare(strict_types=1);

use Illuminate\Support\Facades\File;

/*
| hadith:measure-musnad (plan hadith-musnad-ahmad §8, step 1). Placeholder fixture only; the pin is overridden per test.
*/

const MUSNAD_FIXTURE_PATH = 'FIXTURE/FIXTURE.Musnad.mARkdown';

function musnadFixtureDirectory(): string
{
    return storage_path('framework/testing/musnad-openiti-'.getmypid());
}

function musnadFixtureBytes(): string
{
    return implode("\n", [
        '# 1 - FIXTURE text 1 — not a hadith (1)',
        '# * 2 - FIXTURE text 2 — not a hadith',
        '### | FIXTURE heading 1',
    ])."\n";
}

beforeEach(function (): void {
    app()->useStoragePath(storage_path('framework/testing/musnad-storage-'.getmypid()));
    File::ensureDirectoryExists(dirname(musnadFixtureDirectory().'/'.MUSNAD_FIXTURE_PATH));
});

afterEach(function (): void {
    File::deleteDirectory(musnadFixtureDirectory());
    File::deleteDirectory(storage_path('framework/testing/musnad-storage-'.getmypid()));
});

/**
 * Writes the placeholder file at the configured path and pins it to its real SHA-256.
 */
function musnadPinFixture(string $bytes): void
{
    File::put(musnadFixtureDirectory().'/'.MUSNAD_FIXTURE_PATH, $bytes);
    config([
        'hadith.openiti_collections.ahmad.path' => MUSNAD_FIXTURE_PATH,
        'hadith.openiti_collections.ahmad.sha256' => hash('sha256', $bytes),
    ]);
}

it('refuses to run in production before any file is read', function (): void {
    app()['env'] = 'production';

    $this->artisan('hadith:measure-musnad', ['--openiti-dir' => musnadFixtureDirectory()])
        ->expectsOutputToContain('disabled in production')
        ->assertFailed();
});

it('refuses a file whose SHA-256 differs from the pin and writes nothing', function (): void {
    musnadPinFixture(musnadFixtureBytes());
    config(['hadith.openiti_collections.ahmad.sha256' => str_repeat('0', 64)]);

    $this->artisan('hadith:measure-musnad', ['--openiti-dir' => musnadFixtureDirectory()])
        ->expectsOutputToContain('differs from its pin')
        ->assertFailed();

    expect(File::exists(storage_path('app/hadith/proposals/musnad/report.json')))->toBeFalse();
});

it('fails with a clear message when the file is missing', function (): void {
    config([
        'hadith.openiti_collections.ahmad.path' => MUSNAD_FIXTURE_PATH,
        'hadith.openiti_collections.ahmad.sha256' => str_repeat('0', 64),
    ]);

    $this->artisan('hadith:measure-musnad', ['--openiti-dir' => musnadFixtureDirectory()])
        ->expectsOutputToContain('missing')
        ->assertFailed();
});

it('writes the report with the source SHA-256 and the generated time, and no text', function (): void {
    $bytes = musnadFixtureBytes();
    musnadPinFixture($bytes);

    $this->artisan('hadith:measure-musnad', ['--openiti-dir' => musnadFixtureDirectory()])
        ->expectsOutputToContain('Musnad Ahmad measured')
        ->assertSuccessful();

    $path = storage_path('app/hadith/proposals/musnad/report.json');
    $report = json_decode((string) File::get($path), true, 512, JSON_THROW_ON_ERROR);

    expect($report['source_sha256'])->toBe(hash('sha256', $bytes))
        ->and($report['generated_at'])->toBeString()->not->toBe('')
        ->and($report['lines'])->toBe(3)
        ->and($report['heads']['total'])->toBe(2)
        ->and($report['headings']['single_bar'])->toBe(1)
        ->and((string) File::get($path))->not->toContain('FIXTURE');
});
