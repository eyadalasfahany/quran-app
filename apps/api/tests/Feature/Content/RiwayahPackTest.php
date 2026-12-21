<?php

declare(strict_types=1);

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Models\ChapterAudioFile;
use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\RecitationTiming;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Models\TaybahRecitationTiming;
use App\Domains\Content\Models\TaybahRiwayahTiming;
use App\Domains\Content\Models\TaybahTimingSet;
use App\Domains\Content\Packs\PackBuilder;
use App\Domains\Content\Packs\PackColumn;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Content\Packs\PackTable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

/**
 * sha256 of a Hafs pack's schema and rows, fixed ids. Recorded from the pack code before the riwayah change (step 13) and
 * confirmed equal after it: every table's sql in sqlite_master order, then every row of every table except meta.
 */
const RIWAYAH_HAFS_PACK_DIGEST = 'b65438363d7295654c1ef1068640c1dc972553f972122b0e55870abcf3046406';

beforeEach(function (): void {
    Storage::fake('local');
});

it('keeps the Hafs pack byte-identical in content (digest)', function (): void {
    $resource = riwayahFixtureHafsResource();
    $gzipped = (string) Storage::disk('local')->get(app(PackBuilder::class)->build($resource)->path);

    expect(riwayahPackDigest($gzipped))->toBe(RIWAYAH_HAFS_PACK_DIGEST);
});

/**
 * A Hafs chapter recitations resource: two chapter files, one with a Taybah Hafs set and one with QF rows. Numbers and
 * placeholder URLs only.
 */
function riwayahFixtureHafsResource(): Resource
{
    // Fixed ids: AUTO_INCREMENT counters carry over between test files, so the pack would differ by run order.
    Model::unguard();

    $resource = Resource::factory()->create([
        'id' => 7001,
        'group' => ResourceGroup::ChapterRecitations,
        'source_key' => '5',
        'version' => 1,
    ]);
    $recitation = Recitation::factory()->create([
        'id' => 7001,
        'resource_id' => $resource->id,
        'reciter_name' => 'قارئ تجريبي ١',
        'reciter_name_ar' => 'قارئ تجريبي ١',
        'style' => 'murattal',
        'qirat' => 'hafs',
        'riwayah_key' => 'hafs',
        'has_word_segments' => true,
    ]);

    $taybahFile = ChapterAudioFile::factory()->create([
        'id' => 101,
        'recitation_id' => $recitation->id,
        'chapter_id' => 1,
        'audio_url' => 'https://audio.example.test/fixture/hafs/001.mp3',
        'size_bytes' => 1000,
        'duration_ms' => 60000,
        'format' => 'mp3',
    ]);
    TaybahTimingSet::factory()->create([
        'recitation_id' => $recitation->id,
        'chapter_id' => 1,
        'audio_url' => 'https://audio.example.test/fixture/hafs/001.mp3',
    ]);
    TaybahRecitationTiming::factory()->create([
        'recitation_id' => $recitation->id,
        'chapter_id' => 1,
        'verse_id' => 1,
        'start_ms' => 0,
        'end_ms' => 500,
        'segments' => [[1, 0, 500]],
    ]);

    $qfFile = ChapterAudioFile::factory()->create([
        'id' => 102,
        'recitation_id' => $recitation->id,
        'chapter_id' => 2,
        'audio_url' => 'https://audio.example.test/fixture/hafs/002.mp3',
        'size_bytes' => 2000,
        'duration_ms' => 90000,
        'format' => 'mp3',
    ]);
    RecitationTiming::query()->create([
        'audio_file_id' => $qfFile->id,
        'verse_id' => 2,
        'verse_key' => '2:1',
        'start_ms' => 0,
        'end_ms' => 700,
        'segments' => null,
    ]);

    Model::reguard();

    return $resource;
}

/**
 * @return non-empty-string
 */
