<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhBranch;
use Spatie\LaravelData\Data;

/**
 * One row of the source sheet: a madhhab with its books, or the fatwas with their muftis (ADR 0114).
 */
final class FiqhSourceBranchData extends Data
{
    /**
     * @param  list<string>  $books  the madhhab's books; empty for the fatwas
     * @param  list<string>  $authors  the fatwas' muftis; empty for a madhhab
     */
    public function __construct(
        public readonly FiqhBranch $branch,
        public readonly array $books,
        public readonly array $authors,
    ) {}
}
