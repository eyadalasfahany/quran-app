<?php

declare(strict_types=1);

namespace App\Domains\Announcements;

use App\Domains\Announcements\Repositories\Contracts\AnnouncementRepository;
use App\Domains\Announcements\Repositories\Eloquent\EloquentAnnouncementRepository;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

/**
 * Registers the «What's new» endpoint (ADR 0103). Announcements are written in the admin panel.
 */
final class AnnouncementsServiceProvider extends ServiceProvider
{
    /**
     * @var array<class-string, class-string>
     */
    public array $bindings = [
        AnnouncementRepository::class => EloquentAnnouncementRepository::class,
    ];

    public function boot(): void
    {
        Route::middleware('api')
            ->prefix('api/v1')
            ->name('v1.')
            ->group(__DIR__.'/routes.php');
    }
}
