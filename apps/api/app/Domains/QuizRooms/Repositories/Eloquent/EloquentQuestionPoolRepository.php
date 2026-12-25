<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Repositories\Eloquent;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Models\QuizCategory;
use App\Domains\Content\Models\QuizOption;
use App\Domains\Content\Models\QuizQuestion;
use App\Domains\Content\Models\Resource;
use App\Domains\QuizRooms\Data\GameOption;
use App\Domains\QuizRooms\Data\PoolQuestion;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Arr;

/**
 * Reads the quiz questions of every active quiz resource (group quiz, is_active; ADR 0140, 0155). A category two banks share
 * by its slug is one category here. Text is read as stored, byte for byte, and never changed.
 */
final class EloquentQuestionPoolRepository implements QuestionPoolRepository
{
    /** A game is at most 20 questions, so this many of a level always fill it, with a few to spare. */
    private const int PER_LEVEL = 30;

    public function forCategories(array $categories, array $played = []): array
    {
        $resourceIds = array_values(Resource::query()
            ->where('group', ResourceGroup::Quiz->value)
            ->where('is_active', true)
            ->orderBy('id')
            ->pluck('id')
            ->map(static fn (mixed $id): int => (int) $id)
            ->all());

        $pool = [];

        foreach ($this->candidates($resourceIds, $categories, $played) as $resourceId => $questionIds) {
            array_push($pool, ...$this->questions($resourceId, $questionIds));
        }

        return $pool;
    }

    /**
     * @param  list<int>  $questionIds
     * @return list<PoolQuestion>
     */
    private function questions(int $resourceId, array $questionIds): array
    {
        $categories = QuizCategory::query()->where('resource_id', $resourceId)->toBase()->get(['id', 'slug', 'name_ar'])->keyBy('id');
        $options = [];

        foreach (QuizOption::query()->where('resource_id', $resourceId)->whereIn('question_id', $questionIds)->get() as $option) {
            $options[(int) $option->question_id][] = new GameOption((int) $option->position, (string) $option->text, (int) $option->is_right === 1);
        }

        $pool = [];

        foreach (QuizQuestion::query()->where('resource_id', $resourceId)->whereIn('id', $questionIds)->get() as $question) {
            $questionOptions = $options[(int) $question->id] ?? [];
            $category = $categories->get((int) $question->category_id);

            // Three options in Dorar's bank, four in the second one.
            if ($category === null || ! in_array(count($questionOptions), [3, 4], true)) {
                continue;
            }

            usort($questionOptions, static fn (GameOption $a, GameOption $b): int => $a->position <=> $b->position);

            $pool[] = new PoolQuestion(
                key: (string) $question->question_key,
                categorySlug: (string) $category->slug,
                categoryName: (string) $category->name_ar,
                difficulty: (int) $question->difficulty,
                text: (string) $question->text,
                options: $questionOptions,
            );
        }

        return $pool;
    }

    /**
     * Random candidates: for every difficulty, a few not played in this room and a few that were, from all the banks
     * together. The list is read without texts, so starting a game does not load thousands of questions to use twenty.
     *
     * @param  list<int>  $resourceIds
     * @param  list<string>  $categories  Empty means every category.
     * @param  list<string>  $played
     * @return array<int, list<int>> Resource id => question ids.
     */
    private function candidates(array $resourceIds, array $categories, array $played): array
    {
        $playedKeys = array_flip($played);
        $groups = [];

        $rows = QuizQuestion::query()
            ->join('quiz_categories', static function (JoinClause $join): void {
                $join->on('quiz_categories.resource_id', '=', 'quiz_questions.resource_id')
                    ->on('quiz_categories.id', '=', 'quiz_questions.category_id');
            })
            ->whereIn('quiz_questions.resource_id', $resourceIds)
            ->when($categories !== [], static fn (Builder $query): Builder => $query->whereIn('quiz_categories.slug', $categories))
            ->toBase()
            ->get(['quiz_questions.resource_id', 'quiz_questions.id', 'quiz_questions.question_key', 'quiz_questions.difficulty']);

        foreach ($rows as $row) {
            $kind = isset($playedKeys[(string) $row->question_key]) ? 'played' : 'fresh';
            $groups[$kind.$row->difficulty][] = [(int) $row->resource_id, (int) $row->id];
        }

        $picked = [];

        foreach ($groups as $group) {
            foreach (array_slice(Arr::shuffle($group), 0, self::PER_LEVEL) as [$resourceId, $id]) {
                $picked[$resourceId][] = $id;
            }
        }

        return $picked;
    }
}