function riwayahPackDigest(string $gzipped): string
{
    $raw = gzdecode($gzipped);
    expect($raw)->toBeString();

    $path = tempnam(sys_get_temp_dir(), 'riwayah-digest-');
    expect($path)->toBeString();
    $pdo = null;

    try {
        file_put_contents($path, $raw);
        $pdo = new PDO('sqlite:'.$path, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        $hash = '';
        $tables = $pdo->query("SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY rowid")->fetchAll();

        foreach ($tables as $table) {
            $hash .= hash('sha256', 'sql:'.$table['name'].':'.(string) $table['sql'])."\n";
        }

        foreach ($tables as $table) {
            if ($table['name'] === 'meta') {
                continue;
            }

            $columns = array_column($pdo->query('PRAGMA table_info('.$table['name'].')')->fetchAll(), 'name');
            $order = implode(', ', array_map(static fn (string $column): string => '"'.$column.'"', $columns));
            $rows = $pdo->query('SELECT * FROM "'.$table['name'].'" ORDER BY '.$order)->fetchAll(PDO::FETCH_NUM);

            foreach ($rows as $row) {
                $cells = array_map(
                    static fn (mixed $cell): string => $cell === null ? "\x00NULL" : (string) $cell,
                    $row,
                );
                $hash .= $table['name'].'|'.implode("\x1f", $cells)."\n";
            }
        }

        return hash('sha256', $hash);
    } finally {
        $pdo = null;
        gc_collect_cycles();

        if (is_file($path)) {
            unlink($path);
        }
    }
}

it('has no riwayah table or column in a Hafs pack', function (): void {
    $gzipped = (string) Storage::disk('local')->get(app(PackBuilder::class)->build(riwayahFixtureHafsResource())->path);

    riwayahPackOpen($gzipped, function (PDO $pdo): void {
        $tables = $pdo->query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN);
        $recitationColumns = array_column($pdo->query('PRAGMA table_info(recitations)')->fetchAll(), 'name');

        expect($tables)->not->toContain('riwayah_timings')
            ->and($recitationColumns)->not->toContain('riwayah_key');
    });
});

it('builds a non-Hafs recitation pack with riwayah_timings, riwayah_key and the ayah 0 row', function (): void {
    [$resource, $warshFile] = riwayahPackFixture('warsh');

    $gzipped = riwayahPackBuild($resource);

    riwayahPackOpen($gzipped, function (PDO $pdo) use ($warshFile): void {
        $tables = $pdo->query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN);

        expect($tables)->toBe(['chapter_audio_files', 'meta', 'recitation_timings', 'recitations', 'riwayah_timings']);

        riwayahExpectPackTable($pdo, 'recitations', [
            'id' => 'INTEGER',
            'resource_id' => 'INTEGER',
            'reciter_name' => 'TEXT',
            'reciter_name_ar' => 'TEXT',
            'style' => 'TEXT',
            'qirat' => 'TEXT',
            'has_word_segments' => 'INTEGER',
            'riwayah_key' => 'TEXT',
        ], ['id']);
        riwayahExpectPackTable($pdo, 'riwayah_timings', [
            'audio_file_id' => 'INTEGER',
            'ayah' => 'INTEGER',
            'start_ms' => 'INTEGER',
            'end_ms' => 'INTEGER',
            'segments' => 'TEXT',
        ], ['audio_file_id', 'ayah']);

        expect((string) $pdo->query('SELECT riwayah_key FROM recitations')->fetchColumn())->toBe('warsh')
            ->and((int) $pdo->query('SELECT COUNT(*) FROM recitation_timings')->fetchColumn())->toBe(0);

        $first = $pdo->query('SELECT audio_file_id, ayah, start_ms, end_ms, segments FROM riwayah_timings WHERE audio_file_id = '.$warshFile->id.' ORDER BY ayah')->fetchAll();

        expect(count($first))->toBe(8)
            ->and((int) $first[0]['ayah'])->toBe(0)
            ->and((int) $first[0]['start_ms'])->toBe(0)
            ->and(json_decode((string) $first[0]['segments'], true))->toBe([[1, 0, 500], [2, 500, 1000]])
            ->and($first[1]['segments'])->toBeNull();
    });
});

