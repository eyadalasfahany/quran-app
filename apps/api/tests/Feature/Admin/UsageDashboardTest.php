<?php

declare(strict_types=1);

use App\Domains\Usage\Enums\UsageMetric;
use App\Domains\Usage\Enums\UsagePlatform;
use App\Domains\Usage\Models\UsageBadgeTotal;
use App\Domains\Usage\Models\UsageDailyTotal;
use App\Domains\Usage\Services\UsageBadgeCatalog;
use App\Filament\Widgets\BadgesEarnedWidget;
use App\Filament\Widgets\BadgeTiersChart;
use App\Filament\Widgets\ReadersOverviewWidget;
use App\Filament\Widgets\ReadingTotalsChart;
use App\Filament\Widgets\StreakBandsChart;
use App\Filament\Widgets\StreaksAndBadgesWidget;
use App\Models\User;
use Carbon\CarbonImmutable;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-22 10:00:00', 'UTC'));
    config(['admin.emails' => ['admin@example.com']]);

    $this->actingAs(User::factory()->create([
        'email' => 'admin@example.com',
        'app_authentication_secret' => 'JBSWY3DPEHPK3PXP',
    ]));
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

/**
 * @param  array<string, mixed>  $changes
 */
function usageRow(string $date, UsageMetric $metric, int $value, int $reports, UsagePlatform $platform = UsagePlatform::Ios, bool $proven = false, array $changes = []): void
{
    UsageDailyTotal::query()->create(array_replace([
        'date' => $date,
        'platform' => $platform,
        'proven' => $proven,
        'metric' => $metric,
        'value' => $value,
        'reports' => $reports,
    ], $changes));
}

it('shows readers of the last full day as numbers, or «Fewer than 10» under ten reports', function (): void {
    usageRow('2026-12-21', UsageMetric::Readers, 5, 5, UsagePlatform::Ios);
    usageRow('2026-12-21', UsageMetric::Readers, 8, 8, UsagePlatform::Android, proven: true);

    Livewire::test(ReadersOverviewWidget::class)
        ->assertSee('Readers, last full day')
        ->assertSee('Fewer than 10')
        ->assertSee('iPhone / Android')
        ->assertSee('Fewer than 10 / Fewer than 10');
});

it('shows zero as 0, and the proven share of readers', function (): void {
    usageRow('2026-12-21', UsageMetric::Readers, 12, 12, UsagePlatform::Ios);
    usageRow('2026-12-21', UsageMetric::Readers, 8, 8, UsagePlatform::Android, proven: true);

    Livewire::test(ReadersOverviewWidget::class)
        ->assertSee('40%')
        ->assertSee('12 / Fewer than 10')
        ->assertSee('Readers this month');
});

it('counts the week from Saturday and the month from the 1st', function (): void {
    // 22 Dec 2026 is a Tuesday: the week began on Saturday 19 Dec.
    usageRow('2026-12-19', UsageMetric::ReadersNewWeek, 15, 15);
    usageRow('2026-12-13', UsageMetric::ReadersNewWeek, 40, 40);
    usageRow('2026-12-01', UsageMetric::ReadersNewMonth, 30, 30);

    Livewire::test(ReadersOverviewWidget::class)
        ->assertSee('15')
        ->assertDontSee('55')
        ->assertSee('30');
});

it('shows the streak bands on the last full day as bars, with a small group named in its label and left out of the bar', function (): void {
    usageRow('2026-12-21', UsageMetric::Streak30To99, 25, 25);
    usageRow('2026-12-21', UsageMetric::StreakNone, 3, 3);

    $options = Livewire::test(StreakBandsChart::class)->assertOk()->get('options');

    expect($options['chart']['type'])->toBe('bar')
        ->and($options['plotOptions']['bar']['horizontal'])->toBeTrue()
        ->and($options['xaxis']['categories'])->toContain('30 to 99 days')
        ->and($options['xaxis']['categories'])->toContain('None (Fewer than 10)')
        ->and($options['series'][0]['data'])->toContain(25)
        ->and($options['series'][0]['data'])->toContain(null)
        ->and($options['series'][0]['data'])->not->toContain(3);
});

it('shows the badge tiers in order, each labelled, and a tier under ten reports as a gap', function (): void {
    usageRow('2026-12-10', UsageMetric::BadgesGold, 30, 12);
    usageRow('2026-12-11', UsageMetric::BadgesBronze, 4, 4);

    $options = Livewire::test(BadgeTiersChart::class)->assertOk()->get('options');

    expect($options['xaxis']['categories'])->toBe(['Bronze (Fewer than 10)', 'Silver', 'Gold', 'Platinum'])
        ->and($options['series'][0]['data'])->toBe([null, 0, 30, 0])
        ->and($options['dataLabels']['enabled'])->toBeTrue();
});

