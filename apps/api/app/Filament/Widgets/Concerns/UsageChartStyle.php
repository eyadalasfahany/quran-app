<?php

declare(strict_types=1);

namespace App\Filament\Widgets\Concerns;

use App\Domains\Usage\Data\UsageDayFigureData;
use App\Domains\Usage\Data\UsageFigureData;
use Carbon\CarbonImmutable;
use Filament\Support\RawJs;

/**
 * The one place the admin charts take their palette, grid, tooltip and number format from (ADR 0137). A figure under ten
 * reports is a gap (null) in the data, and reads «Fewer than 10» in labels and tooltips. The mode is read in the browser,
 * so light and dark both work without a reload of the page's data.
 */
final class UsageChartStyle
{
    public const string PRIMARY_LIGHT = '#1f4d40';

    public const string PRIMARY_DARK = '#8cc5af';

    public const string GRID_LIGHT = '#e7e5e4';

    public const string GRID_DARK = '#44403c';

    public const string LABEL_LIGHT = '#ffffff';

    public const string LABEL_DARK = '#13231f';

    public const string FEW = 'Fewer than 10';

    private const string DARK_MODE = "document.documentElement.classList.contains('dark')";

    /**
     * The chart's options that depend on the mode or on JavaScript: colours, grid, number grouping and the tooltip.
     * The plugin prints this inside a double-quoted HTML attribute, so it is escaped here; the browser reads it back.
     */
    public static function themeJs(): RawJs
    {
        $dark = self::DARK_MODE;
        $primary = $dark.' ? \''.self::PRIMARY_DARK.'\' : \''.self::PRIMARY_LIGHT.'\'';
        $grid = $dark.' ? \''.self::GRID_DARK.'\' : \''.self::GRID_LIGHT.'\'';
        // The numbers inside the bars: white on the dark green, dark ink on the light green.
        $label = $dark.' ? \''.self::LABEL_DARK.'\' : \''.self::LABEL_LIGHT.'\'';
        $few = self::FEW;

        return RawJs::make(e(<<<JS
        ({
            colors: [{$primary}],
            grid: { borderColor: {$grid} },
            yaxis: { labels: { formatter: (value) => typeof value === 'number' ? value.toLocaleString('en-US') : value } },
            dataLabels: { formatter: (value) => typeof value === 'number' ? value.toLocaleString('en-US') : '', style: { colors: [{$label}] } },
            tooltip: {
                custom: ({ series, seriesIndex, dataPointIndex, w }) => {
                    const value = series[seriesIndex][dataPointIndex];
                    const shown = typeof value === 'number' ? value.toLocaleString('en-US') : '{$few}';
                    const label = w.globals.labels[dataPointIndex];
                    return '<div class="px-3 py-2 text-xs"><div>' + label + '</div><div>' + shown + '</div></div>';
                },
            },
        })
        JS));
    }

    /**
     * A day's figures as a series: null where the figure is under ten reports.
     *
     * @param  list<UsageDayFigureData>  $days
     * @return list<int|null>
     */
    public static function points(array $days): array
    {
        return array_map(
            static fn (UsageDayFigureData $day): ?int => $day->figure->isFewerThanTen() ? null : $day->figure->value,
            $days,
        );
    }

    /**
     * The date labels, in full: «21 Dec 2026».
     *
     * @param  list<UsageDayFigureData>  $days
     * @return list<string>
     */
    public static function dateLabels(array $days): array
    {
        return array_map(
            static fn (UsageDayFigureData $day): string => CarbonImmutable::parse($day->date, 'UTC')->format('j M Y'),
            $days,
        );
    }

    /**
     * A category label that also says a small group is under ten, so the bar's read-out never relies on colour.
     */
    public static function labelFor(string $name, UsageFigureData $figure): string
    {
        return $figure->isFewerThanTen() ? $name.' ('.self::FEW.')' : $name;
    }

    /**
     * Options shared by every chart: no toolbar, transparent background, light grid, and one axis.
     *
     * @param  list<string>  $categories
     * @param  list<array{name: string, data: list<int|null>}>  $series
     * @return array<string, mixed>
     */
    public static function options(string $type, array $categories, array $series, int $height, bool $horizontal = false): array
    {
        return [
            'chart' => [
                'type' => $type,
                'height' => $height,
                'toolbar' => ['show' => false],
                'zoom' => ['enabled' => false],
                'background' => 'transparent',
                'fontFamily' => 'inherit',
            ],
            'series' => $series,
            'xaxis' => [
                'categories' => $categories,
                'axisBorder' => ['show' => false],
                'axisTicks' => ['show' => false],
                'crosshairs' => ['show' => true],
                'tickAmount' => min(6, max(1, count($categories) - 1)),
            ],
            'yaxis' => ['min' => 0, 'forceNiceScale' => true],
            'stroke' => ['curve' => 'smooth', 'width' => 2],
            'fill' => [
                'type' => $type === 'area' ? 'gradient' : 'solid',
                'gradient' => ['opacityFrom' => 0.35, 'opacityTo' => 0.02, 'stops' => [0, 100]],
            ],
            'plotOptions' => ['bar' => ['borderRadius' => 6, 'horizontal' => $horizontal]],
            'dataLabels' => ['enabled' => $type === 'bar'],
            'legend' => ['show' => count($series) > 1],
            'tooltip' => ['intersect' => false],
        ];
    }

    /**
     * A 30-day sparkline for a stat card: the same points, gaps kept as gaps.
     *
     * @param  list<UsageDayFigureData>  $days
     */
    public static function sparkline(array $days): UsageSparkline
    {
        return new UsageSparkline(self::points($days));
    }
}
