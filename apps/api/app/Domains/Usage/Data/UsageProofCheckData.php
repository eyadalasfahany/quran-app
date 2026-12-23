<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use SensitiveParameter;
use Spatie\LaravelData\Data;

/**
 * The outcome of checking one proof: proven or not, and a new pass when a check passed.
 */
final class UsageProofCheckData extends Data
{
    public function __construct(
        public readonly bool $proven,
        #[SensitiveParameter]
        public readonly ?string $pass,
    ) {}
}
