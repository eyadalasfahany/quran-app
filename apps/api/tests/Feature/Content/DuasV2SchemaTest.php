<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\DuasPackReadiness;
use App\Domains\Content\Packs\PackBuilder;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Content\Packs\PackTable;
use Database\Factories\DuaGroupFactory;
use Database\Factories\DuaHadithFactory;
use Database\Factories\DuaItemFactory;
use Database\Factories\DuaKeyAliasFactory;
use Database\Factories\DuaQuranSpanFactory;
use Database\Factories\DuaSourcedTextFactory;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Http::preventStrayRequests();
    Storage::fake('local');
});

/** ADR 0105 migrations, in the order they run. */
function duasV2MigrationNames(): array
{
    return [
        'create_dua_sourced_texts_table',
        'create_dua_key_aliases_table',
        'add_word_range_to_dua_quran_spans_table',
        'add_origin_to_dua_groups_table',
        'create_dua_sourced_segments_table',
    ];
}

function duasV2Migration(string $name): object
{
    $files = glob(database_path('migrations/*_'.$name.'.php')) ?: [];

    expect($files)->toHaveCount(1);

    return require $files[0];
}

/** Opens a gzipped Duas pack as SQLite, like PackBuilderDuasTest does. */
function duasV2OpenPack(string $gzipped): PDO
{
    $raw = gzdecode($gzipped);
    expect($raw)->toBeString();

    $path = tempnam(sys_get_temp_dir(), 'duas-v2-pack-');
    expect($path)->toBeString();

    file_put_contents($path, $raw);

    return new PDO('sqlite:'.$path, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

/** @return list<string> */
function duasV2PackColumns(PDO $pdo, string $table): array
{
    return array_map(
        fn (array $column): string => (string) $column['name'],
        $pdo->query('PRAGMA table_info('.$table.')')->fetchAll(),
    );
}

function duasV2SetSource(string $code, string $status): void
{
    DB::table('content_sources')->where('code', $code)->update(['permission_status' => $status]);
}

function duasV2BuildPack(int $resourceId): PDO
{
    $resource = Resource::query()->findOrFail($resourceId);
    $resource->update(['group' => ResourceGroup::Duas, 'version' => 2]);

    $gzipped = Storage::disk('local')->get(app(PackBuilder::class)->build($resource)->path);
    expect($gzipped)->toBeString();

    return duasV2OpenPack($gzipped);
}

it('runs up and down for the five Duas v2 migrations, and the added columns are nullable', function (): void {
    $group = DuaGroupFactory::new()->create();
    $span = DuaQuranSpanFactory::new()->create();

    foreach (array_reverse(duasV2MigrationNames()) as $name) {
        duasV2Migration($name)->down();
    }

    expect(Schema::hasTable('dua_sourced_texts'))->toBeFalse()
        ->and(Schema::hasTable('dua_key_aliases'))->toBeFalse()
        ->and(Schema::hasTable('dua_sourced_segments'))->toBeFalse()
        ->and(Schema::hasColumn('dua_groups', 'origin'))->toBeFalse()
        ->and(Schema::hasColumn('dua_quran_spans', 'word_from'))->toBeFalse();

    foreach (duasV2MigrationNames() as $name) {
        duasV2Migration($name)->up();
    }

    $nullable = collect(Schema::getColumns('dua_groups'))
        ->filter(fn (array $column): bool => in_array($column['name'], ['origin', 'source_key', 'parent_id'], true))
        ->pluck('nullable', 'name')
        ->all();

    expect($nullable)->toBe(['origin' => true, 'source_key' => true, 'parent_id' => true]);

    $spanNullable = collect(Schema::getColumns('dua_quran_spans'))
        ->filter(fn (array $column): bool => in_array($column['name'], ['word_from', 'word_to'], true))
        ->pluck('nullable', 'name')
        ->all();

    expect($spanNullable)->toBe(['word_from' => true, 'word_to' => true]);

    $groupRow = DB::table('dua_groups')->where('resource_id', $group->resource_id)->where('id', $group->id)->first();
    $spanRow = DB::table('dua_quran_spans')->where('resource_id', $span->resource_id)->where('item_id', $span->item_id)->first();

    expect($groupRow->origin)->toBeNull()
        ->and($groupRow->parent_id)->toBeNull()
        ->and($spanRow->word_from)->toBeNull()
        ->and($spanRow->word_to)->toBeNull();
});

it('stores sourced dua Arabic and English byte for byte', function (): void {
    $sample = "نص تجريبي ١ \u{200F}\u{064E}  — ليس دعاءً";
    $meaning = "FIXTURE meaning \u{200F}  1";

    $text = DuaSourcedTextFactory::new()->create([
        'text_ar_raw' => $sample,
        'text_ar' => $sample,
        'text_en' => $meaning,
    ]);
    $plain = DuaSourcedTextFactory::new()->create(['resource_id' => $text->resource_id]);

    $stored = DB::table('dua_sourced_texts')
        ->where('resource_id', $text->resource_id)
        ->where('item_id', $text->item_id)
        ->first();
    $storedPlain = DB::table('dua_sourced_texts')
        ->where('resource_id', $plain->resource_id)
        ->where('item_id', $plain->item_id)
        ->first();

    expect(bin2hex($stored->text_ar_raw))->toBe(bin2hex($sample))
        ->and(bin2hex($stored->text_ar))->toBe(bin2hex($sample))
        ->and(bin2hex($stored->text_en))->toBe(bin2hex($meaning))
        ->and($storedPlain->text_en)->toBeNull();
});

it('enforces the unique source key per source and cascades sourced texts and aliases with the resource', function (): void {
    $first = DuaSourcedTextFactory::new()->create(['source_key' => 'b-FIXTURE-dup']);

    expect(fn () => DuaSourcedTextFactory::new()->create([
        'resource_id' => $first->resource_id,
        'source_id' => $first->source_id,
        'source_key' => 'b-FIXTURE-dup',
    ]))->toThrow(QueryException::class);

    DuaKeyAliasFactory::new()->create(['resource_id' => $first->resource_id]);

    DB::table('resources')->where('id', $first->resource_id)->delete();

    expect(DB::table('dua_sourced_texts')->where('resource_id', $first->resource_id)->count())->toBe(0)
        ->and(DB::table('dua_key_aliases')->where('resource_id', $first->resource_id)->count())->toBe(0);
});

it('builds a pack with every Duas v2 shape: quran span with words, hadith, masnun and hisn with segments, excerpt, alias, group origin', function (): void {
    $hadith = DuaHadithFactory::new()->create();
    $resourceId = $hadith->resource_id;
    duasV2SetSource('hadeethenc', PermissionStatus::Granted->value);

    DB::table('dua_items')->insert([
        'resource_id' => $resourceId,
        'id' => 900001,
        'dua_key' => 'quran:FIXTURE-v2',
        'kind' => 'quran',
        'group_id' => null,
        'position' => 1,
        'source_id' => null,
        'source_key' => null,
    ]);
    DB::table('dua_quran_spans')->insert([
        'resource_id' => $resourceId,
        'item_id' => 900001,
        'surah' => 2,
        'verse_from' => 255,
        'verse_to' => null,
        'word_from' => 1,
        'word_to' => 3,
        'review_status' => 'reviewed',
        'rule' => null,
    ]);

    $masnun = DuaSourcedTextFactory::new()->create(['resource_id' => $resourceId, 'text_ar_raw' => "نص تجريبي ١  \u{200F}", 'text_ar' => "نص تجريبي ١  \u{200F}"]);

    $hisn = DuaSourcedTextFactory::new()->hisn()->create([
        'resource_id' => $resourceId,
        'instruction_ar' => 'FIXTURE instruction — not a dua',
    ]);
    duasV2SetSource('sunnahcom', PermissionStatus::Granted->value);
    DB::table('dua_sourced_segments')->insert([
        ['resource_id' => $resourceId, 'item_id' => $hisn->item_id, 'position' => 1, 'kind' => 'text', 'text_ar' => 'نص تجريبي ٢ ', 'quran_surah' => null, 'quran_verse_from' => null, 'quran_verse_to' => null, 'word_from' => null, 'word_to' => null],
        ['resource_id' => $resourceId, 'item_id' => $hisn->item_id, 'position' => 2, 'kind' => 'quran', 'text_ar' => null, 'quran_surah' => 2, 'quran_verse_from' => 255, 'quran_verse_to' => 255, 'word_from' => 1, 'word_to' => 3],
    ]);

    $excerpt = DuaSourcedTextFactory::new()->create([
        'resource_id' => $resourceId,
        'origin' => 'hadeethenc',
        'source_id' => (int) DB::table('content_sources')->where('code', 'hadeethenc')->value('id'),
        'source_key' => 'he-FIXTURE-1',
    ]);
    DuaHadithFactory::new()->create([
        'resource_id' => $resourceId,
        'item_id' => $excerpt->item_id,
        'source_key' => 'he-FIXTURE-1',
    ]);

    DuaKeyAliasFactory::new()->create([
        'resource_id' => $resourceId,
        'old_key' => 'FIXTURE old key 1',
        'new_key' => 'FIXTURE new key 1',
    ]);

    DuaGroupFactory::new()->create([
        'resource_id' => $resourceId,
        'origin' => 'masnun',
        'source_key' => 'FIXTURE-category',
        'parent_id' => null,
    ]);

    $pdo = duasV2BuildPack($resourceId);

    $tables = PackSchema::tablesFor(ResourceGroup::Duas);
    expect(count($tables))->toBe(11);

    foreach ($tables as $table) {
        expect(duasV2PackColumns($pdo, $table->name))->toBe(array_map(
            fn ($column): string => $column->name,
            $table->columns,
        ));
    }

    $span = $pdo->query('SELECT word_from, word_to FROM dua_quran_spans WHERE item_id = 900001')->fetch();
    expect((int) $span['word_from'])->toBe(1)
        ->and((int) $span['word_to'])->toBe(3);

    $sourced = $pdo->query('SELECT origin, text_ar, text_en FROM dua_sourced_texts WHERE item_id = '.$masnun->item_id)->fetch();
    expect($sourced['origin'])->toBe('masnun')
        ->and(bin2hex((string) $sourced['text_ar']))->toBe(bin2hex("نص تجريبي ١  \u{200F}"))
        ->and($sourced['text_en'])->toBeNull();

    $hisnSegments = $pdo->query('SELECT position, kind, text_ar, word_from, word_to FROM dua_sourced_segments WHERE item_id = '.$hisn->item_id.' ORDER BY position')->fetchAll();
    expect(count($hisnSegments))->toBe(2)
        ->and($hisnSegments[0]['kind'])->toBe('text')
        ->and($hisnSegments[1]['kind'])->toBe('quran')
        ->and((int) $hisnSegments[1]['word_to'])->toBe(3);

    $masnunSegments = $pdo->query('SELECT COUNT(*) FROM dua_sourced_segments WHERE item_id = '.$masnun->item_id)->fetchColumn();
    expect((int) $masnunSegments)->toBe(0);

    expect((int) $pdo->query('SELECT COUNT(*) FROM dua_hadith WHERE item_id = '.$excerpt->item_id)->fetchColumn())->toBe(1);

    $alias = $pdo->query('SELECT old_key, new_key FROM dua_key_aliases')->fetch();
    expect($alias)->toBe(['old_key' => 'FIXTURE old key 1', 'new_key' => 'FIXTURE new key 1']);

    $group = $pdo->query("SELECT origin, parent_id FROM dua_groups WHERE origin = 'masnun'")->fetch();
    expect($group['origin'])->toBe('masnun')
        ->and($group['parent_id'])->toBeNull();
});

it('keeps the legacy pack tables first and their legacy columns in front, so an older reader still works', function (): void {
    $legacy = [
        'dua_items' => ['resource_id', 'id', 'dua_key', 'kind', 'group_id', 'position'],
        'dua_quran_spans' => ['resource_id', 'item_id', 'surah', 'verse_from', 'verse_to'],
        'dua_hadith' => ['resource_id', 'item_id', 'hadeeth_id', 'title', 'hadeeth', 'attribution', 'grade', 'explanation', 'reference', 'hints', 'text_search', 'source_url'],
        'dua_groups' => ['resource_id', 'id', 'source_category_id', 'title', 'position'],
        'dua_links' => ['resource_id', 'id', 'item_id', 'hadeeth_id', 'entry_key'],
        'dua_collection_refs' => ['resource_id', 'id', 'item_id', 'collection_slug', 'hadith_number'],
        'dua_collection_books' => ['resource_id', 'id', 'collection_slug', 'book_number', 'position'],
        'dua_topic_links' => ['resource_id', 'id', 'topic_id', 'target_kind', 'target_key', 'position'],
    ];

    $tables = PackSchema::tablesFor(ResourceGroup::Duas);

    expect(array_map(fn (PackTable $table): string => $table->name, array_slice($tables, 0, 8)))
        ->toBe(array_keys($legacy));

    $hadith = DuaHadithFactory::new()->create();
    duasV2SetSource('hadeethenc', PermissionStatus::Granted->value);
    $pdo = duasV2BuildPack($hadith->resource_id);

    foreach ($legacy as $table => $columns) {
        expect(array_slice(duasV2PackColumns($pdo, $table), 0, count($columns)))->toBe($columns);
    }
});

it('refuses a pack with masnun sourced rows until masnun-dua is granted', function (): void {
    $text = DuaSourcedTextFactory::new()->create();

    duasV2SetSource('masnun-dua', PermissionStatus::Pending->value);
    expect(fn () => app(DuasPackReadiness::class)->assertReady($text->resource_id))
        ->toThrow(PackBuildException::class);

    duasV2SetSource('masnun-dua', PermissionStatus::Granted->value);
    app(DuasPackReadiness::class)->assertReady($text->resource_id);

    expect(DB::table('dua_sourced_texts')->where('resource_id', $text->resource_id)->count())->toBe(1);
});

it('refuses a pack with sunnah_hisn sourced rows until sunnahcom is granted', function (): void {
    $text = DuaSourcedTextFactory::new()->hisn()->create();

    duasV2SetSource('sunnahcom', PermissionStatus::Pending->value);
    expect(fn () => app(DuasPackReadiness::class)->assertReady($text->resource_id))
        ->toThrow(PackBuildException::class);

    duasV2SetSource('sunnahcom', PermissionStatus::Granted->value);
    app(DuasPackReadiness::class)->assertReady($text->resource_id);

    expect(DB::table('dua_sourced_texts')->where('resource_id', $text->resource_id)->count())->toBe(1);
});

it('builds a pack with hadith rows while fawazahmed0 is not_required, and refuses it when pending or denied', function (): void {
    $text = DuaSourcedTextFactory::new()->create(['origin' => 'hadith']);

    foreach ([PermissionStatus::Pending, PermissionStatus::Denied] as $status) {
        duasV2SetSource('fawazahmed0', $status->value);
        expect(fn () => app(DuasPackReadiness::class)->assertReady($text->resource_id))
            ->toThrow(PackBuildException::class);
    }

    duasV2SetSource('fawazahmed0', PermissionStatus::NotRequired->value);
    app(DuasPackReadiness::class)->assertReady($text->resource_id);

    expect(DB::table('dua_sourced_texts')->where('resource_id', $text->resource_id)->count())->toBe(1);
});

it('does not refuse a duas pack with no sourced rows, even when masnun-dua is pending', function (): void {
    $item = DuaItemFactory::new()->quran()->create();
    duasV2SetSource('masnun-dua', PermissionStatus::Pending->value);

    app(DuasPackReadiness::class)->assertReady($item->resource_id);

    expect(DB::table('dua_sourced_texts')->where('resource_id', $item->resource_id)->exists())->toBeFalse();
});
