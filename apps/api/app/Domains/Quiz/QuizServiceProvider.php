<?php

declare(strict_types=1);

namespace App\Domains\Quiz;

use App\Domains\Quiz\Console\ImportQuizCommand;
use App\Domains\Quiz\Repositories\Contracts\QuizImportRepository;
use App\Domains\Quiz\Repositories\Eloquent\EloquentQuizImportRepository;
use Illuminate\Support\ServiceProvider;

final class QuizServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(QuizImportRepository::class, EloquentQuizImportRepository::class);
    }

    public function boot(): void
    {
        $this->commands([
            ImportQuizCommand::class,
        ]);
    }
}
