<?php

declare(strict_types=1);

namespace App\Filament\Widgets;

use App\Domains\Usage\Enums\StreakBand;
use App\Domains\Usage\Services\UsageTotalsService;
use App\Filament\Widgets\Concerns\UsageChartStyle;
use Carbon\CarbonImmutable;

/**
 * Readers in each streak band on the last full day, as horizontal bars in band order (ADR 0137).
 */
final class StreakBandsChart extends UsageApexChartWidget
{
    protected function getHeading(): string
    {
        return 'Readers by streak, last full day';
    }

    /**
     * @return array<string, mixed>
     */
    protected function getOptions(): array
    {
        $usage = app(UsageTotalsService::class);
        $day = $usage->lastFullDay(CarbonImmutable::now('UTC'));
        $categories = [];
        $data = [];

        foreach (StreakBand::cases() as $band) {
            $figure = $usage->figure($band->metric(), $day, $day);
            $categories[] = UsageChartStyle::labelFor($this->streakLabel($band), $figure);
            $data[] = $figure->isFewerThanTen() ? null : $figure->value;
        }

        return UsageChartStyle::options(
            type: 'bar',
            categories: $categories,
            series: [['name' => 'Readers', 'data' => $data]],
            height: self::HEIGHT,
            horizontal: true,
        );
    }

    private function streakLabel(StreakBand $band): string
    {
        return match ($band) {
            StreakBand::None => 'None',
            StreakBand::OneToSix => '1 to 6 days',
            StreakBand::SevenToTwentyNine => '7 to 29 days',
            StreakBand::ThirtyToNinetyNine => '30 to 99 days',
            StreakBand::HundredPlus => '100 days or more',
        };
    }
}
