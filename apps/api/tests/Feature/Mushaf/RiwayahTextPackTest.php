<?php

declare(strict_types=1);

use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Mushaf\Packs\RiwayahTextPackBuilder;
use App\Domains\Mushaf\Sources\RiwayahTextSource;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
 * @return PDO the pack file, read-only, opened from the fake local disk
 */
function riwayahTextOpenPack(ContentPack $pack): PDO
{
    return new PDO('sqlite:'.Storage::disk('local')->path($pack->path), options: [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
}

it('builds one uncompressed pack per riwayah with the schema version and the recorded hash', function (): void {
    foreach (['shubah', 'warsh', 'qalun'] as $key) {
        $resource = riwayahTextResource($key);
        $data = app(RiwayahTextPackBuilder::class)->build($resource);
        $pack = ContentPack::query()->where('resource_id', $resource->id)->firstOrFail();

        expect($data->path)->toBe('packs/'.$resource->id.'/1.sqlite')
            ->and($pack->schema_version)->toBe(PackSchema::RIWAYAH_TEXT_VERSION)
            ->and($pack->has_word_boxes)->toBeFalse()
            ->and($pack->sha256)->toBe(hash_file('sha256', Storage::disk('local')->path($pack->path)))
            ->and($pack->size_bytes)->toBe(filesize(Storage::disk('local')->path($pack->path)));
    }
});

it('writes the meta, the ayah rows and the font of each pack', function (): void {
    $resource = riwayahTextResource('warsh');
    app(RiwayahTextPackBuilder::class)->build($resource);
    $pack = ContentPack::query()->where('resource_id', $resource->id)->firstOrFail();
    $pdo = riwayahTextOpenPack($pack);
    $manifest = riwayahTextManifest(resource_path('riwayah-text'));
    $edition = app(RiwayahTextSource::class)->load('warsh');
    $meta = $pdo->query('SELECT key, value FROM meta')->fetchAll(PDO::FETCH_KEY_PAIR);

    expect($meta['riwayah'])->toBe('warsh')
        ->and($meta['ayah_count'])->toBe('6214')
        ->and($meta['text_sha256'])->toBe($manifest['riwayat']['warsh']['text']['sha256'])
        ->and($meta['font_sha256'])->toBe($manifest['riwayat']['warsh']['font']['sha256'])
        ->and($meta['content_digest'])->toBe($edition->contentDigest())
        ->and((int) $pdo->query('SELECT COUNT(*) FROM verses')->fetchColumn())->toBe(6214)
        ->and(hash('sha256', (string) $pdo->query('SELECT bytes FROM font')->fetchColumn()))->toBe($manifest['riwayat']['warsh']['font']['sha256'])
        ->and((int) $pdo->query('SELECT COUNT(*) FROM font')->fetchColumn())->toBe(1);
});

it('stores every ayah byte for byte in each pack: text followed by mark is the released ayah', function (): void {
    foreach (['shubah', 'warsh', 'qalun'] as $key) {
        $resource = riwayahTextResource($key);
        app(RiwayahTextPackBuilder::class)->build($resource);
        $pdo = riwayahTextOpenPack(ContentPack::query()->where('resource_id', $resource->id)->firstOrFail());

        $released = [];

        foreach (json_decode((string) file_get_contents(resource_path('riwayah-text/'.$key.'.json')), true, 512, JSON_THROW_ON_ERROR) as $row) {
            $released[$row['sura_no'].':'.$row['aya_no']] = $row['aya_text'];
        }

        $mismatches = 0;

        foreach ($pdo->query('SELECT surah, ayah, text, mark, hafs_words FROM verses')->fetchAll(PDO::FETCH_ASSOC) as $row) {
            if (($released[$row['surah'].':'.$row['ayah']] ?? null) !== $row['text'].$row['mark']) {
                $mismatches++;
            }
        }

        expect($mismatches)->toBe(0)
            ->and(count($released))->toBe((int) $pdo->query('SELECT COUNT(*) FROM verses')->fetchColumn());
    }
});

it('keeps the first page number when the release gives a range', function (): void {
    $resource = riwayahTextResource('warsh');
    app(RiwayahTextPackBuilder::class)->build($resource);
    $pdo = riwayahTextOpenPack(ContentPack::query()->where('resource_id', $resource->id)->firstOrFail());

    $ranged = [];

    foreach (json_decode((string) file_get_contents(resource_path('riwayah-text/warsh.json')), true, 512, JSON_THROW_ON_ERROR) as $row) {
        if (is_string($row['page']) && str_contains($row['page'], '-')) {
            $ranged[] = [$row['sura_no'], $row['aya_no'], (int) explode('-', $row['page'])[0]];
        }
    }

    expect($ranged)->not->toBeEmpty();

    foreach ($ranged as [$surah, $ayah, $page]) {
        $stored = $pdo->prepare('SELECT page FROM verses WHERE surah = ? AND ayah = ?');
        $stored->execute([$surah, $ayah]);

        expect((int) $stored->fetchColumn())->toBe($page);
    }
});

it('returns the same pack on a second build, without a second row', function (): void {
    $resource = riwayahTextResource('shubah');
    $first = app(RiwayahTextPackBuilder::class)->build($resource);
    $second = app(RiwayahTextPackBuilder::class)->build($resource);

    expect($second->sha256)->toBe($first->sha256)
        ->and(ContentPack::query()->where('resource_id', $resource->id)->count())->toBe(1);
});

it('builds the pack again when its file is missing', function (): void {
    $resource = riwayahTextResource('qalun');
    $first = app(RiwayahTextPackBuilder::class)->build($resource);
    Storage::disk('local')->delete($first->path);

    $again = app(RiwayahTextPackBuilder::class)->build($resource);

    expect(Storage::disk('local')->exists($again->path))->toBeTrue()
        ->and(ContentPack::query()->where('resource_id', $resource->id)->count())->toBe(1);
});

it('refuses to build from a copied folder with a changed byte', function (): void {
    $directory = riwayahTextCopy();
    riwayahTextUse($directory);
    file_put_contents($directory.'/qalun.json', ' ', FILE_APPEND);

    expect(fn () => app(RiwayahTextPackBuilder::class)->build(riwayahTextResource('qalun')))
        ->toThrow(PackBuildException::class);
    expect(ContentPack::query()->count())->toBe(0);
});
