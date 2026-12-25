<?php

declare(strict_types=1);

require_once __DIR__.'/../../Support/DuasV2Fixture.php';

use App\Domains\Azkar\Data\ImportReport;
use App\Domains\Azkar\Services\QuranSegmenter;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Duas\Services\DuasImporter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

const DUAS_V2_B1_TEXT = "نص تجريبي ١\u{200F}  أ — ليس دعاءً";
const DUAS_V2_B2_TEXT = 'نص تجريبي ٢ — ليس دعاءً';
const DUAS_V2_HISN1_TEXT = 'نص تجريبي ٣ — ليس ذكرًا';
const DUAS_V2_HISN2_TEXT = 'نص تجريبي ٤ — ليس ذكرًا طويلًا';
const DUAS_V2_HADITH1 = 'FIXTURE hadith 1 — not a dua';
const DUAS_V2_HADITH2 = 'FIXTURE hadith 2 — not a dua, longer text';
const DUAS_V2_HADITH3 = 'FIXTURE hadith 3 — not a dua, for the excerpt';

beforeEach(function (): void {
    Bus::fake();
    Http::preventStrayRequests();
    duasV2Workspace();
    duasV2Sources();
    ContentSource::query()->where('code', 'hadeethenc')->update(['permission_status' => 'granted']);
    config([
        'duas.allow_list.enabled' => true,
        'duas.hadeethenc.snapshot_sha256' => '',
        'duas.collection_books' => [],
        'duas.reference.grade_pattern' => '/^GRADETERM\.?$/u',
        'duas_quran_map' => [],
        'duas_topics' => ['quran' => [], 'hadith_chapters' => []],
        'azkar_topics.topics' => [],
    ]);
    duasV2Matcher();
});

afterEach(function (): void {
    app()->detectEnvironment(fn (): string => 'testing');
    Cache::lock('duas:import')->forceRelease();
    duasV2Cleanup();
});

/**
 * The full world: Masnun files, hisn rows, HadeethEnc snapshot, the allow-list and its pins. Options replace items.
 *
 * @param  list<array<string, mixed>>|null  $items
 */
function duasImportV2World(?array $items = null): void
{
    $dir = (string) $GLOBALS['duasV2Dir'];

    duasV2WriteMasnunCategories($dir,
        [['name' => 'FIXTURE category 1', 'url' => 'cat-1', 'icon' => '', 'meta' => []], ['name' => 'FIXTURE category 2', 'url' => 'cat-2', 'icon' => '', 'meta' => []]],
        [
            ['id' => 5, 'title' => 'FIXTURE sub 5', 'category' => 'cat-1', 'dua-ids' => [1, 2]],
            ['id' => 6, 'title' => 'FIXTURE sub 6', 'category' => 'cat-2', 'dua-ids' => [9]],
            ['id' => 7, 'title' => 'FIXTURE sub 7', 'category' => 'cat-1', 'dua-ids' => '[1]'],
        ],
    );
    duasV2WriteMasnun($dir, 1, DUAS_V2_B1_TEXT, 'FIXTURE source 1. GRADETERM.', "FIXTURE meaning 1\n\nFIXTURE narration tail");
    duasV2WriteMasnun($dir, 2, DUAS_V2_B2_TEXT, 'FIXTURE source 2. GRADETERM.', 'FIXTURE meaning 2');
    duasV2WriteMasnun($dir, 3, DUAS_V2_B2_TEXT);
    duasV2WriteMasnun($dir, 9, DUAS_V2_B2_TEXT);
    duasV2PinMasnun($dir);

    duasV2WriteHisn($dir, [
        ['hadith_number' => '1', 'book_number' => '1', 'bab_id' => '1.00', 'arabic_bab_name' => 'FIXTURE chapter', 'arabic_text' => DUAS_V2_HISN1_TEXT, 'arabic_urn' => 1],
        ['hadith_number' => '2', 'book_number' => '1', 'bab_id' => '1.00', 'arabic_bab_name' => 'FIXTURE chapter', 'arabic_text' => DUAS_V2_HISN2_TEXT, 'arabic_urn' => 2],
        ['hadith_number' => '3', 'book_number' => '1', 'bab_id' => '1.00', 'arabic_bab_name' => 'FIXTURE chapter', 'arabic_text' => DUAS_V2_HISN1_TEXT, 'arabic_urn' => 3],
        ['hadith_number' => '9', 'book_number' => '1', 'bab_id' => '2.00', 'arabic_bab_name' => 'FIXTURE other', 'arabic_text' => DUAS_V2_HISN2_TEXT, 'arabic_urn' => 4],
    ]);
    duasV2PinHisn($dir);
    duasV2WriteHisnEnglish($dir, ['1' => 'FIXTURE english 1']);

    duasV2PinHadeethEnc('2026-12-01', [
        1 => ['id' => 1, 'title' => 'FIXTURE title', 'hadeeth' => DUAS_V2_HADITH1, 'attribution' => 'FIXTURE'],
        2 => ['id' => 2, 'title' => 'FIXTURE title', 'hadeeth' => DUAS_V2_HADITH2, 'attribution' => 'FIXTURE'],
        3 => ['id' => 3, 'title' => 'FIXTURE title', 'hadeeth' => DUAS_V2_HADITH2, 'attribution' => 'FIXTURE'],
    ]);

    $items ??= duasImportV2DefaultItems();
    duasImportV2WriteList($dir, $items);
}

