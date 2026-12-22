<?php

declare(strict_types=1);

namespace App\Filament\Widgets;

use App\Filament\Widgets\Concerns\UsageChartStyle;
use Filament\Support\RawJs;
use Leandrocfe\FilamentApexCharts\Widgets\ApexChartWidget;

/**
 * Base for the admin's charts (ADR 0137): one shared theme, one height, numbers only. Subclasses give the heading, the
 * options and, when they filter, the filter list.
 */
abstract class UsageApexChartWidget extends ApexChartWidget
{
    protected const int HEIGHT = 280;

    protected function extraJsOptions(): ?RawJs
    {
        return UsageChartStyle::themeJs();
    }

    protected function getContentHeight(): ?int
    {
        return static::HEIGHT;
    }
}
