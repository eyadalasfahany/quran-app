<?php

declare(strict_types=1);

use App\Domains\Hadith\Exceptions\HadithDataFileException;
use App\Domains\Hadith\Import\Records\MappingResult;
use App\Domains\Hadith\Overlay\HadithDataFiles;
use App\Domains\Hadith\Services\OpenItiCollectionPlanner;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\File;

/*
| OpenItiCollectionPlanner (plan hadith-musnad-ahmad §4; ADR 0076 completeness rule). A fixture data file under a fixture
| slug, pinned per test. Placeholder text only: «FIXTURE text N — not a hadith». Nothing from the real collections.
*/

const OPENITI_PLANNER_SLUG = 'fixturebook';
const OPENITI_PLANNER_SOURCE_PATH = 'FIXTURE/FIXTURE.Book.mARkdown';
const OPENITI_PLANNER_SOURCE_SHA = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

function openitiPlannerDirectory(): string
{
    return storage_path('framework/testing/openiti-planner-'.getmypid());
}

/**
 * @return array<string, mixed>
 */
function openitiPlannerEntry(string $number, int $occurrence, int $book, ?int $chapter, string $text): array
{
    return [
        'hadith_number' => $number,
        'occurrence' => $occurrence,
        'number_first' => null,
        'number_last' => null,
        'mark' => null,
        'book_key' => $book,
        'chapter_key' => $chapter,
        'position' => 0,
        'source_line' => 1,
        'text_ar' => $text,
        'footnotes' => [],
    ];
}

/**
 * Five entries: 1, 2, 2 (repeat), 3 (empty text), 5 in book 2; missing 0 and 4.
 *
 * @return array<string, mixed>
 */
function openitiPlannerData(): array
{
    return [
        'format' => 1,
        'slug' => OPENITI_PLANNER_SLUG,
        'title_ar' => 'FIXTURE title — not a book',
        'author_ar' => 'FIXTURE author',
        'edition' => 'FIXTURE edition',
        'source' => ['release' => '2023.1.8', 'doi' => 'FIXTURE doi', 'path' => OPENITI_PLANNER_SOURCE_PATH, 'sha256' => OPENITI_PLANNER_SOURCE_SHA],
        'licence' => 'CC BY-NC-SA 4.0',
        'changes' => 'FIXTURE changes',
        'books' => [
            ['key' => 0, 'title_ar' => 'FIXTURE book 1', 'position' => 0],
            ['key' => 1, 'title_ar' => 'FIXTURE book 2', 'position' => 1],
        ],
        'chapters' => [
            ['key' => 0, 'book_key' => 0, 'title_ar' => 'FIXTURE chapter 1', 'position' => 0],
            ['key' => 1, 'book_key' => 0, 'title_ar' => 'FIXTURE chapter 2', 'position' => 1],
            ['key' => 2, 'book_key' => 1, 'title_ar' => 'FIXTURE chapter 3', 'position' => 2],
        ],
        'entries' => [
            openitiPlannerEntry('1', 1, 0, 0, 'FIXTURE text 1 — not a hadith'),
            openitiPlannerEntry('2', 1, 0, 0, 'FIXTURE text 2 — not a hadith'),
            openitiPlannerEntry('2', 2, 0, 0, 'FIXTURE text 2 again — not a hadith'),
            openitiPlannerEntry('3', 1, 0, 1, ''),
            openitiPlannerEntry('5', 1, 1, 2, 'FIXTURE text 5 — not a hadith'),
        ],
        'missing' => [0, 4],
    ];
}

/**
 * Writes the fixture file, pins it, and points the config and the data folder at it.
 *
 * @param  array<string, mixed>  $data
 */
function openitiPlannerUse(array $data): void
{
    $bytes = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    File::ensureDirectoryExists(openitiPlannerDirectory().'/openiti');
    File::put(openitiPlannerDirectory().'/openiti/'.OPENITI_PLANNER_SLUG.'.json', $bytes);

    config([
        'hadith.openiti_collections.'.OPENITI_PLANNER_SLUG => [
            'path' => OPENITI_PLANNER_SOURCE_PATH,
            'sha256' => OPENITI_PLANNER_SOURCE_SHA,
            'title_ar' => 'FIXTURE title — not a book',
            'title_en' => 'FIXTURE title (en)',
            'author_ar' => 'FIXTURE author',
            'author_en' => 'FIXTURE author (en)',
            'edition' => 'FIXTURE edition',
        ],
    ]);
    openitiPlannerSetPin(hash('sha256', $bytes));
    app()->instance(HadithDataFiles::class, new HadithDataFiles(openitiPlannerDirectory()));
}

