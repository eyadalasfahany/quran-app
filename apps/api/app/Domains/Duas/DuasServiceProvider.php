<?php

declare(strict_types=1);

namespace App\Domains\Duas;

use App\Domains\Duas\Console\ImportDuasCommand;
use App\Domains\Duas\Console\MasnunSnapshotCommand;
use App\Domains\Duas\Console\QuranCandidatesCommand;
use App\Domains\Duas\Console\SetupDuasCommand;
use App\Domains\Duas\Console\SnapshotCommand;
use App\Domains\Duas\Console\SunnahHisnEnglishCommand;
use App\Domains\Duas\Console\SunnahHisnExtractCommand;
use App\Domains\Duas\Console\ValidateAllowListCommand;
use App\Domains\Duas\Repositories\Contracts\DuasImportRepository;
use App\Domains\Duas\Repositories\Eloquent\EloquentDuasImportRepository;
use Illuminate\Support\ServiceProvider;

final class DuasServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(DuasImportRepository::class, EloquentDuasImportRepository::class);
    }

    public function boot(): void
    {
        $this->commands([
            QuranCandidatesCommand::class,
            SnapshotCommand::class,
            ImportDuasCommand::class,
            SetupDuasCommand::class,
            MasnunSnapshotCommand::class,
            SunnahHisnExtractCommand::class,
            SunnahHisnEnglishCommand::class,
            ValidateAllowListCommand::class,
        ]);
    }
}
