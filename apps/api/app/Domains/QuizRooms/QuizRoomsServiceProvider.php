<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms;

use App\Domains\QuizRooms\Console\QuizSocketTestCommand;
use App\Domains\QuizRooms\Support\ReverbKeys;
use App\Domains\QuizRooms\Support\SocketErrorLogger;
use App\Domains\QuizRooms\Support\SocketRateLimitCleanup;
use Illuminate\Console\Events\CommandStarting;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\ServiceProvider;
use Laravel\Reverb\Contracts\Logger;
use React\EventLoop\Loop;

/** Quiz rooms over WebSocket (ADR 0152): the socket proof command, and the logging and startup checks of reverb:start. */
final class QuizRoomsServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->commands([
            QuizSocketTestCommand::class,
        ]);

        // Reverb's package binds a null logger in its register(); this instance is bound later, so it wins.
        $this->app->instance(Logger::class, new SocketErrorLogger);

        Event::listen(CommandStarting::class, static function (CommandStarting $event): void {
            if ($event->command !== 'reverb:start') {
                return;
            }

            $missing = ReverbKeys::missing();

            if ($missing !== []) {
                // Names only: the values are never written to the log.
                Log::error('Quiz socket: reverb:start cannot accept connections, because '.implode(', ', $missing).' is not set.');
            }

            SocketRateLimitCleanup::schedule(Loop::get());
        });
    }
}
