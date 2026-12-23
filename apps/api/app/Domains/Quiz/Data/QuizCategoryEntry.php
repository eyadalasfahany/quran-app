<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Data;

use Spatie\LaravelData\Data;

/** One category of the quiz (ADR 0140), ids 1 to 10 in config order. */
final class QuizCategoryEntry extends Data
{
    public function __construct(
        public readonly int $id,
        public readonly string $slug,
        public readonly string $nameAr,
        public readonly int $sortOrder,
    ) {}
}
