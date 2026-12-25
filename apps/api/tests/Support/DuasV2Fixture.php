<?php

declare(strict_types=1);

use App\Domains\Azkar\Services\QuranSpanMatcher;
use App\Domains\Duas\AllowList\AllowListLoader;
use App\Domains\Duas\AllowList\AllowListReport;
use App\Domains\Duas\AllowList\AllowListValidator;
use App\Domains\Duas\AllowList\TanzilWordCounts;
use App\Support\QuranText\QuranWordMap;
use App\Support\QuranText\SearchTextNormalizer;
use App\Support\Storage\SourceCache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

// Placeholder texts only. Never put real dua, hadith or Quran text here (ADR 0105).

function duasV2Placeholder(): string
{
    return 'نص تجريبي ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ — ليس دعاءً';
}

/**
 * A temp world with config pointed at it; the Tanzil word file has verse 1:1 (3 words) and 1:2 (4 words).
 */
function duasV2Workspace(): string
{
    $dir = sys_get_temp_dir().'/duas-v2-'.bin2hex(random_bytes(4));
    File::ensureDirectoryExists($dir);
    $GLOBALS['duasV2Dir'] = $dir;

    config([
        'duas.masnun.storage_root' => $dir.'/masnun',
        'duas.sunnah_hisn.output' => $dir.'/sunnah-hisn.json',
        'duas.hadith_duas.output' => $dir.'/hadith.json',
        'content_sources.cache_root' => $dir.'/sources',
        'duas.hadeethenc.snapshot_date' => '2026-11-03',
        'duas.allow_list.path' => $dir.'/allow-list.json',
        'duas.allow_list.sha256' => null,
    ]);

    duasV2WriteHadith($dir, []);
    duasV2PinHadith($dir);

    File::put($dir.'/tanzil-simple.txt', "1|1|a b c\n1|2|a b c d\n");
    app()->instance(TanzilWordCounts::class, new TanzilWordCounts($dir.'/tanzil-simple.txt'));
    // The app word map matches the placeholder Tanzil file word for word, so the converter maps every fixture span to itself.
    app()->instance(QuranWordMap::class, new QuranWordMap(['1:1' => ['a', 'b', 'c'], '1:2' => ['a', 'b', 'c', 'd']]));

    return $dir;
}

function duasV2Cleanup(): void
{
    if (isset($GLOBALS['duasV2Dir'])) {
        File::deleteDirectory((string) $GLOBALS['duasV2Dir']);
        unset($GLOBALS['duasV2Dir']);
    }
}

function duasV2WriteMasnun(string $dir, int $id, string $arabic, string $reference = '', ?string $english = null): void
{
    $base = $dir.'/masnun/'.config('duas.masnun.commit');
    File::ensureDirectoryExists($base.'/translation/ar');
    File::put($base.'/translation/ar/dua_'.$id.'.json', (string) json_encode(
        ['id' => $id, 'arabic' => $arabic, 'reference' => $reference],
        JSON_UNESCAPED_UNICODE,
    ));

    if ($english !== null) {
        File::ensureDirectoryExists($base.'/translation/en');
        File::put($base.'/translation/en/dua_'.$id.'.json', (string) json_encode(
            ['id' => $id, 'translation' => $english],
            JSON_UNESCAPED_UNICODE,
        ));
    }
}

/**
 * @param  list<array<string, mixed>>  $rows
 */
function duasV2WriteHisn(string $dir, array $rows): void
{
    File::put($dir.'/sunnah-hisn.json', (string) json_encode(
        ['source' => 'FIXTURE source', 'dump_completed' => 'FIXTURE date', 'rows' => $rows],
        JSON_UNESCAPED_UNICODE,
    ));
}

/**
 * @param  list<array<string, string>>  $rows  collection, hadith_number, reference, arabic_text (placeholders)
 */
function duasV2WriteHadith(string $dir, array $rows): void
{
    File::put($dir.'/hadith.json', (string) json_encode(
        ['source' => 'FIXTURE source', 'commit' => 'FIXTURE commit', 'rows' => $rows],
        JSON_UNESCAPED_UNICODE,
    ));
}

/**
 * Pins the hadith extract of the workspace to its file hash (the config pin, ADR 0154).
 */
