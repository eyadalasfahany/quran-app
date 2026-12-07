<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * A nearest place of a section with no direct answer: its whole passage exactly as the service sent it, so the reader
 * can open it. It is not an answer and was never shown to a model after the search.
 */
final class FiqhNearestPassageData extends Data
{
    public function __construct(
        public readonly string $passageId,
        public readonly string $citation,
        public readonly string $book,
        public readonly string $author,
        public readonly ?int $volume,
        public readonly ?int $pageStart,
        public readonly ?int $pageEnd,
        public readonly string $url,
        public readonly string $text,
    ) {}
}
