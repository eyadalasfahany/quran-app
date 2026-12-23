<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Data;

use Spatie\LaravelData\Data;

/**
 * One picked question ready for persistence (ADR 0140). `text` is stored byte for byte; `textSearch` is the derived normalised
 * form; explanation fields stay null until a source gives one.
 */
final class QuizQuestionEntry extends Data
{
    /**
     * @param  list<QuizOptionEntry>  $options
     */
    public function __construct(
        public readonly int $id,
        public readonly string $questionKey,
        public readonly int $categoryId,
        public readonly int $difficulty,
        public readonly string $text,
        public readonly string $textSearch,
        public readonly ?string $verseKey,
        public readonly array $options,
    ) {}
}
