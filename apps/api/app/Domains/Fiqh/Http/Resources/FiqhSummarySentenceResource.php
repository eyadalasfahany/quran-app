<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhSummarySentenceData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One sentence of the optional machine summary, with the quote numbers it cites.
 *
 * @property FiqhSummarySentenceData $resource
 */
final class FiqhSummarySentenceResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{text: string, cites: list<int>}
     */
    public function toArray(Request $request): array
    {
        $sentence = $this->resource;

        return [
            'text' => $sentence->text,
            'cites' => $sentence->cites,
        ];
    }
}
