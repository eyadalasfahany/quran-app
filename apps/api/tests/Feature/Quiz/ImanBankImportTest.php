<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\QuizCategory;
use App\Domains\Content\Models\QuizOption;
use App\Domains\Content\Models\QuizQuestion;
use App\Domains\Content\Models\Resource;
use App\Domains\Quiz\Data\ImportReport;
use App\Domains\Quiz\Services\QuizImporter;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;

uses(RefreshDatabase::class);

/*
| ADR 0155. Every question is an invented placeholder («سؤال تجريبي»), never a real one.
*/

/**
 * @param  list<string>  $options
 * @return array<string, mixed>
 */
function imanRow(string $id, string $cat, string $level, string $text, array $options, int $right = 0): array
{
    return [
        'id' => $id,
        'cat' => $cat,
        'lvl' => $level,
        'q' => ['ar' => $text, 'en' => 'placeholder'],
        'options' => array_map(fn (string $option): array => ['ar' => $option, 'en' => 'placeholder'], $options),
        'ans' => $right,
    ];
}

/**
 * @param  list<array<string, mixed>>  $rows
 */
function imanBank(array $rows): string
{
    $path = (string) tempnam(sys_get_temp_dir(), 'iman-bank-');
    file_put_contents($path, json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    $excluded = (string) tempnam(sys_get_temp_dir(), 'iman-excluded-');
    file_put_contents($excluded, json_encode(['wrong' => ['quran-left-out']], JSON_THROW_ON_ERROR));
    config(['quiz.iman.sha256' => hash_file('sha256', $path), 'quiz.iman.excluded_file' => $excluded]);

    return $path;
}

function imanFixture(): string
{
    $rows = [];

    foreach (range(1, 12) as $n) {
        $rows[] = imanRow('quran-'.$n, 'quran', 'basic', 'سؤال تجريبي رقم '.$n, ['صواب '.$n, 'خطأ أ '.$n, 'خطأ ب '.$n, 'خطأ ج '.$n]);
    }

    return imanBank([
        ...$rows,
        imanRow('quran-left-out', 'quran', 'basic', 'سؤال مستبعد', ['أ', 'ب', 'ج', 'د']),
        imanRow('quran-again', 'quran', 'hard', 'سُؤال تجريبي رقم 1', ['أ', 'ب', 'ج', 'د']),
        imanRow('quran-broken', 'quran', 'hard', 'سؤال بخيار مكرر', ['أ', 'أ', 'ج', 'د']),
        imanRow('adab-1', 'adab', 'intermediate', "سُؤَال أدب\u{00A0}", ['أ', 'ب', 'ج', 'د'], 2),
        imanRow('akhlaq-1', 'akhlaq', 'advanced', 'سؤال أخلاق', ['أ', 'ب', 'ج', 'د']),
    ]);
}

function importIman(): ImportReport
{
    return app(QuizImporter::class)->run(imanFixture(), deferPack: true, config: QuizImporter::IMAN);
}

beforeEach(function (): void {
    Bus::fake();
});

it('creates the pending source with its credit', function (): void {
    $source = ContentSource::query()->where('code', 'tahaddi-iman')->firstOrFail();

    expect($source->permission_status)->toBe(PermissionStatus::Pending)
        ->and($source->attribution_ar)->toBe('هذا السؤال وإجابته من تطبيق تحدي الإيمان');
});

it('imports the reviewed questions and leaves out the listed, repeated and broken ones', function (): void {
    $report = importIman();
    $questions = QuizQuestion::query()->where('resource_id', $report->content['resource_id'])->orderBy('id')->get();
    $manners = QuizCategory::query()->where('resource_id', $report->content['resource_id'])->where('slug', 'manners')->firstOrFail();

    expect($report->status)->toBe(ImportReport::STATUS_IMPORTED)
        ->and($report->content['questions'])->toBe(14)
        ->and($report->content['options'])->toBe(56)
        ->and($report->content['skipped'])->toBe(['wrong' => 1, 'repeats an earlier question' => 1, 'broken row' => 1])
        ->and($questions->pluck('question_key')->all())->toContain('iman/quran-1', 'iman/adab-1')
        ->and($questions->firstWhere('question_key', 'iman/adab-1')->text)->toBe("سُؤَال أدب\u{00A0}")
        ->and($questions->firstWhere('question_key', 'iman/adab-1')->difficulty)->toBe(2)
        ->and($questions->firstWhere('question_key', 'iman/akhlaq-1')->difficulty)->toBe(3)
        ->and($questions->where('category_id', $manners->id)->count())->toBe(2)
        ->and($manners->sort_order)->toBe(15);
});

it('mixes where the right answer stands, keeps it right, and writes the same order again', function (): void {
    $first = importIman();
    $read = fn (int $resourceId): array => QuizOption::query()->where('resource_id', $resourceId)->orderBy('id')->get(['id', 'question_id', 'position', 'text', 'is_right'])->toArray();
    $options = $read($first->content['resource_id']);
    $right = array_values(array_filter($options, fn (array $option): bool => (bool) $option['is_right']));

    expect($right)->toHaveCount(14)
        ->and(count(array_unique(array_column($right, 'position'))))->toBeGreaterThan(1)
        ->and(array_unique(array_column($options, 'id')))->toHaveCount(56);

    foreach (array_slice($right, 0, 12) as $option) {
        expect($option['text'])->toStartWith('صواب');
    }

    $adab = QuizQuestion::query()->where('question_key', 'iman/adab-1')->firstOrFail();
    expect(QuizOption::query()->where('question_id', $adab->id)->where('is_right', 1)->value('text'))->toBe('ج')
        ->and(importIman()->status)->toBe(ImportReport::STATUS_UNCHANGED);

    Resource::query()->whereKey($first->content['resource_id'])->update(['import_fingerprint' => 'older']);
    importIman();
    expect($read($first->content['resource_id']))->toBe($options);
});

it('refuses a bank that is not the pinned file, and a missing left-out list', function (): void {
    $path = imanFixture();
    config(['quiz.iman.sha256' => str_repeat('0', 64)]);
    expect(app(QuizImporter::class)->run($path, config: QuizImporter::IMAN)->status)->toBe(ImportReport::STATUS_INVALID);

    $path = imanFixture();
    config(['quiz.iman.excluded_file' => '/nowhere.json']);
    expect(app(QuizImporter::class)->run($path, config: QuizImporter::IMAN)->status)->toBe(ImportReport::STATUS_INVALID)
        ->and(Resource::query()->where('group', ResourceGroup::Quiz->value)->exists())->toBeFalse();
});

it('gives the rooms the questions of both banks, and joins a category they share', function (): void {
    importIman();
    $dorar = Resource::factory()->create(['group' => ResourceGroup::Quiz, 'source_key' => 'maalama', 'is_active' => true]);
    QuizCategory::query()->insert(['resource_id' => $dorar->id, 'id' => 1, 'slug' => 'quran', 'name_ar' => 'القرآن وعلومه', 'sort_order' => 11]);
    QuizQuestion::query()->insert(['resource_id' => $dorar->id, 'id' => 1, 'question_key' => 'a/1/1', 'category_id' => 1, 'difficulty' => 1, 'text' => 'سؤال', 'text_search' => 'سؤال']);
    foreach (range(0, 2) as $position) {
        QuizOption::query()->insert(['resource_id' => $dorar->id, 'id' => $position + 1, 'question_id' => 1, 'position' => $position, 'text' => 'خيار '.$position, 'is_right' => $position === 0]);
    }

    $pool = app(QuestionPoolRepository::class);
    $quran = $pool->forCategories(['quran']);
    $sizes = array_unique(array_map(fn ($question): int => count($question->options), $quran));
    sort($sizes);

    expect($pool->forCategories([]))->toHaveCount(15)
        ->and($quran)->toHaveCount(13)
        ->and($sizes)->toBe([3, 4])
        ->and($pool->forCategories(['manners']))->toHaveCount(2);
});

it('lists only real, unique ids as left out', function (): void {
    $reasons = json_decode((string) file_get_contents(database_path('data/quiz/iman-excluded.json')), true);
    $ids = array_merge(...array_values($reasons));

    expect(array_unique($ids))->toHaveCount(count($ids));

    foreach ($ids as $id) {
        expect($id)->toMatch('/^[a-z]+(-[a-z]+)?-\d{3}$/');
    }
});

it('allows a room every category of both banks: fifteen', function (): void {
    $slugs = array_unique([...array_column(config('quiz.categories'), 'slug'), ...array_column(config('quiz.iman.categories'), 'slug')]);
    $names = array_column([...config('quiz.categories'), ...config('quiz.iman.categories')], 'name_ar', 'slug');

    // The room request's `max:15` counts these; a shared slug has one name in both banks.
    expect($slugs)->toHaveCount(15);

    foreach (config('quiz.categories') as $category) {
        expect($names[$category['slug']])->toBe($category['name_ar']);
    }
});
