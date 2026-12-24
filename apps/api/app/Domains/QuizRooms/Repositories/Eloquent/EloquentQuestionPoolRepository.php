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
use Illuminate\Support\Arr;

/**
 * Reads the quiz questions of the active quiz resource, chosen the way the pack and the importer choose it: group quiz,
 * is_active (ADR 0140). Text is read as stored, byte for byte, and never changed.
 */
final class EloquentQuestionPoolRepository implements QuestionPoolRepository
{
    /** A game is at most 20 questions, so this many of a level always fill it, with a few to spare. */
    private const int PER_LEVEL = 30;

    public function forCategories(array $categories, array $played = []): array
    {
        $resourceId = Resource::query()
            ->where('group', ResourceGroup::Quiz->value)
            ->where('is_active', true)
            ->orderByDesc('id')
            ->value('id');

        if ($resourceId === null) {
            return [];
        }

        $categoryQuery = QuizCategory::query()
            ->where('resource_id', $resourceId)
            ->select(['id', 'slug', 'name_ar']);

        if ($categories !== []) {
            $categoryQuery->whereIn('slug', $categories);
        }

        /** @var array<int, array{0: string, 1: string}> $names category id => [slug, Arabic name] */
        $names = [];

        foreach ($categoryQuery->get() as $category) {
            $names[(int) $category->id] = [(string) $category->slug, (string) $category->name_ar];
        }

        if ($names === []) {
            return [];
        }

        $categoryIds = array_keys($names);
        $questions = QuizQuestion::query()
            ->where('resource_id', $resourceId)
            ->whereIn('id', $this->candidateIds((int) $resourceId, $categoryIds, $played))
            ->get();

        $options = [];

        foreach (QuizOption::query()->where('resource_id', $resourceId)->whereIn('question_id', $questions->modelKeys())->get() as $option) {
            $options[(int) $option->question_id][] = new GameOption((int) $option->position, (string) $option->text, (int) $option->is_right === 1);
        }

        $pool = [];

        foreach ($questions as $question) {
            $questionId = (int) $question->id;
            $questionOptions = $options[$questionId] ?? [];

            if (count($questionOptions) !== 3) {
                continue;
            }

            usort($questionOptions, static fn (GameOption $a, GameOption $b): int => $a->position <=> $b->position);
            [$slug, $name] = $names[(int) $question->category_id];

            $pool[] = new PoolQuestion(
                key: (string) $question->question_key,
                categorySlug: $slug,
                categoryName: $name,
                difficulty: (int) $question->difficulty,
                text: (string) $question->text,
                options: $questionOptions,
            );
        }

        return $pool;
    }

    /**
     * Random candidates: for every difficulty, a few not played in this room and a few that were. The list is read without
     * texts, so starting a game does not load thousands of questions to use twenty.
     *
     * @param  list<int>  $categoryIds
     * @param  list<string>  $played
     * @return list<int>
     */
    private function candidateIds(int $resourceId, array $categoryIds, array $played): array
    {
        $playedKeys = array_flip($played);
        $groups = [];

        $rows = QuizQuestion::query()
            ->where('resource_id', $resourceId)
            ->whereIn('category_id', $categoryIds)
            ->toBase()
            ->get(['id', 'question_key', 'difficulty']);

        foreach ($rows as $row) {
            $kind = isset($playedKeys[(string) $row->question_key]) ? 'played' : 'fresh';
            $groups[$kind.$row->difficulty][] = (int) $row->id;
        }

        $ids = [];

        foreach ($groups as $group) {
            array_push($ids, ...array_slice(Arr::shuffle($group), 0, self::PER_LEVEL));
        }

        return $ids;
    }
}
