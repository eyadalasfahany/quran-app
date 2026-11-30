<?php

declare(strict_types=1);

namespace App\Domains\Identity;

use App\Domains\Identity\Console\CreateAdminCommand;
use Illuminate\Support\ServiceProvider;

/**
 * Registers the admin account command (ADR 0103). App users have no accounts (ADR 0027).
 */
final class IdentityServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->commands([
            CreateAdminCommand::class,
        ]);
    }
}