it('writes no riwayah rows for a set whose audio url no longer matches the audio file', function (): void {
    [$resource, $warshFile] = riwayahPackFixture('warsh');
    $warshFile->update(['audio_url' => 'https://audio.example.test/changed.mp3']);

    riwayahPackOpen(riwayahPackBuild($resource), function (PDO $pdo): void {
        expect((int) $pdo->query('SELECT COUNT(*) FROM riwayah_timings WHERE audio_file_id = 201')->fetchColumn())->toBe(0)
            ->and((int) $pdo->query('SELECT COUNT(*) FROM riwayah_timings')->fetchColumn())->toBe(3);
    });
});

it('reuses the pack of a version and rebuilds with the rows when the version changes', function (): void {
    [$resource] = riwayahPackFixture('qalun');

    $first = app(PackBuilder::class)->build($resource);
    TaybahRiwayahTiming::query()->where('chapter_id', 1)->where('ayah', 1)->delete();

    expect(app(PackBuilder::class)->build($resource)->sha256)->toBe($first->sha256)
        ->and(ContentPack::query()->count())->toBe(1);

    $resource->version = $resource->version + 1;
    $resource->save();
    $rebuilt = app(PackBuilder::class)->build($resource);

    riwayahPackOpen((string) Storage::disk('local')->get($rebuilt->path), function (PDO $pdo): void {
        expect((int) $pdo->query('SELECT COUNT(*) FROM riwayah_timings')->fetchColumn())->toBe(10);
    });
});

it('keeps PackSchema version 1 and the Hafs tables unchanged', function (): void {
    expect(PackSchema::VERSION)->toBe(1)
        ->and(PackSchema::tablesForResource(ResourceGroup::ChapterRecitations, null))->toEqual(PackSchema::tablesFor(ResourceGroup::ChapterRecitations))
        ->and(PackSchema::tablesForResource(ResourceGroup::ChapterRecitations, 'hafs'))->toEqual(PackSchema::tablesFor(ResourceGroup::ChapterRecitations))
        ->and(array_map(static fn (PackTable $table): string => $table->name, PackSchema::tablesFor(ResourceGroup::ChapterRecitations)))
        ->toBe(['recitations', 'chapter_audio_files', 'recitation_timings'])
        ->and(array_map(static fn (PackColumn $column): string => $column->name, PackSchema::recitations()->columns))
        ->not->toContain('riwayah_key');
});

it('gives a non-Hafs recitation the four tables in order, and other groups their own tables', function (): void {
    expect(array_map(static fn (PackTable $table): string => $table->name, PackSchema::tablesForResource(ResourceGroup::ChapterRecitations, 'warsh')))
        ->toBe(['recitations', 'chapter_audio_files', 'recitation_timings', 'riwayah_timings'])
        ->and(PackSchema::tablesForResource(ResourceGroup::Azkar, 'warsh'))->toEqual(PackSchema::tablesFor(ResourceGroup::Azkar))
        ->and(PackSchema::tablesForResource(ResourceGroup::Tafsirs, 'warsh'))->toEqual(PackSchema::tablesFor(ResourceGroup::Tafsirs));
});

/**
 * A chapter recitations resource with a warsh recitation: chapter 1 (ayah 0 to 7, with segments on ayah 0) and chapter
 * 108 (ayahs 1 to 3), each with its set and riwayah rows. Numbers and placeholder URLs only.
 *
 * @return array{0: resource, 1: ChapterAudioFile}
 */
