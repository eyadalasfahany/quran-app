<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhQuoteLinkKind;
use Spatie\LaravelData\Data;

/**
 * One link inside a quote (ADR 0113). Offsets are Unicode code points into the quote; the end is exclusive.
 * An ayah link has a verse key and no hadith fields; a hadith link has a collection and a number and no verse key.
 */
final class FiqhQuoteLinkData extends Data
{
    public function __construct(
        public readonly FiqhQuoteLinkKind $kind,
        public readonly int $start,
        public readonly int $end,
        public readonly ?string $verseKey = null,
        public readonly ?string $collection = null,
        public readonly ?string $hadithNumber = null,
    ) {}
}
