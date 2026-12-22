<?php

declare(strict_types=1);

namespace App\Domains\Usage;

use App\Domains\Usage\Repositories\Contracts\UsageBadgeTotalRepository;
use App\Domains\Usage\Repositories\Contracts\UsageReceiptRepository;
use App\Domains\Usage\Repositories\Contracts\UsageTotalRepository;
use App\Domains\Usage\Repositories\Eloquent\EloquentUsageBadgeTotalRepository;
use App\Domains\Usage\Repositories\Eloquent\EloquentUsageReceiptRepository;
use App\Domains\Usage\Repositories\Eloquent\EloquentUsageTotalRepository;
use App\Domains\Usage\Services\UsageBadgeCatalog;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

/**
 * Registers the daily reports of the readers' totals (ADR 0137): the repositories, the per-address limit and the routes.
 */
final class UsageServiceProvider extends ServiceProvider
{
    private const int REPORTS_PER_IP_MINUTE = 30;

    public function register(): void
    {
        $this->app->bind(UsageTotalRepository::class, EloquentUsageTotalRepository::class);
        $this->app->bind(UsageReceiptRepository::class, EloquentUsageReceiptRepository::class);
        $this->app->bind(UsageBadgeTotalRepository::class, EloquentUsageBadgeTotalRepository::class);

        // The catalog file is read once per process (ADR 0137).
        $this->app->singleton(UsageBadgeCatalog::class);
    }

    public function boot(): void
    {
        RateLimiter::for('usage-reports', fn (Request $request): Limit => Limit::perMinute(self::REPORTS_PER_IP_MINUTE)
            ->by('ip:'.($request->ip() ?? 'unknown')));

        Route::middleware('api')
            ->prefix('api/v1')
            ->name('v1.')
            ->group(__DIR__.'/routes.php');
    }
}
