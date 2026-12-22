<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use App\Domains\Usage\Enums\StreakBand;
use App\Domains\Usage\Enums\UsagePlatform;
use Carbon\CarbonImmutable;
use SensitiveParameter;
use Spatie\LaravelData\Data;

/**
 * One finished day from one phone, as sent (ADR 0137). The proof and the pass are never logged or stored.
 */
final class DailyReportData extends Data
{
    public function __construct(
        public readonly CarbonImmutable $date,
        public readonly UsagePlatform $platform,
        public readonly UsageActivityData $activity,
        public readonly UsageBadgesData $badges,
        public readonly StreakBand $streakBand,
        public readonly bool $firstOfWeek,
        public readonly bool $firstOfMonth,
        /** @var list<string> the badge ids as sent, sorted */
        public readonly array $badgeIds,
        #[SensitiveParameter]
        public readonly string $proof,
        #[SensitiveParameter]
        public readonly ?string $pass,
    ) {}
}
