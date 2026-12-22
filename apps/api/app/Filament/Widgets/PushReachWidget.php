<?php

declare(strict_types=1);

namespace App\Filament\Widgets;

use App\Domains\Notifications\Services\PushSubscriptionService;
use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

/**
 * Numbers only. Phones that agreed to news, by platform and by app language.
 */
final class PushReachWidget extends StatsOverviewWidget
{
    protected static bool $isLazy = false;

    protected function getStats(): array
    {
        $reach = app(PushSubscriptionService::class)->reach();

        return [
            Stat::make('Phones you can reach', number_format($reach->total))
                ->description('Said yes to Taybah news'),
            Stat::make('iPhone / Android', $reach->ios.' / '.$reach->android)
                ->description('By platform'),
            Stat::make('Arabic / English', $reach->arabic.' / '.$reach->english)
                ->description('By app language'),
        ];
    }
}
