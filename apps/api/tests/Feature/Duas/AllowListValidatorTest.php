<?php

declare(strict_types=1);

use App\Domains\Duas\AllowList\AllowListLoader;
use App\Domains\Duas\AllowList\AllowListValidator;
use App\Domains\Duas\AllowList\ExcerptCutter;
use App\Domains\Duas\Exceptions\DuasAllowListException;
use App\Domains\Duas\Sources\HadithDuaReader;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;

require_once __DIR__.'/../../Support/DuasV2Fixture.php';

beforeEach(function (): void {
    Http::preventStrayRequests();
});

afterEach(function (): void {
    duasV2Cleanup();
});

/** Writes the placeholder source for every kind of item, then the given items. */
function duasV2ValidWorld(array $items): string
{
    $dir = duasV2Workspace();
    duasV2WriteMasnun($dir, 1, duasV2Placeholder(), 'FIXTURE reference 1', 'FIXTURE meaning 1');
    duasV2WriteHisn($dir, [[
        'hadith_number' => '1', 'book_number' => '1', 'bab_id' => '1.00', 'arabic_bab_name' => 'FIXTURE',
        'arabic_text' => duasV2Placeholder(), 'arabic_urn' => 1,
    ]]);
    duasV2WriteHadeethEnc($dir, '2026-12-01', [1 => duasV2Placeholder()]);
    duasV2WriteAllowList($dir, $items);

    return $dir;
}

it('passes a fully valid file with zero errors', function (): void {
    $dir = duasV2ValidWorld([
        duasV2Item(),
        duasV2Item(['quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 2, 'word_from' => 2, 'word_to' => 4], 'id' => 'q-words']),
        duasV2Item(['group' => 'b']),
        duasV2Item(['group' => 'hisn', 'excerpt' => duasV2HisnExcerpt(duasV2Placeholder(), 0, 5)]),
        duasV2Item(['group' => 'hadeethenc']),
    ]);

    $report = duasV2Validate($dir);

    expect($report->passed())->toBeTrue()
        ->and($report->errors())->toBe([])
        ->and($report->counts['keep'])->toBe(5)
        ->and($report->counts['quran_spans_with_words'])->toBe(1)
        ->and($report->counts['excerpts'])->toBe(1)
        ->and($report->counts['stale'])->toBe(0);
});

it('reports a pin mismatch as an error', function (): void {
    $dir = duasV2ValidWorld([duasV2Item()]);
    config(['duas.allow_list.sha256' => str_repeat('a', 64)]);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('pin_mismatch')
        ->and(duasV2Validate($dir)->passed())->toBeFalse();
});

it('reports a missing pin as a warning outside production and an error in production', function (): void {
    $dir = duasV2ValidWorld([duasV2Item()]);

    $outside = duasV2Validate($dir);
    expect($outside->warnings())->toHaveCount(1)
        ->and($outside->warnings()[0]->code)->toBe('pin_not_set')
        ->and($outside->passed())->toBeTrue();

    app()->detectEnvironment(fn (): string => 'production');

    $inProduction = duasV2Validate($dir);
    expect(duasV2Codes($inProduction))->toContain('pin_not_set')
        ->and($inProduction->passed())->toBeFalse();
});

it('reports a wrong schema', function (): void {
    $dir = duasV2ValidWorld([duasV2Item()]);
    duasV2WriteAllowList($dir, [duasV2Item()], ['schema' => 'duas-v2-review/0']);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('schema_mismatch');
});

it('reports a duplicate id', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(), duasV2Item(['quran' => ['surah' => 1, 'verse_from' => 2, 'verse_to' => 2]])]);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('duplicate_id');
});

it('reports a trim decision as an error', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['decision' => 'trim'])]);

    expect(duasV2Validate($dir)->passed())->toBeFalse()
        ->and(duasV2Codes(duasV2Validate($dir)))->toContain('decision_trim');
});

