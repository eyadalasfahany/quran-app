<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use App\Domains\Fiqh\Data\FiqhSourceBranchData;
use App\Domains\Fiqh\Data\FiqhSourceListData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The source sheet's list (ADR 0114): each madhhab with its books, the fatwas with their muftis.
 *
 * @property FiqhSourceListData $resource
 */
final class FiqhSourceListResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{branches: list<array{branch: 'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas', books: list<string>, authors: list<string>}>}
     */
    public function toArray(Request $request): array
    {
        return [
            /** @var list<array{branch: 'hanafi'|'maliki'|'shafii'|'hanbali'|'fatwas', books: list<string>, authors: list<string>}> */
            'branches' => array_map(static fn (FiqhSourceBranchData $row): array => [
                'branch' => $row->branch->value,
                'books' => $row->books,
                'authors' => $row->authors,
            ], $this->resource->branches),
        ];
    }
}
