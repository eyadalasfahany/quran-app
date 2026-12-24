<?php

declare(strict_types=1);

use App\Domains\Content\Models\QuizCategory;
use App\Domains\Content\Models\QuizOption;
use App\Domains\Content\Models\QuizQuestion;
use App\Domains\Content\Models\Resource;
use App\Domains\QuizRooms\Data\PoolQuestion;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

/*
| The questions a room can draw, from real tables. Every question is an invented placeholder, never a real one.
*/

/** `$perLevel` questions of each difficulty in each of two categories, in one quiz resource. */
function poolSeed(int $perLevel, bool $active = true): int
{
    $resource = Resource::factory()->create(['group' => 'quiz', 'is_active' => $active]);
    $id = 0;

    foreach (['tafsir', 'hadith'] as $index => $slug) {
        QuizCategory::query()->insert(['resource_id' => $resource->id, 'id' => $index + 1, 'slug' => $slug, 'name_ar' => 'قسم تجريبي '.$index, 'sort_order' => $index]);

        foreach ([1, 2, 3] as $difficulty) {
            for ($number = 0; $number < $perLevel; $number++) {
                $id++;
                QuizQuestion::query()->insert([
                    'resource_id' => $resource->id, 'id' => $id, 'question_key' => $resource->id.'-k'.$id, 'category_id' => $index + 1,
                    'difficulty' => $difficulty, 'text' => ' سؤالٌ تجريبيّ  '.$id.' ', 'text_search' => (string) $id,
                ]);

                foreach ([2, 0, 1] as $position) {
                    QuizOption::query()->insert([
                        'resource_id' => $resource->id, 'id' => $id * 3 + $position, 'question_id' => $id, 'position' => $position,
                        'text' => 'خيار '.$position, 'is_right' => $position === 1 ? 1 : 0,
                    ]);
                }
            }
        }
    }

    return (int) $resource->id;
}

function pool(): QuestionPoolRepository
{
    return app(QuestionPoolRepository::class);
}

it('gives the questions of the active quiz only, with their text as stored and their options in order', function (): void {
    poolSeed(1, false);
    $active = poolSeed(2);

    $questions = pool()->forCategories([]);

    expect($questions)->toHaveCount(12)
        ->and(array_filter($questions, static fn (PoolQuestion $question): bool => ! str_starts_with($question->key, $active.'-')))->toBe([]);

    $first = collect($questions)->firstWhere('key', $active.'-k1');

    expect($first->text)->toBe(' سؤالٌ تجريبيّ  1 ')
        ->and($first->categorySlug)->toBe('tafsir')
        ->and(array_column($first->options, 'position'))->toBe([0, 1, 2])
        ->and(array_column($first->options, 'isRight'))->toBe([false, true, false]);
});

it('keeps to the chosen categories, and gives nothing for an unknown one or with no quiz at all', function (): void {
    expect(pool()->forCategories([]))->toBe([]);

    poolSeed(2);

    expect(array_unique(array_column(pool()->forCategories(['hadith']), 'categorySlug')))->toBe(['hadith'])
        ->and(pool()->forCategories(['nothing']))->toBe([]);
});

it('loads a bounded number of texts, and always enough unplayed questions of every level for the longest game', function (): void {
    $resource = poolSeed(40);
    $played = array_map(static fn (int $id): string => $resource.'-k'.$id, range(1, 30));

    DB::enableQueryLog();
    $questions = pool()->forCategories([], $played);

    expect(count($questions))->toBeLessThanOrEqual(180)
        ->and(count(DB::getQueryLog()))->toBeLessThanOrEqual(5);

    foreach ([1, 2, 3] as $level) {
        $fresh = array_filter($questions, static fn (PoolQuestion $question): bool => $question->difficulty === $level && ! in_array($question->key, $played, true));
        expect(count($fresh))->toBeGreaterThanOrEqual(20);
    }
});

it('leaves out a question that does not have exactly three options', function (): void {
    $resource = poolSeed(1);
    QuizOption::query()->where('resource_id', $resource)->where('question_id', 1)->where('position', 2)->delete();

    expect(array_column(pool()->forCategories([]), 'key'))->not->toContain($resource.'-k1')->toHaveCount(5);
});
