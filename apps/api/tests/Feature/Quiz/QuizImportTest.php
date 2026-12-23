<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\QuizCategory;
use App\Domains\Content\Models\QuizOption;
use App\Domains\Content\Models\QuizQuestion;
use App\Domains\Quiz\Data\ImportReport;
use App\Domains\Quiz\Services\QuizImporter;
use App\Support\QuranText\SearchTextNormalizer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;

uses(RefreshDatabase::class);

/*
| ADR 0140. Every question is an invented placeholder («سؤال تجريبي»), never a real question, and the verses are invented too.
*/

/**
 * Writes a bank in the pinned file's shape and points the checksum at it.
 *
 * @param  list<array{0: string, 1: string, 2: int, 3: int, 4: ?string, 5: list<array{0: ?string, 1: int}>, 6: ?string}>  $questions
 *                                                                                                                                    bank, topic, level, id, text, [answer, right], link
 */
function quizImportWriteBank(array $questions): string
{
    $tree = [];

    foreach ($questions as [$bank, $topic, $level, $id, $text, $answers, $link]) {
        $tree[$bank][$topic]['level'.$level][] = [
            'id' => $id,
            'q' => $text,
            'link' => $link,
            'answers' => array_map(fn (array $answer): array => ['answer' => $answer[0], 't' => $answer[1]], $answers),
        ];
    }

    $categories = [];

    foreach ($tree as $bank => $topics) {
        $list = [];

        foreach ($topics as $slug => $levels) {
            $list[] = ['name' => $slug, 'slug' => (string) $slug, 'levelsData' => $levels];
        }

        $categories[] = ['englishName' => (string) $bank, 'topics' => $list];
    }

    $path = tempnam(sys_get_temp_dir(), 'quiz-bank-feature-');
    file_put_contents((string) $path, json_encode(
        ['description' => 'placeholder', 'mainCategories' => $categories],
        JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR,
    ));

    config(['quiz.sha256' => hash_file('sha256', (string) $path)]);

    return (string) $path;
}

/**
 * @return list<array{0: ?string, 1: int}>
 */
function quizImportAnswers(string $first, string $second, string $third): array
{
    return [[$first, 1], [$second, 0], [$third, 0]];
}

function quizImportVersesFile(): string
{
    $path = tempnam(sys_get_temp_dir(), 'quiz-verses-feature-');
    file_put_contents((string) $path, "# placeholder verses\n1|1|سين صاد عين\n1|2|فاء قاف عين كاف\n");

    return (string) $path;
}

/**
 * The fixture: four tafseer rows per level (one broken), two hadith rows; the picks are fixed by the rules.
 */
function quizImportFixturePath(): string
{
    $raw = "سُؤَال تجريبي ١\u{00A0}";

    return quizImportWriteBank([
        ['tafseer', 'al-test-a', 1, 1, $raw, quizImportAnswers('جواب ١', 'جواب ٢', 'جواب ٣'), null],
        ['tafseer', 'al-test-a', 1, 2, 'سؤال تجريبي ٢', quizImportAnswers('جواب ٤', 'جواب ٥', 'جواب ٦'), null],
        ['tafseer', 'al-test-a', 1, 3, 'سؤال تجريبي ٣', quizImportAnswers('', 'جواب ٧', 'جواب ٨'), null],
        ['tafseer', 'al-test-b', 1, 1, 'سؤال تجريبي ٤', quizImportAnswers('جواب ٩', 'جواب ١٠', 'جواب ١١'), null],
        ['tafseer', 'al-test-a', 2, 1, 'سؤال تجريبي ٥ {سين صاد}', quizImportAnswers('جواب ١٢', 'جواب ١٣', 'جواب ١٤'), 'https://dorar.net/tafseer/1/1'],
        ['tafseer', 'al-test-b', 2, 1, 'سؤال تجريبي ٦', quizImportAnswers('جواب ١٥', 'جواب ١٦', 'جواب ١٧'), null],
        ['hadith', 'hadith01', 1, 1, 'سؤال تجريبي ٧', quizImportAnswers('جواب ١٨', 'جواب ١٩', 'جواب ٢٠'), null],
        ['hadith', 'hadith01', 2, 1, 'سؤال تجريبي ٨', quizImportAnswers('جواب ٢١', 'جواب ٢٢', 'جواب ٢٣'), null],
    ]);
}

