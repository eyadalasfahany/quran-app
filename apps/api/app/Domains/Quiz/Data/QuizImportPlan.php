<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Data;

use Spatie\LaravelData\Data;

/** Validated categories and questions (with their options), ready for persistence (ADR 0140). */
final class QuizImportPlan extends Data
{
    /**
     * @param  list<QuizCategoryEntry>  $categories
     * @param  list<QuizQuestionEntry>  $questions
     */
    public function __construct(
        public readonly string $sourceSha256,
        public readonly array $categories,
        public readonly array $questions,
    ) {}

    public function optionCount(): int
    {
        return array_sum(array_map(fn (QuizQuestionEntry $question): int => count($question->options), $this->questions));
    }
}
