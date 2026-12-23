<?php

declare(strict_types=1);

namespace App\Domains\Usage\Enums;

enum StreakBand: string
{
    case None = 'none';
    case OneToSix = '1_6';
    case SevenToTwentyNine = '7_29';
    case ThirtyToNinetyNine = '30_99';
    case HundredPlus = '100_plus';

    public function metric(): UsageMetric
    {
        return match ($this) {
            self::None => UsageMetric::StreakNone,
            self::OneToSix => UsageMetric::Streak1To6,
            self::SevenToTwentyNine => UsageMetric::Streak7To29,
            self::ThirtyToNinetyNine => UsageMetric::Streak30To99,
            self::HundredPlus => UsageMetric::Streak100Plus,
        };
    }
}
