<?php

declare(strict_types=1);

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Mushaf\Exceptions\SvgMushafException;
use App\Domains\Mushaf\Packs\SvgMushafPackBuilder;
use App\Domains\Mushaf\Services\SvgMushafTajweedPublisher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

// Synthetic letter pages and map only (tests/Support/TajweedOverlayFixtures.php).

require_once __DIR__.'/../../Support/TajweedOverlayFixtures.php';

uses(RefreshDatabase::class);

beforeEach(function (): void {
    config(['mushaf.pages' => TAJWEED_FIXTURE_PAGES, 'mushaf.tajweed.hafs.map' => tajweedFixtureMapName()]);
    Storage::fake('local');
    tajweedFixtureTearDown();
});

afterEach(function (): void {
    tajweedFixtureTearDown();
});

/**
 * Opens the built pack's SQLite file (copied out of the fake disk) for reading.
 */
function tajweedPackDatabase(ContentPack $pack): PDO
{
    $copy = tajweedFixturePackCopy();
    File::ensureDirectoryExists(dirname($copy));
    file_put_contents($copy, (string) Storage::disk('local')->get($pack->path));

    return new PDO('sqlite:'.$copy, options: [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
}

it('builds the pack from an approved map: pages, merged runs and meta', function (): void {
    tajweedFixtureWriteMap('approved');
    tajweedFixtureFakeLetters();

    app(SvgMushafTajweedPublisher::class)->publish('hafs', false);

    $pack = ContentPack::query()->firstOrFail();
    $db = tajweedPackDatabase($pack);

    $tables = $db->query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN);
    expect($tables)->toBe(['meta', 'pages', 'runs']);

    $meta = $db->query('SELECT key, value FROM meta')->fetchAll(PDO::FETCH_KEY_PAIR);
    expect($meta['pack_schema_version'])->toBe('1')
        ->and($meta['group'])->toBe(ResourceGroup::SvgMushafTajweed->value)
        ->and($meta['mushaf_key'])->toBe('hafs')
        ->and($meta['page_count'])->toBe((string) TAJWEED_FIXTURE_PAGES)
        ->and($meta['page_format'])->toBe(SvgMushafPackBuilder::FORMAT)
        ->and($meta['letters_version'])->toBe(tajweedFixtureVersion())
        ->and($meta['map_digest'])->toBe(hash_file('sha256', tajweedFixtureMapPath()))
        ->and(json_decode($meta['colours'], true))->toBe(TAJWEED_FIXTURE_COLOURS);

    $pages = $db->query('SELECT page, origin_x, origin_y FROM pages ORDER BY page')->fetchAll(PDO::FETCH_ASSOC);
    expect(array_map(fn (array $row): array => [(int) $row['page'], (float) $row['origin_x'], (float) $row['origin_y']], $pages))
        ->toBe([[1, 0.0, 0.0], [2, -10.5, -20.25]]);

    // Page 1: 1:1:1 in colour 1 (subpaths 0-1); 1:1:2 in colour 0, both letters merged (2-3); 2:255:3 in colour 2 (4).
    $runs = $db->query('SELECT page, first, count, colour, surah, ayah, position FROM runs WHERE page = 1 ORDER BY first')->fetchAll(PDO::FETCH_ASSOC);
    expect(array_map('intval', array_column($runs, 'first')))->toBe([0, 2, 4])
        ->and(array_map('intval', array_column($runs, 'count')))->toBe([2, 2, 1])
        ->and(array_map('intval', array_column($runs, 'colour')))->toBe([1, 0, 2])
        ->and(array_map('intval', array_column($runs, 'position')))->toBe([1, 2, 3]);

    // Page 2: every piece in colour 0. Only the two 1:1:2 letters merge; 1:1:1 and 2:255:3 stay apart.
    $runs = $db->query('SELECT first, count, colour, surah, ayah, position FROM runs WHERE page = 2 ORDER BY first')->fetchAll(PDO::FETCH_ASSOC);
    expect(array_map('intval', array_column($runs, 'first')))->toBe([0, 2, 4])
        ->and(array_map('intval', array_column($runs, 'count')))->toBe([2, 2, 1])
        ->and(array_map('intval', array_column($runs, 'ayah')))->toBe([1, 1, 255]);

    $db = null;
});

it('refuses a letter page whose bytes differ from the sha256 the map pins', function (): void {
    tajweedFixtureWriteMap('approved');
    Http::fake([
        'letters.test/001.svg' => Http::response(tajweedFixtureLetterPage(1)),
        'letters.test/002.svg' => Http::response(tajweedFixtureLetterPage(2).'<!-- changed -->'),
    ]);

    expect(fn () => app(SvgMushafTajweedPublisher::class)->publish('hafs', false))
        ->toThrow(PackBuildException::class);

    expect(ContentPack::query()->count())->toBe(0);
});

it('refuses a pending map unless the local flag is given, before any version is bumped', function (): void {
    tajweedFixtureWriteMap('pending_review');
    tajweedFixtureFakeLetters();

    expect(fn () => app(SvgMushafTajweedPublisher::class)->publish('hafs', false))
        ->toThrow(SvgMushafException::class, 'pending review');

    expect(Resource::query()->where('group', ResourceGroup::SvgMushafTajweed)->count())->toBe(0);
});

it('builds from a pending map with the local flag', function (): void {
    tajweedFixtureWriteMap('pending_review');
    tajweedFixtureFakeLetters();

    $this->artisan('mushaf:publish-tajweed', ['key' => 'hafs', '--with-pending' => true])
        ->expectsOutputToContain('as version 1')
        ->assertExitCode(0);

    expect(ContentPack::query()->count())->toBe(1);
});

it('refuses --with-pending in production', function (): void {
    tajweedFixtureWriteMap('pending_review');
    tajweedFixtureFakeLetters();
    app()['env'] = 'production';

    $this->artisan('mushaf:publish-tajweed', ['key' => 'hafs', '--with-pending' => true])
        ->expectsOutputToContain('refused in production')
        ->assertExitCode(1);

    expect(ContentPack::query()->count())->toBe(0);
});

it('does not bump the version when the fingerprint is unchanged', function (): void {
    tajweedFixtureWriteMap('approved');
    tajweedFixtureFakeLetters();

    $first = app(SvgMushafTajweedPublisher::class)->publish('hafs', false);
    $second = app(SvgMushafTajweedPublisher::class)->publish('hafs', false);

    expect($first->version)->toBe(1)
        ->and($second->version)->toBe(1)
        ->and(ContentPack::query()->count())->toBe(1);
});

it('bumps the version when the map changes', function (): void {
    tajweedFixtureWriteMap('approved');
    tajweedFixtureFakeLetters();
    app(SvgMushafTajweedPublisher::class)->publish('hafs', false);

    tajweedFixtureWriteMap('approved');
    File::put(tajweedFixtureMapPath(), str_replace('"status":"approved"', '"status":"approved","note":"changed"', (string) File::get(tajweedFixtureMapPath())));

    $resource = app(SvgMushafTajweedPublisher::class)->publish('hafs', false);

    expect($resource->version)->toBe(2);
});
