<?php

declare(strict_types=1);

namespace App\Domains\Zakat;

use App\Domains\Zakat\Console\RefreshZakatPricesCommand;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

/** Zakat price snapshots (metals and currencies), served to the calculator. */
final class ZakatServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->commands([
            RefreshZakatPricesCommand::class,
        ]);

        Route::middleware('api')
            ->prefix('api/v1')
            ->name('v1.')
            ->group(__DIR__.'/routes.php');

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            // 90 calls a month against metals.dev's 100 free calls.
            $schedule->command('zakat:refresh-prices')
                ->cron('0 */8 * * *')
                ->timezone('UTC')
                ->withoutOverlapping()
                ->onOneServer();
        });
    }
}
