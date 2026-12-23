<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * The part of a quote that answers the question (ADR 0110). Offsets are Unicode code points into the quote; the end is exclusive.
 */
final class FiqhQuoteFocusData extends Data
{
    public function __construct(
        public readonly int $start,
        public readonly int $end,
    ) {}
}
