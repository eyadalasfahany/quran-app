<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use App\Domains\Usage\Enums\UsageBadgeTier;
use Spatie\LaravelData\Data;

/**
 * A badge that somebody earned in the period, with how many readers earned it. Numbers only.
 */
final class UsageBadgeEarnedData extends Data
{
    public function __construct(
        public readonly string $id,
        public readonly string $ar,
        public readonly string $en,
        public readonly UsageBadgeTier $tier,
        public readonly UsageFigureData $readers,
    ) {}
}
