<?php

declare(strict_types=1);

namespace App\Domains\Content\Timings;

/**
 * One ayah row of a riwayah timing file (format 2). Ayah 0 is the unnumbered basmala where the riwayah has one. Segments
 * are the decoded list as written: null when the file has none, and an empty array when the value was not a list.
 */
final readonly class TaybahRiwayahTimingAyah
{
    /**
     * @param  array<mixed>|null  $segments
     */
    public function __construct(
        public int $ayah,
        public int $startMs,
        public int $endMs,
        public ?array $segments,
    ) {}
}
