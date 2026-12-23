<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Data;

use Spatie\LaravelData\Data;

/**
 * One question of the pinned bank, as read (ADR 0140). `text` and each answer are exactly the bank's strings, or null when
 * the bank has no value; the picker decides whether the row can be used.
 */
final class QuizBankRow extends Data
{
    /**
     * @param  list<array{answer: ?string, t: int}>  $answers
     */
    public function __construct(
        public readonly string $key,
        public readonly string $bank,
        public readonly string $topic,
        public readonly int $level,
        public readonly ?string $text,
        public readonly array $answers,
        public readonly ?string $link,
    ) {}
}
