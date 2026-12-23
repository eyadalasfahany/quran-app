<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhQuoteLinkData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One checked link inside a quote (ADR 0113). An ayah link has a verse key; a hadith link has a collection and a number.
 *
 * @property FiqhQuoteLinkData $resource
 */
final class FiqhQuoteLinkResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{kind: 'ayah'|'hadith', start: int, end: int, verse_key: string|null, collection: string|null, hadith_number: string|null}
     */
    public function toArray(Request $request): array
    {
        $link = $this->resource;

        return [
            'kind' => $link->kind->value,
            'start' => $link->start,
            'end' => $link->end,
            'verse_key' => $link->verseKey,
            'collection' => $link->collection,
            'hadith_number' => $link->hadithNumber,
        ];
    }
}
