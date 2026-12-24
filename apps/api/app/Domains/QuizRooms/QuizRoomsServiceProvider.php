<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms;

use App\Domains\QuizRooms\Console\QuizSocketTestCommand;
use Illuminate\Support\ServiceProvider;

/** Quiz rooms over WebSocket (ADR 0150). Step R1 only: the socket proof command. Rooms come in R2. */
final class QuizRoomsServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->commands([
            QuizSocketTestCommand::class,
        ]);
    }
}
