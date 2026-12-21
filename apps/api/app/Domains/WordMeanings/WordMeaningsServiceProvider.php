<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings;

use App\Domains\WordMeanings\Console\ImportWordMeaningsCommand;
use App\Domains\WordMeanings\Repositories\Contracts\WordMeaningsImportRepository;
use App\Domains\WordMeanings\Repositories\Eloquent\EloquentWordMeaningsImportRepository;
use Illuminate\Support\ServiceProvider;

final class WordMeaningsServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(WordMeaningsImportRepository::class, EloquentWordMeaningsImportRepository::class);
    }

    public function boot(): void
    {
        $this->commands([
            ImportWordMeaningsCommand::class,
        ]);
    }
}
