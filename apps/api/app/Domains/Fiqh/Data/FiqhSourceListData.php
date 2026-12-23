<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * The sources the asker can untick, read from the service's index (GET /fiqh/sources, ADR 0114).
 */
final class FiqhSourceListData extends Data
{
    /**
     * @param  list<FiqhSourceBranchData>  $branches  the five branches, in answer order
     */
    public function __construct(public readonly array $branches) {}
}