beforeEach(function (): void {
    config([
        'quiz.categories' => [
            ['slug' => 'tafsir', 'name_ar' => 'التفسير', 'total' => 4, 'bank' => 'tafseer', 'sections' => null],
            ['slug' => 'hadith', 'name_ar' => 'الحديث', 'total' => 2, 'bank' => null, 'sections' => ['hadith01']],
        ],
        'quiz.level_shares' => [1 => 50, 2 => 50],
        'quiz.verses_file' => quizImportVersesFile(),
    ]);
    Bus::fake();
});

it('creates the pending Dorar source the quiz references, with its credit', function (): void {
    $source = ContentSource::query()->where('code', 'dorar-maalama')->first();

    expect($source)->not->toBeNull()
        ->and($source->permission_status)->toBe(PermissionStatus::Pending)
        ->and($source->attribution_ar)->toBe('هذا السؤال وإجابته من الدرر السنية')
        ->and($source->attribution_en)->toBe('Questions and answers from Dorar (dorar.net)');
});

it('imports the fixture: two categories, the picked questions and three options each', function (): void {
    $report = app(QuizImporter::class)->run(quizImportFixturePath(), deferPack: true);

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['questions'])->toBe(6)
        ->and($report->content['options'])->toBe(18)
        ->and($report->content['categories'])->toBe(2);

    $resourceId = $report->content['resource_id'];
    $questions = QuizQuestion::query()->where('resource_id', $resourceId)->orderBy('id')->get();

    expect($questions->pluck('question_key')->all())->toBe([
        'al-test-a/1/1',
        'al-test-b/1/1',
        'al-test-a/2/1',
        'al-test-b/2/1',
        'hadith01/1/1',
        'hadith01/2/1',
    ])
        ->and($questions->pluck('id')->all())->toBe([1, 2, 3, 4, 5, 6])
        ->and($questions->pluck('category_id')->all())->toBe([1, 1, 1, 1, 2, 2])
        ->and($questions->pluck('difficulty')->all())->toBe([1, 1, 2, 2, 1, 2]);

    $options = QuizOption::query()->where('resource_id', $resourceId)->where('question_id', 1)->orderBy('id')->get();

    expect($options->pluck('id')->all())->toBe([1, 2, 3])
        ->and($options->pluck('position')->all())->toBe([0, 1, 2])
        ->and($options->pluck('is_right')->all())->toBe([1, 0, 0]);

    expect(QuizCategory::query()->where('resource_id', $resourceId)->orderBy('id')->pluck('slug')->all())->toBe(['tafsir', 'hadith']);
});

it('stores the question text byte for byte and derives only the search text', function (): void {
    $report = app(QuizImporter::class)->run(quizImportFixturePath(), deferPack: true);
    $question = QuizQuestion::query()->where('resource_id', $report->content['resource_id'])->where('id', 1)->firstOrFail();

    expect($question->text)->toBe("سُؤَال تجريبي ١\u{00A0}")
        ->and($question->text_search)->toBe((new SearchTextNormalizer)->normalize("سُؤَال تجريبي ١\u{00A0}"))
        ->and($question->text_search)->not->toContain('ُ')
        ->and($question->explanation)->toBeNull()
        ->and($question->explanation_source)->toBeNull();
});

