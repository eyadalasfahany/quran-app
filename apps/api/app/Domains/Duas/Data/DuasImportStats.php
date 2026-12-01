<?php

declare(strict_types=1);

namespace App\Domains\Duas\Data;

use Spatie\LaravelData\Data;

final class DuasImportStats extends Data
{
    public function __construct(
        public int $quranAccepted = 0,
        public int $quranSkipped = 0,
        public int $quranBlocked = 0,
        public int $hadithAccepted = 0,
        public int $linksAccepted = 0,
        public int $refsAccepted = 0,
        public int $booksAccepted = 0,
        public int $sourcedAccepted = 0,
        public int $aliasesAccepted = 0,
        public int $skippedStale = 0,
        public int $skippedOther = 0,
    ) {}
}
