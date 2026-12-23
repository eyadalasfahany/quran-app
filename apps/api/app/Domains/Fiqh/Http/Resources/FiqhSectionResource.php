<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhSectionData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One branch's section. Quotes are shown exactly as the service sent them.
 *
 * @property FiqhSectionData $resource
 */
final class FiqhSectionResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{
     *     branch: 'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas',
     *     status: 'answered'|'nearest'|'none',
     *     quotes: list<array{number: int, quote: string, passage_id: string, citation: string, book: string, author: string, volume: int|null, page_start: int|null, page_end: int|null, url: string, focus: array{start: int, end: int}|null, links: list<array{kind: 'ayah'|'hadith', start: int, end: int, verse_key: string|null, collection: string|null, hadith_number: string|null}>}>,
     *     nearest: list<string>,
     *     nearest_passages: list<array{passage_id: string, citation: string, book: string, author: string, volume: int|null, page_start: int|null, page_end: int|null, url: string, text: string}>,
     *     error: string|null,
     *     counts: array{dropped: int, rejected: int}
     * }
     */
    public function toArray(Request $request): array
    {
        $section = $this->resource;
        $quotes = [];

        foreach ($section->quotes as $quote) {
            $quotes[] = (new FiqhQuoteResource($quote))->toArray($request);
        }

        $nearestPassages = [];

        foreach ($section->nearestPassages as $passage) {
            $nearestPassages[] = (new FiqhNearestPassageResource($passage))->toArray($request);
        }

        return [
            'branch' => $section->branch->value,
            'status' => $section->status->value,
            'quotes' => $quotes,
            'nearest' => $section->nearest,
            'nearest_passages' => $nearestPassages,
            'error' => $section->error,
            'counts' => [
                'dropped' => $section->counts->dropped,
                'rejected' => $section->counts->rejected,
            ],
        ];
    }
}
