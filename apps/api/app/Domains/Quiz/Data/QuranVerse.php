<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Data;

use Spatie\LaravelData\Data;

/** One ayah as the verse linker reads it: its key, its surah and its text in the search form (read only, never stored). */
final class QuranVerse extends Data
{
    public function __construct(
        public readonly string $key,
        public readonly int $surah,
        public readonly string $searchText,
    ) {}
}