/**
 * Sets (or removes, with null) the pin of the fixture file. The key holds a dot, so the whole array is replaced.
 */
function openitiPlannerSetPin(?string $pin): void
{
    $pins = (array) config('hadith.data_files', []);
    $key = 'openiti/'.OPENITI_PLANNER_SLUG.'.json';

    if ($pin === null) {
        unset($pins[$key]);
    } else {
        $pins[$key] = $pin;
    }

    config(['hadith.data_files' => $pins]);
}

function openitiPlanned(): MappingResult
{
    return app(OpenItiCollectionPlanner::class)->plan(OPENITI_PLANNER_SLUG, 7, CarbonImmutable::parse('2026-12-08 10:00:00', 'UTC'));
}

afterEach(function (): void {
    File::deleteDirectory(openitiPlannerDirectory());
});

it('keeps each repeat under its own number «N (occurrence)» and its text byte for byte', function (): void {
    openitiPlannerUse(openitiPlannerData());

    $repeat = collect(openitiPlanned()->plan->entries)->firstWhere('hadith_number', '2 (2)');

    expect($repeat)->not->toBeNull()
        ->and($repeat['text_ar'])->toBe('FIXTURE text 2 again — not a hadith')
        ->and($repeat['source_key'])->toBe('openiti:fixturebook:2 (2)')
        ->and($repeat['source_code'])->toBeNull()
        ->and($repeat['source_id'])->toBe(7)
        ->and($repeat['source_text_sha256'])->toBe(hash('sha256', 'FIXTURE text 2 again — not a hadith'))
        ->and($repeat['text_search'])->not->toBe('');
});

it('puts each missing number right after the nearest lower number, and before the first entry when there is none', function (): void {
    openitiPlannerUse(openitiPlannerData());

    $plan = openitiPlanned()->plan;

    expect(array_column($plan->entries, 'hadith_number'))->toBe(['0', '1', '2', '2 (2)', '3', '4', '5']);

    $placeholder = $plan->entries[5];

    expect($placeholder['text_ar'])->toBe('')
        ->and($placeholder['text_search'])->toBe('')
        ->and($placeholder['source_code'])->toBe('unavailable')
        ->and($placeholder['source_key'])->toBe('unavailable:fixturebook:4')
        ->and($placeholder['source_version'])->toBe('2023.1.8')
        ->and($placeholder['book_id'])->toBe(1)
        ->and($placeholder['chapter_id'])->toBe(2);
});

it('turns an entry with empty text into a placeholder that keeps its number', function (): void {
    openitiPlannerUse(openitiPlannerData());

    $mapped = openitiPlanned();
    $empty = collect($mapped->plan->entries)->firstWhere('hadith_number', '3');

    expect($empty['text_ar'])->toBe('')
        ->and($empty['source_code'])->toBe('unavailable')
        ->and($empty['source_key'])->toBe('unavailable:fixturebook:3')
        ->and($mapped->stats->unavailableNumbers)->toBe(['0', '3', '4'])
        ->and($mapped->stats->noTextNumbers)->toBe(['3'])
        ->and($mapped->stats->duplicateNumbers)->toBe(['2 (2)'])
        ->and($mapped->stats->complete)->toBeTrue();
});

it('builds books in file order with 1-based book numbers and positions inside each book', function (): void {
    openitiPlannerUse(openitiPlannerData());

    $plan = openitiPlanned()->plan;
    $inBookOne = collect($plan->entries)->where('book_id', 1)->pluck('position', 'hadith_number')->all();

    expect(array_column($plan->books, 'book_number'))->toBe(['1', '2'])
        ->and(array_column($plan->books, 'hadith_count'))->toBe([6, 1])
        ->and(array_column($plan->books, 'title_ar'))->toBe(['FIXTURE book 1', 'FIXTURE book 2'])
        ->and($inBookOne)->toBe(['0' => 1, '1' => 2, '2' => 3, '2 (2)' => 4, '3' => 5, '4' => 6])
        ->and(collect($plan->entries)->firstWhere('hadith_number', '5')['position'])->toBe(1);
});

