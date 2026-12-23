<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhQuoteData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One quote with its citation. The quote is book text and is never trimmed or normalised here (ADR 0106).
 *
 * @property FiqhQuoteData $resource
 */
final class FiqhQuoteResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{
     *     number: int,
     *     quote: string,
     *     passage_id: string,
     *     citation: string,
     *     book: string,
     *     author: string,
     *     volume: int|null,
     *     page_start: int|null,
     *     page_end: int|null,
     *     url: string,
     *     focus: array{start: int, end: int}|null,
     *     links: list<array{kind: 'ayah'|'hadith', start: int, end: int, verse_key: string|null, collection: string|null, hadith_number: string|null}>
     * }
     */
    public function toArray(Request $request): array
    {
        $quote = $this->resource;
        $links = [];

        foreach ($quote->links as $link) {
            $links[] = (new FiqhQuoteLinkResource($link))->toArray($request);
        }

        return [
            'number' => $quote->number,
            'quote' => $quote->quote,
            'passage_id' => $quote->passageId,
            'citation' => $quote->citation,
            'book' => $quote->book,
            'author' => $quote->author,
            'volume' => $quote->volume,
            'page_start' => $quote->pageStart,
            'page_end' => $quote->pageEnd,
            'url' => $quote->url,
            'focus' => $quote->focus === null ? null : ['start' => $quote->focus->start, 'end' => $quote->focus->end],
            'links' => $links,
        ];
    }
}
