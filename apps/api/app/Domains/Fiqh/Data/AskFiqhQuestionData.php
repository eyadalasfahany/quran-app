<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * The user's question, forwarded exactly as typed. Only the length check looks at the trimmed text (ADR 0106).
 */
final class AskFiqhQuestionData extends Data
{
    public function __construct(
        public readonly string $question,
    ) {}
}