function duasV2PinHadith(string $dir): void
{
    config(['duas.hadith_duas.sha256' => hash_file('sha256', $dir.'/hadith.json')]);
}

/**
 * @param  array<int, string>  $records  HadeethEnc id => hadeeth text
 */
function duasV2WriteHadeethEnc(string $dir, string $date, array $records): void
{
    $directory = $dir.'/sources/duas/hadeethenc/'.$date;
    File::ensureDirectoryExists($directory);

    foreach ($records as $id => $hadeeth) {
        File::put($directory.'/hadith-'.$id.'.json', (string) json_encode(['id' => $id, 'hadeeth' => $hadeeth], JSON_UNESCAPED_UNICODE));
    }
}

/**
 * A valid keep item for the given group (default quran). Overrides replace top-level keys.
 *
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function duasV2Item(array $overrides = []): array
{
    $hash = hash('sha256', duasV2Placeholder());
    $group = $overrides['group'] ?? 'quran';

    $base = match ($group) {
        'b' => ['id' => 'b-1', 'group' => 'b', 'decision' => 'keep', 'decided_by' => 'FIXTURE', 'masnun_ids' => [1],
            'source_file' => 'translation/ar/dua_1.json', 'source_text_sha256' => $hash,
            'refs' => [['collection' => 'bukhari', 'number' => '1', 'status' => 'candidate']], 'reference_has_grade' => false],
        'hisn' => ['id' => 'h-1', 'group' => 'hisn', 'decision' => 'keep', 'decided_by' => 'FIXTURE',
            'sunnah_hisn_number' => '1', 'source_text_sha256' => $hash],
        'hadeethenc' => ['id' => 'he-1', 'group' => 'hadeethenc', 'decision' => 'keep', 'decided_by' => 'FIXTURE',
            'hadeethenc_id' => 1, 'snapshot' => '2026-11-03', 'source_text_sha256' => $hash, 'whole_hadith' => true],
        'hadith' => ['id' => 'hd-ibnmajah-1385', 'group' => 'hadith', 'decision' => 'keep', 'decided_by' => 'FIXTURE',
            'source_text_sha256' => $hash, 'refs' => [['collection' => 'ibnmajah', 'number' => '1385', 'status' => 'reviewed']],
            'excerpt' => duasV2HisnExcerpt(duasV2Placeholder(), 0, 5)],
        default => ['id' => 'q-1-1-1', 'group' => 'quran', 'decision' => 'keep', 'decided_by' => 'FIXTURE',
            'quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 1]],
    };

    return array_replace($base, $overrides);
}

/**
 * The hisn excerpt shape for code points [from, to) of the given text.
 *
 * @return array<string, mixed>
 */
function duasV2HisnExcerpt(string $text, int $from, int $to): array
{
    return [
        'char_from' => $from,
        'char_to' => $to,
        'excerpt_sha256' => hash('sha256', mb_substr($text, $from, $to - $from, 'UTF-8')),
        'edge_trim' => 'closed-list-v1',
    ];
}

/**
 * @param  list<array<string, mixed>>  $items
 * @param  array<string, mixed>  $overrides  top-level keys (schema, reviewed, ...)
 */
function duasV2WriteAllowList(string $dir, array $items, array $overrides = []): string
{
    $path = $dir.'/allow-list.json';
    File::put($path, (string) json_encode(array_replace([
        'schema' => 'duas-v2-review/1',
        'reviewed' => '2026-12-01',
        'items' => $items,
    ], $overrides), JSON_UNESCAPED_UNICODE));

    return $path;
}

function duasV2Validate(string $dir, ?string $date = '2026-12-01'): AllowListReport
{
    return app(AllowListValidator::class)->validate(
        (new AllowListLoader)->load($dir.'/allow-list.json'),
        $date,
    );
}

/**
 * @return list<string>
 */
function duasV2Codes(AllowListReport $report): array
{
    return array_map(static fn ($issue): string => $issue->code, $report->issues);
}

/**
 * Pins the HadeethEnc snapshot of one date to the given records (id => record) and sets the config pin to its manifest.
 *
 * @param  array<int, array<string, mixed>>  $recordsById
 */