it('reports a duplicate whose target is missing or has another span', function (): void {
    $dir = duasV2ValidWorld([
        duasV2Item(),
        duasV2Item(['id' => 'q-dup-a', 'decision' => 'duplicate', 'duplicate_of' => 'q-1-1-1']),
        duasV2Item(['id' => 'q-dup-b', 'decision' => 'duplicate', 'duplicate_of' => 'nope']),
    ]);

    $codes = duasV2Codes(duasV2Validate($dir));

    // q-dup-a has the same span as its target, so only q-dup-b is invalid.
    expect(array_filter($codes, fn (string $code): bool => $code === 'duplicate_target_invalid'))->toHaveCount(1);
});

it('reports two keep quran items with the same span', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(), duasV2Item(['id' => 'q-same'])]);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('span_duplicate');
});

it('reports spans out of range, incomplete words and word bounds out of range', function (array $overrides, string $code): void {
    $dir = duasV2ValidWorld([duasV2Item($overrides)]);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain($code);
})->with([
    'verse past the surah end' => [['quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 99]], 'span_out_of_range'],
    'surah 115' => [['quran' => ['surah' => 115, 'verse_from' => 1, 'verse_to' => 1]], 'span_out_of_range'],
    'one word bound only' => [['quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 1, 'word_from' => 1]], 'words_incomplete'],
    'word past the verse' => [['quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 1, 'word_from' => 1, 'word_to' => 4]], 'words_out_of_range'],
    'word order in one verse' => [['quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 1, 'word_from' => 3, 'word_to' => 2]], 'words_out_of_range'],
]);

it('accepts a render_as_quran span with no word range', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hisn', 'render_as_quran' => ['surah' => 1, 'verse_from' => 1, 'verse_to' => 2]])]);

    expect(duasV2Validate($dir)->passed())->toBeTrue();
});

it('reports the masnun source problems', function (): void {
    $dir = duasV2ValidWorld([
        duasV2Item(['group' => 'b', 'id' => 'b-9']),
        duasV2Item(['group' => 'b', 'id' => 'b-2', 'masnun_ids' => [2], 'source_file' => 'translation/ar/dua_2.json']),
        duasV2Item(['group' => 'b', 'id' => 'b-1', 'refs' => [['collection' => 'Bad Name', 'number' => '1', 'status' => 'candidate']]]),
        duasV2Item(['group' => 'b', 'id' => 'b-1', 'excerpt' => duasV2HisnExcerpt(duasV2Placeholder(), 0, 5)]),
    ]);

    $report = duasV2Validate($dir);
    $codes = duasV2Codes($report);

    expect($codes)->toContain('source_file_invalid')
        ->and($codes)->toContain('source_missing')
        ->and($codes)->toContain('ref_invalid')
        ->and($codes)->toContain('excerpt_not_allowed');
});

it('reports a changed masnun text as a stale warning that does not fail the file', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'b', 'source_text_sha256' => str_repeat('b', 64)])]);

    $report = duasV2Validate($dir);

    expect($report->passed())->toBeTrue()
        ->and($report->staleIds())->toBe(['b-1'])
        ->and($report->counts['stale'])->toBe(1);
});

it('reports a stale hisn text as a warning and an excerpt hash error when the source matched', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hisn', 'source_text_sha256' => str_repeat('c', 64)])]);
    $report = duasV2Validate($dir);
    expect($report->staleIds())->toBe(['h-1'])->and($report->passed())->toBeTrue();

    $wrongExcerpt = duasV2HisnWorld(['excerpt' => ['char_from' => 0, 'char_to' => 5, 'excerpt_sha256' => str_repeat('d', 64), 'edge_trim' => 'closed-list-v1']]);
    expect(duasV2Codes(duasV2Validate($wrongExcerpt)))->toContain('excerpt_hash_mismatch');
});

it('reports a wrong excerpt hash on a stale hisn item as a warning', function (): void {
    $dir = duasV2HisnWorld([
        'source_text_sha256' => str_repeat('c', 64),
        'excerpt' => ['char_from' => 0, 'char_to' => 5, 'excerpt_sha256' => str_repeat('d', 64), 'edge_trim' => 'closed-list-v1'],
    ]);

    $report = duasV2Validate($dir);

    expect(duasV2Codes($report))->toContain('stale_excerpt')
        ->and($report->passed())->toBeTrue();
});

it('reports an excerpt outside the source text', function (): void {
    $dir = duasV2HisnWorld([
        'excerpt' => ['char_from' => 0, 'char_to' => 999, 'excerpt_sha256' => str_repeat('d', 64), 'edge_trim' => 'closed-list-v1'],
    ]);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('excerpt_out_of_range');
});

it('reports a hisn item whose entry is missing from the extract', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hisn', 'sunnah_hisn_number' => '99'])]);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('source_missing');
});

