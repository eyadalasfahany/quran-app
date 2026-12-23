<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Data;

use Spatie\LaravelData\Data;

/** One option of a question, in the bank's order (position 0, 1 or 2) (ADR 0140). `text` is the bank's string, byte for byte. */
final class QuizOptionEntry extends Data
{
    public function __construct(
        public readonly int $id,
        public readonly int $questionId,
        public readonly int $position,
        public readonly string $text,
        public readonly int $isRight,
    ) {}
}