it('links a verse only when the quoted fragment is unique, and leaves the rest null', function (): void {
    $report = app(QuizImporter::class)->run(quizImportFixturePath(), deferPack: true);
    $questions = QuizQuestion::query()->where('resource_id', $report->content['resource_id'])->orderBy('id')->get()->keyBy('question_key');

    expect($questions['al-test-a/2/1']->verse_key)->toBe('1:1')
        ->and($questions['al-test-b/2/1']->verse_key)->toBeNull()
        ->and($report->content['linked_verses'])->toBe(1)
        ->and($report->content['verses_available'])->toBeTrue()
        ->and($report->content['skipped'])->toBe(['empty field' => 1]);
});

it('keeps the resource version when the bank and the verses are unchanged', function (): void {
    $path = quizImportFixturePath();
    $first = app(QuizImporter::class)->run($path, deferPack: true);
    $second = app(QuizImporter::class)->run($path, deferPack: true);

    expect($first->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($second->status)->toBe(ImportReport::STATUS_UNCHANGED)
        ->and($second->content['version'])->toBe($first->content['version_after']);
});

it('re-imports when verses become available after an import without them', function (): void {
    config(['quiz.verses_file' => base_path('tests/Fixtures/quiz/no-verses-here.txt')]);
    $path = quizImportFixturePath();

    $without = app(QuizImporter::class)->run($path, deferPack: true);
    expect($without->content['verses_available'])->toBeFalse()
        ->and($without->content['linked_verses'])->toBe(0)
        ->and(QuizQuestion::query()->whereNotNull('verse_key')->count())->toBe(0);

    config(['quiz.verses_file' => quizImportVersesFile()]);
    $with = app(QuizImporter::class)->run($path, deferPack: true);

    expect($with->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($with->content['linked_verses'])->toBe(1)
        ->and(app(QuizImporter::class)->run($path, deferPack: true)->status)->toBe(ImportReport::STATUS_UNCHANGED);
});

it('refuses a bank whose checksum differs, and writes nothing', function (): void {
    $path = quizImportFixturePath();
    config(['quiz.sha256' => str_repeat('0', 64)]);

    $report = app(QuizImporter::class)->run($path, deferPack: true);

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and(QuizQuestion::query()->count())->toBe(0)
        ->and(QuizOption::query()->count())->toBe(0);
});

it('refuses a pick that is not the configured total, and writes nothing', function (): void {
    config(['quiz.categories' => [
        ['slug' => 'tafsir', 'name_ar' => 'التفسير', 'total' => 6, 'bank' => 'tafseer', 'sections' => null],
        ['slug' => 'hadith', 'name_ar' => 'الحديث', 'total' => 2, 'bank' => null, 'sections' => ['hadith01']],
    ]]);

    $report = app(QuizImporter::class)->run(quizImportFixturePath(), deferPack: true);

    expect($report->status)->toBe(ImportReport::STATUS_INVALID)
        ->and(QuizQuestion::query()->count())->toBe(0);
});

it('reports a dry run without writing rows', function (): void {
    $report = app(QuizImporter::class)->run(quizImportFixturePath(), dryRun: true);

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['dry_run'])->toBeTrue()
        ->and($report->content['questions'])->toBe(6)
        ->and(QuizQuestion::query()->count())->toBe(0);
});

it('does nothing when the bank is not in the cache and no download is asked', function (): void {
    $report = app(QuizImporter::class)->run(base_path('tests/Fixtures/quiz/not-committed.json'), deferPack: true);

    expect($report->status)->toBe(ImportReport::STATUS_NOOP)
        ->and(QuizQuestion::query()->count())->toBe(0);
});

it('builds the pack with the three tables when asked', function (): void {
    $report = app(QuizImporter::class)->run(quizImportFixturePath(), buildPacks: true);

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['pack']['built'])->toBeTrue();

    $pack = ContentPack::query()->where('resource_id', $report->content['resource_id'])->first();

    expect($pack)->not->toBeNull()
        ->and($pack->row_count)->toBe(2 + 6 + 18);
});

it('refuses to combine the pack flags on the command line', function (): void {
    $this->artisan('quiz:import', ['--build-packs' => true, '--defer-pack' => true])->assertFailed();
});
