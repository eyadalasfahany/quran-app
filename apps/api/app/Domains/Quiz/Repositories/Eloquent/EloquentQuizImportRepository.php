<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Repositories\Eloquent;

use App\Domains\Content\Models\QuizCategory;
use App\Domains\Content\Models\QuizOption;
use App\Domains\Content\Models\QuizQuestion;
use App\Domains\Quiz\Data\QuizCategoryEntry;
use App\Domains\Quiz\Data\QuizImportPlan;
use App\Domains\Quiz\Data\QuizOptionEntry;
use App\Domains\Quiz\Repositories\Contracts\QuizImportRepository;
use Illuminate\Database\Eloquent\Model;

final class EloquentQuizImportRepository implements QuizImportRepository
{
    private const int CHUNK = 500;

    public function replaceForResource(int $resourceId, QuizImportPlan $plan): void
    {
        QuizOption::query()->where('resource_id', $resourceId)->delete();
        QuizQuestion::query()->where('resource_id', $resourceId)->delete();
        QuizCategory::query()->where('resource_id', $resourceId)->delete();

        $categories = array_map(fn (QuizCategoryEntry $category): array => [
            'resource_id' => $resourceId,
            'id' => $category->id,
            'slug' => $category->slug,
            'name_ar' => $category->nameAr,
            'sort_order' => $category->sortOrder,
        ], $plan->categories);

        $questions = [];
        $options = [];

        foreach ($plan->questions as $question) {
            $questions[] = [
                'resource_id' => $resourceId,
                'id' => $question->id,
                'question_key' => $question->questionKey,
                'category_id' => $question->categoryId,
                'difficulty' => $question->difficulty,
                'text' => $question->text,
                'text_search' => $question->textSearch,
                'verse_key' => $question->verseKey,
                'explanation' => null,
                'explanation_source' => null,
            ];

            foreach ($question->options as $option) {
                $options[] = $this->optionRow($resourceId, $option);
            }
        }

        $this->insertChunks(QuizCategory::class, $categories);
        $this->insertChunks(QuizQuestion::class, $questions);
        $this->insertChunks(QuizOption::class, $options);
    }

    /**
     * @return array<string, mixed>
     */
    private function optionRow(int $resourceId, QuizOptionEntry $option): array
    {
        return [
            'resource_id' => $resourceId,
            'id' => $option->id,
            'question_id' => $option->questionId,
            'position' => $option->position,
            'text' => $option->text,
            'is_right' => $option->isRight,
        ];
    }

    /**
     * @param  class-string<Model>  $model
     * @param  list<array<string, mixed>>  $rows
     */
    private function insertChunks(string $model, array $rows): void
    {
        foreach (array_chunk($rows, self::CHUNK) as $chunk) {
            $model::query()->insert($chunk);
        }
    }
}