it('passes a hadith item with one reviewed ref and a matching excerpt', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hadith'])]);
    duasV2WriteHadith($dir, [['collection' => 'ibnmajah', 'hadith_number' => '1385', 'reference' => 'FIXTURE reference', 'arabic_text' => duasV2Placeholder()]]);
    duasV2PinHadith($dir);

    $report = duasV2Validate($dir);

    expect($report->errors())->toBe([])
        ->and($report->counts['hadith.keep'])->toBe(1)
        ->and($report->counts['excerpts'])->toBe(1);
});

it('reports a hadith item whose entry is missing from the extract', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hadith'])]);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('source_missing');
});

it('reports a hadith excerpt whose hash does not match the text', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hadith', 'excerpt' => ['char_from' => 0, 'char_to' => 5, 'excerpt_sha256' => str_repeat('d', 64), 'edge_trim' => 'closed-list-v1']])]);
    duasV2WriteHadith($dir, [['collection' => 'ibnmajah', 'hadith_number' => '1385', 'reference' => 'FIXTURE reference', 'arabic_text' => duasV2Placeholder()]]);
    duasV2PinHadith($dir);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('excerpt_hash_mismatch');
});

it('reports a hadith id that does not match its reviewed ref', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hadith', 'id' => 'hd-ibnmajah-1386'])]);
    duasV2WriteHadith($dir, [['collection' => 'ibnmajah', 'hadith_number' => '1386', 'reference' => 'FIXTURE reference', 'arabic_text' => duasV2Placeholder()]]);
    duasV2PinHadith($dir);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('ref_invalid');
});

it('counts every HadeethEnc item as stale with a warning when the snapshot directory is missing', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hadeethenc'])]);

    $report = duasV2Validate($dir, '2026-10-01');

    expect($report->passed())->toBeTrue()
        ->and(duasV2Codes($report))->toContain('hadeethenc_snapshot_unavailable')
        ->and($report->staleIds())->toBe(['he-1'])
        ->and($report->counts['stale'])->toBe(1);
});

it('reports a HadeethEnc text change as a stale warning, not an error', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hadeethenc', 'source_text_sha256' => str_repeat('e', 64)])]);

    $report = duasV2Validate($dir);

    expect($report->passed())->toBeTrue()
        ->and($report->staleIds())->toBe(['he-1']);
});

it('requires exactly one of an excerpt or a whole hadith for HadeethEnc', function (): void {
    $dir = duasV2ValidWorld([duasV2Item(['group' => 'hadeethenc', 'whole_hadith' => false])]);

    expect(duasV2Codes(duasV2Validate($dir)))->toContain('excerpt_or_whole_required');
});

it('loader rejects a forbidden text key at any depth, naming only the key and the item', function (): void {
    $dir = duasV2Workspace();
    duasV2WriteAllowList($dir, [duasV2Item(['refs' => [['collection' => 'x', 'number' => '1', 'status' => 'candidate', 'text' => 'FIXTURE']]])]);

    (new AllowListLoader)->load($dir.'/allow-list.json');
})->throws(DuasAllowListException::class, 'forbidden key [text] at item q-1-1-1');

