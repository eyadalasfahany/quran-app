<?php

declare(strict_types=1);

namespace App\Filament\Widgets;

use App\Domains\Usage\Enums\UsageMetric;
use App\Domains\Usage\Services\UsageTotalsService;
use App\Filament\Widgets\Concerns\UsageChartStyle;
use Carbon\CarbonImmutable;

/**
 * One metric at a time over the last 30 full days, as a smooth area line with a gap where a day has under ten reports
 * (ADR 0137). One axis.
 */
final class ReadingTotalsChart extends UsageApexChartWidget
{
    protected int|string|array $columnSpan = 'full';

    protected function getHeading(): string
    {
        return 'Daily totals, last 30 days';
    }

    /**
     * @return array<string, string>
     */
    protected function getFilters(): array
    {
        return [
            UsageMetric::Pages->value => 'Pages',
            UsageMetric::ReadingMinutes->value => 'Reading minutes',
            UsageMetric::ListeningMinutes->value => 'Listening minutes',
            UsageMetric::Tasbih->value => 'Tasbih',
            UsageMetric::AzkarSessions->value => 'Azkar sessions',
            UsageMetric::HadithRead->value => 'Hadith read',
            UsageMetric::DuasRead->value => 'Duas read',
            UsageMetric::Readers->value => 'Readers',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function getOptions(): array
    {
        $metric = $this->selectedMetric();
        $usage = app(UsageTotalsService::class);
        $to = $usage->lastFullDay(CarbonImmutable::now('UTC'));
        $days = $usage->daily($metric, $to->subDays(29), $to);

        return UsageChartStyle::options(
            type: 'area',
            categories: UsageChartStyle::dateLabels($days),
            series: [['name' => $this->getFilters()[$metric->value], 'data' => UsageChartStyle::points($days)]],
            height: self::HEIGHT,
        );
    }

    private function selectedMetric(): UsageMetric
    {
        $filter = $this->filter;

        if ($filter !== null && array_key_exists($filter, $this->getFilters())) {
            return UsageMetric::from($filter);
        }

        return UsageMetric::Pages;
    }
}