/**
 * @return list<array<string, mixed>>
 */
function duasImportV2DefaultItems(): array
{
    return [
        duasV2Item(['id' => 'q-1-1-1', 'quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 1]]),
        duasV2Item(['id' => 'q-words', 'quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 2, 'word_from' => 1, 'word_to' => 3]]),
        duasV2Item(['group' => 'b', 'id' => 'b-1', 'masnun_ids' => [1], 'source_file' => 'translation/ar/dua_1.json',
            'source_text_sha256' => hash('sha256', DUAS_V2_B1_TEXT), 'reference_has_grade' => true,
            'refs' => [['collection' => 'bukhari', 'number' => '1', 'status' => 'candidate'], ['collection' => 'muslim', 'number' => '2', 'status' => 'candidate_renumber_pending']]]),
        duasV2Item(['group' => 'b', 'id' => 'b-2', 'masnun_ids' => [2], 'source_file' => 'translation/ar/dua_2.json',
            'source_text_sha256' => hash('sha256', DUAS_V2_B2_TEXT), 'reference_has_grade' => true, 'refs' => []]),
        duasV2Item(['group' => 'b', 'id' => 'b-3', 'masnun_ids' => [3], 'source_file' => 'translation/ar/dua_3.json',
            'source_text_sha256' => hash('sha256', DUAS_V2_B2_TEXT), 'refs' => [], 'render_as_quran' => ['surah' => 1, 'verse_from' => 2, 'verse_to' => 2]]),
        duasV2Item(['group' => 'hisn', 'id' => 'h-1', 'sunnah_hisn_number' => '1', 'source_text_sha256' => hash('sha256', DUAS_V2_HISN1_TEXT)]),
        duasV2Item(['group' => 'hisn', 'id' => 'h-2', 'sunnah_hisn_number' => '2', 'source_text_sha256' => hash('sha256', DUAS_V2_HISN2_TEXT),
            'excerpt' => duasV2HisnExcerpt(DUAS_V2_HISN2_TEXT, 0, 5)]),
        duasV2Item(['group' => 'hisn', 'id' => 'h-3', 'sunnah_hisn_number' => '3', 'source_text_sha256' => hash('sha256', DUAS_V2_HISN1_TEXT),
            'render_as_quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 1]]),
        duasV2Item(['group' => 'hadeethenc', 'id' => 'he-1', 'hadeethenc_id' => 1, 'whole_hadith' => true, 'source_text_sha256' => hash('sha256', DUAS_V2_HADITH1)]),
        duasV2Item(['group' => 'hadeethenc', 'id' => 'he-2', 'hadeethenc_id' => 2, 'whole_hadith' => false, 'source_text_sha256' => hash('sha256', DUAS_V2_HADITH2),
            'excerpt' => duasV2HisnExcerpt(DUAS_V2_HADITH2, 0, 6)]),
    ];
}

/**
 * The default items without the single verse 1:1, so the old key quran:1:1 has no imported key of its own.
 *
 * @return list<array<string, mixed>>
 */
function duasImportV2WithoutSingleVerse(): array
{
    return array_values(array_filter(duasImportV2DefaultItems(), static fn (array $item): bool => $item['id'] !== 'q-1-1-1'));
}

/**
 * @param  list<array<string, mixed>>  $items
 */
function duasImportV2WriteList(string $dir, array $items, array $overrides = []): void
{
    $path = duasV2WriteAllowList($dir, $items, $overrides);
    config(['duas.allow_list.sha256' => hash_file('sha256', $path)]);
}

function duasImportV2Run(bool $dryRun = false): ImportReport
{
    return app(DuasImporter::class)->run(dryRun: $dryRun, buildPacks: false, deferPack: true, useLock: false);
}

function duasImportV2Keys(): array
{
    return DB::table('dua_items')->orderBy('position')->pluck('dua_key')->all();
}

function duasImportV2Issues(ImportReport $report): array
{
    return array_map(static fn (array $issue): string => $issue['code'], $report->toReport()['issues']);
}

it('ships a listed id and leaves out an unlisted one', function (): void {
    duasImportV2World();

    $report = duasImportV2Run();

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and(duasImportV2Keys())->not->toContain('masnun:9')
        ->and(duasImportV2Keys())->not->toContain('sunnah-hisn:9')
        ->and(duasImportV2Keys())->toContain('masnun:1', 'sunnah-hisn:1');
});

it('does not import drop or duplicate items and makes a trim item invalid', function (): void {
    duasImportV2World([...duasImportV2DefaultItems(),
        duasV2Item(['id' => 'q-drop', 'decision' => 'drop', 'quran' => ['surah' => 2, 'verse_from' => 3, 'verse_to' => 3]]),
        duasV2Item(['id' => 'q-dup', 'decision' => 'duplicate', 'duplicate_of' => 'q-1-1-1', 'quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 1]]),
    ]);

    $report = duasImportV2Run(dryRun: true);

    expect($report->status)->toBe(ImportReport::STATUS_VALID)
        ->and(duasImportV2Keys())->not->toContain('quran:2:3');

    duasImportV2World([...duasImportV2DefaultItems(), duasV2Item(['id' => 'q-trim', 'decision' => 'trim', 'quran' => ['surah' => 2, 'verse_from' => 3, 'verse_to' => 3]])]);

    expect(duasImportV2Run(dryRun: true)->status)->toBe(ImportReport::STATUS_INVALID);
});

it('stores a Quran group item as a span with no sourced text', function (): void {
    duasImportV2World();

    duasImportV2Run();

    $single = DB::table('dua_quran_spans')->join('dua_items', 'dua_items.id', '=', 'dua_quran_spans.item_id')->where('dua_items.dua_key', 'quran:1:1')->first();
    $words = DB::table('dua_quran_spans')->join('dua_items', 'dua_items.id', '=', 'dua_quran_spans.item_id')->where('dua_items.dua_key', 'quran:1:1-2:w1-3')->first();

    expect($single->verse_to)->toBeNull()
        ->and($words->word_from)->toBe(1)
        ->and($words->word_to)->toBe(3)
        ->and(DB::table('dua_sourced_texts')->where('origin', 'quran')->count())->toBe(0)
        ->and(DB::table('dua_items')->where('dua_key', 'quran:1:1')->value('kind'))->toBe('quran');
});

it('stores render_as_quran items as spans only, with no sourced text and no hadith row', function (): void {
    duasImportV2World();

    duasImportV2Run();

    expect(DB::table('dua_items')->where('dua_key', 'masnun:3')->value('kind'))->toBe('quran')
        ->and(DB::table('dua_items')->where('dua_key', 'sunnah-hisn:3')->value('kind'))->toBe('quran')
        ->and(DB::table('dua_sourced_texts')->whereIn('source_key', ['b-3', 'h-3'])->count())->toBe(0)
        ->and(DB::table('dua_hadith')->whereIn('item_id', DB::table('dua_items')->where('kind', 'quran')->select('id'))->count())->toBe(0);
});

it('stores the masnun text byte for byte, the first English paragraph, the display reference and the raw one', function (): void {
    duasImportV2World();

    duasImportV2Run();

    $row = DB::table('dua_sourced_texts')->where('source_key', 'b-1')->first();

    expect($row->text_ar_raw)->toBe(DUAS_V2_B1_TEXT)
        ->and($row->text_en)->toBe('FIXTURE meaning 1')
        ->and($row->reference_raw)->toBe('FIXTURE source 1. GRADETERM.')
        ->and($row->reference)->toBe('FIXTURE source 1');
});

it('keeps candidate and candidate_renumber_pending refs in the production environment', function (): void {
    duasImportV2World();
    app()->detectEnvironment(fn (): string => 'production');

    duasImportV2Run();

    expect(DB::table('dua_collection_refs')->orderBy('id')->pluck('review_status')->all())
        ->toBe(['candidate', 'candidate_renumber_pending']);
});

it('keeps a graded reference as received and lists it when no sentence matches', function (): void {
    duasImportV2World();
    config(['duas.reference.grade_pattern' => '/^NEVERMATCHES$/u']);

    $report = duasImportV2Run();

    expect(DB::table('dua_sourced_texts')->where('source_key', 'b-2')->value('reference'))->toBe('FIXTURE source 2. GRADETERM.')
        ->and(duasImportV2Issues($report))->toContain('grade_not_removed');
});

it('gives English to a whole hisn item and none to an excerpt', function (): void {
    duasImportV2World();

    duasImportV2Run();

    expect(DB::table('dua_sourced_texts')->where('source_key', 'h-1')->value('text_en'))->toBe('FIXTURE english 1')
        ->and(DB::table('dua_sourced_texts')->where('source_key', 'h-2')->value('text_en'))->toBeNull();
});

it('withholds English that holds markup and warns about it', function (): void {
    duasImportV2World();
    duasV2WriteHisnEnglish((string) $GLOBALS['duasV2Dir'], ['1' => 'FIXTURE <sup>1</sup> english']);

    $report = duasImportV2Run();

    expect(DB::table('dua_sourced_texts')->where('source_key', 'h-1')->value('text_en'))->toBeNull()
        ->and(duasImportV2Issues($report))->toContain('english_markup');
});

it('cuts a hisn excerpt by characters and keeps its hash', function (): void {
    duasImportV2World();

    duasImportV2Run();

    $row = DB::table('dua_sourced_texts')->where('source_key', 'h-2')->first();

    expect($row->text_ar_raw)->toBe(mb_substr(DUAS_V2_HISN2_TEXT, 0, 5, 'UTF-8'))
        ->and($row->excerpt_sha256)->toBe(hash('sha256', mb_substr(DUAS_V2_HISN2_TEXT, 0, 5, 'UTF-8')));
});

it('gives a HadeethEnc excerpt a hadith row with the same item id and the hadeethenc key', function (): void {
    duasImportV2World();

    duasImportV2Run();

    $itemId = DB::table('dua_items')->where('dua_key', 'hadeethenc:2')->value('id');

    expect(DB::table('dua_sourced_texts')->where('source_key', 'he-2')->value('item_id'))->toBe($itemId)
        ->and(DB::table('dua_hadith')->where('item_id', $itemId)->count())->toBe(1)
        ->and(DB::table('dua_sourced_texts')->where('source_key', 'he-2')->value('text_en'))->toBeNull();
});

it('skips a stale item with its id listed and imports the rest', function (): void {
    $items = duasImportV2DefaultItems();
    $items[] = duasV2Item(['group' => 'hisn', 'id' => 'h-stale', 'sunnah_hisn_number' => '1', 'source_text_sha256' => str_repeat('0', 64)]);
    duasImportV2World($items);

    $report = duasImportV2Run();

    expect(DB::table('dua_sourced_texts')->where('source_key', 'h-stale')->exists())->toBeFalse()
        ->and(DB::table('dua_sourced_texts')->where('source_key', 'h-1')->exists())->toBeTrue()
        ->and($report->toReport()['content']['stale_skipped'])->toBe(1)
        ->and(json_encode($report->toReport()))->toContain('h-stale');
});

it('skips every HadeethEnc item when the snapshot of the pinned date is missing', function (): void {
    duasImportV2World();
    config(['duas.hadeethenc.snapshot_date' => '2026-11-03']);

    $report = duasImportV2Run();

    expect(DB::table('dua_items')->where('dua_key', 'like', 'hadeethenc:%')->count())->toBe(0)
        ->and(DB::table('dua_items')->where('dua_key', 'masnun:1')->exists())->toBeTrue()
        ->and(duasImportV2Issues($report))->toContain('hadeethenc_snapshot_unavailable');
});

it('refuses a HadeethEnc snapshot whose pin does not match and writes nothing', function (): void {
    duasImportV2World();
    config(['duas.hadeethenc.snapshot_sha256' => str_repeat('a', 64)]);

    $report = duasImportV2Run();

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and(duasImportV2Issues($report))->toContain('snapshot_invalid')
        ->and(DB::table('dua_items')->count())->toBe(0);
});

it('stores a whole hadith as one hadith row with no sourced row', function (): void {
    duasImportV2World();

    duasImportV2Run();

    $itemId = DB::table('dua_items')->where('dua_key', 'hadeethenc:1')->value('id');

    expect(DB::table('dua_items')->where('dua_key', 'hadeethenc:1')->value('kind'))->toBe('hadith')
        ->and(DB::table('dua_hadith')->where('item_id', $itemId)->count())->toBe(1)
        ->and(DB::table('dua_sourced_texts')->where('item_id', $itemId)->exists())->toBeFalse();
});

it('uses the first sub-category in file order, emits only used groups and sets parents', function (): void {
    duasImportV2World();

    duasImportV2Run();

    $groups = DB::table('dua_groups')->get()->keyBy('id');

    expect(DB::table('dua_items')->where('dua_key', 'masnun:1')->value('group_id'))->toBe(2005)
        ->and($groups->get(2005)->parent_id)->toBe(1001)
        ->and($groups->has(1002))->toBeFalse()
        ->and($groups->has(2006))->toBeFalse()
        ->and($groups->has(2007))->toBeFalse()
        ->and(DB::table('dua_items')->where('dua_key', 'sunnah-hisn:1')->value('group_id'))->toBe(3001);
});

it('orders the positions and ids as the brief says', function (): void {
    duasImportV2World();

    duasImportV2Run();

    expect(duasImportV2Keys())->toBe([
        // render_as_quran items (masnun:3, sunnah-hisn:3) sit with their source group, not among the Quran group items.
        'quran:1:1', 'quran:1:1-2:w1-3',
        'hadeethenc:1', 'hadeethenc:2', 'masnun:1', 'masnun:2', 'masnun:3', 'sunnah-hisn:1', 'sunnah-hisn:2', 'sunnah-hisn:3',
    ]);
});

it('maps a reviewed Quran row to the imported span that now has words, and to nothing else', function (): void {
    duasImportV2World(duasImportV2WithoutSingleVerse());
    config(['duas_quran_map' => [
        'quran:1:1' => [[1, 1, null, 'status' => 'reviewed', 'rule' => 'rule_test']],
        'quran:9:9' => [[9, 9, null, 'status' => 'reviewed', 'rule' => 'rule_test']],
        'quran:1:2' => [[1, 2, null, 'status' => 'rejected', 'rule' => 'rule_test']],
    ]]);

    $report = duasImportV2Run();

    expect(DB::table('dua_key_aliases')->pluck('new_key', 'old_key')->all())
        ->toBe(['quran:1:1' => 'quran:1:1-2:w1-3'])
        ->and(duasImportV2Issues($report))->toContain('alias_target_none');
});

it('stores no alias when the old key is still imported', function (): void {
    duasImportV2World();
    config(['duas_quran_map' => ['quran:1:1' => [[1, 1, null, 'status' => 'reviewed', 'rule' => 'rule_test']]]]);

    duasImportV2Run();

    expect(DB::table('dua_key_aliases')->count())->toBe(0);
});

it('remaps a Quran topic target through the alias and drops an unmapped one', function (): void {
    duasImportV2World(duasImportV2WithoutSingleVerse());
    config([
        'azkar_topics.topics' => ['FIXTURE_TOPIC' => []],
        'duas_quran_map' => ['quran:1:1' => [[1, 1, null, 'status' => 'reviewed', 'rule' => 'rule_test']]],
        'duas_topics' => ['quran' => [
            'quran:1:1' => ['topic' => 'FIXTURE_TOPIC', 'status' => 'reviewed', 'evidence' => 'FIXTURE evidence'],
            'quran:5:5' => ['topic' => 'FIXTURE_TOPIC', 'status' => 'reviewed', 'evidence' => 'FIXTURE evidence'],
        ], 'hadith_chapters' => []],
    ]);

    $report = duasImportV2Run();

    expect(DB::table('dua_topic_links')->pluck('target_key')->all())->toBe(['quran:1:1-2:w1-3'])
        ->and(duasImportV2Issues($report))->toContain('topic_target_missing');
});

it('reruns to unchanged with the same ids, and an edited entry changes the fingerprint', function (): void {
    duasImportV2World();
    $first = duasImportV2Run();
    $ids = DB::table('dua_items')->orderBy('id')->pluck('id', 'dua_key')->all();

    expect(duasImportV2Run()->status)->toBe(ImportReport::STATUS_UNCHANGED)
        ->and(DB::table('dua_items')->orderBy('id')->pluck('id', 'dua_key')->all())->toBe($ids);

    $items = duasImportV2DefaultItems();
    $items[2]['refs'][0]['status'] = 'reviewed';
    duasImportV2WriteList((string) $GLOBALS['duasV2Dir'], $items);

    $second = duasImportV2Run();

    expect($second->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($second->resource['fingerprint'])->not->toBe($first->resource['fingerprint']);
});

it('refuses to import when a production pin is missing or wrong, and writes nothing', function (string $case): void {
    duasImportV2World();
    app()->detectEnvironment(fn (): string => 'production');

    match ($case) {
        'allow-list pin not set' => config(['duas.allow_list.sha256' => null]),
        'allow-list pin wrong' => config(['duas.allow_list.sha256' => str_repeat('b', 64)]),
        'masnun pin not set' => config(['duas.masnun.manifest_sha256' => null]),
        'masnun manifest mismatch' => config(['duas.masnun.manifest_sha256' => str_repeat('c', 64)]),
        'hisn pin not set' => config(['duas.sunnah_hisn.sha256' => null]),
    };

    $report = duasImportV2Run();

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and(DB::table('dua_items')->count())->toBe(0);
})->with([
    'allow-list pin not set',
    'allow-list pin wrong',
    'masnun pin not set',
    'masnun manifest mismatch',
    'hisn pin not set',
]);

it('reports a missing masnun-dua source row as source_missing and writes nothing', function (): void {
    duasImportV2World();
    DB::table('content_sources')->where('code', 'masnun-dua')->delete();

    $report = duasImportV2Run();

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and(json_encode($report->toReport()['issues']))->toContain('source_missing')
        ->and(DB::table('dua_items')->count())->toBe(0);
});

it('reports counts and ids only, never the placeholder text', function (): void {
    duasImportV2World();

    $report = duasImportV2Run(dryRun: true);
    $json = (string) json_encode($report->toReport(), JSON_UNESCAPED_UNICODE);

    expect($json)->not->toContain(DUAS_V2_B1_TEXT)
        ->and($json)->not->toContain('FIXTURE meaning')
        ->and($json)->not->toContain(DUAS_V2_HISN1_TEXT);
});

it('writes nothing on a dry run and reports the same counts', function (): void {
    duasImportV2World();

    $dry = duasImportV2Run(dryRun: true);
    $real = duasImportV2Run();

    expect($dry->status)->toBe(ImportReport::STATUS_VALID)
        ->and($dry->toReport()['content'])->toBe($real->toReport()['content'])
        ->and($dry->toReport()['content']['sourced_accepted'])->toBeGreaterThan(0);
});

/**
 * Replaces the hisn extract with the world rows plus the given rows, and the allow-list with the default items plus the given ones.
 *
 * @param  list<array{0: string, 1: string, 2: array<string, mixed>}>  $additions  number, Arabic text, item
 */
function duasImportV2AddHisn(array $additions): void
{
    $dir = (string) $GLOBALS['duasV2Dir'];
    $extract = json_decode((string) file_get_contents($dir.'/sunnah-hisn.json'), true, 512, JSON_THROW_ON_ERROR);
    $items = duasImportV2DefaultItems();

    foreach ($additions as [$number, $text, $item]) {
        $extract['rows'][] = ['hadith_number' => $number, 'book_number' => '1', 'bab_id' => '1.00', 'arabic_bab_name' => 'FIXTURE chapter', 'arabic_text' => $text, 'arabic_urn' => 900 + (int) $number];
        $items[] = $item;
    }

    duasV2WriteHisn($dir, $extract['rows']);
    duasV2PinHisn($dir);
    duasImportV2WriteList($dir, $items);
}

it('stores a Quran quote as a quran segment with no quote text, withholds English for it and skips an unresolved quote', function (): void {
    duasImportV2World();
    $quote = QuranSegmenter::OPEN.'نص قرآني تجريبي أ'.QuranSegmenter::CLOSE;
    $quoted = 'FIXTURE a '.$quote.' FIXTURE b';
    $unresolved = 'FIXTURE '.QuranSegmenter::OPEN.'نص غير موجود'.QuranSegmenter::CLOSE;
    duasV2WriteHisnEnglish((string) $GLOBALS['duasV2Dir'], ['5' => 'FIXTURE english 5']);
    duasImportV2AddHisn([
        ['5', $quoted, duasV2Item(['group' => 'hisn', 'id' => 'h-5', 'sunnah_hisn_number' => '5', 'source_text_sha256' => hash('sha256', $quoted)])],
        ['6', $unresolved, duasV2Item(['group' => 'hisn', 'id' => 'h-6', 'sunnah_hisn_number' => '6', 'source_text_sha256' => hash('sha256', $unresolved)])],
    ]);

    $report = duasImportV2Run();
    $itemId = DB::table('dua_items')->where('dua_key', 'sunnah-hisn:5')->value('id');

    expect(DB::table('dua_sourced_texts')->where('source_key', 'h-5')->value('text_ar_raw'))->toBe('FIXTURE a '.QuranSegmenter::OPEN.QuranSegmenter::CLOSE.' FIXTURE b')
        ->and(DB::table('dua_sourced_texts')->where('source_key', 'h-5')->value('text_en'))->toBeNull()
        ->and(DB::table('dua_sourced_segments')->where('item_id', $itemId)->pluck('kind')->all())->toBe(['text', 'quran', 'text'])
        ->and(DB::table('dua_sourced_segments')->where('item_id', $itemId)->where('kind', 'quran')->value('quran_surah'))->toBe(1)
        ->and(DB::table('dua_sourced_texts')->where('source_key', 'h-6')->exists())->toBeFalse()
        ->and(duasImportV2Issues($report))->toContain('quote_unresolved', 'english_withheld_quran');
});

it('skips a Quran item that becomes the same app span as an earlier one after word conversion', function (): void {
    // 1:1 words 1-3 is the whole verse in the fixture's app word map, so it collapses to quran:1:1.
    $items = [...duasImportV2DefaultItems(), duasV2Item(['id' => 'q-1-1-w', 'quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 1, 'word_from' => 1, 'word_to' => 3]])];
    duasImportV2World($items);

    $report = duasImportV2Run();

    expect(DB::table('dua_items')->where('dua_key', 'quran:1:1')->count())->toBe(1)
        ->and(duasImportV2Issues($report))->toContain('duplicate_after_convert');
});

it('puts each hisn dua under the reviewed topic of its chapter', function (): void {
    duasImportV2World();
    $topic = 'fixture-topic';
    config([
        'azkar_topics.topics' => [$topic => ['ar' => 'FIXTURE', 'en' => 'FIXTURE']],
        'azkar_topics.chapters' => [1 => ['topic' => $topic, 'status' => 'reviewed', 'evidence' => 'test']],
    ]);

    duasImportV2Run();

    $links = DB::table('dua_topic_links')->where('target_kind', 'dua')->orderBy('position')->get(['topic_id', 'target_key']);

    expect($links->pluck('target_key')->all())->toContain('sunnah-hisn:1')
        ->and($links->pluck('topic_id')->unique()->all())->toBe([$topic]);
});

it('warns and links nothing for a hisn chapter without a reviewed topic', function (): void {
    duasImportV2World();
    config(['azkar_topics.chapters' => [1 => ['topic' => 'not-a-topic', 'status' => 'reviewed']]]);

    $report = duasImportV2Run();

    expect(DB::table('dua_topic_links')->where('target_kind', 'dua')->count())->toBe(0)
        ->and(duasImportV2Issues($report))->toContain('hisn_topic_missing');
});

it('links each dua of an override chapter to every listed topic', function (): void {
    duasImportV2World();
    config([
        'azkar_topics.topics' => ['fixture-am' => ['ar' => 'FIXTURE', 'en' => 'FIXTURE'], 'fixture-pm' => ['ar' => 'FIXTURE', 'en' => 'FIXTURE']],
        'azkar_topics.chapters' => [1 => ['split' => 'fixture', 'status' => 'reviewed']],
        'duas.hisn_topic_overrides' => [1 => ['fixture-am', 'fixture-pm']],
    ]);

    duasImportV2Run();

    $topicsOfOne = DB::table('dua_topic_links')->where('target_kind', 'dua')->where('target_key', 'sunnah-hisn:1')->orderBy('position')->pluck('topic_id')->all();

    expect($topicsOfOne)->toBe(['fixture-am', 'fixture-pm']);
});

it('folds masnun duas into the topics of their sub-category', function (): void {
    duasImportV2World();
    config([
        'azkar_topics.topics' => ['fixture-a' => ['ar' => 'FIXTURE', 'en' => 'FIXTURE'], 'fixture-b' => ['ar' => 'FIXTURE', 'en' => 'FIXTURE']],
        'duas.masnun_topic_map' => [5 => ['fixture-a', 'fixture-b']],
    ]);

    $report = duasImportV2Run();
    $topics = DB::table('dua_topic_links')->where('target_kind', 'dua')->where('target_key', 'masnun:1')->orderBy('position')->pluck('topic_id')->all();

    expect($topics)->toBe(['fixture-a', 'fixture-b'])
        ->and(duasImportV2Issues($report))->not->toContain('masnun_topic_missing');
});

it('never leaves an item pointing at a group that was not written', function (): void {
    duasImportV2World();

    duasImportV2Run();

    $orphans = DB::table('dua_items as i')
        ->leftJoin('dua_groups as g', fn ($join) => $join->on('g.id', '=', 'i.group_id')->on('g.resource_id', '=', 'i.resource_id'))
        ->whereNotNull('i.group_id')->whereNull('g.id')->count();

    expect($orphans)->toBe(0);
});

/**
 * The default world plus one hadith keep item whose excerpt is the first six characters of the placeholder hadith (ADR 0154).
 */
function duasImportV2WithHadith(): void
{
    $dir = (string) $GLOBALS['duasV2Dir'];
    duasV2WriteHadith($dir, [['collection' => 'ibnmajah', 'hadith_number' => '1385', 'reference' => 'FIXTURE hadith reference', 'arabic_text' => DUAS_V2_HADITH3]]);
    duasV2PinHadith($dir);

    duasImportV2World([...duasImportV2DefaultItems(), duasV2Item([
        'group' => 'hadith', 'id' => 'hd-ibnmajah-1385', 'source_text_sha256' => hash('sha256', DUAS_V2_HADITH3),
        'excerpt' => duasV2HisnExcerpt(DUAS_V2_HADITH3, 0, 6),
    ])]);
}

it('stores a hadith excerpt byte for byte as an ungrouped sourced dua with its reviewed ref and reference', function (): void {
    duasImportV2WithHadith();

    $report = duasImportV2Run();
    $item = DB::table('dua_items')->where('dua_key', 'hadith:ibnmajah:1385')->first();
    $row = DB::table('dua_sourced_texts')->where('source_key', 'hd-ibnmajah-1385')->first();

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($item->group_id)->toBeNull()
        ->and($row->origin)->toBe('hadith')
        ->and($row->text_ar_raw)->toBe(mb_substr(DUAS_V2_HADITH3, 0, 6, 'UTF-8'))
        ->and($row->reference)->toBe('FIXTURE hadith reference')
        ->and(DB::table('dua_collection_refs')->where('item_id', $item->id)->pluck('hadith_number')->all())->toBe(['1385'])
        ->and(DB::table('dua_collection_refs')->where('item_id', $item->id)->pluck('review_status')->all())->toBe(['reviewed']);
});

it('lets dua_topic_overrides win over the sub-category map for a masnun dua', function (): void {
    duasImportV2World();
    config([
        'azkar_topics.topics' => ['fixture-a' => ['ar' => 'FIXTURE', 'en' => 'FIXTURE'], 'fixture-b' => ['ar' => 'FIXTURE', 'en' => 'FIXTURE']],
        'duas.masnun_topic_map' => [5 => ['fixture-b']],
        'duas.dua_topic_overrides' => ['masnun:1' => ['fixture-a']],
    ]);

    duasImportV2Run();

    $topics = DB::table('dua_topic_links')->where('target_kind', 'dua')->where('target_key', 'masnun:1')->orderBy('position')->pluck('topic_id')->all();

    expect($topics)->toBe(['fixture-a']);
});

it('links the ungrouped hadith dua to its override topics', function (): void {
    duasImportV2WithHadith();
    config([
        'azkar_topics.topics' => ['hajah' => ['ar' => 'FIXTURE', 'en' => 'FIXTURE'], 'prayer' => ['ar' => 'FIXTURE', 'en' => 'FIXTURE']],
        'duas.dua_topic_overrides' => ['hadith:ibnmajah:1385' => ['hajah', 'prayer']],
    ]);

    $report = duasImportV2Run();
    $topics = DB::table('dua_topic_links')->where('target_kind', 'dua')->where('target_key', 'hadith:ibnmajah:1385')->orderBy('position')->pluck('topic_id')->all();

    expect($topics)->toBe(['hajah', 'prayer'])
        ->and(duasImportV2Issues($report))->not->toContain('hadith_topic_missing');
});

it('warns and links nothing for a hadith dua with no override topic', function (): void {
    duasImportV2WithHadith();
    config(['duas.dua_topic_overrides' => []]);

    $report = duasImportV2Run();

    expect(DB::table('dua_topic_links')->where('target_key', 'hadith:ibnmajah:1385')->count())->toBe(0)
        ->and(duasImportV2Issues($report))->toContain('hadith_topic_missing');
});