it('numbers the chapters of each book in file order and attaches each entry to its chapter', function (): void {
    openitiPlannerUse(openitiPlannerData());

    $plan = openitiPlanned()->plan;

    expect(array_column($plan->chapters, 'chapter_number'))->toBe([1, 2, 1])
        ->and(array_column($plan->chapters, 'hadith_count'))->toBe([4, 2, 1])
        ->and(array_column($plan->chapters, 'source_key'))->toBe(['openiti:fixturebook:1:1', 'openiti:fixturebook:1:2', 'openiti:fixturebook:2:1'])
        ->and(array_column($plan->chapters, 'book_id'))->toBe([1, 1, 2])
        ->and(collect($plan->entries)->firstWhere('hadith_number', '0')['chapter_id'])->toBe(1)
        ->and(collect($plan->entries)->firstWhere('hadith_number', '3')['chapter_id'])->toBe(2)
        ->and(collect($plan->entries)->firstWhere('hadith_number', '5')['chapter_id'])->toBe(3);
});

it('describes the collection row with the OpenITI attribution, the counts and the release', function (): void {
    openitiPlannerUse(openitiPlannerData());

    $collection = openitiPlanned()->plan->collection;

    expect($collection['slug'])->toBe(OPENITI_PLANNER_SLUG)
        ->and($collection['source_code'])->toBe('openiti')
        ->and($collection['title_en'])->toBe('FIXTURE title (en)')
        ->and($collection['author_en'])->toBe('FIXTURE author (en)')
        ->and($collection['attribution_ar'])->toBe('النص: مشروع OpenITI (الإصدار 2023.1.8، بترخيص CC BY-NC-SA 4.0) عن طبعة FIXTURE edition')
        ->and($collection['attribution_en'])->toBe('Text: OpenITI (release 2023.1.8, CC BY-NC-SA 4.0), from the edition: FIXTURE edition')
        ->and($collection['total_hadith'])->toBe(7)
        ->and($collection['books_count'])->toBe(2)
        ->and($collection['unavailable_count'])->toBe(3)
        ->and($collection['is_complete'])->toBe(1)
        ->and($collection['source_version'])->toBe('2023.1.8');
});

it('refuses a data file that has no pin', function (): void {
    openitiPlannerUse(openitiPlannerData());
    openitiPlannerSetPin(null);

    openitiPlanned();
})->throws(HadithDataFileException::class, 'openiti_pin_missing');

it('refuses a data file that differs from its pin', function (): void {
    openitiPlannerUse(openitiPlannerData());
    openitiPlannerSetPin(str_repeat('0', 64));

    openitiPlanned();
})->throws(HadithDataFileException::class, 'sha_mismatch');

it('refuses a data file whose header names another source', function (): void {
    openitiPlannerUse(openitiPlannerData());
    config(['hadith.openiti_collections.'.OPENITI_PLANNER_SLUG.'.sha256' => str_repeat('b', 64)]);

    openitiPlanned();
})->throws(HadithDataFileException::class, 'openiti_header_mismatch');

it('gives no placeholder to a missing number whose text is present only as sub-numbers', function (): void {
    $data = openitiPlannerData();
    $data['entries'][] = openitiPlannerEntry('6/1', 1, 1, 2, 'FIXTURE text 6 part 1 — not a hadith');
    $data['missing'] = [0, 4, 6];
    openitiPlannerUse($data);

    $mapped = openitiPlanned();

    expect(array_column($mapped->plan->entries, 'hadith_number'))->toBe(['0', '1', '2', '2 (2)', '3', '4', '5', '6/1'])
        ->and($mapped->stats->coveredNumbers)->toBe(['6'])
        ->and($mapped->stats->unavailableNumbers)->toBe(['0', '3', '4'])
        ->and(collect($mapped->plan->entries)->firstWhere('hadith_number', '6/1')['source_key'])->toBe('openiti:fixturebook:6/1');
});

it('refuses a missing number that the file also lists as an entry', function (): void {
    $data = openitiPlannerData();
    $data['missing'] = [1];
    openitiPlannerUse($data);

    openitiPlanned();
})->throws(HadithDataFileException::class, 'openiti_structure');