function riwayahPackFixture(string $riwayah): array
{
    $resource = Resource::factory()->create([
        'group' => ResourceGroup::ChapterRecitations,
        'source_key' => '31',
        'version' => 1,
    ]);
    $recitation = Recitation::factory()->create([
        'resource_id' => $resource->id,
        'reciter_name' => 'قارئ تجريبي ٢',
        'reciter_name_ar' => 'قارئ تجريبي ٢',
        'style' => 'murattal',
        'qirat' => 'Warsh',
        'riwayah_key' => $riwayah,
        'has_word_segments' => true,
    ]);

    $first = ChapterAudioFile::factory()->create([
        'id' => 201,
        'recitation_id' => $recitation->id,
        'chapter_id' => 1,
        'audio_url' => 'https://audio.example.test/fixture/'.$riwayah.'/001.mp3',
        'size_bytes' => 1000,
        'duration_ms' => 8000,
        'format' => 'mp3',
    ]);
    TaybahTimingSet::factory()->create([
        'recitation_id' => $recitation->id,
        'chapter_id' => 1,
        'audio_url' => $first->audio_url,
    ]);
    foreach (range(0, 7) as $ayah) {
        TaybahRiwayahTiming::factory()->create([
            'recitation_id' => $recitation->id,
            'chapter_id' => 1,
            'ayah' => $ayah,
            'start_ms' => $ayah * 1000,
            'end_ms' => ($ayah + 1) * 1000,
            'segments' => $ayah === 0 ? [[1, 0, 500], [2, 500, 1000]] : null,
        ]);
    }

    $second = ChapterAudioFile::factory()->create([
        'id' => 202,
        'recitation_id' => $recitation->id,
        'chapter_id' => 108,
        'audio_url' => 'https://audio.example.test/fixture/'.$riwayah.'/108.mp3',
        'size_bytes' => 1000,
        'duration_ms' => 3000,
        'format' => 'mp3',
    ]);
    TaybahTimingSet::factory()->create([
        'recitation_id' => $recitation->id,
        'chapter_id' => 108,
        'audio_url' => $second->audio_url,
    ]);
    foreach ([1, 2, 3] as $ayah) {
        TaybahRiwayahTiming::factory()->create([
            'recitation_id' => $recitation->id,
            'chapter_id' => 108,
            'ayah' => $ayah,
            'start_ms' => ($ayah - 1) * 1000,
            'end_ms' => $ayah * 1000,
            'segments' => null,
        ]);
    }

    return [$resource, $first];
}

function riwayahPackBuild(Resource $resource): string
{
    return (string) Storage::disk('local')->get(app(PackBuilder::class)->build($resource)->path);
}

/**
 * @param  callable(PDO): void  $assert
 */
function riwayahPackOpen(string $gzipped, callable $assert): void
{
    $raw = gzdecode($gzipped);
    expect($raw)->toBeString();

    $path = tempnam(sys_get_temp_dir(), 'riwayah-pack-');
    expect($path)->toBeString();
    $pdo = null;

    try {
        file_put_contents($path, $raw);
        $pdo = new PDO('sqlite:'.$path, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $assert($pdo);
    } finally {
        // Close the connection first: Windows cannot delete a file SQLite still holds open.
        $pdo = null;
        gc_collect_cycles();

        if (is_file($path)) {
            unlink($path);
        }
    }
}

/**
 * @param  array<string, string>  $columns
 * @param  list<string>  $primaryKey
 */
function riwayahExpectPackTable(PDO $pdo, string $table, array $columns, array $primaryKey): void
{
    $info = $pdo->query('PRAGMA table_info('.$table.')')->fetchAll();
    expect(array_column($info, 'name'))->toBe(array_keys($columns))
        ->and(array_column($info, 'type'))->toBe(array_values($columns));

    $pk = [];

    foreach ($info as $column) {
        if ((int) $column['pk'] > 0) {
            $pk[(int) $column['pk']] = $column['name'];
        }
    }

    ksort($pk);
    expect(array_values($pk))->toBe($primaryKey);
}
