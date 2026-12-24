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

/**
 * Reads the quiz questions of the active quiz resource, chosen the way the pack and the importer choose it: group quiz,
 * is_active (ADR 0140). Text is read as stored, byte for byte, and never changed.
 */
final class EloquentQuestionPoolRepository implements QuestionPoolRepository
{
    public function forCategories(array $categories): array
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
            ->whereIn('category_id', $categoryIds)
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
}
