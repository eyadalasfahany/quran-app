<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Data;

use Spatie\LaravelData\Data;

/**
 * One refusal. The path names the CSV record and cell line ("row 12, text line 2"); the report never repeats the text.
 */
final class WordMeaningsImportIssue extends Data
{
    public const string ERROR = 'error';

    public function __construct(
        public readonly string $severity,
        public readonly string $code,
        public readonly string $path,
    ) {}

    public function isError(): bool
    {
        return $this->severity === self::ERROR;
    }
}
