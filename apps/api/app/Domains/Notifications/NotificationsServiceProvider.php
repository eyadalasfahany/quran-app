<?php

declare(strict_types=1);

namespace App\Domains\Notifications;

use App\Domains\Notifications\Repositories\Contracts\BroadcastRepository;
use App\Domains\Notifications\Repositories\Contracts\PushSubscriptionRepository;
use App\Domains\Notifications\Repositories\Eloquent\EloquentBroadcastRepository;
use App\Domains\Notifications\Repositories\Eloquent\EloquentPushSubscriptionRepository;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

final class NotificationsServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(PushSubscriptionRepository::class, EloquentPushSubscriptionRepository::class);
        $this->app->bind(BroadcastRepository::class, EloquentBroadcastRepository::class);
    }

    public function boot(): void
    {
        RateLimiter::for('push-subscription', fn (Request $request): Limit => Limit::perMinute(
            (int) config('notifications.push_subscriptions.per_ip_minute', 20),
        )->by('ip:'.($request->ip() ?? 'unknown')));

        Route::middleware('api')
            ->prefix('api/v1')
            ->name('v1.')
            ->group(__DIR__.'/routes.php');
    }
}
