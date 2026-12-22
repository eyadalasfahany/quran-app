<?php

declare(strict_types=1);

namespace App\Filament\Widgets;

use App\Domains\Usage\Enums\UsageMetric;
use App\Domains\Usage\Services\UsageTotalsService;
use App\Filament\Widgets\Concerns\UsageChartStyle;
use Carbon\CarbonImmutable;

/**
 * Badges earned by tier over the last 30 full days, in the order bronze, silver, gold, platinum, each bar labelled
 * (ADR 0137).
 */
final class BadgeTiersChart extends UsageApexChartWidget
{
    protected function getHeading(): string
    {
        return 'Badges earned by tier, last 30 days';
    }

    /**
     * @return array<string, mixed>
     */
    protected function getOptions(): array
    {
        $usage = app(UsageTotalsService::class);
        $to = $usage->lastFullDay(CarbonImmutable::now('UTC'));
        $from = $to->subDays(29);
        $tiers = [
            'Bronze' => UsageMetric::BadgesBronze,
            'Silver' => UsageMetric::BadgesSilver,
            'Gold' => UsageMetric::BadgesGold,
            'Platinum' => UsageMetric::BadgesPlatinum,
        ];
        $categories = [];
        $data = [];

        foreach ($tiers as $name => $metric) {
            $figure = $usage->figure($metric, $from, $to);
            $categories[] = UsageChartStyle::labelFor($name, $figure);
            $data[] = $figure->isFewerThanTen() ? null : $figure->value;
        }

        return UsageChartStyle::options(
            type: 'bar',
            categories: $categories,
            series: [['name' => 'Badges', 'data' => $data]],
            height: self::HEIGHT,
        );
    }
}