function duasV2PinHadeethEnc(string $date, array $recordsById): string
{
    $directory = SourceCache::path('duas/hadeethenc/'.$date);
    File::ensureDirectoryExists($directory);

    $files = [
        'categories.json' => (string) json_encode([['id' => '301', 'title' => 'FIXTURE category 301', 'parent_id' => null]], JSON_THROW_ON_ERROR),
        'list-301-1.json' => (string) json_encode([
            'data' => array_map(static fn (int $id): array => ['id' => (string) $id], array_keys($recordsById)),
            'meta' => ['last_page' => 1],
        ], JSON_THROW_ON_ERROR),
    ];

    foreach ($recordsById as $id => $record) {
        $files['hadith-'.$id.'.json'] = (string) json_encode($record, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    }

    $hashes = [];

    foreach ($files as $name => $body) {
        File::put($directory.'/'.$name, $body);
        $hashes[$name] = hash('sha256', $body);
    }

    ksort($hashes);
    $manifestSha = hash('sha256', (string) json_encode($hashes, JSON_THROW_ON_ERROR));

    File::put($directory.'/manifest.json', (string) json_encode(['sha256' => $manifestSha, 'categories' => [301], 'files' => $hashes], JSON_THROW_ON_ERROR));

    config([
        'duas.hadeethenc.snapshot_date' => $date,
        'duas.hadeethenc.snapshot_sha256' => $manifestSha,
    ]);

    return $directory;
}

/**
 * Masnun category files in the real shapes: categories list of {name,url,icon,meta}; sub-categories list of {id,title,category,dua-ids}.
 *
 * @param  list<array<string, mixed>>  $categories
 * @param  list<array<string, mixed>>  $subCategories
 */
function duasV2WriteMasnunCategories(string $dir, array $categories, array $subCategories): void
{
    $base = $dir.'/masnun/'.config('duas.masnun.commit');
    File::ensureDirectoryExists($base.'/categories');
    File::ensureDirectoryExists($base.'/sub-categories');
    File::put($base.'/categories/ar.json', (string) json_encode($categories, JSON_UNESCAPED_UNICODE));
    File::put($base.'/sub-categories/ar.json', (string) json_encode($subCategories, JSON_UNESCAPED_UNICODE));
}

/**
 * Pins the Masnun manifest of the workspace to its own hash (the file is a placeholder).
 */
function duasV2PinMasnun(string $dir): void
{
    $base = $dir.'/masnun/'.config('duas.masnun.commit');
    File::ensureDirectoryExists($base);
    File::put($base.'/manifest.json', '{"FIXTURE":true}');
    config(['duas.masnun.manifest_sha256' => hash_file('sha256', $base.'/manifest.json')]);
}

/**
 * Pins the hisn extract of the workspace to its file hash.
 */
function duasV2PinHisn(string $dir): void
{
    config(['duas.sunnah_hisn.sha256' => hash_file('sha256', $dir.'/sunnah-hisn.json')]);
}

/**
 * The English hisn file of the workspace: number => translation (placeholders).
 *
 * @param  array<string, string>  $translations
 */
function duasV2WriteHisnEnglish(string $dir, array $translations): void
{
    File::put($dir.'/sunnah-hisn-en.json', (string) json_encode(['translations' => $translations], JSON_UNESCAPED_UNICODE));
    config(['duas.sunnah_hisn_en.output' => $dir.'/sunnah-hisn-en.json']);
}

/**
 * Binds a Quran matcher over placeholder verses 1:1 and 1:2 (never real Quran text).
 */
function duasV2Matcher(): void
{
    $verses = [
        ['surah' => 1, 'ayah' => 1, 'text' => 'نص قرآني تجريبي أ'],
        ['surah' => 1, 'ayah' => 2, 'text' => 'نص قرآني تجريبي ب'],
    ];
    app()->instance(QuranSpanMatcher::class, new QuranSpanMatcher(app(SearchTextNormalizer::class), $verses, $verses));
}

/**
 * The content sources the allow-list importer needs in a test database (masnun-dua is added for real in step 8).
 */
function duasV2Sources(): void
{
    if (! DB::table('content_sources')->where('code', 'masnun-dua')->exists()) {
        DB::table('content_sources')->insert([
            'code' => 'masnun-dua', 'name' => 'FIXTURE masnun', 'licence_url' => 'https://example.com/licence',
            'attribution_ar' => 'FIXTURE', 'attribution_en' => 'FIXTURE', 'permission_status' => 'granted',
            'notes' => null, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }
}
