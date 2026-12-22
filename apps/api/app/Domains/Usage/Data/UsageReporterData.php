<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use App\Domains\Usage\Enums\UsageProofForm;
use SensitiveParameter;
use Spatie\LaravelData\Data;

/**
 * Which form the proof is, and the install id it names. The install id is the receipt key and is never stored.
 */
final class UsageReporterData extends Data
{
    public function __construct(
        public readonly UsageProofForm $form,
        #[SensitiveParameter]
        public readonly string $installId,
        #[SensitiveParameter]
        public readonly string $proof,
    ) {}
}