it('plots one metric as a line over the last 30 full days, with a gap for a day under ten reports', function (): void {
    usageRow('2026-12-21', UsageMetric::Tasbih, 100, 10);
    usageRow('2026-12-20', UsageMetric::Tasbih, 40, 4);

    $options = Livewire::test(ReadingTotalsChart::class)
        ->set('filter', UsageMetric::Tasbih->value)
        ->assertOk()
        ->get('options');

    $data = $options['series'][0]['data'];

    expect($options['chart']['type'])->toBe('area')
        ->and($options['xaxis']['categories'])->toHaveCount(30)
        ->and($options['xaxis']['categories'][29])->toBe('21 Dec 2026')
        ->and($data)->toHaveCount(30)
        ->and($data[29])->toBe(100)
        ->and($data[28])->toBeNull()
        ->and($data[0])->toBe(0)
        ->and($options['series'][0]['name'])->toBe('Tasbih')
        ->and($options['legend']['show'])->toBeFalse()
        ->and(json_encode($options))->not->toContain('"4"');
});

it('changes the series when the filter changes', function (): void {
    usageRow('2026-12-21', UsageMetric::Readers, 20, 20);

    $options = Livewire::test(ReadingTotalsChart::class)
        ->set('filter', 'readers')
        ->get('options');

    expect($options['series'][0]['name'])->toBe('Readers')
        ->and($options['series'][0]['data'][29])->toBe(20);
});

it('reads the colour from the page mode in the browser, with the light and dark brand colours', function (): void {
    $widget = Livewire::test(ReadingTotalsChart::class)->instance();
    $theme = html_entity_decode((string) (new ReflectionMethod(ReadingTotalsChart::class, 'extraJsOptions'))->invoke($widget), ENT_QUOTES);

    expect($theme)->toContain("classList.contains('dark')")
        ->and($theme)->toContain('#1f4d40')
        ->and($theme)->toContain('#8cc5af')
        ->and($theme)->toContain('Fewer than 10');
});

it('prints the browser options safely inside the double-quoted attribute the chart plugin uses', function (): void {
    $html = Livewire::test(ReadingTotalsChart::class)->call('loadWidget')->html();

    $dom = new DOMDocument;
    @$dom->loadHTML('<?xml encoding="UTF-8">'.$html);
    $chart = (new DOMXPath($dom))->query('//*[starts-with(@x-data, "apexcharts(")]')->item(0);

    // A raw quote would cut the attribute short: the chart would stay blank and the script would show as text.
    expect($chart)->not->toBeNull()
        ->and(trim($chart->getAttribute('x-data')))->toEndWith('})')
        ->and($chart->getAttribute('x-data'))->toContain('class="px-3 py-2 text-xs"');
});

it('keeps the 30-day sparkline of each headline number with its gaps', function (): void {
    usageRow('2026-12-21', UsageMetric::Readers, 20, 20);
    usageRow('2026-12-20', UsageMetric::Readers, 3, 3, UsagePlatform::Android);

    $stats = (new ReflectionMethod(ReadersOverviewWidget::class, 'getStats'))->invoke(new ReadersOverviewWidget);
    $sparkline = $stats[0]->getChart();

    expect($sparkline)->toHaveCount(30)
        ->and($sparkline[29])->toBe(20)
        ->and($sparkline[28])->toBeNull();
});

it('renders each chart and the badges list on the admin dashboard, and keeps the chart plugin on', function (): void {
    Livewire::test(StreakBandsChart::class)->assertOk();
    Livewire::test(BadgeTiersChart::class)->assertOk();
    Livewire::test(ReadingTotalsChart::class)->assertOk();

    expect(Filament::getPanel('admin')->getWidgets())
        ->toContain(ReadersOverviewWidget::class)
        ->toContain(ReadingTotalsChart::class)
        ->toContain(StreakBandsChart::class)
        ->toContain(BadgeTiersChart::class)
        ->toContain(BadgesEarnedWidget::class)
        ->not->toContain(StreaksAndBadgesWidget::class);

    expect(Filament::getPanel('admin')->hasPlugin('filament-apex-charts'))->toBeTrue();
});

it('lists the badges earned in 30 days by most earned, with the small-group rule and no zero rows', function (): void {
    $catalog = app(UsageBadgeCatalog::class);
    [$low, $high, $never] = ['pages.total.1', 'surah.2', 'streak.reading.7'];

    UsageBadgeTotal::query()->create(['date' => '2026-12-21', 'platform' => UsagePlatform::Ios, 'proven' => false, 'badge_id' => $low, 'earned' => 5]);
    UsageBadgeTotal::query()->create(['date' => '2026-12-20', 'platform' => UsagePlatform::Ios, 'proven' => false, 'badge_id' => $high, 'earned' => 25]);
    UsageBadgeTotal::query()->create(['date' => '2026-11-01', 'platform' => UsagePlatform::Ios, 'proven' => false, 'badge_id' => $never, 'earned' => 999]);

    $html = Livewire::test(BadgesEarnedWidget::class)
        ->assertSee('Badges earned, last 30 days')
        ->assertSee('Fewer than 10')
        ->assertSee('25')
        ->assertDontSee('999')
        ->html();

    expect(strpos($html, $catalog->find($high)->en))->toBeLessThan(strpos($html, $catalog->find($low)->en))
        ->and(str_contains($html, $catalog->find($never)->en))->toBeFalse();
});
