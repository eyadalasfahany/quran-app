<?php

declare(strict_types=1);

namespace App\Domains\PrayerFiqh;

use App\Domains\PrayerFiqh\Console\ImportPrayerFiqhCommand;
use App\Domains\PrayerFiqh\Repositories\Contracts\PrayerFiqhImportRepository;
use App\Domains\PrayerFiqh\Repositories\Eloquent\EloquentPrayerFiqhImportRepository;
use Illuminate\Support\ServiceProvider;

final class PrayerFiqhServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(PrayerFiqhImportRepository::class, EloquentPrayerFiqhImportRepository::class);
    }

    public function boot(): void
    {
        $this->commands([
            ImportPrayerFiqhCommand::class,
        ]);
    }
}
