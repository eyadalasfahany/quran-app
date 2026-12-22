<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use App\Domains\Usage\Enums\UsageBadgeTier;
use Spatie\LaravelData\Data;

/**
 * One badge from the catalog file: its id, tier and names.
 */
final class UsageBadgeDefinitionData extends Data
{
    public function __construct(
        public readonly string $id,
        public readonly UsageBadgeTier $tier,
        public readonly string $ar,
        public readonly string $en,
    ) {}
}