it('loader rejects an unreadable file', function (): void {
    $dir = duasV2Workspace();

    (new AllowListLoader)->load($dir.'/missing.json');
})->throws(DuasAllowListException::class);

it('the command exits 0 on a valid file and 1 on an invalid one, and prints no fixture text', function (): void {
    $dir = duasV2ValidWorld([duasV2Item()]);

    $code = Artisan::call('duas:v2-validate', ['--path' => $dir.'/allow-list.json', '--hadeethenc-date' => '2026-12-01']);
    $output = Artisan::output();

    expect($code)->toBe(0)
        ->and($output)->not->toContain(duasV2Placeholder())
        ->and($output)->not->toContain('FIXTURE meaning');

    duasV2WriteAllowList($dir, [duasV2Item(['decision' => 'trim'])]);

    expect(Artisan::call('duas:v2-validate', ['--path' => $dir.'/allow-list.json', '--hadeethenc-date' => '2026-12-01']))->toBe(1);
});

it('validates the committed allow-list against the committed sources', function (): void {
    $root = base_path('database/data/duas-v2');
    $hadeethEncDate = '2026-12-01';

    // Skips when the local review copies are missing (they are not in git).
    if (! File::isFile($root.'/allow-list.json') || ! File::isFile($root.'/sunnah-hisn.json')
        || ! is_dir(storage_path('app/private/sources/duas/hadeethenc/'.$hadeethEncDate))
        || ! is_dir(storage_path('app/duas/masnun/'.config('duas.masnun.commit')))) {
        $this->markTestSkipped('The local review copies are not present.');
    }

    // The base TestCase points the source cache at a sandbox; the committed review copies live in the real cache.
    config(['content_sources.cache_root' => storage_path('app/private/sources')]);

    $list = (new AllowListLoader)->load($root.'/allow-list.json');
    $report = app(AllowListValidator::class)->validate($list, $hadeethEncDate);

    expect($report->passed())->toBeTrue()
        ->and($report->counts['keep'])->toBe(832)
        ->and($report->counts['b.keep'])->toBe(325)
        ->and($report->counts['hisn.keep'])->toBe(247)
        ->and($report->counts['quran.keep'])->toBe(192)
        ->and($report->counts['hadeethenc.keep'])->toBe(67)
        ->and($report->counts['hadith.keep'])->toBe(1)
        ->and($report->staleIds())->toBe([])
        ->and($report->counts['excerpts'])->toBe(73);
});

it('pins the committed hadith extract and allow-list, and the hadith excerpt matches its hash, with no local caches', function (): void {
    $root = base_path('database/data/duas-v2');
    $list = (new AllowListLoader)->load($root.'/allow-list.json');
    $excerpt = $list->byId('hd-ibnmajah-1385')?->excerpt ?? throw new LogicException('The committed hadith item is missing.');
    $runs = ExcerptCutter::runs((new HadithDuaReader)->arabicText('hd-ibnmajah-1385'), $excerpt);

    expect(hash_file('sha256', $root.'/hadith.json'))->toBe(config('duas.hadith_duas.sha256'))
        ->and(hash_file('sha256', $root.'/allow-list.json'))->toBe(config('duas.allow_list.sha256'))
        ->and(hash_equals($excerpt->sha256, ExcerptCutter::hash($runs)))->toBeTrue();
});

/**
 * A world with one hisn keep item carrying an excerpt; the override replaces keys of the item.
 *
 * @param  array<string, mixed>  $overrides
 */
function duasV2HisnWorld(array $overrides): string
{
    $item = duasV2Item(['group' => 'hisn']);
    $excerptOverride = $overrides['excerpt'] ?? null;
    unset($overrides['excerpt']);

    $excerpt = is_array($excerptOverride)
        ? $excerptOverride
        : duasV2HisnExcerpt(duasV2Placeholder(), 0, 5);

    $dir = duasV2ValidWorld([array_replace($item, $overrides, ['excerpt' => $excerpt])]);

    return $dir;
}
