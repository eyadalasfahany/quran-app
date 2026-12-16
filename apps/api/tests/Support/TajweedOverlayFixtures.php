<?php

declare(strict_types=1);

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\ParallelTesting;

/*
| Synthetic letter pages and a tajweed map for the overlay tests (ADR 0121). The pages are small hand-made SVGs («FIXTURE — not
| artwork»): word keys and placeholder geometry only, no Quran text. Each parallel test process writes its own map and cache.
*/

const TAJWEED_FIXTURE_PAGES = 2;

const TAJWEED_FIXTURE_COLOURS = ['darkred', 'red', 'orange', 'gold', 'green', 'lightblue', 'darkblue', 'grey'];

/**
 * Four letter pieces in document order: 1:1:1 (two subpaths), 1:1:2 (two letters), 2:255:3. The basmalah, the ayah mark, the
 * ayah_markers group and the line path are not letter pieces. Page 2 has a non-zero viewBox origin.
 */
function tajweedFixtureLetterPage(int $page): string
{
    $viewBox = $page === 2 ? '-10.5 -20.25 345 550' : '0 0 345 550';

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'.$viewBox.'"><!-- FIXTURE — not artwork: page '.$page.' -->'
        .'<g transform="translate(0 0)">'
        .'<path d="M 0 0 L 1 1 Z"/>'
        .'<g id="ayah_markers"><g class="ayah-mark"><path d="M 2 2 L 3 3 Z"/></g></g>'
        .'<g class="basmalah"><path d="M 4 4 L 5 5"/></g>'
        .'<g class="word" data-word-key="1:1:1"><g class="letter"><path d="M 10 10 L 20 20 Z M 30 30 L 40 40"/></g></g>'
        .'<g class="word" data-word-key="1:1:2"><g class="letter"><path d="M 70 70 L 80 80"/></g><g class="letter"><path d="M 90 90 L 95 95"/></g></g>'
        .'<g class="word" data-word-key="2:255:3"><g class="letter"><path d="M 1 1 L 2 2"/></g></g>'
        .'</g></svg>';
}

function tajweedFixtureSuffix(): string
{
    $token = ParallelTesting::token();

    return $token === false ? '' : '-p'.$token;
}

/** The letters version the fixture map pins; its cache folder is removed in teardown. */
function tajweedFixtureVersion(): string
{
    return 'test-tajweed'.tajweedFixtureSuffix();
}

function tajweedFixtureMapName(): string
{
    return 'test-tajweed-map'.tajweedFixtureSuffix().'.json';
}

function tajweedFixtureMapPath(): string
{
    return resource_path('svg-mushaf/'.tajweedFixtureMapName());
}

/**
 * Page 1 keeps 1:1:1 in colour 1, 1:1:2 (both letters) in colour 0, and 2:255:3 in colour 2. Page 2 keeps all four in colour 0.
 *
 * @return array<string, array{sha256: string, pieces: list<array{0: int, 1: int}>}>
 */
function tajweedFixturePages(): array
{
    return [
        '1' => ['sha256' => hash('sha256', tajweedFixtureLetterPage(1)), 'pieces' => [[0, 1], [1, 0], [2, 0], [3, 2]]],
        '2' => ['sha256' => hash('sha256', tajweedFixtureLetterPage(2)), 'pieces' => [[0, 0], [1, 0], [2, 0], [3, 0]]],
    ];
}

/**
 * Writes the fixture map with the given status and points config('mushaf.tajweed.hafs') at it.
 */
function tajweedFixtureWriteMap(string $status): void
{
    $map = [
        'status' => $status,
        'source' => 'FIXTURE — not the committed map',
        'letters' => ['version' => tajweedFixtureVersion(), 'url' => 'https://letters.test/{page:03d}.svg'],
        'tajweed_db_sha256' => 'fixture',
        'seed_sha256' => 'fixture',
        'colours' => TAJWEED_FIXTURE_COLOURS,
        'pages' => tajweedFixturePages(),
    ];

    File::put(tajweedFixtureMapPath(), json_encode($map, JSON_THROW_ON_ERROR));
    config(['mushaf.tajweed.hafs.map' => tajweedFixtureMapName()]);
}

/**
 * Serves the two fixture letter pages at the map's URL template.
 */
function tajweedFixtureFakeLetters(): void
{
    Http::fake([
        'letters.test/001.svg' => Http::response(tajweedFixtureLetterPage(1)),
        'letters.test/002.svg' => Http::response(tajweedFixtureLetterPage(2)),
    ]);
}

/** Where a test copies the built pack out of the fake disk, so SQLite can open it. */
function tajweedFixturePackCopy(): string
{
    return storage_path('app/tmp/test-tajweed-pack'.tajweedFixtureSuffix().'.sqlite');
}

function tajweedFixtureTearDown(): void
{
    File::delete(tajweedFixtureMapPath());
    File::delete(tajweedFixturePackCopy());
    File::deleteDirectory(storage_path('app/tajweed-letters/'.tajweedFixtureVersion()));
}
