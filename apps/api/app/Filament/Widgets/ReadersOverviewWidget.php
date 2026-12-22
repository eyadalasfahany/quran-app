<?php

declare(strict_types=1);

namespace App\Filament\Widgets;

use App\Domains\Usage\Enums\UsageMetric;
use App\Domains\Usage\Enums\UsagePlatform;
use App\Domains\Usage\Services\UsageTotalsService;
use App\Filament\Widgets\Concerns\FormatsUsageFigures;
use App\Filament\Widgets\Concerns\UsageChartStyle;
use Carbon\CarbonImmutable;
use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

/**
 * Numbers only: readers of the last full day, this week and this month, the proven share and the platforms (ADR 0137).
 * Each headline carries a 30-day sparkline of the same numbers, gaps kept as gaps.
 */
final class ReadersOverviewWidget extends StatsOverviewWidget
{
    use FormatsUsageFigures;

    protected static bool $isLazy = false;

    protected function getStats(): array
    {
        $usage = app(UsageTotalsService::class);
        $now = CarbonImmutable::now('UTC');
        $day = $usage->lastFullDay($now);
        $from = $day->subDays(29);

        $readers = $usage->figure(UsageMetric::Readers, $day, $day);
        $proven = $usage->figure(UsageMetric::Readers, $day, $day, proven: true);
        $ios = $usage->figure(UsageMetric::Readers, $day, $day, platform: UsagePlatform::Ios);
        $android = $usage->figure(UsageMetric::Readers, $day, $day, platform: UsagePlatform::Android);
        $week = $usage->figure(UsageMetric::ReadersNewWeek, $usage->weekStart($day->addDay()), $day);
        $month = $usage->figure(UsageMetric::ReadersNewMonth, $usage->monthStart($day), $day);

        return [
            Stat::make('Readers, last full day', $this->figureText($readers))
                ->description('Yesterday, UTC')
                ->chart(UsageChartStyle::sparkline($usage->daily(UsageMetric::Readers, $from, $day))),
            Stat::make('Readers this week', $this->figureText($week))
                ->description('Since Saturday')
                ->chart(UsageChartStyle::sparkline($usage->daily(UsageMetric::ReadersNewWeek, $from, $day))),
            Stat::make('Readers this month', $this->figureText($month))
                ->description('Since the 1st')
                ->chart(UsageChartStyle::sparkline($usage->daily(UsageMetric::ReadersNewMonth, $from, $day))),
            Stat::make('Proven by attestation', $this->shareText($readers, $proven))
                ->description('Of readers, last full day')
                ->chart(UsageChartStyle::sparkline($usage->daily(UsageMetric::Readers, $from, $day, proven: true))),
            Stat::make('iPhone / Android', $this->figureText($ios).' / '.$this->figureText($android))
                ->description('Readers, last full day')
                ->chart(UsageChartStyle::sparkline($usage->daily(UsageMetric::Readers, $from, $day, platform: UsagePlatform::Ios))),
        ];
    }
}
