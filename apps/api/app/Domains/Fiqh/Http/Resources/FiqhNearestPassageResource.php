<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhNearestPassageData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A nearest place's whole passage, exactly as the service sent it (not an answer; opened in the citation sheet).
 *
 * @property FiqhNearestPassageData $resource
 */
final class FiqhNearestPassageResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{passage_id: string, citation: string, book: string, author: string, volume: int|null, page_start: int|null, page_end: int|null, url: string, text: string}
     */
    public function toArray(Request $request): array
    {
        $passage = $this->resource;

        return [
            'passage_id' => $passage->passageId,
            'citation' => $passage->citation,
            'book' => $passage->book,
            'author' => $passage->author,
            'volume' => $passage->volume,
            'page_start' => $passage->pageStart,
            'page_end' => $passage->pageEnd,
            'url' => $passage->url,
            'text' => $passage->text,
        ];
    }
}
