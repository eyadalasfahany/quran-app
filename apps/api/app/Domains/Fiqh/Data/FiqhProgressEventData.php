<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhBranch;
use App\Domains\Fiqh\Enums\FiqhStage;
use Spatie\LaravelData\Data;

final class FiqhProgressEventData extends Data
{
    public function __construct(
        public readonly FiqhStage $stage,
        public readonly ?FiqhBranch $branch,
        public readonly int $atMs,
    ) {}
}
