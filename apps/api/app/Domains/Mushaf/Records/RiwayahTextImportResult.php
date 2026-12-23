<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Records;

use App\Domains\Mushaf\Enums\RiwayahTextImportOutcome;

/**
 * What the import did to one riwayah, and the resource version it now has.
 */
final readonly class RiwayahTextImportResult
{
    public function __construct(
        public string $key,
        public RiwayahTextImportOutcome $outcome,
        public int $version,
    ) {}
}
