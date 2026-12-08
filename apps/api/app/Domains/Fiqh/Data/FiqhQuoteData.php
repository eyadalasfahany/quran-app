<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * One quote. The quote text is book text: it is held exactly as the service sent it (ADR 0106).
 * The focus is the answering part to highlight, or null for normal ink (ADR 0110).
 */
final class FiqhQuoteData extends Data
{
    /**
     * @param  list<FiqhQuoteLinkData>  $links  the checked links of the quote, in start order; [] when none (ADR 0113)
     */
    public function __construct(
        public readonly int $number,
        public readonly string $quote,
        public readonly string $passageId,
        public readonly string $citation,
        public readonly string $book,
        public readonly string $author,
        public readonly ?int $volume,
        public readonly ?int $pageStart,
        public readonly ?int $pageEnd,
        public readonly string $url,
        public readonly ?FiqhQuoteFocusData $focus = null,
        public readonly array $links = [],
    ) {}
}
