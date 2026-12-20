<?php

declare(strict_types=1);

namespace App\Domains\Mosques;

use App\Domains\Mosques\Console\ImportMosquesCommand;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

/** Nearby mosques (ADR 0122). The list is read from MySQL. The public Overpass server is not used. */
final class MosquesServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->commands([
            ImportMosquesCommand::class,
        ]);

        Route::middleware('api')
            ->prefix('api/v1')
            ->name('v1.')
            ->group(__DIR__.'/routes.php');

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->command('mosques:import')
                ->monthlyOn(1, '03:00')
                ->timezone('UTC')
                ->withoutOverlapping()
                ->onOneServer();
        });
    }
}
